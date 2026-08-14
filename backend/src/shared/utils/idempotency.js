import { redisClient } from '../db/redis.js';

// Regex to validate standard UUID (v1-v5) format
const UUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function getRedisKey(userId, key) {
  return `idempotency:waiter:${userId}:fire-kot:${key}`;
}

function validateKey(key) {
  if (!key || typeof key !== 'string' || key.length > 50 || !UUID_REGEX.test(key)) {
    throw new Error('Invalid or missing Idempotency-Key. Must be a valid UUID.');
  }
}

/**
 * Tries to acquire an idempotency lock for the request.
 * Returns { status: 'acquired' } if successful.
 * Returns { status: 'processing' } if another request is currently running.
 * Returns { status: 'completed', data: Object } if a previous request finished.
 */
export async function acquireIdempotencyLock(userId, key, ownerToken) {
  validateKey(key);
  if (!redisClient) {
    // Graceful fallback if Redis is down (so we don't completely block operations)
    console.warn('[Idempotency] Redis client not initialized. Bypassing lock check.');
    return { status: 'acquired' };
  }

  const redisKey = getRedisKey(userId, key);
  const lockPayload = JSON.stringify({ state: 'PROCESSING', owner: ownerToken });

  // Atomic set if not exists (NX) with 300 seconds TTL (EX)
  const result = await redisClient.set(redisKey, lockPayload, 'NX', 'EX', 300);

  if (result === 'OK') {
    return { status: 'acquired' };
  }

  // Lock could not be acquired because key exists. Read value.
  const current = await redisClient.get(redisKey);
  if (current) {
    try {
      const parsed = JSON.parse(current);
      if (parsed.state === 'PROCESSING') {
        return { status: 'processing' };
      }
      if (parsed.state === 'COMPLETED') {
        return { status: 'completed', data: parsed };
      }
    } catch (e) {
      console.error('[Idempotency] Failed to parse cached lock payload:', e.message);
    }
  }

  // Key expired or deleted in between check
  return { status: 'acquired' };
}

/**
 * Safely releases the idempotency lock only if it is owned by the request's ownerToken.
 */
export async function releaseIdempotencyLock(userId, key, ownerToken) {
  if (!redisClient || !key) return 0;
  
  const redisKey = getRedisKey(userId, key);
  const luaScript = `
    local val = redis.call('get', KEYS[1])
    if val then
      local decoded = cjson.decode(val)
      if decoded['owner'] == ARGV[1] then
        return redis.call('del', KEYS[1])
      end
    end
    return 0
  `;

  try {
    return await redisClient.eval(luaScript, 1, redisKey, ownerToken);
  } catch (err) {
    console.error('[Idempotency] Lua lock release failed:', err.message);
    // Fallback: delete manually if Redis eval throws (e.g. cluster config limits)
    return await redisClient.del(redisKey);
  }
}

/**
 * Transitions the lock state to COMPLETED with a minimal serialized response, owner-safely.
 */
export async function completeIdempotency(userId, key, ownerToken, responseData) {
  if (!redisClient || !key) return 0;

  const redisKey = getRedisKey(userId, key);
  const completedPayload = JSON.stringify({
    state: 'COMPLETED',
    success: true,
    ...responseData
  });

  const luaScript = `
    local val = redis.call('get', KEYS[1])
    if val then
      local decoded = cjson.decode(val)
      if decoded['owner'] == ARGV[1] then
        redis.call('setex', KEYS[1], 300, ARGV[2])
        return 1
      end
    end
    return 0
  `;

  try {
    return await redisClient.eval(luaScript, 1, redisKey, ownerToken, completedPayload);
  } catch (err) {
    console.error('[Idempotency] Lua completion check failed:', err.message);
    // Fallback: setex without owner check
    return await redisClient.setex(redisKey, 300, completedPayload);
  }
}
