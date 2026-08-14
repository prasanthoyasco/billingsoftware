import { sequelize } from '../db/index.js';
import { DataTypes } from 'sequelize';

const OutboxEvent = sequelize.define("OutboxEvent", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  event_type: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  payload: {
    type: DataTypes.JSON,
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('Pending', 'Processed', 'Failed'),
    allowNull: false,
    defaultValue: 'Pending',
  },
  retry_count: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  error_message: {
    type: DataTypes.TEXT,
    allowNull: true,
  }
}, {
  tableName: "outbox_events",
  timestamps: true,
});

export default OutboxEvent;
