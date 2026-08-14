import { sequelize } from '../../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const RecipeVersion = sequelize.define("RecipeVersion", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  product_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  version: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1,
  },
  effective_from: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  effective_to: {
    type: DataTypes.DATE,
    allowNull: true,
  }
}, {
  tableName: "recipe_versions",
  timestamps: true,
});

export default RecipeVersion;
