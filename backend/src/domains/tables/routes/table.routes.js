import express from 'express';
import tableController from '../controller/table.controller.js';
import { verifyToken } from '../../../shared/middleware/auth.js';

const router = express.Router();

router.get('/tables', verifyToken, tableController.getAll);
router.post('/tables', verifyToken, tableController.create);
router.put('/tables/:id/status', verifyToken, tableController.updateStatus);

export default router;
