import { env } from "@/lib/env";

export interface SmsSender { send(to: string, text: string): Promise<void> }
export interface EmailSender { send(to: string, subject: string, text: string, html?: string): Promise<void> }

// Mock senders log instead of sending. Real adapters are selected with SMS_PROVIDER / EMAIL_PROVIDER.
const mockSms: SmsSender = { async send(to, text) { console.info(`[sms:mock] → ${to}: ${text}`); } };
const mockEmail: EmailSender = { async send(to, subject, text) { console.info(`[email:mock] → ${to}: ${subject}\n${text}`); } };

/** Resend (https://resend.com/docs/api-reference/emails/send-email): one HTTPS call, no SDK needed. */
const resendEmail: EmailSender = {
  async send(to, subject, text, html) {
    const { RESEND_API_KEY, EMAIL_FROM } = env();
    if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, text, ...(html ? { html } : {}) }),
    });
    if (!res.ok) throw new Error(`resend ${res.status}: ${await res.text().catch(() => "")}`);
  },
};

export function sms(): SmsSender { return mockSms; } // add Twilio/Sveve etc. here when FEATURE_SMS_LOGIN is turned on
export function email(): EmailSender { return env().EMAIL_PROVIDER === "resend" ? resendEmail : mockEmail; }
