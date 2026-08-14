import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './shared/config/env.js';
import { sequelize } from './shared/db/index.js';
import { responseHelper } from './shared/middleware/index.js';
import userRoutes from './domains/user/routes/index.js';
import productRoutes from './domains/product/routes/index.js';
import stockRoutes from './domains/inventory/stock/routes/index.js';
import inwardRoutes from './domains/inventory/inward/routes/index.js';
import billingRoutes from './domains/billing/routes/index.js';
import dashboardRoutes from './domains/dashboard/routes/index.js';
import marketingRoutes from './domains/marketing/routes/index.js';
import employeeRoutes from './domains/employees/routes/employee.routes.js';
import ticketRoutes from './domains/ticket/routes/ticket.routes.js';
import tableRoutes from './domains/tables/routes/table.routes.js';
import orderRoutes from './domains/orders/routes/order.routes.js';
import shiftRoutes from './domains/employees/routes/shift.routes.js';
import inventoryRoutes from './domains/inventory/recipes/routes/inventory.routes.js';
import crmRoutes from './domains/crm/routes/crm.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);
// import razerpayRoutes from './razerpay/routes/index.js'

// Import model associations to ensure they're loaded
import './domains/inventory/inward/models/index.js';
import './domains/billing/models/associations.js';
import './domains/user/models/associations.js';
import './domains/marketing/models/index.js';
import './domains/employees/models/associations.js';
import './domains/ticket/models/associations.js';
import './domains/orders/models/associations.js';

const app = express();

// ---------- Middleware ----------
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));

// ---------- CORS ----------
app.use(cors({
  origin: env.corsOrigins.includes('*') ? '*' : env.corsOrigins,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key", "idempotency-key"],
  credentials: !env.corsOrigins.includes('*')
}));

// Handle preflight requests
// app.options("/*", cors());

app.use(morgan(env.isProduction ? 'combined' : 'dev'));

// ---------- Static Files ----------
// Must be BEFORE helmet() — helmet sets Cross-Origin-Resource-Policy: same-origin
// which blocks cross-origin image loading. We override it here first.
app.use('/selfies', (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=259200'); // 3 days
  next();
}, express.static(path.join(__dirname, '../../public/selfies')));

// Serve ticket attachments
app.use('/uploads/tickets', (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Access-Control-Allow-Origin', '*');
  next();
}, express.static(path.join(__dirname, '../../public/uploads/tickets')));

app.use(helmet());
app.use(responseHelper);

// ---------- Test Routes ----------
app.get('/', (req, res) => {
  res.status(200).send("Hello World!!");
});

app.get('/api/data', (req, res) => {
  res.sendSuccess({ value: 42 }, 'Data fetched successfully');
});

app.get('/api/error', (req, res) => {
  res.sendError('Something went wrong', 422, [
    { field: 'email', message: 'Invalid' }
  ]);
});

app.get('/healthz', async (req, res) => {
  try {
    await sequelize.authenticate();
    return res.status(200).json({
      status: 'ok',
      database: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return res.status(503).json({
      status: 'degraded',
      database: 'unavailable',
      timestamp: new Date().toISOString()
    });
  }
});

// ---------- Main Routes ----------
if (!env.isProduction) {
  app.use('/api/v1', (req, res, next) => {
    console.log(`[API] ${req.method} ${req.originalUrl}`);
    next();
  });
}

app.use('/api/v1', userRoutes);
app.use('/api/v1', productRoutes);
app.use('/api/v1', stockRoutes);
app.use('/api/v1', inwardRoutes);
app.use('/api/v1', billingRoutes);
app.use('/api/v1', dashboardRoutes);
app.use('/api/v1', marketingRoutes);
app.use('/api/v1', employeeRoutes);
app.use('/api/v1', ticketRoutes);
app.use('/api/v1', tableRoutes);
app.use('/api/v1', orderRoutes);
app.use('/api/v1', shiftRoutes);
app.use('/api/v1', inventoryRoutes);
app.use('/api/v1', crmRoutes);
// app.use('/api/v1', razerpayRoutes);

// ---------- 404 Handler ----------
app.use((req, res) => {
  return res.sendError('Route not found', 404);
});

// ---------- Global Error Handler ----------
app.use((err, req, res, next) => {
  console.error("🔥 Global Error:", err.stack);
  return res.sendError(err.message || 'Internal Server Error', err.status || 500);
});

export default app;
