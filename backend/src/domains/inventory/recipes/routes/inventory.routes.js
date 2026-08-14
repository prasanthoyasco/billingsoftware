import express from 'express';
import inventoryController from '../controller/inventory.controller.js';
import { verifyToken } from '../../../../shared/middleware/auth.js';

const router = express.Router();

router.get('/inventory/ingredients', verifyToken, inventoryController.listIngredients);
router.post('/inventory/adjustment', verifyToken, inventoryController.recordAdjustment);
router.get('/inventory/transactions', verifyToken, inventoryController.listTransactions);

export default router;
