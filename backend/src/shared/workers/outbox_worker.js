import OutboxEvent from '../models/outbox.model.js';
import { broadcastToKDS } from '../socket/kds_ws.js';

let intervalId = null;
let isProcessing = false;

async function processEvents() {
  if (isProcessing) return;
  isProcessing = true;

  try {
    const pendingEvents = await OutboxEvent.findAll({
      where: { status: 'Pending' },
      order: [['createdAt', 'ASC']],
      limit: 10
    });

    for (const event of pendingEvents) {
      try {
        console.log(`[Outbox Worker] Processing event: ${event.event_type} (${event.id})`);
        
        // 1. Broadcast over WebSocket to KDS
        broadcastToKDS(event.event_type, event.payload);

        // 2. Simulate thermal printing of kitchen cancellation slip
        if (event.event_type === 'ORDER_ITEM_CANCELLED') {
          printCancellationSlip(event.payload);
        } else if (event.event_type === 'ORDER_CANCELLED') {
          printOrderCancellationSlip(event.payload);
        }

        // 3. Mark event as processed
        await event.update({ status: 'Processed' });
        console.log(`[Outbox Worker] Event ${event.id} processed successfully.`);

      } catch (err) {
        console.error(`[Outbox Worker] Failed to process event ${event.id}:`, err.message);
        const retry_count = event.retry_count + 1;
        const status = retry_count >= 5 ? 'Failed' : 'Pending';
        await event.update({
          status,
          retry_count,
          error_message: err.message
        });
      }
    }
  } catch (globalErr) {
    console.error('[Outbox Worker] Global worker error:', globalErr.message);
  } finally {
    isProcessing = false;
  }
}

function printCancellationSlip(payload) {
  const line = '='.repeat(40);
  console.log(`
${line}
        KITCHEN CANCELLATION SLIP
${line}
TABLE: ${payload.table_number || 'N/A'}
ORDER ID: ${payload.order_id}

ITEM CANCELLED:
  ${payload.item?.name} x ${payload.item?.quantity}

PREVIOUS STATUS: ${payload.previous_status}
REASON: ${payload.reason || 'None provided'}

CANCELLED BY: ${payload.cancelled_by?.name || 'Staff'}
TIME: ${new Date(payload.cancelled_at).toLocaleTimeString()}
${line}
`);
}

function printOrderCancellationSlip(payload) {
  const line = '='.repeat(40);
  console.log(`
${line}
    🔴 ENTIRE ORDER CANCELLED SLIP
${line}
TABLE: ${payload.table_number || 'N/A'}
ORDER ID: ${payload.order_id}

REASON: ${payload.reason || 'None provided'}

CANCELLED BY: ${payload.cancelled_by?.name || 'Staff'}
TIME: ${new Date(payload.cancelled_at).toLocaleTimeString()}
${line}
`);
}

export function startOutboxWorker() {
  if (intervalId) return;
  console.log('[Outbox Worker] Starting worker thread (polling every 1s)...');
  intervalId = setInterval(processEvents, 1000);
}

export function stopOutboxWorker() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log('[Outbox Worker] Stopped worker thread.');
  }
}
