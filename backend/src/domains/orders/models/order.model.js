import { sequelize } from '../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const Order = sequelize.define("Order", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  branch_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  table_id: {
    type: DataTypes.UUID,
    allowNull: true, // Null for takeaway/delivery
  },
  waiter_id: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  order_number: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
  },
  status: {
    type: DataTypes.ENUM('Draft', 'Confirmed', 'Preparing', 'Ready', 'Served', 'Billing', 'Paid', 'Closed'),
    allowNull: false,
    defaultValue: 'Draft',
  },
  type: {
    type: DataTypes.ENUM('DineIn', 'Takeaway', 'Delivery'),
    allowNull: false,
    defaultValue: 'DineIn',
  },
  customer_name: { type: DataTypes.STRING(100), allowNull: true },
  customer_phone: { type: DataTypes.STRING(15), allowNull: true },
  subtotal_amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0.0 },
  discount_amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0.0 },
  tax_amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0.0 },
  total_amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0.0 },
  notes: { type: DataTypes.TEXT, allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
}, {
  tableName: "orders",
  timestamps: true,
});

export default Order;
