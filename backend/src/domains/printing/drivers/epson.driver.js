import { PrinterDriver } from './printer_driver.js';
import net from 'net';

export default class EpsonDriver extends PrinterDriver {
  /**
   * Ping network printer over TCP port (usually 9100)
   */
  async getStatus() {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      socket.setTimeout(1500); // 1.5 seconds timeout

      socket.on('connect', () => {
        socket.destroy();
        resolve(true);
      });

      socket.on('timeout', () => {
        socket.destroy();
        resolve(false);
      });

      socket.on('error', () => {
        socket.destroy();
        resolve(false);
      });

      const host = this.config.ip || '192.168.1.100';
      const port = this.config.port || 9100;
      socket.connect(port, host);
    });
  }

  /**
   * Helper to write raw buffers to the network printer
   */
  async sendRaw(buffer) {
    const isOnline = await this.getStatus();
    if (!isOnline) {
      console.warn(`[Epson Print Simulator] Printer at ${this.config.ip} is offline. Logging output:`);
      console.log(buffer.toString('utf8').replace(/[\x00-\x1F]/g, '')); // Print clean text without ESC controls
      return true; // Simulate success
    }

    return new Promise((resolve, reject) => {
      const socket = new net.Socket();
      const host = this.config.ip;
      const port = this.config.port || 9100;

      socket.connect(port, host, () => {
        socket.write(buffer, () => {
          socket.end();
          resolve(true);
        });
      });

      socket.on('error', (err) => {
        socket.destroy();
        reject(err);
      });
    });
  }

  /**
   * Print receipt in ESC/POS format
   */
  async printReceipt(billData) {
    const esc = '\x1B';
    const gs = '\x1D';
    const init = esc + '@';
    const alignCenter = esc + 'a\x01';
    const alignLeft = esc + 'a\x00';
    const boldOn = esc + 'E\x01';
    const boldOff = esc + 'E\x00';
    const doubleSize = gs + '!\x11';
    const normalSize = gs + '!\x00';
    const cut = gs + 'V\x41\x03'; // Cut paper half

    let lines = [];
    lines.push(init);
    lines.push(alignCenter + doubleSize + boldOn + 'RHR HOTEL' + boldOff + normalSize);
    lines.push('Coimbatore, Tamil Nadu');
    lines.push('--------------------------------');
    lines.push(alignLeft);
    lines.push(`Bill No   : ${billData.billing_no}`);
    lines.push(`Date      : ${new Date(billData.createdAt).toLocaleString()}`);
    lines.push(`Table     : ${billData.counter_no || 'Takeaway'}`);
    lines.push('--------------------------------');
    lines.push('Item Name           Qty   Amount');
    lines.push('--------------------------------');

    if (billData.items) {
      for (const item of billData.items) {
        const name = (item.product_name || '').padEnd(18, ' ').substring(0, 18);
        const qty = item.quantity.toString().padStart(3, ' ');
        const total = parseFloat(item.total_price || 0).toFixed(2).padStart(8, ' ');
        lines.push(`${name}${qty}${total}`);
      }
    }

    lines.push('--------------------------------');
    lines.push(alignCenter + boldOn);
    lines.push(`Sub Total : ${parseFloat(billData.subtotal_amount).toFixed(2)}`);
    lines.push(`Tax (5%)  : ${parseFloat(billData.tax_amount).toFixed(2)}`);
    lines.push(doubleSize + `TOTAL     : ${parseFloat(billData.total_amount).toFixed(2)}` + normalSize);
    lines.push(boldOff + '\n');
    lines.push('Thank you! Visit again.');
    lines.push('\n\n\n\n');
    lines.push(cut);

    const buffer = Buffer.from(lines.join('\n'), 'utf8');
    return this.sendRaw(buffer);
  }

  /**
   * Print KOT
   */
  async printKOT(kotData) {
    const esc = '\x1B';
    const gs = '\x1D';
    const init = esc + '@';
    const alignCenter = esc + 'a\x01';
    const alignLeft = esc + 'a\x00';
    const boldOn = esc + 'E\x01';
    const boldOff = esc + 'E\x00';
    const doubleSize = gs + '!\x11';
    const normalSize = gs + '!\x00';
    const cut = gs + 'V\x41\x03';

    let lines = [];
    lines.push(init);
    lines.push(alignCenter + doubleSize + boldOn + 'KOT TICKET' + boldOff + normalSize);
    lines.push(`Order No  : ${kotData.order_number}`);
    lines.push(`Table No  : ${kotData.table_number}`);
    lines.push(`Waiter    : ${kotData.waiter_name || 'System'}`);
    lines.push(`Time      : ${new Date().toLocaleTimeString()}`);
    lines.push('--------------------------------');
    lines.push(alignLeft + boldOn);
    
    if (kotData.items) {
      for (const item of kotData.items) {
        lines.push(`${item.quantity} x ${item.product_name}`);
        if (item.modifiers && item.modifiers.length > 0) {
          lines.push(`  * ${item.modifiers.join(', ')}`);
        }
      }
    }
    
    lines.push(boldOff + '--------------------------------');
    lines.push('\n\n\n\n');
    lines.push(cut);

    const buffer = Buffer.from(lines.join('\n'), 'utf8');
    return this.sendRaw(buffer);
  }

  /**
   * Open cash drawer via drawer pulse command
   */
  async openCashDrawer() {
    const pulseCommand = Buffer.from([0x1B, 0x70, 0x00, 0x19, 0xFA]);
    return this.sendRaw(pulseCommand);
  }
}
