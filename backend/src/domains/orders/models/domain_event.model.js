import { sequelize } from '../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const DomainEvent = sequelize.define("DomainEvent", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  event_type: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  aggregate_id: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  payload: {
    type: DataTypes.JSON,
    allowNull: false,
  }
}, {
  tableName: "domain_events",
  timestamps: true,
  updatedAt: false, // Immutable event log only needs createdAt
});

export default DomainEvent;
