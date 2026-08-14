import { InventoryService } from '../service/inventory.service.js';
import Ingredient from '../models/ingredient.model.js';
import InventoryTransaction from '../models/inventory_transaction.model.js';
import { sequelize } from '../../../../shared/db/index.js';

const inventoryController = {
  // List all ingredients
  async listIngredients(req, res) {
    try {
      const ingredients = await Ingredient.findAll();
      return res.status(200).json(ingredients);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  },

  // Record manual adjustment / purchase / wastage
  async recordAdjustment(req, res) {
    const transaction = await sequelize.transaction();
    try {
      const { ingredient_id, quantity, movement_type, description } = req.body;
      if (!ingredient_id || quantity === undefined || !movement_type) {
        return res.status(400).json({ error: 'ingredient_id, quantity, and movement_type are required' });
      }

      if (movement_type === 'WASTAGE') {
        const log = await InventoryService.recordWastage(ingredient_id, quantity, description || 'Wastage logged', transaction);
        await transaction.commit();
        return res.status(201).json(log);
      }

      // Handle general PURCHASE or ADJUSTMENT
      const ingredient = await Ingredient.findByPk(ingredient_id, {
        lock: transaction.LOCK.UPDATE,
        transaction
      });
      if (!ingredient) {
        return res.status(404).json({ error: 'Ingredient not found' });
      }

      const multiplier = (movement_type === 'SALE' || movement_type === 'WASTAGE') ? -1 : 1;
      const amount = Number(quantity) * multiplier;
      const nextQty = Number(ingredient.stock_quantity) + amount;
      
      await ingredient.update({ stock_quantity: nextQty }, { transaction });

      const log = await InventoryTransaction.create({
        ingredient_id,
        quantity: amount,
        movement_type
      }, { transaction });

      await transaction.commit();
      return res.status(201).json(log);
    } catch (err) {
      await transaction.rollback();
      return res.status(400).json({ error: err.message });
    }
  },

  // List stock ledger transactions
  async listTransactions(req, res) {
    try {
      const logs = await InventoryTransaction.findAll({
        order: [['createdAt', 'DESC']],
        limit: 100
      });
      return res.status(200).json(logs);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  }
};

export default inventoryController;
