import { sequelize } from '../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const OrderItem = sequelize.define("OrderItem", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  order_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  product_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  quantity: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1,
  },
  unit_price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  total_price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  modifiers: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: 'e.g., ["Medium Spicy", "No Sugar"]'
  },
  preparation_status: {
    type: DataTypes.ENUM('Pending', 'Cooking', 'Ready', 'Served', 'Cancelled'),
    allowNull: false,
    defaultValue: 'Pending',
  },
  notes: { type: DataTypes.STRING(255), allowNull: true },
  kot_id: {
    type: DataTypes.UUID,
    allowNull: true,
  },
}, {
  tableName: "order_items",
  timestamps: true,
});

export default OrderItem;
