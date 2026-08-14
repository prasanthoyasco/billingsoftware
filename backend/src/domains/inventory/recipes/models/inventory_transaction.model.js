import { sequelize } from '../../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const InventoryTransaction = sequelize.define("InventoryTransaction", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  ingredient_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  quantity: {
    type: DataTypes.DECIMAL(15, 3),
    allowNull: false,
  },
  movement_type: {
    type: DataTypes.ENUM('SALE', 'PURCHASE', 'WASTAGE', 'ADJUSTMENT', 'RETURN', 'TRANSFER'),
    allowNull: false,
  },
  reference_id: {
    type: DataTypes.UUID,
    allowNull: true,
  }
}, {
  tableName: "inventory_transactions",
  timestamps: true,
});

export default InventoryTransaction;
