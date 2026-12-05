// Read-only local connectivity check. Never use production or preview credentials.
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
config({ path: ".env.local" });
config();
const expected = "ep-lucky-pine-bbofj4f1.c-15.us-east-1.aws.neon.tech";
async function main() {
  if (process.env.VERCEL || process.env.CI) throw new Error("Local development only");
  for (const key of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"]) {
    const value = process.env[key];
    if (!value) throw new Error("Missing " + key);
    const url = new URL(value);
    const host = key === "DATABASE_URL" ? expected.replace(".", "-pooler.") : expected;
    if (url.protocol !== "postgresql:" || url.hostname !== host || url.pathname !== "/neondb" || !["require","verify-full"].includes(url.searchParams.get("sslmode"))) throw new Error("Development endpoint or TLS mismatch: " + key);
    const sql = neon(value);
    const result = await sql`SELECT current_database() AS db, current_setting('server_version') AS version`;
    if (result[0]?.db !== "neondb") throw new Error("Wrong database");
    console.log(key + ": development connection verified");
  }
}
main().catch(() => { console.error("Connection check failed; inspect local environment privately."); process.exitCode = 1; });
