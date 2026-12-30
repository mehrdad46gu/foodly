export type LoginIdentifier =
  | { kind: "email"; value: string }
  | { kind: "phone"; value: string };

export function normalizePhoneNumber(input: string): string | null {
  const cleaned = input.trim().replace(/[\s()-]/g, "");

  if (!cleaned) return null;

  if (/^09\d{9}$/.test(cleaned)) {
    return "+98" + cleaned.slice(1);
  }

  if (/^0098\d{10}$/.test(cleaned)) {
    return "+" + cleaned.slice(2);
  }

  if (/^98\d{10}$/.test(cleaned)) {
    return "+" + cleaned;
  }

  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }

  return null;
}

export function normalizeLoginIdentifier(input: string): LoginIdentifier | null {
  const value = input.trim();

  if (value.includes("@")) {
    const email = value.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return null;
    }
    return { kind: "email", value: email };
  }

  const phone = normalizePhoneNumber(value);
  return phone ? { kind: "phone", value: phone } : null;
}

export function isStrongPassword(password: string): boolean {
  return (
    password.length >= 12 &&
    password.length <= 128 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}
