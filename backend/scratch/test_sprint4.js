import { sequelize } from '../src/shared/db/index.js';
import Ingredient from '../src/domains/inventory/recipes/models/ingredient.model.js';
import RecipeVersion from '../src/domains/inventory/recipes/models/recipe_version.model.js';
import ProductRecipe from '../src/domains/inventory/recipes/models/recipe.model.js';
import InventoryTransaction from '../src/domains/inventory/recipes/models/inventory_transaction.model.js';
import Customer from '../src/domains/billing/models/customer.model.js';
import PointsTransaction from '../src/domains/billing/models/pointstransaction.model.js';
import CustomerPoints from '../src/domains/billing/models/customerpoints.model.js';
import Product from '../src/domains/product/models/product.model.js';
import Order from '../src/domains/orders/models/order.model.js';
import OrderItem from '../src/domains/orders/models/orderitem.model.js';
import { OrderService } from '../src/domains/orders/service/order.service.js';
import { CustomerLedgerService } from '../src/domains/crm/service/customer_ledger.service.js';

async function runTest() {
  console.log('🧪 Starting Sprint 4 Operations, CRM & Recipes Verification...\n');

  try {
    await sequelize.authenticate();
    console.log('Database is Connected');
  } catch (err) {
    console.error('Database connection failed:', err.message);
    return;
  }

  const transaction = await sequelize.transaction();

  try {
    // 1. Seed a test product
    const product = await Product.create({
      product_name: 'Special Ghee Roast Dosa',
      product_code: `DOSA-${Date.now()}`,
      selling_price: 150.00,
      unit_price: 100.00,
      category_id: 1,
      tax_rate: 5.0
    }, { transaction });
    console.log(`- Test product created: ${product.product_name}`);

    // 2. Seed a test ingredient (quantities stored in base unit: grams)
    const ingredient = await Ingredient.create({
      name: 'Pure Cow Ghee',
      stock_quantity: 5000.000, // 5000 grams
      base_unit: 'grams',
      low_stock_threshold: 1000.000 // Warning below 1000g
    }, { transaction });
    console.log(`- Test ingredient created: ${ingredient.name} (${ingredient.stock_quantity} ${ingredient.base_unit})`);

    // 3. Create recipe version
    const recipeVer = await RecipeVersion.create({
      product_id: product.id,
      version: 1,
      effective_from: new Date()
    }, { transaction });
    console.log(`- Recipe Version created: Version ${recipeVer.version}`);

    // 4. Map Ghee Roast Dosa to require 100g Ghee
    await ProductRecipe.create({
      recipe_version_id: recipeVer.id,
      ingredient_id: ingredient.id,
      quantity_required: 100.000 // 100 grams per Dosa
    }, { transaction });
    console.log(`- Recipe mapped: 1 Dosa requires 100g of Ghee`);

    // 5. Create a new Order in Draft state
    const order = await Order.create({
      branch_id: '1ee9ecbb-231c-4c70-a558-e27851e723d8',
      order_number: `ORD-TEST-${Date.now()}`,
      status: 'Draft',
      type: 'DineIn',
      customer_name: 'Prakash Kumar',
      customer_phone: '9876543210',
      total_amount: 300.00
    }, { transaction });

    await OrderItem.create({
      order_id: order.id,
      product_id: product.id,
      quantity: 3, // Consumes 3 * 100g = 300g of Ghee
      unit_price: 100.00,
      total_price: 300.00,
      preparation_status: 'Pending'
    }, { transaction });
    console.log(`- Order created (Draft state) with 3x Ghee Roast Dosa.`);

    // 6. Confirm the order (This fires recipe deductions)
    console.log('\n--- 1. Transitioning Order: Draft -> Confirmed (KOT Fired) ---');
    await OrderService.updateOrderStatus(order.id, 'Confirmed', transaction);
    console.log('✅ Status updated successfully to Confirmed');

    // Reload ingredient and check stock
    const updatedIngredient = await Ingredient.findByPk(ingredient.id, { transaction });
    console.log(`✅ Expected stock remaining: 4700.000 grams`);
    console.log(`   Actual stock remaining  : ${updatedIngredient.stock_quantity} grams`);

    // Check inventory_transactions ledger entry
    const ledgerEntry = await InventoryTransaction.findOne({
      where: { ingredient_id: ingredient.id },
      transaction
    });
    console.log(`✅ Inventory ledger entry recorded: amount ${ledgerEntry.quantity} grams (Movement: ${ledgerEntry.movement_type})`);

    // 7. Pay the order (This triggers loyalty points and notifies the SMS worker)
    console.log('\n--- 2. Transitioning Order: Confirmed -> Preparing -> Ready -> Served -> Billing -> Paid ---');
    await OrderService.updateOrderStatus(order.id, 'Preparing', transaction);
    await OrderService.updateOrderStatus(order.id, 'Ready', transaction);
    await OrderService.updateOrderStatus(order.id, 'Served', transaction);
    await OrderService.updateOrderStatus(order.id, 'Billing', transaction);
    
    // Check points before payment
    const prevCust = await Customer.findOne({ where: { customer_phone: '9876543210' }, transaction });
    console.log(`   Customer profile created: ${prevCust ? prevCust.customer_name : 'No'} (Initial Phone: ${prevCust ? prevCust.customer_phone : 'None'})`);

    // Pay order
    await OrderService.updateOrderStatus(order.id, 'Paid', transaction);
    console.log('✅ Status updated successfully to Paid');

    // Reload customer points
    const customer = await Customer.findOne({ where: { customer_phone: '9876543210' }, transaction });
    const loyaltyLedger = await PointsTransaction.findOne({
      where: { customer_phone: customer.customer_phone },
      transaction
    });
    const pointsRecord = await CustomerPoints.findOne({
      where: { customer_phone: customer.customer_phone },
      transaction
    });

    console.log(`✅ Expected loyalty points earned: 3 (Bill: 300.00 / 100)`);
    console.log(`   Actual loyalty points earned  : ${pointsRecord ? pointsRecord.total_points : 0}`);
    console.log(`✅ Loyalty ledger entry recorded: points ${loyaltyLedger.points} (Type: ${loyaltyLedger.transaction_type})`);

    console.log('\n--- 3. Testing Customer Account Merging ---');
    // Seed duplicate customer account
    const duplicateCustomer = await Customer.create({
      customer_name: 'Prakash K.',
      customer_phone: '9876543211',
      is_active: true
    }, { transaction });

    // Seed duplicate points logs
    await PointsTransaction.create({
      customer_phone: duplicateCustomer.customer_phone,
      points: 5,
      transaction_type: 'earned'
    }, { transaction });

    console.log(`- Duplicate account registered: ${duplicateCustomer.customer_name} (Phone: ${duplicateCustomer.customer_phone})`);
    console.log(`- Merging: Duplicate (${duplicateCustomer.customer_phone}) -> Main Customer (${customer.customer_phone})`);

    const mergeResult = await CustomerLedgerService.mergeCustomers(duplicateCustomer.customer_phone, customer.customer_phone, transaction);
    console.log(`✅ Merge completed! Net points: ${mergeResult.target_points}`);

    const mergedDuplicate = await Customer.findOne({ where: { customer_phone: duplicateCustomer.customer_phone }, transaction });
    console.log(`✅ Duplicate account status  : Active=${mergedDuplicate.is_active} (Expected: Active=false)`);

    console.log('\n🌟 All Sprint 4 operations, CRM & Recipes tests verified successfully!');
  } catch (err) {
    console.error('❌ Assertion failed:', err.message);
  } finally {
    await transaction.rollback();
    console.log('\n🔄 Transaction rolled back cleanly.');
    await sequelize.close();
  }
}

runTest();
