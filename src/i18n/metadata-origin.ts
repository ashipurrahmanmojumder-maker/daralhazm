import { deploymentEnvironment } from "@/src/lib/deployment-environment.mjs";

export function storefrontMetadataBase(env: NodeJS.ProcessEnv = process.env): URL {
  if (deploymentEnvironment(env) === "preview") {
    if (!env.VERCEL_ENV) return new URL(env.APP_URL ?? "");
    const host = env.VERCEL_URL;
    if (host && /^[a-z0-9-]+\.vercel\.app$/i.test(host)) {
      return new URL(`https://${host}`);
    }
    throw new Error("Vercel Preview hostname unavailable");
  }

  return new URL(env.NEXT_PUBLIC_URL || env.NEXT_PUBLIC_BASE_URL || env.APP_URL || "http://localhost:3000");
}
