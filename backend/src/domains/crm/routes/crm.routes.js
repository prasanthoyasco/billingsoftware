import express from 'express';
import crmController from '../controller/crm.controller.js';
import { verifyToken } from '../../../shared/middleware/auth.js';

const router = express.Router();

router.get('/crm/customers/:phone', verifyToken, crmController.getByPhone);
router.post('/crm/customers/merge', verifyToken, crmController.merge);
router.get('/crm/loyalty/history', verifyToken, crmController.getLoyaltyHistory);

export default router;
