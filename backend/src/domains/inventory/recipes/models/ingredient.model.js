import { sequelize } from '../../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const Ingredient = sequelize.define("Ingredient", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true,
  },
  stock_quantity: {
    type: DataTypes.DECIMAL(15, 3),
    allowNull: false,
    defaultValue: 0.000,
  },
  base_unit: {
    type: DataTypes.STRING(15),
    allowNull: false, // e.g., 'grams', 'ml', 'pcs'
  },
  low_stock_threshold: {
    type: DataTypes.DECIMAL(15, 3),
    allowNull: false,
    defaultValue: 1000.000,
  }
}, {
  tableName: "ingredients",
  timestamps: true,
});

export default Ingredient;
