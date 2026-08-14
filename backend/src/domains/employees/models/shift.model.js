import { sequelize } from '../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const EmployeeShift = sequelize.define("EmployeeShift", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  employee_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  start_time: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  end_time: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  opening_float: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0.00,
  },
  closing_cash_actual: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: true,
  },
  closing_cash_expected: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('Open', 'Closed'),
    allowNull: false,
    defaultValue: 'Open',
  }
}, {
  tableName: "employee_shifts",
  timestamps: true,
});

export default EmployeeShift;
