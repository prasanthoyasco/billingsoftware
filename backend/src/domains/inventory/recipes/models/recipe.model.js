import { sequelize } from '../../../../shared/db/index.js';
import { DataTypes } from 'sequelize';

const ProductRecipe = sequelize.define("ProductRecipe", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  recipe_version_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  ingredient_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  quantity_required: {
    type: DataTypes.DECIMAL(15, 3),
    allowNull: false,
    defaultValue: 0.000,
  }
}, {
  tableName: "product_recipes",
  timestamps: true,
});

export default ProductRecipe;
