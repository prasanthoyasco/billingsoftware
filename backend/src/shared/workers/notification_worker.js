import { eventBus } from '../event_bus/event_bus.js';

export function startNotificationWorker() {
  console.log('[Notification Worker] Active and listening for event notifications...');

  eventBus.on('ORDER_PAID', (order) => {
    console.log(`[Notification Worker] Processing payment notification for Order ${order.order_number}`);
    
    if (order.customer_phone) {
      // Print formatted output simulating the SMS gateway webhook payload
      console.log(`\n------------------ [SMS GATEWAY DISPATCH] ------------------`);
      console.log(`Recipient: +91${order.customer_phone}`);
      console.log(`Body: "Welcome to RHR Hotel Coimbatore! Your bill total for order ${order.order_number} is INR ${parseFloat(order.total_amount).toFixed(2)}. Track details or download receipt copy at: http://rhr.hotel/receipt/${order.id}"`);
      console.log(`Status: Sent Successfully\n------------------------------------------------------------\n`);
    } else {
      console.log(`[Notification Worker] Skipping SMS trigger for Order ${order.order_number}: Customer phone number missing.`);
    }
  });
}
