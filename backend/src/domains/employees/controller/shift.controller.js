import { ShiftService } from '../service/shift.service.js';

const shiftController = {
  // Open Shift
  async open(req, res) {
    try {
      const { opening_float } = req.body;
      const employeeId = req.user.id; // From verifyToken middleware
      if (opening_float === undefined || opening_float === null) {
        return res.status(400).json({ error: 'Opening float is required' });
      }

      const shift = await ShiftService.openShift(employeeId, opening_float);
      return res.status(201).json(shift);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  },

  // Log shift expense
  async addExpense(req, res) {
    try {
      const { id } = req.params; // shift_id
      const { amount, description } = req.body;
      if (!amount || !description) {
        return res.status(400).json({ error: 'Amount and description are required' });
      }

      const expense = await ShiftService.addExpense(id, amount, description);
      return res.status(201).json(expense);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  },

  // Get active shift status / summary details
  async getDetails(req, res) {
    try {
      const { id } = req.params;
      const details = await ShiftService.getShiftDetails(id);
      return res.status(200).json(details);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  },

  // Close shift
  async close(req, res) {
    try {
      const { id } = req.params;
      const { closing_cash_actual } = req.body;
      if (closing_cash_actual === undefined || closing_cash_actual === null) {
        return res.status(400).json({ error: 'Actual closing drawer count is required' });
      }

      const shift = await ShiftService.closeShift(id, closing_cash_actual);
      return res.status(200).json(shift);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  }
};

export default shiftController;
