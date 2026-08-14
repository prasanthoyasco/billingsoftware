import Order from '../models/order.model.js';
import OrderItem from '../models/orderitem.model.js';
import KOT from '../models/kot.model.js';
import DiningTable from '../../tables/models/table.model.js';
import Billing from '../../billing/models/billing.models.js';
import Product from '../../product/models/product.model.js';
import Category from '../../product/models/category.model.js';
import { Op } from 'sequelize';
import { sequelize } from '../../../shared/db/index.js';
import { broadcastToKDS } from '../../../shared/socket/kds_ws.js';
import { InventoryService } from '../../inventory/recipes/service/inventory.service.js';
import { CustomerLedgerService } from '../../crm/service/customer_ledger.service.js';
import Customer from '../../billing/models/customer.model.js';
import { eventBus } from '../../../shared/event_bus/event_bus.js';
import crypto from 'crypto';
import OrderItemCancellation from '../models/cancellation.model.js';
import OutboxEvent from '../../../shared/models/outbox.model.js';
import User from '../../user/models/user.model.js';
import Role from '../../user/models/role.model.js';
import bcrypt from 'bcrypt';

const VALID_TRANSITIONS = {
  'Draft': ['Confirmed'],
  'Confirmed': ['Preparing'],
  'Preparing': ['Ready'],
  'Ready': ['Served'],
  'Served': ['Billing'],
  'Billing': ['Paid'],
  'Paid': ['Closed'],
  // Allow cancelling orders from draft or confirmed states
  'Cancelled': []
};

// Also allow cancellation from Draft or Confirmed
VALID_TRANSITIONS['Draft'].push('Cancelled');
VALID_TRANSITIONS['Confirmed'].push('Cancelled');

export class OrderService {
  /**
   * Fetch live operational counts for cashier POS side panels.
   */
  static async getOperationsSummary(branchId) {
    const orderWhere = { is_active: true };
    const billingWhere = { is_active: true };

    if (branchId && branchId !== 'all') {
      orderWhere.branch_id = branchId;
      billingWhere.branch_id = branchId;
    }

    const delayedCutoff = new Date(Date.now() - 12 * 60 * 1000);

    const [
      ready,
      cooking,
      delayed,
      draftBills,
      kotPending,
      paymentPending
    ] = await Promise.all([
      OrderItem.count({
        include: [{
          model: Order,
          as: 'order',
          where: orderWhere,
          attributes: [],
          required: true
        }],
        where: { preparation_status: 'Ready' }
      }),
      OrderItem.count({
        include: [{
          model: Order,
          as: 'order',
          where: orderWhere,
          attributes: [],
          required: true
        }],
        where: { preparation_status: 'Cooking' }
      }),
      OrderItem.count({
        include: [{
          model: Order,
          as: 'order',
          where: orderWhere,
          attributes: [],
          required: true
        }],
        where: {
          preparation_status: { [Op.in]: ['Pending', 'Cooking'] },
          createdAt: { [Op.lt]: delayedCutoff }
        }
      }),
      Order.count({ where: { ...orderWhere, status: 'Draft' } }),
      Order.count({ where: { ...orderWhere, status: 'Confirmed' } }),
      Billing.count({ where: { ...billingWhere, status: { [Op.in]: ['pending', 'partially_paid'] } } })
    ]);

    return {
      kitchen: {
        ready,
        cooking,
        delayed,
        avgPrepTime: '08:24'
      },
      pending: {
        draftBills,
        kotPending,
        paymentPending
      }
    };
  }

  /**
   * Validate state transition
   */
  static validateTransition(currentStatus, nextStatus) {
    if (currentStatus === nextStatus) return;
    const allowed = VALID_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(nextStatus)) {
      throw new Error(`Invalid status transition from "${currentStatus}" to "${nextStatus}"`);
    }
  }

  /**
   * Create a new order
   */
  static async createOrder(orderData, transaction) {
    const { table_id, branch_id, waiter_id, type, customer_name, customer_phone, items, notes } = orderData;
    
    // Lock table if specified
    if (table_id) {
      await DiningTable.findByPk(table_id, { lock: transaction.LOCK.UPDATE, transaction });
    }

    // Generate order number (e.g. ORD-TIMESTAMP)
    const order_number = `ORD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const order = await Order.create({
      branch_id,
      table_id,
      waiter_id,
      order_number,
      status: 'Draft',
      type,
      customer_name,
      customer_phone,
      notes
    }, { transaction });

    let kotResult = null;
    if (items && items.length > 0) {
      kotResult = await this.addItemsToOrder(order.id, items, transaction);
    }

    // If there is a table associated, update the table state to Occupied
    if (table_id) {
      await DiningTable.update({ status: 'Occupied' }, { where: { id: table_id }, transaction });
    }

    const createdOrder = await this.getOrderDetails(order.id, transaction);
    return {
      order: createdOrder,
      kot: kotResult ? kotResult.kot : null
    };
  }

  /**
   * Update status of an order with state machine validation
   */
  static async updateOrderStatus(orderId, nextStatus, transaction) {
    const order = await Order.findByPk(orderId, { transaction });
    if (!order) {
      throw new Error('Order not found');
    }

    this.validateTransition(order.status, nextStatus);

    await order.update({ status: nextStatus }, { transaction });

    // Handle side effects on Table status
    if (order.table_id) {
      if (nextStatus === 'Billing') {
        await DiningTable.update({ status: 'Billing' }, { where: { id: order.table_id }, transaction });
      } else if (nextStatus === 'Closed' || nextStatus === 'Cancelled') {
        await DiningTable.update({ status: 'Available' }, { where: { id: order.table_id }, transaction });
      }
    }

    // Trigger stock deductions on KOT Fired/Confirmed
    if (nextStatus === 'Confirmed') {
      await InventoryService.deductStockForOrder(orderId, transaction);
      
      // Category-based printer routing KOT dispatch
      try {
        const orderDetails = await Order.findByPk(orderId, {
          include: [
            { model: DiningTable, as: 'table' },
            {
              model: OrderItem,
              as: 'items',
              include: [
                {
                  model: Product,
                  as: 'product',
                  include: [{ model: Category, as: 'category' }]
                }
              ]
            }
          ],
          transaction
        });

        if (orderDetails && orderDetails.items) {
          // Group items by category name
          const groups = {};
          for (const item of orderDetails.items) {
            const product = item.product;
            const categoryName = product?.category?.category_name || 'General';
            if (!groups[categoryName]) {
              groups[categoryName] = [];
            }
            groups[categoryName].push({
              product_name: product?.product_name || 'Unknown Item',
              quantity: item.quantity,
              modifiers: item.modifiers || []
            });
          }

          // Emit print events for each category group
          for (const [category, itemsGroup] of Object.entries(groups)) {
            eventBus.emit('KOT_PRINT_REQUESTED', {
              order: orderDetails,
              itemsGroup,
              category
            });
          }
        }
      } catch (printErr) {
        console.error('[KOT Print Trigger] Failed to dispatch print events:', printErr.message);
      }
    }

    // Accrue loyalty points if order is Paid
    if (nextStatus === 'Paid' && order.customer_phone) {
      const [customer] = await Customer.findOrCreate({
        where: { customer_phone: order.customer_phone },
        defaults: { customer_name: order.customer_name || 'Walk-in Customer' },
        transaction
      });
      await CustomerLedgerService.accrueLoyaltyPoints(customer.customer_phone, order.id, order.total_amount, transaction);
      eventBus.emit('ORDER_PAID', order);
    }

    // Broadcast order status change to KDS
    broadcastToKDS('ORDER_STATUS_CHANGED', {
      order_id: orderId,
      status: nextStatus,
      table_id: order.table_id
    });

    return order;
  }

  /**
   * Add items to an existing order
   */
  static async addItemsToOrder(orderId, items, transaction) {
    // 1. Lock the parent order row to protect against concurrent modifications
    const order = await Order.findByPk(orderId, {
      lock: transaction.LOCK.UPDATE,
      transaction
    });

    if (!order) {
      throw new Error('Order not found');
    }

    // 2. Validate that order is active and not already closed or paid
    if (order.status === 'Paid' || order.status === 'Closed') {
      throw new Error('Cannot add items to a paid or closed order');
    }

    // 3. Authoritative Pricing: Fetch prices from database to ignore client input
    const productIds = items.map(item => item.product_id);
    const dbProducts = await Product.findAll({
      where: { id: { [Op.in]: productIds } },
      transaction
    });

    const productMap = {};
    for (const p of dbProducts) {
      productMap[p.id] = Number(p.selling_price || 0);
    }

    // 4. Calculate next sequential KOT number safely using MAX(kot_number) + 1
    const maxKotResult = await KOT.findOne({
      where: { order_id: orderId },
      attributes: [[sequelize.fn('MAX', sequelize.col('kot_number')), 'maxKot']],
      transaction,
      raw: true
    });
    const nextKotNumber = (maxKotResult?.maxKot || 0) + 1;

    // 5. Create KOT record
    const kotId = crypto.randomUUID();
    const kot = await KOT.create({
      id: kotId,
      order_id: orderId,
      kot_number: nextKotNumber,
      status: 'Pending',
      notes: order.notes || 'Items added via Waiter Portal'
    }, { transaction });

    // 6. Map and insert OrderItems linked to the new KOT
    const orderItemsData = items.map(item => {
      const { product_id, quantity, modifiers, notes } = item;
      const unit_price = productMap[product_id] || 0;
      const total_price = unit_price * Number(quantity);
      return {
        order_id: orderId,
        product_id,
        quantity,
        unit_price,
        total_price,
        modifiers: modifiers || [],
        preparation_status: 'Pending',
        notes: notes || null,
        kot_id: kotId
      };
    });

    await OrderItem.bulkCreate(orderItemsData, { transaction });

    // 7. Recalculate totals
    await this.recalculateOrderTotals(orderId, transaction);

    const updatedOrder = await this.getOrderDetails(orderId, transaction);

    return {
      order: updatedOrder,
      kot: {
        id: kotId,
        kot_number: nextKotNumber
      }
    };
  }

  /**
   * Recalculate subtotal, tax, and totals
   */
  static async recalculateOrderTotals(orderId, transaction) {
    const orderItems = await OrderItem.findAll({
      where: {
        order_id: orderId,
        preparation_status: { [Op.ne]: 'Cancelled' }
      },
      transaction
    });
    let subtotal = 0;
    for (const item of orderItems) {
      subtotal += Number(item.total_price);
    }
    
    // For simplicity, assume 5% tax
    const tax_rate = 0.05;
    const tax_amount = subtotal * tax_rate;
    const total_amount = subtotal + tax_amount;

    await Order.update({
      subtotal_amount: subtotal,
      tax_amount,
      total_amount
    }, { where: { id: orderId }, transaction });
  }

  /**
   * Cancel an order item or reduce its quantity (partial cancellation)
   */
  static async cancelOrderItem(orderItemId, cancelData, transaction) {
    const { quantity, reason, waiter_id, manager_pin } = cancelData;
    
    // 1. Fetch item with associations
    const orderItem = await OrderItem.findByPk(orderItemId, {
      include: [
        { model: Order, as: 'order', include: [{ model: DiningTable, as: 'table' }] },
        { model: Product, as: 'product' }
      ],
      transaction
    });
    
    if (!orderItem) {
      throw new Error('Order item not found');
    }
    
    const order = orderItem.order;
    if (!order) {
      throw new Error('Order associated with item not found');
    }
    
    // 2. Validate current state
    if (orderItem.preparation_status === 'Served') {
      throw new Error('Cannot cancel an item that has already been served');
    }
    if (orderItem.preparation_status === 'Cancelled') {
      throw new Error('Item is already cancelled');
    }
    
    // 3. Check authorization rules
    let managerUser = null;
    const prepStatus = orderItem.preparation_status;
    if (prepStatus === 'Cooking' || prepStatus === 'Ready') {
      if (!manager_pin) {
        throw new Error('Manager PIN is required to cancel items in Cooking or Ready status');
      }
      
      // Find eligible managers / admins / super admins
      const managers = await User.findAll({
        include: [{
          model: Role,
          as: 'role',
          where: {
            role_name: { [Op.in]: ['super admin', 'manager', 'admin'] }
          }
        }],
        where: { is_active: true },
        transaction
      });
      
      for (const mgr of managers) {
        const matches = await bcrypt.compare(manager_pin, mgr.password).catch(() => false);
        if (matches) {
          managerUser = mgr;
          break;
        }
      }
      
      if (!managerUser) {
        throw new Error('Invalid manager PIN');
      }
    }
    
    // 4. Validate quantity to cancel
    const qtyToCancel = Number(quantity);
    if (isNaN(qtyToCancel) || qtyToCancel <= 0 || qtyToCancel > orderItem.quantity) {
      throw new Error(`Invalid cancel quantity. Must be between 1 and ${orderItem.quantity}`);
    }
    
    const previousStatus = orderItem.preparation_status;
    const originalQty = orderItem.quantity;
    
    // Determine split or full cancellation
    let cancelledItem = null;
    if (qtyToCancel < originalQty) {
      // Split item (Option A):
      // Reduce original item qty
      const remainingQty = originalQty - qtyToCancel;
      await orderItem.update({
        quantity: remainingQty,
        total_price: Number(orderItem.unit_price) * remainingQty
      }, { transaction });
      
      // Create new cancelled order item row
      cancelledItem = await OrderItem.create({
        id: crypto.randomUUID(),
        order_id: orderItem.order_id,
        product_id: orderItem.product_id,
        quantity: qtyToCancel,
        unit_price: orderItem.unit_price,
        total_price: Number(orderItem.unit_price) * qtyToCancel,
        modifiers: orderItem.modifiers || [],
        preparation_status: 'Cancelled',
        notes: orderItem.notes ? `${orderItem.notes} (Split Cancelled)` : 'Split Cancelled',
        kot_id: orderItem.kot_id
      }, { transaction });
    } else {
      // Full cancellation
      await orderItem.update({
        preparation_status: 'Cancelled'
      }, { transaction });
      cancelledItem = orderItem;
    }
    
    // 5. Create OrderItemCancellation audit record
    await OrderItemCancellation.create({
      id: crypto.randomUUID(),
      order_item_id: cancelledItem.id,
      order_id: orderItem.order_id,
      reason,
      cancelled_by: waiter_id,
      previous_status: previousStatus,
      quantity: qtyToCancel,
      manager_approved_by: managerUser ? managerUser.id : null
    }, { transaction });
    
    // 6. Centralized calculations recalculation
    await this.recalculateOrderTotals(orderItem.order_id, transaction);
    
    // Fetch waiter name
    const waiter = await User.findByPk(waiter_id, { attributes: ['id', 'username'], transaction });
    
    // 7. Write event to transactional Outbox
    const eventPayload = {
      type: 'ORDER_ITEM_CANCELLED',
      event_id: crypto.randomUUID(),
      order_id: orderItem.order_id,
      order_item_id: cancelledItem.id,
      table_id: order.table_id,
      table_number: order.table?.table_number || 'N/A',
      item: {
        name: orderItem.product?.product_name || 'Item',
        quantity: qtyToCancel
      },
      previous_status: previousStatus,
      reason,
      cancelled_by: {
        id: waiter_id,
        name: waiter?.username || 'Waiter'
      },
      cancelled_at: new Date().toISOString()
    };
    
    await OutboxEvent.create({
      id: crypto.randomUUID(),
      event_type: 'ORDER_ITEM_CANCELLED',
      payload: eventPayload,
      status: 'Pending'
    }, { transaction });
    
    return { success: true, item: cancelledItem };
  }

  /**
   * Cancel an entire order
   */
  static async cancelOrder(orderId, cancelData, transaction) {
    const { reason, waiter_id, manager_pin } = cancelData;
    
    const order = await Order.findByPk(orderId, {
      include: [
        { model: OrderItem, as: 'items', include: [{ model: Product, as: 'product' }] },
        { model: DiningTable, as: 'table' }
      ],
      transaction
    });
    
    if (!order) {
      throw new Error('Order not found');
    }
    
    if (order.status === 'Cancelled') {
      throw new Error('Order is already cancelled');
    }
    
    // Check if any items have already been Served
    const servedItems = order.items.filter(item => item.preparation_status === 'Served');
    if (servedItems.length > 0) {
      const names = servedItems.map(i => i.product?.product_name || 'Item').join(', ');
      throw new Error(`Cannot cancel order. The following items have already been served: ${names}`);
    }
    
    // Check if any items are in Cooking or Ready states which require manager PIN
    const cookingOrReadyItems = order.items.filter(item => 
      item.preparation_status === 'Cooking' || item.preparation_status === 'Ready'
    );
    
    let managerUser = null;
    if (cookingOrReadyItems.length > 0) {
      if (!manager_pin) {
        throw new Error('Manager PIN is required because some items are already Cooking or Ready');
      }
      
      const managers = await User.findAll({
        include: [{
          model: Role,
          as: 'role',
          where: {
            role_name: { [Op.in]: ['super admin', 'manager', 'admin'] }
          }
        }],
        where: { is_active: true },
        transaction
      });
      
      for (const mgr of managers) {
        const matches = await bcrypt.compare(manager_pin, mgr.password).catch(() => false);
        if (matches) {
          managerUser = mgr;
          break;
        }
      }
      
      if (!managerUser) {
        throw new Error('Invalid manager PIN');
      }
    }
    
    // Cancel each item that is not already Cancelled
    for (const item of order.items) {
      if (item.preparation_status === 'Cancelled') continue;
      
      const previousStatus = item.preparation_status;
      
      // Update item status
      await item.update({ preparation_status: 'Cancelled' }, { transaction });
      
      // Create cancellation audit record
      await OrderItemCancellation.create({
        id: crypto.randomUUID(),
        order_item_id: item.id,
        order_id: orderId,
        reason: reason || 'Entire Order Cancelled',
        cancelled_by: waiter_id,
        previous_status: previousStatus,
        quantity: item.quantity,
        manager_approved_by: managerUser ? managerUser.id : null
      }, { transaction });
    }
    
    // Update order status to Cancelled
    await order.update({ status: 'Cancelled' }, { transaction });
    
    // Recalculate totals (should set them to 0)
    await this.recalculateOrderTotals(orderId, transaction);
    
    // If associated table, set status to Available
    if (order.table_id) {
      await DiningTable.update({ status: 'Available' }, { where: { id: order.table_id }, transaction });
    }
    
    // Fetch waiter name
    const waiter = await User.findByPk(waiter_id, { attributes: ['id', 'username'], transaction });
    
    // Write Outbox event
    const eventPayload = {
      type: 'ORDER_CANCELLED',
      event_id: crypto.randomUUID(),
      order_id: orderId,
      table_id: order.table_id,
      table_number: order.table?.table_number || 'N/A',
      reason,
      cancelled_by: {
        id: waiter_id,
        name: waiter?.username || 'Waiter'
      },
      cancelled_at: new Date().toISOString()
    };
    
    await OutboxEvent.create({
      id: crypto.randomUUID(),
      event_type: 'ORDER_CANCELLED',
      payload: eventPayload,
      status: 'Pending'
    }, { transaction });
    
    return { success: true };
  }

  /**
   * Update preparation status of specific item (KDS action)
   */
  static async updateItemPreparationStatus(orderItemId, nextStatus, transaction) {
    const validItemStatuses = ['Pending', 'Cooking', 'Ready', 'Served'];
    if (!validItemStatuses.includes(nextStatus)) {
      throw new Error(`Invalid item preparation status: "${nextStatus}"`);
    }

    const orderItem = await OrderItem.findByPk(orderItemId, { transaction });
    if (!orderItem) {
      throw new Error('Order item not found');
    }

    const currentStatus = orderItem.preparation_status;
    if (currentStatus === nextStatus) return orderItem;

    await orderItem.update({ preparation_status: nextStatus }, { transaction });

    // Broadcast item preparation status update to KDS
    broadcastToKDS('ITEM_PREPARATION_STATUS_CHANGED', {
      order_item_id: orderItemId,
      order_id: orderItem.order_id,
      product_id: orderItem.product_id,
      old_status: currentStatus,
      new_status: nextStatus
    });

    return orderItem;
  }

  /**
   * Fetch order details with associated items, tables, and KOT batches
   */
  static async getOrderDetails(orderId, transaction) {
    return Order.findByPk(orderId, {
      include: [
        {
          model: OrderItem,
          as: 'items',
          include: [{ model: Product, as: 'product' }]
        },
        { model: DiningTable, as: 'table' },
        {
          model: KOT,
          as: 'kots',
          include: [{
            model: OrderItem,
            as: 'items',
            include: [{ model: Product, as: 'product' }]
          }]
        }
      ],
      transaction
    });
  }

  /**
   * Fetch all orders matching filters including KOTs
   */
  static async getOrders(filters = {}) {
    const { status, table_id, branch_id, is_active } = filters;
    const whereClause = {};

    if (status) {
      if (status.includes(',')) {
        whereClause.status = { [Op.in]: status.split(',') };
      } else {
        whereClause.status = status;
      }
    }
    if (table_id) {
      whereClause.table_id = table_id;
    }
    if (branch_id && branch_id !== 'all') {
      whereClause.branch_id = branch_id;
    }
    if (is_active !== undefined) {
      whereClause.is_active = is_active === 'true' || is_active === true;
    }

    return Order.findAll({
      where: whereClause,
      include: [
        {
          model: OrderItem,
          as: 'items',
          include: [{ model: Product, as: 'product' }]
        },
        { model: DiningTable, as: 'table' },
        {
          model: KOT,
          as: 'kots',
          include: [{
            model: OrderItem,
            as: 'items',
            include: [{ model: Product, as: 'product' }]
          }]
        }
      ],
      order: [['createdAt', 'DESC']]
    });
  }

  /**
   * Manually trigger printing of a KOT
   */
  static async printKOT(orderId) {
    const orderDetails = await Order.findByPk(orderId, {
      include: [
        { model: DiningTable, as: 'table' },
        {
          model: OrderItem,
          as: 'items',
          include: [
            {
              model: Product,
              as: 'product',
              include: [{ model: Category, as: 'category' }]
            }
          ]
        }
      ]
    });

    if (!orderDetails) {
      throw new Error('Order not found');
    }

    // Group items by category name
    const groups = {};
    for (const item of orderDetails.items) {
      if (item.preparation_status === 'Cancelled') continue;
      const product = item.product;
      const categoryName = product?.category?.category_name || 'General';
      if (!groups[categoryName]) {
        groups[categoryName] = [];
      }
      groups[categoryName].push({
        product_name: product?.product_name || 'Unknown Item',
        quantity: item.quantity,
        modifiers: item.modifiers || []
      });
    }

    // Emit print events for each category group
    for (const [category, itemsGroup] of Object.entries(groups)) {
      eventBus.emit('KOT_PRINT_REQUESTED', {
        order: orderDetails,
        itemsGroup,
        category
      });
    }

    return { success: true };
  }
}
