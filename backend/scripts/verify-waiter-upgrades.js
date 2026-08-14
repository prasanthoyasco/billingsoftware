import { sequelize } from '../src/shared/db/index.js';
import '../src/domains/orders/models/associations.js';
import { 
  acquireIdempotencyLock, 
  releaseIdempotencyLock, 
  completeIdempotency 
} from '../src/shared/utils/idempotency.js';
import { OrderService } from '../src/domains/orders/service/order.service.js';
import Order from '../src/domains/orders/models/order.model.js';
import KOT from '../src/domains/orders/models/kot.model.js';
import Product from '../src/domains/product/models/product.model.js';
import DiningTable from '../src/domains/tables/models/table.model.js';
import crypto from 'crypto';

async function runVerification() {
  try {
    console.log('=== STARTING DIAGNOSTIC VERIFICATION ===\n');

    // ----------------------------------------------------
    // TEST 1: Redis Idempotency Lock acquisition & safety
    // ----------------------------------------------------
    console.log('--- TEST 1: Redis Idempotency Locks ---');
    const userId = crypto.randomUUID();
    const idempotencyKey = crypto.randomUUID();
    const ownerA = crypto.randomUUID();
    const ownerB = crypto.randomUUID();

    console.log(`Acquiring lock for User: ${userId}, Key: ${idempotencyKey}, Owner A: ${ownerA}`);
    const lockA = await acquireIdempotencyLock(userId, idempotencyKey, ownerA);
    console.log('Lock A Acquisition Result:', lockA);
    if (lockA.status !== 'acquired') {
      throw new Error('Test 1 Failed: Lock A should be acquired.');
    }

    console.log(`Attempting concurrent lock acquisition for same key but different Owner B: ${ownerB}`);
    const lockB = await acquireIdempotencyLock(userId, idempotencyKey, ownerB);
    console.log('Lock B Acquisition Result:', lockB);
    if (lockB.status !== 'processing') {
      throw new Error('Test 1 Failed: Lock B should be blocked with "processing" state.');
    }

    console.log('Attempting owner-safe release of Lock A using incorrect Owner B...');
    const releaseFailed = await releaseIdempotencyLock(userId, idempotencyKey, ownerB);
    console.log('Release with Owner B result (expecting 0):', releaseFailed);
    if (releaseFailed !== 0) {
      throw new Error('Test 1 Failed: Should not release lock with incorrect owner.');
    }

    console.log('Completing idempotency check with correct Owner A...');
    const minimalResponse = { order_id: crypto.randomUUID(), kot_number: 1 };
    const completeResult = await completeIdempotency(userId, idempotencyKey, ownerA, { response: minimalResponse });
    console.log('Complete Result (expecting 1):', completeResult);
    if (completeResult !== 1) {
      throw new Error('Test 1 Failed: Should successfully complete idempotency with owner A.');
    }

    console.log('Checking state of completed lock...');
    const completedCheck = await acquireIdempotencyLock(userId, idempotencyKey, ownerB);
    console.log('Completed Lock Check Result:', completedCheck);
    if (completedCheck.status !== 'completed' || completedCheck.data.response.kot_number !== 1) {
      throw new Error('Test 1 Failed: Should return completed response and matching metadata.');
    }
    console.log('✅ Test 1 Passed: Redis Idempotency Lock behaves safely.\n');

    // ----------------------------------------------------
    // TEST 2: Authoritative Pricing and row locking
    // ----------------------------------------------------
    console.log('--- TEST 2: Authoritative Pricing & KOT Batches ---');
    
    // Find or create a test table
    let table = await DiningTable.findOne();
    if (!table) {
      table = await DiningTable.create({
        table_number: 'Verify Table',
        seating_capacity: 4,
        status: 'Available'
      });
    }

    // Find or create a test product
    let product = await Product.findOne();
    if (!product) {
      product = await Product.create({
        product_name: 'Premium Coffee',
        selling_price: 150.00,
        unit_price: 150.00,
        dietary_preference: 'Veg',
        product_code: 'V001'
      });
    }

    const testProductPrice = Number(product.selling_price || product.unit_price);
    console.log(`Testing Product: ${product.product_name}, Database Price: ₹${testProductPrice}`);

    const [branches] = await sequelize.query('SELECT id FROM branches LIMIT 1');
    const branchId = branches.length > 0 ? branches[0].id : crypto.randomUUID();

    // Create a new order payload, but with a tampered low unit_price (e.g. ₹1.00 instead of real price)
    const orderPayload = {
      table_id: table.id,
      branch_id: branchId,
      type: 'DineIn',
      notes: 'Tamper Pricing Test',
      items: [
        {
          product_id: product.id,
          quantity: 2,
          unit_price: 1.00 // TAMPERED PRICE
        }
      ]
    };

    console.log('Submitting order payload with tampered item price of ₹1.00...');
    const transaction = await sequelize.transaction();
    const result = await OrderService.createOrder(orderPayload, transaction);
    await transaction.commit();

    const createdOrder = result.order;
    const kotMetadata = result.kot;

    console.log(`Created Order Number: ${createdOrder.order_number}`);
    console.log(`Created KOT Batch ID: ${kotMetadata.id}, Number: ${kotMetadata.kot_number}`);
    if (kotMetadata.kot_number !== 1) {
      throw new Error('Test 2 Failed: Initial KOT number should be 1.');
    }

    // Fetch the created item from database to verify the price
    const orderDetails = await OrderService.getOrderDetails(createdOrder.id);
    const item = orderDetails.items[0];

    console.log(`Saved Item Price in DB: ₹${item.unit_price}`);
    if (Number(item.unit_price) !== testProductPrice) {
      throw new Error(`Test 2 Failed: Saved item price (₹${item.unit_price}) does not match DB price (₹${testProductPrice}).`);
    }
    console.log('✅ Test 2 Part A Passed: Database price overridden authoritatively.');

    // ----------------------------------------------------
    // TEST 3: Sequential KOT Batch numbering (MAX + 1)
    // ----------------------------------------------------
    console.log('\n--- TEST 3: Sequential KOT Numbering (MAX + 1) ---');
    const appendPayload = [
      {
        product_id: product.id,
        quantity: 1,
        unit_price: 5.00 // Tampered
      }
    ];

    console.log('Appending second batch of items...');
    const transaction2 = await sequelize.transaction();
    const appendResult = await OrderService.addItemsToOrder(createdOrder.id, appendPayload, transaction2);
    await transaction2.commit();

    console.log(`Second KOT Batch ID: ${appendResult.kot.id}, Number: ${appendResult.kot.kot_number}`);
    if (appendResult.kot.kot_number !== 2) {
      throw new Error(`Test 3 Failed: Second KOT number should be 2. Got: ${appendResult.kot.kot_number}`);
    }

    // Let's verify KOT database records
    const kots = await KOT.findAll({ where: { order_id: createdOrder.id } });
    console.log(`Total KOT batches registered for this order: ${kots.length}`);
    if (kots.length !== 2) {
      throw new Error(`Test 3 Failed: Expected 2 KOT batches, got ${kots.length}`);
    }
    console.log('✅ Test 3 Passed: Sequential KOT batches correctly auto-increment (1, 2) inside locking transaction.');

    console.log('\n=== ALL DIAGNOSTIC VERIFICATIONS PASSED SUCCESSFULLY ===');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ DIAGNOSTIC VERIFICATION FAILED:');
    console.error(error);
    process.exit(1);
  }
}

runVerification();
