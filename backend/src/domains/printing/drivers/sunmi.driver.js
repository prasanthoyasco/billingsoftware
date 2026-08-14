import { PrinterDriver } from './printer_driver.js';

export default class SunmiDriver extends PrinterDriver {
  // Handheld Sunmi devices usually print via native SDK hooks or local loopback socket.
  async getStatus() {
    console.log('[Sunmi Driver] Handheld built-in connection ok');
    return true; // Built-in printer is assumed online
  }

  async printReceipt(billData) {
    console.log(`[Sunmi Handheld Print Worker] Receipt printable trigger: ${billData.billing_no}`);
    // Simulate printing output
    return true;
  }

  async printKOT(kotData) {
    console.log(`[Sunmi Handheld Print Worker] KOT printable trigger: ${kotData.order_number}`);
    return true;
  }

  async openCashDrawer() {
    console.warn('[Sunmi Driver] Built-in printer does not support a cash drawer trigger pulse.');
    return false;
  }
}
