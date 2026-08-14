import { sequelize } from '../src/shared/db/index.js';
import Category from '../src/domains/product/models/category.model.js';
import Product from '../src/domains/product/models/product.model.js';
import Stock from '../src/domains/inventory/stock/models/stock.models.js';

const DEFAULT_TAX_PERCENTAGE = Number(process.env.SEED_MENU_TAX_PERCENTAGE || 0);
const DEFAULT_INITIAL_STOCK = Number(process.env.SEED_MENU_INITIAL_STOCK || 1000);

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const updateStock = args.includes('--with-stock');
const branchIdArg = args.find((arg) => arg.startsWith('--branch-id='));
const branchId = branchIdArg?.split('=')[1] || process.env.SEED_BRANCH_ID || null;

const menuSections = [
  {
    category: 'Sweet',
    items: [
      ['Gulab Jamoon', 26, '1 pc'],
      ['Rasamalai', 45, '4 pcs'],
      ['Mini Jilebi', 26, '2 nos'],
      ['Kesari', 35],
      ['Idly', 30, '3 nos'],
      ['Idly', 18, '1 no'],
      ['Sambar Idly', 30, '2 nos'],
      ['Rava Idly', 25, '1 no'],
      ['Vada', 21],
      ['Sambar Vada', 26, '1 no'],
      ['Ven Pongal', 45],
      ['Spl. Pongal', 50],
      ['Kitchadi', 43],
      ['Spl. Kitchadi', 50],
      ['Poori Masal', 50],
      ['Poori', 27, '1 no'],
      ['Appam', 45, '1 no'],
      ['Ragi Dosa Set', 55],
    ],
  },
  {
    category: 'Roast Varieties',
    items: [
      ['Roast', 50],
      ['Ghee Roast', 60],
      ['Masal Roast', 60],
      ['Ghee Masal Roast', 65],
      ['Onion Roast', 60],
      ['Rava Roast', 55],
      ['Ghee Rava Roast', 65],
      ['Onion Rava Roast', 65],
      ['Ghee Onion Rava Roast', 70],
      ['Ghee Onion Masala Rava Roast', 70],
      ['Ghee Masala Rava Roast', 70],
      ['Paper Roast', 220],
      ['Podi Roast', 60],
      ['Podi Onion Roast', 65],
      ['Family Roast', 380],
    ],
  },
  {
    category: 'Uthappam',
    items: [
      ['Uthappam', 50],
      ['Onion Uthappam', 60],
      ['Podi Uthappam', 60],
      ['Tomato Uthappam', 60],
      ['Three Taste Uthappam', 68],
      ['Five Taste Uthappam', 87],
      ['Mix Veg. Uthappam', 61],
    ],
  },
  {
    category: 'Morning Special',
    items: [
      ['Royal Break Fast', 130],
      ['Wheat Uppuma / Curry', 47],
    ],
  },
];

const categoryCodeMap = {
  'Sweet': 'SWE',
  'Roast Varieties': 'ROA',
  'Uthappam': 'UTH',
  'Morning Special': 'MOR',
};

const temperatureForCategory = (category) => {
  if (category === 'Sweet') return 'Room Temperature';
  return 'Hot';
};

const buildProductRows = () => {
  const rows = [];

  for (const section of menuSections) {
    const categoryCode = categoryCodeMap[section.category];
    section.items.forEach(([name, price, portion], index) => {
      const sequence = String(index + 1).padStart(3, '0');
      const portionSuffix = portion ? ` - ${portion}` : '';

      rows.push({
        product_name: `${name}${portionSuffix}`,
        product_code: `RHR-${categoryCode}-${sequence}`,
        category_name: section.category,
        brand: 'RHR - Non A/C',
        portion_size: portion || '1 plate',
        dietary_preference: 'Veg',
        temperature: temperatureForCategory(section.category),
        preparation_time: section.category === 'Sweet' ? 'Instant' : '10 mins',
        unit: 'plate',
        purchase_price: 0,
        selling_price: price,
        mrp: price,
        discount_percentage: 0,
        tax_percentage: DEFAULT_TAX_PERCENTAGE,
        sku: `RHR-${categoryCode}-${sequence}`,
        description: `${section.category} menu item from RHR - Non A/C menu.`,
        status: 'active',
        is_active: true,
      });
    });
  }

  return rows;
};

const upsertCategory = async (categoryName, transaction) => {
  const [category] = await Category.findOrCreate({
    where: { category_name: categoryName },
    defaults: {
      category_name: categoryName,
      description: `RHR menu category: ${categoryName}`,
      is_active: true,
    },
    transaction,
  });

  if (!category.is_active) {
    await category.update({ is_active: true }, { transaction });
  }

  return category;
};

const upsertProduct = async (row, categoryId, transaction) => {
  const payload = {
    product_name: row.product_name,
    product_code: row.product_code,
    category_id: categoryId,
    sub_category_id: null,
    brand: row.brand,
    portion_size: row.portion_size,
    dietary_preference: row.dietary_preference,
    shelf_life: 'Same day',
    allergen_info: null,
    temperature: row.temperature,
    preparation_time: row.preparation_time,
    unit: row.unit,
    purchase_price: row.purchase_price,
    selling_price: row.selling_price,
    mrp: row.mrp,
    discount_percentage: row.discount_percentage,
    tax_percentage: row.tax_percentage,
    description: row.description,
    care_instructions: null,
    barcode: null,
    sku: row.sku,
    image_url: null,
    status: row.status,
    is_active: row.is_active,
  };

  const existing = await Product.findOne({
    where: { product_code: row.product_code },
    transaction,
  });

  if (existing) {
    await existing.update(payload, { transaction });
    return { product: existing, action: 'updated' };
  }

  const product = await Product.create(payload, { transaction });
  return { product, action: 'created' };
};

const upsertStock = async (product, transaction) => {
  if (!updateStock) return 'skipped';

  if (!branchId) {
    throw new Error('Use --branch-id=<branch UUID> or SEED_BRANCH_ID when running with --with-stock.');
  }

  const [stock, created] = await Stock.findOrCreate({
    where: {
      branch_id: branchId,
      product_id: product.id,
      size: null,
      color: null,
    },
    defaults: {
      branch_id: branchId,
      product_id: product.id,
      quantity: DEFAULT_INITIAL_STOCK,
      inward_quantity: DEFAULT_INITIAL_STOCK,
      unit: product.unit || 'plate',
      cost_price: Number(product.purchase_price || 0),
      selling_price: Number(product.selling_price || 0),
      mrp: Number(product.mrp || product.selling_price || 0),
      sku: product.sku,
      barcode: null,
      supplier: 'RHR Kitchen',
      remarks: 'Seeded from RHR menu image',
      is_active: true,
    },
    transaction,
  });

  if (!created) {
    await stock.update({
      unit: product.unit || 'plate',
      cost_price: Number(product.purchase_price || 0),
      selling_price: Number(product.selling_price || 0),
      mrp: Number(product.mrp || product.selling_price || 0),
      sku: product.sku,
      supplier: 'RHR Kitchen',
      remarks: 'Updated from RHR menu seed',
      is_active: true,
    }, { transaction });
  }

  return created ? 'created' : 'updated';
};

const main = async () => {
  const rows = buildProductRows();

  if (dryRun) {
    console.table(rows.map((row) => ({
      code: row.product_code,
      name: row.product_name,
      category: row.category_name,
      price: row.selling_price,
    })));
    console.log(`Dry run only. ${rows.length} products prepared.`);
    return;
  }

  const result = {
    categories: new Set(),
    productsCreated: 0,
    productsUpdated: 0,
    stockCreated: 0,
    stockUpdated: 0,
    stockSkipped: 0,
  };

  await sequelize.authenticate();

  await sequelize.transaction(async (transaction) => {
    const categoryCache = new Map();

    for (const row of rows) {
      if (!categoryCache.has(row.category_name)) {
        const category = await upsertCategory(row.category_name, transaction);
        categoryCache.set(row.category_name, category);
        result.categories.add(row.category_name);
      }

      const category = categoryCache.get(row.category_name);
      const { product, action } = await upsertProduct(row, category.id, transaction);

      if (action === 'created') result.productsCreated += 1;
      else result.productsUpdated += 1;

      const stockAction = await upsertStock(product, transaction);
      if (stockAction === 'created') result.stockCreated += 1;
      else if (stockAction === 'updated') result.stockUpdated += 1;
      else result.stockSkipped += 1;
    }
  });

  console.log('RHR menu seed complete.');
  console.log({
    categories: Array.from(result.categories),
    productsCreated: result.productsCreated,
    productsUpdated: result.productsUpdated,
    stockCreated: result.stockCreated,
    stockUpdated: result.stockUpdated,
    stockSkipped: result.stockSkipped,
  });
};

main()
  .catch((error) => {
    console.error('RHR menu seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sequelize.close().catch(() => {});
  });
