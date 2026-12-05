/**
 * WhatsApp Adapter Interface & Implementations
 * Provides a clean abstraction between the UI/Scheduler and WhatsApp delivery.
 * Supports:
 * 1. Direct deep-link (wa.me) for manual sending by shop owner
 * 2. Mock Adapter for simulated automated delivery with delivery logs
 * 3. Extension point ready for official WhatsApp Business Platform API (BSP)
 */

export interface WhatsAppSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  timestamp: string;
}

export interface IWhatsAppAdapter {
  sendTemplateMessage(
    recipientPhone: string,
    message: string
  ): Promise<WhatsAppSendResult>;
}

/**
 * Builds direct WhatsApp click-to-chat URL (wa.me)
 * Strips '+' prefix as required by wa.me protocol (e.g. https://wa.me/628123456789)
 */
export function buildWhatsAppChatUrl(phone: string, text: string): string {
  const digitsOnly = phone.replace(/\D/g, '');
  const encodedText = encodeURIComponent(text);
  return `https://wa.me/${digitsOnly}?text=${encodedText}`;
}

/**
 * Mock WhatsApp Adapter for testing and automated reminder simulation.
 * In a real production deployment, this would make an authenticated HTTP POST
 * to a BSP provider (e.g., Twilio, Infobip, Qiscus, or Meta Cloud API).
 */
export class MockWhatsAppAdapter implements IWhatsAppAdapter {
  async sendTemplateMessage(
    recipientPhone: string,
    _message: string
  ): Promise<WhatsAppSendResult> {
    // Simulate slight network latency
    await new Promise(resolve => setTimeout(resolve, 300));

    if (!recipientPhone || recipientPhone.length < 8) {
      return {
        success: false,
        error: 'Nomor telepon penerima tidak valid',
        timestamp: new Date().toISOString(),
      };
    }

    return {
      success: true,
      messageId: `wamid.HBgL${crypto.randomUUID().substring(0, 8)}`,
      timestamp: new Date().toISOString(),
    };
  }
}

export const defaultWhatsAppAdapter: IWhatsAppAdapter = new MockWhatsAppAdapter();
