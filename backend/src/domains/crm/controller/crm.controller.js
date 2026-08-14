import Customer from '../../billing/models/customer.model.js';
import PointsTransaction from '../../billing/models/pointstransaction.model.js';
import CustomerPoints from '../../billing/models/customerpoints.model.js';
import { CustomerLedgerService } from '../service/customer_ledger.service.js';
import { sequelize } from '../../../shared/db/index.js';

const crmController = {
  // Query customer details by phone
  async getByPhone(req, res) {
    try {
      const { phone } = req.params;
      const customer = await Customer.findOne({
        where: { customer_phone: phone, is_active: true }
      });

      if (!customer) {
        return res.status(404).json({ error: 'Customer profile not found' });
      }

      const points = await CustomerPoints.findOne({
        where: { customer_phone: phone }
      });

      return res.status(200).json({
        ...customer.toJSON(),
        points: points ? points.toJSON() : { total_points: 0 }
      });
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  },

  // Merge duplicate profiles
  async merge(req, res) {
    const transaction = await sequelize.transaction();
    try {
      const { sourcePhone, targetPhone } = req.body;
      if (!sourcePhone || !targetPhone) {
        return res.status(400).json({ error: 'sourcePhone and targetPhone are required' });
      }

      const result = await CustomerLedgerService.mergeCustomers(sourcePhone, targetPhone, transaction);
      await transaction.commit();
      return res.status(200).json(result);
    } catch (err) {
      await transaction.rollback();
      return res.status(400).json({ error: err.message });
    }
  },

  // Loyalty transaction logs list
  async getLoyaltyHistory(req, res) {
    try {
      const { phone } = req.query;
      const query = phone ? { where: { customer_phone: phone } } : {};
      
      const logs = await PointsTransaction.findAll({
        ...query,
        order: [['createdAt', 'DESC']],
        limit: 100
      });

      return res.status(200).json(logs);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  }
};

export default crmController;
