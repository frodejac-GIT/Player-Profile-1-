import { env } from "@/lib/env";

export interface SmsSender { send(to: string, text: string): Promise<void> }
export interface EmailSender { send(to: string, subject: string, text: string, html?: string): Promise<void> }

// Mock senders log instead of sending. Add real adapters (e.g. Twilio, Sendgrid, Postmark)
// next to these and select them with SMS_PROVIDER / EMAIL_PROVIDER.
const mockSms: SmsSender = { async send(to, text) { console.info(`[sms:mock] → ${to}: ${text}`); } };
const mockEmail: EmailSender = { async send(to, subject, text) { console.info(`[email:mock] → ${to}: ${subject}\n${text}`); } };

export function sms(): SmsSender { return env().SMS_PROVIDER === "mock" ? mockSms : mockSms; }
export function email(): EmailSender { return env().EMAIL_PROVIDER === "mock" ? mockEmail : mockEmail; }
