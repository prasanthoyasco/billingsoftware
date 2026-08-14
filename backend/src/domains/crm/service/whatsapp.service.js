import axios from 'axios';

export class WhatsappService {
  /**
   * Send WhatsApp notification to customer with receipt link.
   */
  static async sendWhatsAppInvoice(phone, billingNo, totalAmount, receiptLink) {
    const phoneId = process.env.META_WHATSAPP_PHONE_NUMBER_ID || 'your_phone_id';
    const accessToken = process.env.META_WHATSAPP_ACCESS_TOKEN || 'your_permanent_access_token';

    if (phoneId === 'your_phone_id' || accessToken === 'your_permanent_access_token') {
      console.warn('[WhatsApp Service] Meta WhatsApp configuration placeholder detected. Simulating WhatsApp Invoice Dispatch.');
      console.log(`\n----------------- [WHATSAPP DISPATCH SIMULATION] -----------------`);
      console.log(`To: +91${phone}`);
      console.log(`Message: "RHR Hotel Coimbatore: Thank you for dining with us! Bill ${billingNo} total is Rs.${totalAmount}. View details and download invoice copy at ${receiptLink}"`);
      console.log(`------------------------------------------------------------------\n`);
      return true;
    }

    const cleanPhone = String(phone).replace(/[^\d]/g, '');
    const recipient = cleanPhone.startsWith('91') && cleanPhone.length === 12 ? cleanPhone : `91${cleanPhone}`;

    const url = `https://graph.facebook.com/v19.0/${phoneId}/messages`;

    const payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: recipient,
      type: "template",
      template: {
        name: "rhr_invoice_alert", // Pre-approved template name
        language: { code: "en" },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: String(billingNo) },
              { type: "text", text: `Rs.${parseFloat(totalAmount).toFixed(2)}` },
              { type: "text", text: String(receiptLink) }
            ]
          }
        ]
      }
    };

    try {
      const response = await axios.post(url, payload, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }
      });
      console.log('[WhatsApp Service] Meta Cloud dispatch successful:', response.data);
      return true;
    } catch (error) {
      console.error('[WhatsApp Service] Meta Cloud dispatch failed:', error.response?.data || error.message);
      // Fail gracefully so POS system doesn't crash if network or credentials fail
      return false;
    }
  }
}
