import { sequelize } from '../src/shared/db/index.js';
import { DataTypes } from 'sequelize';
import crypto from 'crypto';

async function migrate() {
  const queryInterface = sequelize.getQueryInterface();
  const transaction = await sequelize.transaction();

  try {
    console.log('--- STARTING KOT MIGRATION ---');

    // 1. Create kots table if not exists
    console.log('Step 1: Creating kots table if not exists...');
    await queryInterface.createTable('kots', {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      order_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      kot_number: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('Pending', 'Cooking', 'Ready', 'Served'),
        allowNull: false,
        defaultValue: 'Pending',
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
      }
    }, { transaction });

    // 2. Add unique index to kots table on order_id + kot_number
    console.log('Step 2: Adding unique index on order_id and kot_number...');
    const [indexes] = await sequelize.query("SHOW INDEX FROM kots WHERE Key_name = 'kots_order_id_kot_number_unique'", { transaction });
    if (indexes.length === 0) {
      await queryInterface.addIndex('kots', ['order_id', 'kot_number'], {
        unique: true,
        name: 'kots_order_id_kot_number_unique',
        transaction
      });
    }

    // 3. Add kot_id column to order_items table if not exists
    console.log('Step 3: Checking order_items for kot_id column...');
    const tableInfo = await queryInterface.describeTable('order_items');
    if (!tableInfo.kot_id) {
      console.log('Adding kot_id column to order_items...');
      await queryInterface.addColumn('order_items', 'kot_id', {
        type: DataTypes.UUID,
        allowNull: true,
      }, { transaction });
    } else {
      console.log('kot_id column already exists in order_items.');
    }

    // 4. Backfill orphan order items
    console.log('Step 4: Backfilling legacy order items...');
    const [orphanItems] = await sequelize.query(
      'SELECT id, order_id FROM order_items WHERE kot_id IS NULL',
      { transaction }
    );

    if (orphanItems.length > 0) {
      console.log(`Found ${orphanItems.length} orphan order items. Grouping by order_id...`);
      
      const orderGroups = {};
      for (const item of orphanItems) {
        if (!orderGroups[item.order_id]) {
          orderGroups[item.order_id] = [];
        }
        orderGroups[item.order_id].push(item.id);
      }

      const orderIds = Object.keys(orderGroups);
      console.log(`Backfilling legacy KOT #1 for ${orderIds.length} orders...`);

      for (const orderId of orderIds) {
        // Check if a legacy KOT already exists for this order
        const [existingKots] = await sequelize.query(
          `SELECT id FROM kots WHERE order_id = ? AND kot_number = 1 LIMIT 1`,
          { replacements: [orderId], transaction }
        );

        let kotId;
        if (existingKots.length > 0) {
          kotId = existingKots[0].id;
        } else {
          // Create a new legacy KOT record
          kotId = crypto.randomUUID();
          const now = new Date();
          await sequelize.query(
            `INSERT INTO kots (id, order_id, kot_number, notes, status, createdAt, updatedAt) 
             VALUES (?, ?, 1, ?, 'Served', ?, ?)`,
            {
              replacements: [
                kotId,
                orderId,
                'Legacy KOT - migrated from pre-KOT order items',
                now,
                now
              ],
              transaction
            }
          );
        }

        // Associate the items of this order to the legacy KOT
        const itemIds = orderGroups[orderId];
        await sequelize.query(
          `UPDATE order_items SET kot_id = ? WHERE id IN (?)`,
          {
            replacements: [kotId, itemIds],
            transaction
          }
        );
      }
      console.log('Backfill completed successfully.');
    } else {
      console.log('No orphan order items found. Skipping backfill.');
    }

    // 5. Add foreign key constraint if it does not exist
    console.log('Step 5: Adding foreign key constraint on order_items.kot_id...');
    // We try to add constraint, catch if already exists
    try {
      await queryInterface.addConstraint('order_items', {
        fields: ['kot_id'],
        type: 'foreign key',
        name: 'order_items_kot_id_fk',
        references: {
          table: 'kots',
          field: 'id'
        },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
        transaction
      });
      console.log('Foreign key constraint created.');
    } catch (fkErr) {
      if (fkErr.message.includes('already exists') || fkErr.message.includes('Duplicate key')) {
        console.log('Foreign key constraint already exists.');
      } else {
        throw fkErr;
      }
    }

    await transaction.commit();
    console.log('--- KOT MIGRATION COMPLETED SUCCESSFULLY ---');
    process.exit(0);
  } catch (err) {
    await transaction.rollback();
    console.error('--- KOT MIGRATION FAILED ---');
    console.error(err);
    process.exit(1);
  }
}

migrate();
