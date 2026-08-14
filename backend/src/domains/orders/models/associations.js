import Order from './order.model.js';
import OrderItem from './orderitem.model.js';
import KOT from './kot.model.js';
import DiningTable from '../../tables/models/table.model.js';
import Product from '../../product/models/product.model.js';
import User from '../../user/models/user.model.js';
import DomainEvent from './domain_event.model.js';
import Category from '../../product/models/category.model.js';
import OrderItemCancellation from './cancellation.model.js';

// Table and Order
DiningTable.hasMany(Order, { foreignKey: 'table_id', as: 'orders' });
Order.belongsTo(DiningTable, { foreignKey: 'table_id', as: 'table' });

// Order and KOT
Order.hasMany(KOT, { foreignKey: 'order_id', as: 'kots' });
KOT.belongsTo(Order, { foreignKey: 'order_id', as: 'order' });

// Order and OrderItem
Order.hasMany(OrderItem, { foreignKey: 'order_id', as: 'items' });
OrderItem.belongsTo(Order, { foreignKey: 'order_id', as: 'order' });

// KOT and OrderItem
KOT.hasMany(OrderItem, { foreignKey: 'kot_id', as: 'items' });
OrderItem.belongsTo(KOT, { foreignKey: 'kot_id', as: 'kot' });

// OrderItem and Product
Product.hasMany(OrderItem, { foreignKey: 'product_id' });
OrderItem.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

// Order and Waiter (User)
User.hasMany(Order, { foreignKey: 'waiter_id', as: 'waiterOrders' });
Order.belongsTo(User, { foreignKey: 'waiter_id', as: 'waiter' });

// Product and Category (needed for routing KOTs by category)
Product.belongsTo(Category, { foreignKey: 'category_id', as: 'category' });
Category.hasMany(Product, { foreignKey: 'category_id', as: 'products' });

// Order/OrderItem and Cancellation Audit
OrderItem.hasMany(OrderItemCancellation, { foreignKey: 'order_item_id', as: 'cancellations' });
OrderItemCancellation.belongsTo(OrderItem, { foreignKey: 'order_item_id', as: 'orderItem' });
Order.hasMany(OrderItemCancellation, { foreignKey: 'order_id', as: 'cancellations' });
OrderItemCancellation.belongsTo(Order, { foreignKey: 'order_id', as: 'order' });
