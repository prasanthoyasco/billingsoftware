import DiningTable from '../models/table.model.js';

const tableController = {
  // Get all dining tables
  async getAll(req, res) {
    try {
      const tables = await DiningTable.findAll({
        where: { is_active: true },
        order: [['table_number', 'ASC']]
      });
      return res.status(200).json(tables);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  },

  // Create a new dining table
  async create(req, res) {
    try {
      const { table_number, seating_capacity } = req.body;
      if (!table_number) {
        return res.status(400).json({ error: 'Table number is required' });
      }

      const existing = await DiningTable.findOne({ where: { table_number } });
      if (existing) {
        return res.status(400).json({ error: 'Table number already exists' });
      }

      const table = await DiningTable.create({
        table_number,
        seating_capacity: seating_capacity || 4,
        status: 'Available'
      });
      return res.status(201).json(table);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  },

  // Update dining table status manually
  async updateStatus(req, res) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const validStatuses = ['Available', 'Reserved', 'Occupied', 'Billing', 'Cleaning'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
      }

      const table = await DiningTable.findByPk(id);
      if (!table) {
        return res.status(404).json({ error: 'Table not found' });
      }

      await table.update({ status });
      return res.status(200).json(table);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
};

export default tableController;
