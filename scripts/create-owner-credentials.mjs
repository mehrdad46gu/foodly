import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline";

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = (label) => new Promise((resolve) => rl.question(label, resolve));

const password = await ask("Choose a strong owner password (input is visible): ");
rl.close();
if (password.length < 16 || password.length > 256) {
  console.error("Password must be between 16 and 256 characters.");
  process.exit(1);
}

const salt = randomBytes(16);
const digest = scryptSync(password, salt, 64);
console.log("\nAdd these values as private Render environment variables. Do not commit them:");
console.log(`FOODLY_OWNER_PASSWORD_HASH=scrypt:${salt.toString("base64url")}:${digest.toString("base64url")}`);
console.log(`FOODLY_OWNER_LOGIN_SLUG=${randomBytes(24).toString("base64url")}`);
console.log(`FOODLY_OWNER_SESSION_SECRET=${randomBytes(48).toString("base64url")}`);
