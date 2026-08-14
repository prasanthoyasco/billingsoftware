import express from 'express';
import shiftController from '../controller/shift.controller.js';
import { verifyToken } from '../../../shared/middleware/auth.js';

const router = express.Router();

router.post('/shifts/open', verifyToken, shiftController.open);
router.post('/shifts/:id/expenses', verifyToken, shiftController.addExpense);
router.get('/shifts/:id', verifyToken, shiftController.getDetails);
router.post('/shifts/:id/close', verifyToken, shiftController.close);

export default router;
