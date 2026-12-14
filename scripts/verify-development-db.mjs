import { config, parse } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { lookup } from "node:dns/promises";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const localEnvPath = resolve(projectRoot, ".env.local");
const fallbackEnvPath = resolve(projectRoot, ".env");
const keys = ["DATABASE_URL", "DATABASE_URL_UNPOOLED"];
const expectedHosts = {
  DATABASE_URL: "ep-lucky-pine-bbofj4f1-pooler.c-15.us-east-1.aws.neon.tech",
  DATABASE_URL_UNPOOLED: "ep-lucky-pine-bbofj4f1.c-15.us-east-1.aws.neon.tech",
};
const expectedDatabase = "neondb";
const expectedRole = "neondb_owner";
const placeholderPassword = /(placeholder|changeme|your[_-]?password|example|password123|replace[_-]?me)/i;

class VerificationError extends Error {
  constructor(category, key, message, code) {
    super(message);
    this.category = category;
    this.key = key;
    this.code = code;
  }
}

function countAssignments(contents, key) {
  const expression = new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=`, "gm");
  return [...contents.matchAll(expression)].length;
}

function safeCode(error) {
  const candidate = error?.code;
  return typeof candidate === "string" && /^(?:[A-Z][A-Z0-9_]{1,31}|[0-9A-Z]{5})$/.test(candidate)
    ? candidate
    : undefined;
}

function errorChain(error) {
  const result = [];
  const pending = [error];
  const seen = new Set();
  while (pending.length && result.length < 8) {
    const current = pending.shift();
    if (!current || typeof current !== "object" || seen.has(current)) continue;
    seen.add(current);
    result.push(current);
    pending.push(current.cause, current.sourceError);
  }
  return result;
}

function queryFailure(key, error) {
  const chain = errorChain(error);
  const codes = chain.map((item) => item.code).filter((code) => typeof code === "string");
  const sqlState = codes.find((code) => /^[0-9A-Z]{5}$/.test(code));
  const messages = chain.map((item) => typeof item.message === "string" ? item.message : "").join(" ");
  const httpStatus = Number(messages.match(/HTTP status (\d{3})/i)?.[1]);
  const code = codes.find((candidate) => /^(?:[A-Z][A-Z0-9_]{1,31}|[0-9A-Z]{5})$/.test(candidate));

  if ((sqlState && sqlState.startsWith("28")) || httpStatus === 401 || httpStatus === 403 ||
      /password authentication failed|authentication failed|not authorized/i.test(messages)) {
    return new VerificationError("authentication", key, "The development endpoint rejected authentication.", sqlState ?? code);
  }
  if (sqlState?.startsWith("08")) {
    return new VerificationError("network", key, "The database reported a connection failure.", sqlState);
  }
  if (codes.some((candidate) => /^(ENOTFOUND|EAI_AGAIN|ENODATA|EAI_FAIL)$/.test(candidate))) {
    return new VerificationError("DNS", key, "The database service hostname could not be resolved.", code);
  }
  if (codes.some((candidate) => /^(ERR_TLS|ERR_SSL|CERT_|DEPTH_ZERO_SELF_SIGNED_CERT)/.test(candidate)) ||
      /certificate|tls|ssl/i.test(messages)) {
    return new VerificationError("SSL", key, "The HTTPS/TLS connection failed certificate or handshake validation.", code);
  }
  if (codes.some((candidate) => /^(ECONNREFUSED|ECONNRESET|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|ECONNABORTED|UND_ERR_)/.test(candidate)) ||
      (httpStatus >= 500 && httpStatus < 600)) {
    return new VerificationError("network", key, "The development service could not be reached.", code ?? (httpStatus ? `HTTP_${httpStatus}` : undefined));
  }
  if (sqlState) {
    return new VerificationError("SQL", key, "The read-only query was rejected by PostgreSQL.", sqlState);
  }
  if (httpStatus >= 400 && httpStatus < 500) {
    return new VerificationError("configuration", key, "The Neon query service rejected the request.", `HTTP_${httpStatus}`);
  }
  return new VerificationError("network", key, "The read-only request failed; sensitive error details were suppressed.", code);
}

function validateUrl(key, value) {
  if (!value) {
    throw new VerificationError("configuration", key, "The value is missing from .env.local.");
  }
  if (/^psql\s+/i.test(value)) {
    throw new VerificationError("configuration", key, "Remove the psql command prefix; provide only the PostgreSQL URL.");
  }
  if (value !== value.trim()) {
    throw new VerificationError("configuration", key, "The URL has leading or trailing whitespace.");
  }
  if (value.startsWith('"') || value.endsWith('"') || value.startsWith("'") || value.endsWith("'")) {
    throw new VerificationError("configuration", key, "The URL has an unmatched leading or trailing quote.");
  }
  if (/["\r\n]/.test(value)) {
    throw new VerificationError("configuration", key, "The URL contains an unsupported quote or line break.");
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new VerificationError("configuration", key, "The value is not a valid PostgreSQL URL.");
  }

  if (url.protocol !== "postgresql:") {
    throw new VerificationError("configuration", key, "The URL scheme must be postgresql.");
  }
  if (url.hostname !== expectedHosts[key]) {
    throw new VerificationError("configuration", key, "The hostname does not match the fixed development endpoint; no request was made.");
  }
  if (url.pathname !== `/${expectedDatabase}` || url.hash) {
    throw new VerificationError("configuration", key, "The database path or URL fragment is invalid.");
  }
  if (url.port && url.port !== "5432") {
    throw new VerificationError("configuration", key, "The PostgreSQL port is not the expected default port.");
  }

  let username;
  let password;
  try {
    username = decodeURIComponent(url.username);
    password = decodeURIComponent(url.password);
  } catch {
    throw new VerificationError("configuration", key, "The URL credentials are malformed.");
  }
  if (username !== expectedRole || !password || placeholderPassword.test(password)) {
    throw new VerificationError("configuration", key, "The database role or password is missing or looks like a placeholder.");
  }

  const sslModes = url.searchParams.getAll("sslmode");
  if (sslModes.length !== 1 || !["require", "verify-full"].includes(sslModes[0])) {
    throw new VerificationError("configuration", key, "TLS must be configured with sslmode=require or sslmode=verify-full.");
  }

  return { key, url };
}

async function loadAndValidateConfiguration() {
  if (process.env.VERCEL || process.env.CI) {
    throw new VerificationError("safety", undefined, "Refusing database checks outside a local development process.");
  }

  let localContents;
  try {
    localContents = await readFile(localEnvPath, "utf8");
  } catch {
    throw new VerificationError("configuration", undefined, ".env.local is missing or unreadable.");
  }

  const localValues = parse(localContents);
  const inheritedValues = new Map(keys.map((key) => [
    key,
    Object.prototype.hasOwnProperty.call(process.env, key) ? process.env[key] : undefined,
  ]));

  for (const key of keys) {
    if (countAssignments(localContents, key) !== 1) {
      throw new VerificationError("configuration", key, ".env.local must contain exactly one assignment.");
    }
  }

  let fallbackContents = "";
  try {
    fallbackContents = await readFile(fallbackEnvPath, "utf8");
  } catch {
    // .env is optional; .env.local is required for this local-only check.
  }
  for (const key of keys) {
    if (fallbackContents && countAssignments(fallbackContents, key) > 1) {
      throw new VerificationError("configuration", key, ".env contains duplicate database-variable assignments.");
    }
  }

  config({ path: localEnvPath, quiet: true });
  config({ path: fallbackEnvPath, quiet: true });

  const validated = [];
  const validationErrors = [];
  for (const key of keys) {
    const fileValue = localValues[key];
    if (!fileValue) {
      validationErrors.push(new VerificationError("configuration", key, "The variable is not set in .env.local."));
      continue;
    }

    const inherited = inheritedValues.get(key);
    if (inherited !== undefined && inherited !== fileValue) {
      validationErrors.push(new VerificationError("configuration", key, "A Windows/process environment variable overrides the .env.local value."));
      continue;
    }
    if (process.env[key] !== fileValue) {
      validationErrors.push(new VerificationError("configuration", key, "The effective environment value differs from .env.local."));
      continue;
    }

    const source = inherited === undefined ? ".env.local" : "process environment (matches .env.local)";
    console.error(`[configuration] ${key}: source=${source}; duplicates=0.`);
    try {
      validated.push(validateUrl(key, fileValue));
    } catch (error) {
      validationErrors.push(error);
    }
  }
  if (validationErrors.length) {
    for (const error of validationErrors) {
      console.error(`[${error.category}] ${error.key}: ${error.message}`);
    }
    return null;
  }
  return validated;
}

async function verifyConnection({ key, url }) {
  // The Neon HTTP driver resolves the regional API hostname derived from this fixed endpoint.
  const apiHost = url.hostname.replace(/^[^.]+\./, "api.");
  try {
    await lookup(apiHost);
  } catch (error) {
    throw new VerificationError("DNS", key, "The Neon regional API hostname could not be resolved.", safeCode(error));
  }

  try {
    const sql = neon(url.href, { fetchOptions: { signal: AbortSignal.timeout(15000) } });
    const [result] = await sql`SELECT current_database() AS database_name`;
    if (result?.database_name !== expectedDatabase) {
      throw new VerificationError("safety", key, "The connection returned an unexpected database; no further query was made.");
    }
    console.log(`[connection] ${key}: read-only development query succeeded.`);
  } catch (error) {
    if (error instanceof VerificationError) throw error;
    throw queryFailure(key, error);
  }
}

async function main() {
  const connections = await loadAndValidateConfiguration();
  if (!connections) {
    process.exitCode = 1;
    return;
  }
  const failures = [];

  for (const connection of connections) {
    try {
      await verifyConnection(connection);
    } catch (error) {
      failures.push(error);
      const code = error.code ? ` (${error.code})` : "";
      console.error(`[${error.category}] ${error.key}: ${error.message}${code}`);
    }
  }

  if (failures.length) process.exitCode = 1;
}

function isLoopbackFixture(value) {
  try {
    const url = new URL(value);
    return url.protocol === "postgresql:" &&
      (url.hostname === "127.0.0.1" || url.hostname === "[::1]") &&
      url.port === "1" && !url.search && !url.hash;
  } catch {
    return false;
  }
}

function assertDevelopmentDatabaseEnvironment(env) {
  // Fictional storefront fixtures may use inert URLs only when both are loopback.
  if (env.NEXT_PUBLIC_PERFUME_PREVIEW === "true" && keys.every(key => isLoopbackFixture(env[key]))) return;

  for (const key of keys) {
    try {
      validateUrl(key, env[key]);
    } catch (error) {
      if (!(error instanceof VerificationError)) throw error;
      throw new Error("[development-db] " + key + ": " + error.message);
    }
  }
}

export { assertDevelopmentDatabaseEnvironment, queryFailure, validateUrl };

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    if (error instanceof VerificationError) {
      const key = error.key ? ` ${error.key}:` : "";
      const code = error.code ? ` (${error.code})` : "";
      console.error(`[${error.category}]${key} ${error.message}${code}`);
    } else {
      console.error("[diagnostic] Unexpected verifier error; sensitive details were suppressed.");
    }
    process.exitCode = 1;
  });
}
