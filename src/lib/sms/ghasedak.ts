import "server-only";

export function isGhasedakConfigured(): boolean {
  return (
    process.env.GHASEDAK_ENABLED === "true" &&
    Boolean(process.env.GHASEDAK_API_KEY) &&
    Boolean(process.env.GHASEDAK_OTP_TEMPLATE_NAME)
  );
}

function toGhasedakMobile(phoneE164: string): string {
  if (phoneE164.startsWith("+98")) return "0" + phoneE164.slice(3);
  return phoneE164.replace(/^\+/, "");
}

export async function sendGhasedakOtp(
  phoneE164: string,
  code: string,
  clientReferenceId: string,
): Promise<void> {
  if (!isGhasedakConfigured()) {
    throw new Error("GHASEDAK_NOT_CONFIGURED");
  }

  const apiKey = process.env.GHASEDAK_API_KEY;
  const templateName = process.env.GHASEDAK_OTP_TEMPLATE_NAME;
  const parameterName = process.env.GHASEDAK_OTP_PARAM_NAME || "Code";

  if (!apiKey || !templateName || !parameterName) {
    throw new Error("GHASEDAK_NOT_CONFIGURED");
  }

  let response: Response;
  try {
    response = await fetch(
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
              mobile: toGhasedakMobile(phoneE164),
              clientReferenceId,
            },
          ],
          templateName,
          inputs: [{ param: parameterName, value: code }],
          udh: true,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(4500),
      },
    );
  } catch {
    throw new Error("GHASEDAK_REQUEST_FAILED");
  }

  if (!response.ok) {
    throw new Error("GHASEDAK_PROVIDER_REJECTED");
  }

  let result: { IsSuccess?: boolean };
  try {
    result = (await response.json()) as { IsSuccess?: boolean };
  } catch {
    throw new Error("GHASEDAK_INVALID_RESPONSE");
  }

  if (result.IsSuccess !== true) {
    throw new Error("GHASEDAK_PROVIDER_REJECTED");
  }
}
