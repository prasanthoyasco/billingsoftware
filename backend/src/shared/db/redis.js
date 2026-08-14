import Redis from 'ioredis';
import { env } from '../config/env.js';

let redisClient = null;
let redisPub = null;
let redisSub = null;

try {
  // Use config options to handle connection retry gracefully without crashing the Node process
  const redisOptions = {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy(times) {
      const delay = Math.min(times * 100, 3000);
      return delay;
    }
  };

  redisClient = new Redis(env.redisUrl, redisOptions);
  redisPub = new Redis(env.redisUrl, redisOptions);
  redisSub = new Redis(env.redisUrl, redisOptions);

  redisClient.on('error', (err) => {
    console.warn('[Redis Client] Warning: Redis is not reachable. Ensure Redis is running locally.', err.message);
  });
  redisPub.on('error', (err) => {
    console.warn('[Redis Pub] Warning: Redis is not reachable.', err.message);
  });
  redisSub.on('error', (err) => {
    console.warn('[Redis Sub] Warning: Redis is not reachable.', err.message);
  });
} catch (e) {
  console.error('[Redis] Failed to initialize Redis clients:', e.message);
}

export { redisClient, redisPub, redisSub };
