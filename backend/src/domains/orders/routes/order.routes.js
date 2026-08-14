import express from 'express';
import orderController from '../controller/order.controller.js';
import { verifyToken } from '../../../shared/middleware/auth.js';

const router = express.Router();

router.post('/orders', verifyToken, orderController.create);
router.get('/orders', verifyToken, orderController.getAll);
router.get('/orders/operations-summary', verifyToken, orderController.getOperationsSummary);
router.get('/orders/:id', verifyToken, orderController.getById);
router.put('/orders/:id/status', verifyToken, orderController.updateStatus);
router.post('/orders/:id/items', verifyToken, orderController.addItems);
router.put('/orders/items/:itemId/preparation', verifyToken, orderController.updateItemPreparationStatus);
router.post('/orders/items/:itemId/cancel', verifyToken, orderController.cancelItem);
router.post('/orders/:id/cancel', verifyToken, orderController.cancelOrder);
router.post('/orders/:id/print', verifyToken, orderController.printKOT);

export default router;
