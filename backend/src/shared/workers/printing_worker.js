import { eventBus } from '../event_bus/event_bus.js';
import axios from 'axios';

const LOCAL_PRINT_SERVICE_URL = process.env.LOCAL_PRINT_URL || 'http://127.0.0.1:9123';

export function startPrintingWorker() {
  console.log('[Printing Worker] Active and listening for printing tasks...');

  eventBus.on('KOT_PRINT_REQUESTED', async ({ order, itemsGroup, category }) => {
    console.log(`[Printing Worker] Routing KOT for Category "${category}" in Order ${order.order_number}`);

    // Map Category to corresponding kitchen station printers
    let targetPrinter = 'Main Kitchen Printer';
    const catLower = category.toLowerCase();
    
    if (catLower.includes('griddle') || catLower.includes('dosa') || catLower.includes('sweets') || catLower.includes('snacks')) {
      targetPrinter = 'Dosa Counter Printer';
    } else if (catLower.includes('meals') || catLower.includes('traditional')) {
      targetPrinter = 'Meals Counter Printer';
    } else if (catLower.includes('beverage') || catLower.includes('tea') || catLower.includes('coffee')) {
      targetPrinter = 'Beverage Bar Printer';
    }

    // Render KOT Text format
    let textLines = [];
    textLines.push(`================================`);
    textLines.push(`           KOT TICKET           `);
    textLines.push(`================================`);
    textLines.push(`Order No  : ${order.order_number}`);
    textLines.push(`Table No  : ${order.table?.table_number || 'Takeaway'}`);
    textLines.push(`Time      : ${new Date().toLocaleTimeString()}`);
    textLines.push(`Station   : ${targetPrinter}`);
    textLines.push(`--------------------------------`);
    
    itemsGroup.forEach(item => {
      textLines.push(`${item.quantity} x ${item.product_name}`);
      if (item.modifiers && item.modifiers.length > 0) {
        textLines.push(`  * Note: ${item.modifiers.join(', ')}`);
      }
    });
    
    textLines.push(`================================`);
    textLines.push(`\n\n\n\n\x1D\x56\x00`); // cut command

    const receiptText = textLines.join('\n');

    try {
      await axios.post(`${LOCAL_PRINT_SERVICE_URL}/print`, {
        printer_name: targetPrinter,
        receipt_text: receiptText
      });
      console.log(`[Printing Worker] Dispatched KOT for ${category} to printer "${targetPrinter}" successfully.`);
    } catch (err) {
      console.error(`[Printing Worker] Print dispatch failed for printer "${targetPrinter}":`, err.message);
    }
  });

  eventBus.on('BILL_PRINT_REQUESTED', async ({ billing }) => {
    console.log(`[Printing Worker] Processing bill print for Invoice ${billing.billing_no}`);
    // Dispatch invoice to cashier printer
    const targetPrinter = 'Cashier Printer';
    
    try {
      // Build simple text receipt
      let lines = [];
      lines.push(`================================`);
      lines.push(`          RHR HOTEL             `);
      lines.push(`      Coimbatore, Tamil Nadu    `);
      lines.push(`================================`);
      lines.push(`Invoice   : ${billing.billing_no}`);
      lines.push(`Date      : ${new Date().toLocaleString()}`);
      lines.push(`--------------------------------`);
      
      billing.items.forEach(item => {
        lines.push(`${item.product_name.padEnd(20, ' ').substring(0, 20)} ${item.quantity.toString().padStart(3, ' ')} ${parseFloat(item.total_price).toFixed(2).padStart(7, ' ')}`);
      });
      
      lines.push(`--------------------------------`);
      lines.push(`Sub Total : ${parseFloat(billing.subtotal_amount).toFixed(2)}`);
      lines.push(`Tax (5%)  : ${parseFloat(billing.tax_amount).toFixed(2)}`);
      lines.push(`GRAND TOT : ${parseFloat(billing.total_amount).toFixed(2)}`);
      lines.push(`================================`);
      lines.push(`\n\n\n\n\x1D\x56\x00`);

      await axios.post(`${LOCAL_PRINT_SERVICE_URL}/print`, {
        printer_name: targetPrinter,
        receipt_text: lines.join('\n')
      });
      console.log(`[Printing Worker] Dispatched Customer Invoice to printer "${targetPrinter}" successfully.`);
    } catch (err) {
      console.error(`[Printing Worker] Customer Invoice print failed for "${targetPrinter}":`, err.message);
    }
  });
}
