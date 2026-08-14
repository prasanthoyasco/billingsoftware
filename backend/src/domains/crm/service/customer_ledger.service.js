import Customer from '../../billing/models/customer.model.js';
import PointsTransaction from '../../billing/models/pointstransaction.model.js';
import CustomerPoints from '../../billing/models/customerpoints.model.js';

export class CustomerLedgerService {
  /**
   * Award loyalty points upon paid bill
   */
  static async accrueLoyaltyPoints(customerPhone, orderId, billAmount, transaction) {
    const points = Math.floor(Number(billAmount) / 100);
    if (points <= 0) return null;

    // Check if customer exists
    const customer = await Customer.findOne({
      where: { customer_phone: customerPhone },
      lock: transaction.LOCK.UPDATE,
      transaction
    });

    if (!customer) {
      throw new Error('Customer account not found.');
    }

    // Record entry in points_transactions ledger
    const log = await PointsTransaction.create({
      customer_phone: customerPhone,
      points: points,
      transaction_type: 'earned',
      related_billing: orderId
    }, { transaction });

    // Update CustomerPoints record
    const [pointsRecord] = await CustomerPoints.findOrCreate({
      where: { customer_phone: customerPhone },
      defaults: { total_points: 0, points_earned: 0, points_redeemed: 0 },
      lock: transaction.LOCK.UPDATE,
      transaction
    });

    await pointsRecord.update({
      total_points: Number(pointsRecord.total_points) + points,
      points_earned: Number(pointsRecord.points_earned) + points
    }, { transaction });

    return log;
  }

  /**
   * Merge duplicate customer profiles (using their telephone numbers)
   */
  static async mergeCustomers(sourcePhone, targetPhone, transaction) {
    const source = await Customer.findOne({
      where: { customer_phone: sourcePhone },
      lock: transaction.LOCK.UPDATE,
      transaction
    });
    const target = await Customer.findOne({
      where: { customer_phone: targetPhone },
      lock: transaction.LOCK.UPDATE,
      transaction
    });

    if (!source || !target) {
      throw new Error('Source or target customer not found.');
    }

    // 1. Move all loyalty logs from source to target
    await PointsTransaction.update(
      { customer_phone: targetPhone },
      { where: { customer_phone: sourcePhone }, transaction }
    );

    // 2. Compute net total points for target customer from ledger
    const ledgerSum = await PointsTransaction.sum('points', {
      where: { customer_phone: targetPhone, transaction_type: 'earned' },
      transaction
    }) || 0;
    
    const redeemedSum = await PointsTransaction.sum('points', {
      where: { customer_phone: targetPhone, transaction_type: 'redeemed' },
      transaction
    }) || 0;

    const netPoints = ledgerSum - redeemedSum;

    const [pointsRecord] = await CustomerPoints.findOrCreate({
      where: { customer_phone: targetPhone },
      defaults: { total_points: 0, points_earned: 0, points_redeemed: 0 },
      lock: transaction.LOCK.UPDATE,
      transaction
    });

    await pointsRecord.update({
      total_points: netPoints,
      points_earned: ledgerSum,
      points_redeemed: redeemedSum
    }, { transaction });

    // 3. Mark source as inactive
    await source.update({ is_active: false }, { transaction });
    // Also reset duplicate points record
    await CustomerPoints.destroy({ where: { customer_phone: sourcePhone }, transaction });

    return { success: true, target_points: netPoints };
  }
}
