import { sequelize } from '../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const ShiftExpense = sequelize.define("ShiftExpense", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  shift_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  description: {
    type: DataTypes.STRING(255),
    allowNull: false,
  }
}, {
  tableName: "shift_expenses",
  timestamps: true,
});

export default ShiftExpense;
