import { databaseConnection } from "./deployment-environment.mjs";

export function previewCodEnabled(env = process.env) {
  if (env.PREVIEW_COD_LIFECYCLE_ENABLED !== "true") return false;
  if (env.NODE_ENV !== "production" || env.APP_DEPLOYMENT_ENV !== "preview" || env.VERCEL || env.VERCEL_ENV ||
      env.RENDER_SERVICE_ID !== "srv-dcghasrl550s73f3l3ng" ||
      env.SEO_INDEXING_ENABLED === "true" || env.RESEND_API_KEY) {
    throw new Error("Invalid COD Preview configuration");
  }
  databaseConnection(env);
  return true;
}
