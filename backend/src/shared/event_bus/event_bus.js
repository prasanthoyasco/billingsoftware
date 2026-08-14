import { EventEmitter } from 'events';
import { redisPub, redisSub } from '../db/redis.js';
import DomainEvent from '../../domains/orders/models/domain_event.model.js';

class RedisEventBus extends EventEmitter {
  constructor() {
    super();
    this.localEmitter = new EventEmitter();
    this.isRedisReady = false;

    // Check if redis is online and listen for messages
    if (redisSub && redisPub) {
      redisSub.on('connect', () => {
        this.isRedisReady = true;
        console.log('[EventBus] Connected to Redis. Subscribing to channel...');
        this.setupRedisSubscription();
      });

      redisSub.on('end', () => {
        this.isRedisReady = false;
        console.warn('[EventBus] Redis disconnected. Falling back to local events.');
      });

      // Try initial setup if already connected
      if (redisSub.status === 'ready') {
        this.isRedisReady = true;
        this.setupRedisSubscription();
      }
    }
  }

  setupRedisSubscription() {
    redisSub.subscribe('rhr_pos_events', (err, count) => {
      if (err) {
        console.error('[EventBus] Sub subscription failed:', err.message);
      } else {
        console.log(`[EventBus] Subscribed to Redis channel 'rhr_pos_events'. Total subscriptions: ${count}`);
      }
    });

    redisSub.on('message', async (channel, message) => {
      if (channel === 'rhr_pos_events') {
        try {
          const { eventName, payload } = JSON.parse(message);
          // Emit locally in this process
          this.localEmitter.emit(eventName, payload);
        } catch (e) {
          console.error('[EventBus] Failed to parse Redis message:', e.message);
        }
      }
    });
  }

  // Publish event
  async publish(eventName, payload, aggregateId = 'system') {
    const eventPayload = { eventName, payload };

    // 1. Log to immutable database ledger (DomainEvent table)
    try {
      await DomainEvent.create({
        event_type: eventName,
        aggregate_id: String(aggregateId),
        payload: payload
      });
    } catch (dbErr) {
      console.error('[EventBus] Failed to write event to DB ledger:', dbErr.message);
    }

    // 2. Publish to Redis channel (cross-process) if ready, else trigger local fallback
    if (this.isRedisReady) {
      try {
        await redisPub.publish('rhr_pos_events', JSON.stringify(eventPayload));
        return;
      } catch (pubErr) {
        console.warn('[EventBus] Redis publish failed. Falling back to local emitter.', pubErr.message);
      }
    }

    // Fallback: emit locally immediately
    this.localEmitter.emit(eventName, payload);
  }

  // Subscribe to event
  subscribe(eventName, callback) {
    this.localEmitter.on(eventName, callback);
  }

  // For compatibility with EventEmitter `.emit()` and `.on()` methods used throughout the project
  emit(eventName, ...args) {
    const payload = args[0];
    const aggregateId = payload?.id || payload?.order_id || 'system';
    this.publish(eventName, payload, aggregateId);
    return true;
  }

  on(eventName, callback) {
    this.subscribe(eventName, callback);
    return this;
  }
}

export const eventBus = new RedisEventBus();
