import EpsonDriver from './epson.driver.js';

export default class TVSDriver extends EpsonDriver {
  // TVS thermal printers also accept standard ESC/POS sequences.
  // We inherit Epson network socket and format logic, with potential customization if needed.
  async printReceipt(billData) {
    console.log('[TVS Print Worker] Printing with TVS Driver settings...');
    return super.printReceipt(billData);
  }
}
