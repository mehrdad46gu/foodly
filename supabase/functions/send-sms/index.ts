import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

type SmsHookPayload = {
  user?: { phone?: string };
  sms?: { otp?: string };
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function toGhasedakMobile(phoneE164: string): string {
  if (phoneE164.startsWith("+98")) return "0" + phoneE164.slice(3);
  return phoneE164.replace(/^\+/, "");
}

function verifyHook(payload: string, headers: Headers): SmsHookPayload | null {
  const configured = Deno.env.get("SEND_SMS_HOOK_SECRET");
  if (!configured) return null;

  const standardHeaders = Object.fromEntries(headers);
  for (const rawSecret of configured.split("|")) {
    const secret = rawSecret.trim().replace(/^v1,whsec_/, "");
    if (!secret) continue;
    try {
      const webhook = new Webhook(secret);
      return webhook.verify(payload, standardHeaders) as SmsHookPayload;
    } catch {
      // Try the next secret to support a controlled signing-secret rotation.
    }
  }
  return null;
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" });

  const payload = await request.text();
  const event = verifyHook(payload, request.headers);
  if (!event) return json(401, { error: "invalid_hook_signature" });

  if (Deno.env.get("GHASEDAK_ENABLED") !== "true") {
    return json(503, { error: "sms_provider_not_enabled" });
  }

  const apiKey = Deno.env.get("GHASEDAK_API_KEY");
  const templateName = Deno.env.get("GHASEDAK_OTP_TEMPLATE_NAME");
  const parameterName = Deno.env.get("GHASEDAK_OTP_PARAM_NAME") || "Code";
  const phone = event.user?.phone;
  const otp = event.sms?.otp;

  if (
    !apiKey ||
    !templateName ||
    !phone ||
    !/^\+[1-9][0-9]{7,14}$/.test(phone) ||
    !otp ||
    !/^\d{4,8}$/.test(otp)
  ) {
    return json(400, { error: "invalid_sms_hook_payload" });
  }

  try {
    const providerResponse = await fetch(
      "https://gateway.ghasedak.me/rest/api/v1/WebService/SendOtpSMS",
      {
        method: "POST",
        headers: {
          ApiKey: apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          receptors: [
            {
              mobile: toGhasedakMobile(phone),
              clientReferenceId: request.headers.get("webhook-id") || crypto.randomUUID(),
            },
          ],
          templateName,
          inputs: [{ param: parameterName, value: otp }],
          udh: true,
        }),
        signal: AbortSignal.timeout(4200),
      },
    );

    if (!providerResponse.ok) {
      return json(502, { error: "sms_provider_rejected_request" });
    }

    const result = await providerResponse.json() as { IsSuccess?: boolean };
    if (result.IsSuccess !== true) {
      return json(502, { error: "sms_provider_rejected_request" });
    }

    return json(200, {});
  } catch {
    return json(502, { error: "sms_provider_unavailable" });
  }
});
