import Ingredient from './ingredient.model.js';
import RecipeVersion from './recipe_version.model.js';
import ProductRecipe from './recipe.model.js';
import InventoryTransaction from './inventory_transaction.model.js';
import Product from '../../../product/models/product.model.js';

// Product and Recipe Versions
Product.hasMany(RecipeVersion, { foreignKey: 'product_id', as: 'recipeVersions' });
RecipeVersion.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

// Recipe Version and Ingredients Mapper
RecipeVersion.hasMany(ProductRecipe, { foreignKey: 'recipe_version_id', as: 'recipes' });
ProductRecipe.belongsTo(RecipeVersion, { foreignKey: 'recipe_version_id', as: 'recipeVersion' });

Ingredient.hasMany(ProductRecipe, { foreignKey: 'ingredient_id', as: 'recipes' });
ProductRecipe.belongsTo(Ingredient, { foreignKey: 'ingredient_id', as: 'ingredient' });

// Ingredient and Inventory Movements Log Ledger
Ingredient.hasMany(InventoryTransaction, { foreignKey: 'ingredient_id', as: 'transactions' });
InventoryTransaction.belongsTo(Ingredient, { foreignKey: 'ingredient_id', as: 'ingredient' });

export { Ingredient, RecipeVersion, ProductRecipe, InventoryTransaction };
