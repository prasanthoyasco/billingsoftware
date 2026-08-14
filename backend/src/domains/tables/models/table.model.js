import { sequelize } from '../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const DiningTable = sequelize.define("DiningTable", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  table_number: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true,
  },
  seating_capacity: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 4,
  },
  status: {
    type: DataTypes.ENUM('Available', 'Reserved', 'Occupied', 'Billing', 'Cleaning'),
    allowNull: false,
    defaultValue: 'Available',
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  }
}, {
  tableName: "dining_tables",
  timestamps: true,
});

export default DiningTable;
