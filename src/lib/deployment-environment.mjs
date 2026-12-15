/** @param {NodeJS.ProcessEnv} env */
export function deploymentEnvironment(env = process.env) {
  const explicit = env.APP_DEPLOYMENT_ENV;
  const platform = env.VERCEL_ENV || undefined;
  const valid = ["development", "preview", "production"];
  if ((explicit !== undefined && !valid.includes(explicit)) ||
      (platform && !valid.includes(platform)) || (explicit && platform && explicit !== platform)) {
    throw new Error("Invalid or conflicting deployment environment");
  }
  if (explicit || platform) return explicit || platform;
  if (!env.VERCEL && ["development", "test"].includes(env.NODE_ENV ?? "")) return "development";
  throw new Error("Deployment environment is required");
}

/** @param {NodeJS.ProcessEnv} env */
export function databaseConnection(env = process.env) {
  const deployment = deploymentEnvironment(env);
  const preview = deployment === "preview";
  const fail = (/** @type {string} */ code) => Object.assign(new Error("Database endpoint or TLS configuration mismatch"), { code });
  // Existing Vercel projects can supply generic bindings through integrations.
  if (preview && !env.VERCEL_ENV && (env.DATABASE_URL || env.DATABASE_URL_UNPOOLED)) {
    throw fail("DB_BINDING_CONFLICT");
  }
  const value = preview ? env.PREVIEW_DATABASE_URL : env.DATABASE_URL || env.DATABASE_URL_UNPOOLED;
  if (!value) throw fail("DB_BINDING_MISSING");
  if (!URL.canParse(value)) throw fail("DB_BINDING_URL");
  const url = new URL(value);
  const expected = preview ? "ep-delicate-bird-bbixyhs1-pooler.c-15.us-east-1.aws.neon.tech"
    : deployment === "production" ? "ep-twilight-tooth-bbz5j0ii.c-15.us-east-1.aws.neon.tech"
      : "ep-lucky-pine-bbofj4f1.c-15.us-east-1.aws.neon.tech";
  if (!["postgres:", "postgresql:"].includes(url.protocol)) throw fail("DB_BINDING_PROTOCOL");
  if ((preview ? url.hostname : url.hostname.replace("-pooler.", ".")) !== expected ||
      (url.port && url.port !== "5432") || url.hash) throw fail("DB_BINDING_HOST");
  if (url.pathname !== "/neondb") throw fail("DB_BINDING_DATABASE");
  const modes = url.searchParams.getAll("sslmode");
  if (modes.length !== 1 || !["require", "verify-full"].includes(modes[0]) ||
      url.searchParams.getAll("sslaccept").some(mode => mode !== "strict")) throw fail("DB_BINDING_TLS");
  if (preview && !env.VERCEL_ENV && (!url.username || !url.password)) throw fail("DB_BINDING_CREDENTIALS");
  return value;
}

/** @param {NodeJS.ProcessEnv} env */
export function previewValkeyConnection(env = process.env) {
  const fail = () => new Error("Preview Valkey service unavailable");
  if (deploymentEnvironment(env) !== "preview") throw fail();
  const uri = env.PREVIEW_VALKEY_URL?.trim().replace(/^valkeys:/, "rediss:");
  if (!uri || !URL.canParse(uri)) throw fail();
  const url = new URL(uri);
  if (url.protocol !== "rediss:" || !url.hostname.endsWith(".aivencloud.com") ||
      !url.port || !url.username || !url.password || url.search || url.hash ||
      !["", "/", "/0"].includes(url.pathname) ||
      (!env.VERCEL_ENV && env.PREVIEW_VALKEY_ENDPOINT !== url.host)) throw fail();
  return { uri, hostname: url.hostname };
}
