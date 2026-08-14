import EmployeeShift from '../models/shift.model.js';
import ShiftExpense from '../models/shiftexpense.model.js';
import Billing from '../../billing/models/billing.models.js';
import { Op } from 'sequelize';

export class ShiftService {
  /**
   * Open a shift with starting cash float
   */
  static async openShift(employeeId, openingFloat) {
    const existing = await EmployeeShift.findOne({
      where: { employee_id: employeeId, status: 'Open' }
    });
    if (existing) {
      throw new Error('You already have an open shift. Close it first before opening a new one.');
    }

    return EmployeeShift.create({
      employee_id: employeeId,
      opening_float: openingFloat,
      status: 'Open'
    });
  }

  /**
   * Log an expense during the shift
   */
  static async addExpense(shiftId, amount, description) {
    const shift = await EmployeeShift.findByPk(shiftId);
    if (!shift || shift.status === 'Closed') {
      throw new Error('Active shift not found or already closed.');
    }

    return ShiftExpense.create({
      shift_id: shiftId,
      amount,
      description
    });
  }

  /**
   * Get active shift details including expected cash calculations
   */
  static async getShiftDetails(shiftId) {
    const shift = await EmployeeShift.findByPk(shiftId, {
      include: [{ model: ShiftExpense, as: 'expenses' }]
    });
    if (!shift) {
      throw new Error('Shift not found.');
    }

    const endTime = shift.end_time || new Date();
    // Sum cash transactions completed by this cashier during the active shift window
    const bills = await Billing.findAll({
      where: {
        createdAt: {
          [Op.between]: [shift.start_time, endTime]
        },
        payment_method: 'cash',
        status: 'paid'
      }
    });

    const cashSales = bills.reduce((sum, b) => sum + Number(b.total_amount), 0);
    const totalExpenses = (shift.expenses || []).reduce((sum, e) => sum + Number(e.amount), 0);
    
    // Expected = opening float + sales - expenses
    const expectedCash = Number(shift.opening_float) + cashSales - totalExpenses;

    return {
      shift,
      summary: {
        opening_float: Number(shift.opening_float),
        cash_sales: cashSales,
        total_expenses: totalExpenses,
        expected_cash: expectedCash
      }
    };
  }

  /**
   * Close a shift with actual drawer counts
   */
  static async closeShift(shiftId, closingCashActual) {
    const shift = await EmployeeShift.findByPk(shiftId);
    if (!shift) {
      throw new Error('Shift not found.');
    }
    if (shift.status === 'Closed') {
      throw new Error('Shift is already closed.');
    }

    const details = await this.getShiftDetails(shiftId);
    const expectedCash = details.summary.expected_cash;

    await shift.update({
      closing_cash_actual: closingCashActual,
      closing_cash_expected: expectedCash,
      end_time: new Date(),
      status: 'Closed'
    });

    return shift;
  }
}
