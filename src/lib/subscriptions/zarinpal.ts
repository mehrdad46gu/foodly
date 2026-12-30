import "server-only";

export type ZarinpalVerification = { code: number; referenceId: string | null };

type JsonRecord = Record<string, unknown>;

export class ZarinpalError extends Error {
  constructor(message: string, readonly gatewayCode?: number) {
    super(message);
    this.name = "ZarinpalError";
  }
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getEnvironment(): "sandbox" | "production" {
  const value = process.env.ZARINPAL_ENV ?? "sandbox";
  if (value !== "sandbox" && value !== "production") {
    throw new ZarinpalError("ZARINPAL_ENV must be sandbox or production.");
  }
  return value;
}

function getMerchantId(): string {
  const value = process.env.ZARINPAL_MERCHANT_ID?.trim() ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new ZarinpalError("A valid server-side ZARINPAL_MERCHANT_ID is required.");
  }
  return value;
}

function getApiBase(environment: "sandbox" | "production"): string {
  return environment === "sandbox"
    ? "https://sandbox.zarinpal.com/pg/v4/payment"
    : "https://api.zarinpal.com/pg/v4/payment";
}

function getPaymentBase(environment: "sandbox" | "production"): string {
  return environment === "sandbox"
    ? "https://sandbox.zarinpal.com/pg/StartPay"
    : "https://www.zarinpal.com/pg/StartPay";
}

function validateAmountRial(amountRial: number): void {
  if (!Number.isSafeInteger(amountRial) || amountRial <= 0) {
    throw new ZarinpalError("Payment amount must be a positive safe integer in Rial.");
  }
}

function validateCallbackUrl(callbackUrl: string): void {
  let parsed: URL;
  try { parsed = new URL(callbackUrl); }
  catch { throw new ZarinpalError("The payment callback URL is invalid."); }
  const localHttp = parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (parsed.protocol !== "https:" && !localHttp) {
    throw new ZarinpalError("The payment callback URL must use HTTPS.");
  }
}

async function postGateway(endpoint: "request.json" | "verify.json", payload: JsonRecord): Promise<JsonRecord> {
  const environment = getEnvironment();
  const response = await fetch(getApiBase(environment) + "/" + endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  let body: unknown;
  try { body = await response.json(); }
  catch { throw new ZarinpalError("ZarinPal returned an unreadable response."); }
  if (!isRecord(body)) throw new ZarinpalError("ZarinPal returned an unexpected response.");
  if (!response.ok) {
    const errors = isRecord(body.errors) ? body.errors : null;
    const message = typeof errors?.message === "string" ? errors.message : "ZarinPal HTTP error " + response.status + ".";
    const code = typeof errors?.code === "number" ? errors.code : undefined;
    throw new ZarinpalError(message, code);
  }
  return body;
}

export async function requestZarinpalPayment(input: { amountRial: number; description: string; callbackUrl: string }): Promise<{ authority: string; paymentUrl: string }> {
  validateAmountRial(input.amountRial);
  validateCallbackUrl(input.callbackUrl);
  const description = input.description.trim().slice(0, 255);
  if (!description) throw new ZarinpalError("A payment description is required.");
  const environment = getEnvironment();
  const body = await postGateway("request.json", {
    merchant_id: getMerchantId(),
    amount: input.amountRial,
    description,
    callback_url: input.callbackUrl,
  });
  const data = isRecord(body.data) ? body.data : null;
  const code = typeof data?.code === "number" ? data.code : undefined;
  const authority = typeof data?.authority === "string" ? data.authority : "";
  if (code !== 100 || !/^[A-Za-z0-9_-]{8,64}$/.test(authority)) {
    const errors = isRecord(body.errors) ? body.errors : null;
    const message = typeof errors?.message === "string" ? errors.message : "ZarinPal did not create a payment authority.";
    throw new ZarinpalError(message, code);
  }
  return { authority, paymentUrl: getPaymentBase(environment) + "/" + encodeURIComponent(authority) };
}

export async function verifyZarinpalPayment(input: { amountRial: number; authority: string }): Promise<ZarinpalVerification> {
  validateAmountRial(input.amountRial);
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(input.authority)) throw new ZarinpalError("The payment authority is invalid.");
  const body = await postGateway("verify.json", {
    merchant_id: getMerchantId(),
    amount: input.amountRial,
    authority: input.authority,
  });
  const data = isRecord(body.data) ? body.data : null;
  const code = typeof data?.code === "number" ? data.code : NaN;
  if (!Number.isInteger(code)) throw new ZarinpalError("ZarinPal verification response has no valid code.");
  const rawReference = data?.ref_id;
  const referenceId = typeof rawReference === "number" || typeof rawReference === "string" ? String(rawReference) : null;
  return { code, referenceId };
}