import { spawn } from "node:child_process";
import { databaseConnection, deploymentEnvironment, previewValkeyConnection } from "../src/lib/deployment-environment.mjs";
import { createPreviewIngress } from "./preview-ingress.mjs";

try {
  const env = process.env;
  if (env.APP_DEPLOYMENT_ENV !== "preview" || deploymentEnvironment(env) !== "preview" || env.VERCEL_ENV || env.VERCEL ||
      env.UPSTASH_REDIS_REST_URL || env.UPSTASH_REDIS_REST_TOKEN || env.RESEND_API_KEY ||
      env.SEO_INDEXING_ENABLED === "true" || env.NEXT_PUBLIC_PERFUME_PREVIEW === "true") {
    throw new Error("Conflicting protected Preview configuration");
  }
  const appUrl = env.APP_URL && new URL(env.APP_URL);
  if (!appUrl || appUrl.protocol !== "https:" || appUrl.origin !== env.APP_URL ||
      env.NEXT_PUBLIC_URL !== appUrl.origin ||
      (env.NEXT_PUBLIC_BASE_URL && env.NEXT_PUBLIC_BASE_URL !== appUrl.origin)) {
    throw new Error("Protected HTTPS origin required");
  }
  if (Buffer.byteLength(env.CSRF_COOKIE_SECRET ?? "") < 32) throw new Error("Preview CSRF secret required");
  databaseConnection(env);
  previewValkeyConnection(env);
  const stripeConfigured = Boolean(env.STRIPE_SECRET_KEY || env.STRIPE_WEBHOOK_SECRET);
  if (stripeConfigured && (!/^sk_test_[a-z0-9]{16,}$/i.test(env.STRIPE_SECRET_KEY ?? "") ||
      !/^whsec_[a-z0-9]{16,}$/i.test(env.STRIPE_WEBHOOK_SECRET ?? ""))) {
    throw new Error("Stripe must be configured as a signed sandbox");
  }

  const port = Number(env.PORT || "3000");
  const upstreamPort = 3100;
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === upstreamPort) throw new Error("Invalid ingress port");
  const ingress = createPreviewIngress({
    origin: appUrl, token: env.PILOT_INGRESS_TOKEN, upstreamPort,
    webhookSecret: stripeConfigured ? env.STRIPE_WEBHOOK_SECRET : undefined,
  });
  // Keep the ingress credential in the parent process only.
  const { PILOT_INGRESS_TOKEN: _ingressToken, ...appEnv } = env;
  ingress.once("error", () => {
    console.error("Protected Preview ingress failed to listen");
    process.exitCode = 1;
  });
  ingress.listen(port, "0.0.0.0", () => {
    const app = spawn(process.execPath, ["server.js"], {
      env: { ...appEnv, PORT: String(upstreamPort), HOSTNAME: "127.0.0.1" },
      stdio: ["ignore", "inherit", "inherit"],
    });
    app.once("error", () => {
      console.error("Protected Preview application failed to start");
      ingress.closeAllConnections();
      ingress.close();
      process.exitCode = 1;
    });
    app.once("exit", (code) => {
      ingress.closeAllConnections();
      ingress.close();
      process.exitCode = code ?? 1;
    });
    for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => {
      ingress.close();
      app.kill(signal);
    });
  });
} catch {
  console.error("Protected Preview startup rejected by configuration validation");
  process.exitCode = 1;
}
