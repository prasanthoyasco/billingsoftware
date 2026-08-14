import { sequelize } from '../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const OrderItemCancellation = sequelize.define("OrderItemCancellation", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  order_item_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  order_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  reason: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  cancelled_by: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  previous_status: {
    type: DataTypes.ENUM('Pending', 'Cooking', 'Ready'),
    allowNull: false,
  },
  quantity: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  manager_approved_by: {
    type: DataTypes.UUID,
    allowNull: true,
  }
}, {
  tableName: "order_item_cancellations",
  timestamps: true,
  createdAt: 'cancelled_at',
  updatedAt: false,
});

export default OrderItemCancellation;
