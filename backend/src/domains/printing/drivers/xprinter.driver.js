import EpsonDriver from './epson.driver.js';

export default class XPrinterDriver extends EpsonDriver {
  // XPrinter is fully compatible with standard ESC/POS.
  async printReceipt(billData) {
    console.log('[XPrinter Worker] Dispatching print command via XPrinter compatibility layer...');
    return super.printReceipt(billData);
  }
}
