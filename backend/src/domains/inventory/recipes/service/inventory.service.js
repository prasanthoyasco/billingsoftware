import Ingredient from '../models/ingredient.model.js';
import RecipeVersion from '../models/recipe_version.model.js';
import ProductRecipe from '../models/recipe.model.js';
import InventoryTransaction from '../models/inventory_transaction.model.js';
import OrderItem from '../../../orders/models/orderitem.model.js';
import { broadcastToKDS } from '../../../../shared/socket/kds_ws.js';
import { Op } from 'sequelize';

export class InventoryService {
  /**
   * Deduct raw ingredients stock based on active order items (KOT Fired / Confirmed)
   */
  static async deductStockForOrder(orderId, transaction) {
    const orderItems = await OrderItem.findAll({
      where: { order_id: orderId },
      transaction
    });

    if (!orderItems || orderItems.length === 0) return;

    for (const item of orderItems) {
      const now = new Date();
      // Resolve active version of recipe
      const activeVersion = await RecipeVersion.findOne({
        where: {
          product_id: item.product_id,
          effective_from: { [Op.lte]: now },
          [Op.or]: [
            { effective_to: null },
            { effective_to: { [Op.gt]: now } }
          ]
        },
        transaction
      });

      if (!activeVersion) continue;

      const mappings = await ProductRecipe.findAll({
        where: { recipe_version_id: activeVersion.id },
        transaction
      });

      for (const map of mappings) {
        // Pessimistic row-level locking to avoid race-condition overrides
        const ingredient = await Ingredient.findByPk(map.ingredient_id, {
          lock: transaction.LOCK.UPDATE,
          transaction
        });

        if (!ingredient) continue;

        const qtyConsumed = Number(map.quantity_required) * Number(item.quantity);
        const nextQty = Number(ingredient.stock_quantity) - qtyConsumed;
        
        await ingredient.update({ stock_quantity: nextQty }, { transaction });

        // Record sale deduction inside inventory transactions ledger
        await InventoryTransaction.create({
          ingredient_id: ingredient.id,
          quantity: -qtyConsumed,
          movement_type: 'SALE',
          reference_id: item.id
        }, { transaction });

        // Trigger low stock warning triggers
        if (nextQty <= Number(ingredient.low_stock_threshold)) {
          broadcastToKDS('LOW_STOCK_ALERT', {
            ingredient_id: ingredient.id,
            name: ingredient.name,
            current_stock: nextQty,
            threshold: ingredient.low_stock_threshold,
            unit: ingredient.base_unit
          });
        }
      }
    }
  }

  /**
   * Log raw material spoilage / wastage manually
   */
  static async recordWastage(ingredientId, quantity, description, transaction) {
    const ingredient = await Ingredient.findByPk(ingredientId, {
      lock: transaction.LOCK.UPDATE,
      transaction
    });
    if (!ingredient) {
      throw new Error('Ingredient not found');
    }

    const nextQty = Number(ingredient.stock_quantity) - Number(quantity);
    await ingredient.update({ stock_quantity: nextQty }, { transaction });

    const ledger = await InventoryTransaction.create({
      ingredient_id: ingredientId,
      quantity: -Number(quantity),
      movement_type: 'WASTAGE'
    }, { transaction });

    if (nextQty <= Number(ingredient.low_stock_threshold)) {
      broadcastToKDS('LOW_STOCK_ALERT', {
        ingredient_id: ingredient.id,
        name: ingredient.name,
        current_stock: nextQty,
        threshold: ingredient.low_stock_threshold,
        unit: ingredient.base_unit
      });
    }

    return ledger;
  }
}
