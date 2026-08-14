/**
 * Base PrinterDriver interface representing a physical printer connection.
 * Different brand drivers (Epson, TVS, XPrinter, Sunmi) must extend this class
 * and implement its methods.
 */
export class PrinterDriver {
  constructor(config = {}) {
    this.config = config; // Contains printer IP, port, or serial path
  }

  /**
   * Check connection status of the printer
   * @returns {Promise<boolean>} True if online, false if offline/error
   */
  async getStatus() {
    throw new Error('Method getStatus() must be implemented by driver');
  }

  /**
   * Print a customer receipt
   * @param {Object} billData The bill invoice payload
   * @returns {Promise<boolean>} True if print succeeded
   */
  async printReceipt(billData) {
    throw new Error('Method printReceipt() must be implemented by driver');
  }

  /**
   * Print a Kitchen Order Ticket (KOT)
   * @param {Object} kotData The kitchen order ticket payload
   * @returns {Promise<boolean>} True if print succeeded
   */
  async printKOT(kotData) {
    throw new Error('Method printKOT() must be implemented by driver');
  }

  /**
   * Open the cash drawer connected to this printer
   * @returns {Promise<boolean>} True if cash drawer triggered successfully
   */
  async openCashDrawer() {
    throw new Error('Method openCashDrawer() must be implemented by driver');
  }
}
