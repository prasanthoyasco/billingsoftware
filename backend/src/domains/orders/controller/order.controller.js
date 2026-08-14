import { OrderService } from '../service/order.service.js';
import { sequelize } from '../../../shared/db/index.js';
import { 
  acquireIdempotencyLock, 
  releaseIdempotencyLock, 
  completeIdempotency 
} from '../../../shared/utils/idempotency.js';
import { broadcastToKDS } from '../../../shared/socket/kds_ws.js';
import crypto from 'crypto';

const orderController = {
  // Live POS operations summary
  async getOperationsSummary(req, res) {
    try {
      const branchId = req.query.branch_id || req.user?.branch_id || req.branch?.id || null;
      const summary = await OrderService.getOperationsSummary(branchId);
      return res.status(200).json({ data: summary });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  },

  // Create order
  async create(req, res) {
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) {
      return res.status(400).json({ error: 'Idempotency-Key is required' });
    }

    const ownerToken = crypto.randomUUID();
    const userId = req.user?.id || 'anonymous';

    try {
      const lockResult = await acquireIdempotencyLock(userId, idempotencyKey, ownerToken);
      if (lockResult.status === 'processing') {
        return res.status(409).json({ error: 'Another request is already being processed with this key' });
      }
      if (lockResult.status === 'completed') {
        return res.status(200).json(lockResult.data.response);
      }
    } catch (idempErr) {
      return res.status(400).json({ error: idempErr.message });
    }

    const transaction = await sequelize.transaction();
    try {
      const orderData = req.body;
      
      // If branch_id is not provided, try to extract it from user or token
      if (!orderData.branch_id && req.branch) {
        orderData.branch_id = req.branch.id;
      } else if (!orderData.branch_id && req.user && req.user.branch_id) {
        orderData.branch_id = req.user.branch_id;
      }
      
      // Fallback fallback branch check
      if (!orderData.branch_id) {
        // Find first branch if not specified
        const [branches] = await sequelize.query('SELECT id FROM branches LIMIT 1');
        if (branches.length > 0) {
          orderData.branch_id = branches[0].id;
        } else {
          throw new Error('Branch ID is required but no branch is registered.');
        }
      }

      if (req.user) {
        orderData.waiter_id = req.user.id;
      }

      const result = await OrderService.createOrder(orderData, transaction);
      await transaction.commit();

      // Write complete state to Redis immediately
      const cachedResponse = result.order;
      await completeIdempotency(userId, idempotencyKey, ownerToken, { response: cachedResponse });

      // Trigger side-effects post-commit
      try {
        broadcastToKDS('ORDER_CREATED', result.order);
      } catch (broadcastErr) {
        console.error('[KDS Broadcast] Failed:', broadcastErr.message);
      }

      return res.status(201).json(result.order);
    } catch (err) {
      await transaction.rollback();
      await releaseIdempotencyLock(userId, idempotencyKey, ownerToken);
      return res.status(400).json({ error: err.message });
    }
  },

  // Get order by ID
  async getById(req, res) {
    try {
      const { id } = req.params;
      const order = await OrderService.getOrderDetails(id);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      return res.status(200).json(order);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  },

  // Update order status with transition validation
  async updateStatus(req, res) {
    const transaction = await sequelize.transaction();
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!status) {
        return res.status(400).json({ error: 'Status is required' });
      }

      await OrderService.updateOrderStatus(id, status, transaction);
      await transaction.commit();

      const updatedOrder = await OrderService.getOrderDetails(id);
      return res.status(200).json(updatedOrder);
    } catch (err) {
      await transaction.rollback();
      return res.status(400).json({ error: err.message });
    }
  },

  // Add items to an order
  async addItems(req, res) {
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) {
      return res.status(400).json({ error: 'Idempotency-Key is required' });
    }

    const ownerToken = crypto.randomUUID();
    const userId = req.user?.id || 'anonymous';

    try {
      const lockResult = await acquireIdempotencyLock(userId, idempotencyKey, ownerToken);
      if (lockResult.status === 'processing') {
        return res.status(409).json({ error: 'Another request is already being processed with this key' });
      }
      if (lockResult.status === 'completed') {
        return res.status(200).json(lockResult.data.response);
      }
    } catch (idempErr) {
      return res.status(400).json({ error: idempErr.message });
    }

    const transaction = await sequelize.transaction();
    try {
      const { id } = req.params;
      const { items } = req.body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        throw new Error('Items list is required');
      }

      const result = await OrderService.addItemsToOrder(id, items, transaction);
      await transaction.commit();

      // Write complete state to Redis immediately
      const cachedResponse = result.order;
      await completeIdempotency(userId, idempotencyKey, ownerToken, { response: cachedResponse });

      // Trigger side-effects post-commit
      try {
        broadcastToKDS('ORDER_ITEMS_ADDED', result.order);
      } catch (broadcastErr) {
        console.error('[KDS Broadcast] Failed:', broadcastErr.message);
      }

      return res.status(200).json(result.order);
    } catch (err) {
      await transaction.rollback();
      await releaseIdempotencyLock(userId, idempotencyKey, ownerToken);
      return res.status(400).json({ error: err.message });
    }
  },

  // Update preparation status of specific order item (KDS)
  async updateItemPreparationStatus(req, res) {
    const transaction = await sequelize.transaction();
    try {
      const { itemId } = req.params;
      const { status } = req.body;

      if (!status) {
        return res.status(400).json({ error: 'Status is required' });
      }

      const item = await OrderService.updateItemPreparationStatus(itemId, status, transaction);
      await transaction.commit();
      return res.status(200).json(item);
    } catch (err) {
      await transaction.rollback();
      return res.status(400).json({ error: err.message });
    }
  },

  // Cancel specific item in an order
  async cancelItem(req, res) {
    const transaction = await sequelize.transaction();
    try {
      const { itemId } = req.params;
      const { quantity, reason, manager_pin } = req.body;
      const waiter_id = req.user?.id;

      if (!waiter_id) {
        return res.status(401).json({ error: 'User not authenticated' });
      }
      if (!reason) {
        return res.status(400).json({ error: 'Cancellation reason is required' });
      }
      if (!quantity || isNaN(quantity) || quantity <= 0) {
        return res.status(400).json({ error: 'Valid cancellation quantity is required' });
      }

      const result = await OrderService.cancelOrderItem(itemId, {
        quantity,
        reason,
        waiter_id,
        manager_pin
      }, transaction);

      await transaction.commit();
      return res.status(200).json(result);
    } catch (err) {
      await transaction.rollback();
      return res.status(400).json({ error: err.message });
    }
  },

  // Cancel entire order
  async cancelOrder(req, res) {
    const transaction = await sequelize.transaction();
    try {
      const { id } = req.params;
      const { reason, manager_pin } = req.body;
      const waiter_id = req.user?.id;

      if (!waiter_id) {
        return res.status(401).json({ error: 'User not authenticated' });
      }
      if (!reason) {
        return res.status(400).json({ error: 'Cancellation reason is required' });
      }

      const result = await OrderService.cancelOrder(id, {
        reason,
        waiter_id,
        manager_pin
      }, transaction);

      await transaction.commit();
      return res.status(200).json(result);
    } catch (err) {
      await transaction.rollback();
      return res.status(400).json({ error: err.message });
    }
  },

  // Trigger KOT print
  async printKOT(req, res) {
    try {
      const { id } = req.params;
      const result = await OrderService.printKOT(id);
      return res.status(200).json(result);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  },

  // Get all orders with filters
  async getAll(req, res) {
    try {
      const filters = {
        status: req.query.status,
        table_id: req.query.table_id,
        branch_id: req.query.branch_id || req.user?.branch_id || req.branch?.id || null,
        is_active: req.query.is_active
      };
      const orders = await OrderService.getOrders(filters);
      return res.status(200).json({ data: orders });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
};

export default orderController;
