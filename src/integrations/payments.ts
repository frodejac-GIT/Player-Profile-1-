import { randomUUID } from "node:crypto";
import { env } from "@/lib/env";

export type PaymentRequest = {
  reference: string;       // our id, used for idempotency and callbacks
  amountOre: number;
  phone: string;           // E.164, e.g. +4791234567
  description: string;     // shown to the payer
};
export type PaymentStatus = "created" | "authorized" | "captured" | "aborted" | "expired" | "failed";
export interface PaymentProvider {
  name: string;
  /** Push a payment request to the payer's wallet app (Vipps/MobilePay/Swish). */
  requestPayment(req: PaymentRequest): Promise<{ providerRef: string; status: PaymentStatus; redirectUrl?: string }>;
  getStatus(providerRef: string): Promise<PaymentStatus>;
}

class MockPayments implements PaymentProvider {
  name = "mock";
  async requestPayment(req: PaymentRequest) {
    console.info(`[payments:mock] request ${req.amountOre} øre from ${req.phone}: ${req.description}`);
    return { providerRef: `mock_${req.reference}`, status: "created" as const };
  }
  async getStatus() { return "captured" as const; }
}

/**
 * Vipps MobilePay ePayment API.
 * Flow: get access token → create payment with userFlow PUSH_MESSAGE to the payer's phone →
 * receive webhook / poll status → capture. Verify field names against the current API reference
 * (developer.vippsmobilepay.com) before going live; this is a starting point, not certified code.
 */
class VippsPayments implements PaymentProvider {
  name = "vipps";
  private token: { value: string; expires: number } | null = null;

  private headers(extra: Record<string, string> = {}) {
    const e = env();
    return {
      "Content-Type": "application/json",
      "Ocp-Apim-Subscription-Key": e.VIPPS_SUBSCRIPTION_KEY ?? "",
      "Merchant-Serial-Number": e.VIPPS_MERCHANT_SERIAL_NUMBER ?? "",
      "Vipps-System-Name": "flyby-player",
      "Vipps-System-Version": "0.1.0",
      ...extra,
    };
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expires > Date.now() + 60_000) return this.token.value;
    const e = env();
    const res = await fetch(`${e.VIPPS_BASE_URL}/accesstoken/get`, {
      method: "POST",
      headers: this.headers({ client_id: e.VIPPS_CLIENT_ID ?? "", client_secret: e.VIPPS_CLIENT_SECRET ?? "" }),
    });
    if (!res.ok) throw new Error(`Vipps token failed: ${res.status}`);
    const json = (await res.json()) as { access_token: string; expires_in: string | number };
    this.token = { value: json.access_token, expires: Date.now() + Number(json.expires_in) * 1000 };
    return json.access_token;
  }

  async requestPayment(req: PaymentRequest) {
    const res = await fetch(`${env().VIPPS_BASE_URL}/epayment/v1/payments`, {
      method: "POST",
      headers: this.headers({ Authorization: `Bearer ${await this.accessToken()}`, "Idempotency-Key": req.reference || randomUUID() }),
      body: JSON.stringify({
        amount: { currency: "NOK", value: req.amountOre },
        paymentMethod: { type: "WALLET" },
        customer: { phoneNumber: req.phone.replace(/^\+/, "") },
        reference: req.reference,
        userFlow: "PUSH_MESSAGE",
        paymentDescription: req.description.slice(0, 100),
      }),
    });
    if (!res.ok) throw new Error(`Vipps create payment failed: ${res.status} ${await res.text()}`);
    const json = (await res.json()) as { reference: string; redirectUrl?: string };
    return { providerRef: json.reference, status: "created" as const, redirectUrl: json.redirectUrl };
  }

  async getStatus(providerRef: string): Promise<PaymentStatus> {
    const res = await fetch(`${env().VIPPS_BASE_URL}/epayment/v1/payments/${encodeURIComponent(providerRef)}`, {
      headers: this.headers({ Authorization: `Bearer ${await this.accessToken()}` }),
    });
    if (!res.ok) throw new Error(`Vipps status failed: ${res.status}`);
    const json = (await res.json()) as { state: string };
    return ({ CREATED: "created", AUTHORIZED: "authorized", ABORTED: "aborted", EXPIRED: "expired", TERMINATED: "aborted" } as Record<string, PaymentStatus>)[json.state] ?? "failed";
  }
}

let provider: PaymentProvider | null = null;
export function payments(): PaymentProvider {
  if (!provider) provider = env().PAYMENTS_PROVIDER === "vipps" ? new VippsPayments() : new MockPayments();
  return provider;
}
