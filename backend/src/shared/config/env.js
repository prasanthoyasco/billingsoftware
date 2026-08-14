import 'dotenv/config';

const isProduction = process.env.NODE_ENV === 'production';

const requiredInProduction = [
  'DATABASE_URL',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET'
];

const missing = requiredInProduction.filter((key) => !process.env[key]);

if (isProduction && missing.length > 0) {
  throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
}

const devDatabaseUrl = 'mysql://root:password@localhost:3306/annaporani';
const devJwtSecret = 'development-only-jwt-secret-change-me';
const devRefreshSecret = 'development-only-refresh-secret-change-me';

export const env = {
  isProduction,
  isDevelopment: !isProduction,
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 10000),
  databaseUrl: process.env.DATABASE_URL || process.env.DB_URL || process.env.MYSQL_URL || devDatabaseUrl,
  jwtSecret: process.env.JWT_SECRET || devJwtSecret,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || process.env.REFRESH_SECRET || devRefreshSecret,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  corsOrigins: (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || '*')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  redisUrl: process.env.REDIS_CLOUD_URI || process.env.REDIS_URL || 'redis://127.0.0.1:6379',
};

export const assertProductionSafeConfig = () => {
  if (!isProduction) return;

  const unsafe = [];
  if (env.jwtSecret === devJwtSecret) unsafe.push('JWT_SECRET');
  if (env.jwtRefreshSecret === devRefreshSecret) unsafe.push('JWT_REFRESH_SECRET');
  if (env.databaseUrl === devDatabaseUrl) unsafe.push('DATABASE_URL');

  if (unsafe.length > 0) {
    throw new Error(`Unsafe production configuration detected: ${unsafe.join(', ')}`);
  }
};
