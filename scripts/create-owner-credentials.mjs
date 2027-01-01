import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline";

if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error("Run this script in an interactive terminal.");
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const askHidden = async (label) => {
  process.stdout.write(label);
  try {
    execFileSync("stty", ["-echo"], { stdio: "inherit" });
    const value = await new Promise((resolve) => rl.question("", resolve));
    return value;
  } finally {
    execFileSync("stty", ["echo"], { stdio: "inherit" });
    process.stdout.write("\n");
  }
};

let password;
try {
  password = await askHidden("Choose a strong owner password (input hidden): ");
  const confirmation = await askHidden("Confirm owner password (input hidden): ");

  if (password !== confirmation) {
    console.error("Passwords do not match.");
    process.exitCode = 1;
  } else if (password.length < 16 || password.length > 256) {
    console.error("Password must be between 16 and 256 characters.");
    process.exitCode = 1;
  } else {
    const salt = randomBytes(16);
    const digest = scryptSync(password, salt, 64);
    console.log("\nAdd these values as private Render environment variables. Do not commit them:");
    console.log(`FOODLY_OWNER_PASSWORD_HASH=scrypt:${salt.toString("base64url")}:${digest.toString("base64url")}`);
    console.log(`FOODLY_OWNER_LOGIN_SLUG=${randomBytes(24).toString("base64url")}`);
    console.log(`FOODLY_OWNER_SESSION_SECRET=${randomBytes(48).toString("base64url")}`);
  }
} finally {
  password = undefined;
  rl.close();
}
