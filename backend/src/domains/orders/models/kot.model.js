import { sequelize } from '../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const KOT = sequelize.define("KOT", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  order_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  kot_number: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('Pending', 'Cooking', 'Ready', 'Served'),
    allowNull: false,
    defaultValue: 'Pending',
  }
}, {
  tableName: "kots",
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['order_id', 'kot_number'],
      name: 'kots_order_id_kot_number_unique'
    }
  ]
});

export default KOT;
