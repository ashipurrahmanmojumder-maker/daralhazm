import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { neon } from "@neondatabase/serverless";
import { parse } from "dotenv";
import { queryFailure, validateUrl } from "./verify-development-db.mjs";
import { hashPassword } from "../src/lib/password.ts";
import { randomToken, sha256, safeEqual } from "../src/lib/crypto.ts";
import { isEmailConfigured, sendMail } from "../src/lib/email-transport.ts";
import { registerSchema } from "../src/lib/zod.ts";

const site = "http://127.0.0.1:3487";
const ttlMs = 15 * 60 * 1000;
const maximumChallengeAttempts = 3;
class BootstrapError extends Error {}
let stage = "configuration";

function loadDevelopmentSettings() {
  if (process.env.VERCEL || process.env.VERCEL_ENV || process.env.CI || process.env.NODE_ENV === "production") {
    throw new BootstrapError("This bootstrap requires a local development process.");
  }
  let source;
  try {
    source = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  } catch {
    throw new BootstrapError("Cannot read the repository .env.local file.");
  }
  const local = parse(source);
  for (const key of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"]) {
    const assignments = source.match(new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=`, "gm"));
    if (assignments?.length !== 1) throw new BootstrapError(`${key} must be assigned exactly once in .env.local.`);
    if (process.env[key] !== undefined && process.env[key] !== local[key]) {
      throw new BootstrapError(`PowerShell inherited a ${key} value that differs from .env.local.`);
    }
    try { validateUrl(key, local[key]); } catch {
      throw new BootstrapError(`${key} does not match the required TLS-enabled development endpoint settings.`);
    }
  }
  for (const key of ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "RESEND_API_KEY", "RESEND_FROM_EMAIL"]) {
    if (local[key]) process.env[key] = local[key];
  }
}

async function checkDevelopmentDatabase() {
  stage = "direct Neon preflight";
  const direct = neon(process.env.DATABASE_URL_UNPOOLED);
  let identity;
  const timeout = AbortSignal.timeout(15000);
  try {
    [identity] = await direct.query(
      'SELECT current_database() AS database_name, count(*)::int AS users FROM public."User"',
      [],
      { fetchOptions: { signal: timeout } },
    );
  } catch (error) {
    if (timeout.aborted) throw new BootstrapError("Direct Neon preflight timed out after 15 seconds.");
    const reason = queryFailure("direct", error);
    throw new BootstrapError(`Direct Neon preflight failed. ${reason.message}`);
  }
  if (identity?.database_name !== "neondb") throw new BootstrapError("Direct Neon preflight did not return neondb.");
  if (identity.users !== 0) throw new BootstrapError("Development User table is not empty. Bootstrap stopped.");

  stage = "Prisma development adapter loading";
  let prisma;
  try {
    ({ prisma } = await import("../src/lib/db.ts"));
  } catch (error) {
    const code = ["ERR_MODULE_NOT_FOUND", "MODULE_NOT_FOUND", "ERR_DLOPEN_FAILED"].includes(error?.code)
      ? ` (${error.code})` : "";
    throw new BootstrapError(`Could not load the local Prisma development adapter${code}.`);
  }
  stage = "pooled Prisma preflight";
  try {
    let users;
    try {
      users = await prisma.user.count();
    } catch (error) {
      const code = /^P\d{4}$/.test(error?.code ?? "") ? ` (${error.code})` : "";
      const reason = queryFailure("pooled", error);
      throw new BootstrapError(`Pooled Prisma preflight failed${code}. ${reason.message}`);
    }
    if (users !== 0) throw new BootstrapError("The pooled development User table is not empty. Bootstrap stopped.");
  } catch (error) {
    await prisma.$disconnect().catch(() => {});
    throw error;
  }
  console.log("Read-only preflight passed on both development connections. The User table is empty.");
  return { direct, prisma };
}

async function initialize() {
  const preflightOnly = process.argv[2] === "--preflight";
  if (!preflightOnly && (!process.stdin.isTTY || !process.stdout.isTTY)) {
    throw new BootstrapError("Run this script in your own interactive local terminal.");
  }
  loadDevelopmentSettings();
  const approvedRecipientHash = process.argv[2];
  if (!preflightOnly && !/^[a-f0-9]{64}$/.test(approvedRecipientHash ?? "")) {
    throw new BootstrapError("The approved recipient fingerprint is required.");
  }
  process.env.NODE_ENV ??= "development";
  if (!isEmailConfigured() || process.env.RESEND_FROM_EMAIL !== "onboarding@resend.dev") {
    throw new BootstrapError("The approved Resend development sender is required.");
  }
  const { direct, prisma } = await checkDevelopmentDatabase();
  if (preflightOnly) {
    await prisma.$disconnect();
    return;
  }
  stage = "private terminal initialization";
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, callback) {
      if (!hidden) process.stdout.write(chunk);
      callback();
    },
  });
  output.columns = process.stdout.columns;
  const input = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  const cancelled = new AbortController();
  input.on("SIGINT", () => cancelled.abort());
  async function privateInput(prompt, options = {}) {
    hidden = true;
    process.stdout.write(prompt);
    try { return await input.question("", options); } finally {
      hidden = false;
      process.stdout.write("\n");
    }
  }
  function readField(prompt, { masked = false } = {}) {
    const options = { signal: cancelled.signal };
    return masked ? privateInput(prompt, options) : input.question(prompt, options);
  }
  async function validatedField(prompt, schema, message, options) {
    for (;;) {
      const result = schema.safeParse(await readField(prompt, options));
      if (result.success) return result.data;
      console.log(message);
    }
  }
  try {
    stage = "private account details";
    const { firstName: firstNameSchema, lastName: lastNameSchema, email: emailSchema, phoneNumber: phoneSchema, password: passwordSchema } = registerSchema.shape;
    const firstName = await validatedField("Administrator first name: ", firstNameSchema, "Invalid first name. Enter 1–100 characters.");
    const lastName = await validatedField("Administrator last name: ", lastNameSchema, "Invalid last name. Enter 1–100 characters.");
    const recipientDigest = Buffer.from(approvedRecipientHash, "hex").toString("base64url");
    let approvedEmail;
    for (;;) {
      approvedEmail = await validatedField("Approved Resend account email (hidden): ", emailSchema, "Invalid email format.", { masked: true });
      if (safeEqual(sha256(approvedEmail), recipientDigest)) break;
      console.log("Email does not match the approved Resend recipient.");
    }
    const phoneNumber = await validatedField("International phone number: ", phoneSchema, "Invalid phone number. Enter 10–15 digits with an optional leading +.");
    let password;
    for (;;) {
      password = await readField("Password, 16–128 characters (hidden): ", { masked: true });
      if (password.length >= 16 && passwordSchema.safeParse(password).success) break;
      console.log(password.length < 16 ? "Password is shorter than 16 characters." : "Password exceeds 128 characters.");
    }
    while (await readField("Confirm password (hidden): ", { masked: true }) !== password) {
      console.log("Password confirmation does not match. Re-enter the confirmation exactly.");
    }
    if (await readField("Type VERIFY to send one ownership challenge before creating the development administrator: ") !== "VERIFY") {
      throw new BootstrapError("Cancelled before sending or creating an account.");
    }

    stage = "Argon2id password hashing";
    const passwordHash = await hashPassword(password);
    const token = randomToken(32);
    const digest = sha256(token);
    const challengeExpiry = AbortSignal.timeout(ttlMs);
    try {
      await sendMail({
        to: approvedEmail,
        subject: "Verify your DAR AL-HAZM development administrator mailbox",
        html: `<p>Paste this one-time challenge into the masked setup terminal on your own machine.</p><p><code>${token}</code></p><p>It expires after 15 minutes.</p>`,
      });
    } catch {
      throw new BootstrapError("Resend did not confirm acceptance. Stop and review delivery before requesting a new send approval.");
    }
    console.log("Resend accepted one verification email. Check the approved mailbox.");
    stage = "mailbox ownership verification";
    const challengeSignal = AbortSignal.any([challengeExpiry, cancelled.signal]);
    let verified = false;
    for (let attempt = 1; attempt <= maximumChallengeAttempts; attempt++) {
      let entered;
      try {
        entered = (await privateInput("Paste only the latest email challenge on one line (hidden): ", {
          signal: challengeSignal,
        })).trim();
        challengeSignal.throwIfAborted();
      } catch {
        throw new BootstrapError("Mailbox verification was interrupted or expired. No account was created.");
      }
      if (safeEqual(sha256(entered), digest)) {
        verified = true;
        break;
      }
      const remaining = maximumChallengeAttempts - attempt;
      if (remaining > 0) console.log(`Ownership challenge did not match. Attempts remaining: ${remaining}.`);
    }
    if (!verified) {
      throw new BootstrapError("Ownership challenge did not match after three attempts. No account was created.");
    }
    stage = "administrator transaction";
    const account = await prisma.$transaction(async (tx) => {
      if (await tx.user.count() !== 0) throw new BootstrapError("A user already exists. The script will not modify it.");
      return tx.user.create({
        data: {
          firstName, lastName,
          email: approvedEmail, phoneNumber,
          passwordHash, role: "ADMIN", emailVerified: true, isGuest: false,
        },
        select: { id: true },
      });
    }, { isolationLevel: "Serializable" });
    stage = "independent development database confirmation";
    const [result] = await direct`
      SELECT count(*)::int AS users,
        count(*) FILTER (WHERE id = ${account.id} AND role = 'ADMIN' AND "emailVerified" AND NOT "isGuest")::int AS verified_admins
      FROM public."User"
    `;
    if (result?.users !== 1 || result.verified_admins !== 1) {
      throw new BootstrapError("The write returned, but the direct connection did not confirm one verified administrator. Stop before retrying.");
    }
    console.log("Verified one development administrator. Sign in at " + site + "/auth/login");
  } finally {
    input.close();
    await prisma.$disconnect();
  }
}

initialize().catch((error) => {
  console.error(error instanceof BootstrapError ? error.message : `Bootstrap stopped during ${stage}. Check development state before retrying.`);
  process.exitCode = 1;
});
