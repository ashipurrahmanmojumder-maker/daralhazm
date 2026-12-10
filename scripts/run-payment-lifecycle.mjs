import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const job = process.argv[2];
if (!["reconcile", "submit-refunds", "email", "email-fixtures"].includes(job)) {
  process.exitCode = 2;
  console.error("Specify reconcile, submit-refunds, email or email-fixtures.");
} else {
  try {
    const config = parseEnv(readFileSync(new URL("../.env.local", import.meta.url), "utf8"));
    const key = process.env.PAYMENT_LIFECYCLE_WORKER_KEY ?? config.PAYMENT_LIFECYCLE_WORKER_KEY;
    const origin = new URL(config.APP_URL);
    if (!key || key.length < 32 || origin.origin !== "http://127.0.0.1:3487") throw Error();
    const response = await fetch(new URL("/api/internal/payment-lifecycle", origin), {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(120_000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ job, orderIds: job === "email-fixtures" ? process.argv.slice(3) : undefined }),
    });
    if (!response.ok) throw Error();
    console.log(await response.json());
  } catch {
    process.exitCode = 1;
    console.error("The guarded local lifecycle command could not complete.");
  }
}
