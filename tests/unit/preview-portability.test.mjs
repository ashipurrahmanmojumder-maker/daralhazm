import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { deploymentEnvironment, databaseConnection, previewValkeyConnection } from "../../src/lib/deployment-environment.mjs";
import { createPreviewIngress } from "../../scripts/preview-ingress.mjs";

const pooled = "ep-delicate-bird-bbixyhs1-pooler.c-15.us-east-1.aws.neon.tech";
const url = "postgresql://fixture:fixture@" + pooled + "/neondb?sslmode=require";
const endpoint = "test.aivencloud.com:21483";
const valkey = "valkeys://fixture:fixture@" + endpoint;
const env = { NODE_ENV: "production", APP_DEPLOYMENT_ENV: "preview", PREVIEW_DATABASE_URL: url, PREVIEW_VALKEY_URL: valkey, PREVIEW_VALKEY_ENDPOINT: endpoint };

test("requires explicit portable deployment and rejects invalid or conflicting metadata", () => {
  assert.throws(() => deploymentEnvironment({ NODE_ENV: "production" }), /required/);
  assert.throws(() => deploymentEnvironment({ ...env, VERCEL_ENV: "production" }), /conflicting/);
  assert.throws(() => deploymentEnvironment({ APP_DEPLOYMENT_ENV: "staging" }), /Invalid/);
  assert.equal(deploymentEnvironment({ NODE_ENV: "development" }), "development");
  assert.equal(deploymentEnvironment({ VERCEL_ENV: "preview" }), "preview");
});

test("portable Preview accepts only isolated bindings and Vercel keeps its dedicated override", () => {
  assert.equal(databaseConnection(env), url);
  assert.equal(previewValkeyConnection(env).hostname, "test.aivencloud.com");
  assert.throws(() => databaseConnection({ ...env, PREVIEW_DATABASE_URL: "" }), /mismatch/);
  assert.throws(() => databaseConnection({ ...env, DATABASE_URL: url }), { code: "DB_BINDING_CONFLICT" });
  assert.throws(() => databaseConnection({ ...env, PREVIEW_DATABASE_URL: url.replace("-pooler", "") }), { code: "DB_BINDING_HOST" });
  assert.throws(() => previewValkeyConnection({ ...env, PREVIEW_VALKEY_ENDPOINT: "" }), /unavailable/);
  assert.throws(() => previewValkeyConnection({ ...env, PREVIEW_VALKEY_URL: valkey.replace("valkeys:", "redis:") }), /unavailable/);
  assert.equal(databaseConnection({ ...env, VERCEL_ENV: "preview", DATABASE_URL: "ignored" }), url);
  assert.equal(previewValkeyConnection({ ...env, VERCEL_ENV: "preview", PREVIEW_VALKEY_ENDPOINT: "" }).hostname, "test.aivencloud.com");
});

test("real HTTP ingress protects all application paths and forwards only exact independently signed webhooks", async t => {
  const token = "z".repeat(43), secret = "test-only-signing-value";
  const auth = "Basic " + Buffer.from("preview:" + token).toString("base64");
  let calls = [];
  const next = createServer(async (req, res) => {
    const parts = [];
    for await (const part of req) parts.push(part);
    calls.push({ path: req.url, headers: req.headers, body: Buffer.concat(parts).toString() });
    res.writeHead(200, { "Cache-Control": "public", "X-Robots-Tag": "index" }).end("upstream");
  });
  next.listen(0, "127.0.0.1");
  await once(next, "listening");
  const options = { origin: new URL("https://preview.example.invalid"), token, upstreamPort: next.address().port, webhookSecret: secret };
  assert.throws(() => createPreviewIngress({ ...options, token: "" }), /token/);
  const ingress = createPreviewIngress(options);
  ingress.listen(0, "127.0.0.1");
  await once(ingress, "listening");
  t.after(() => { ingress.closeAllConnections(); ingress.close(); next.closeAllConnections(); next.close(); });

  const get = (path, init) => fetch("http://127.0.0.1:" + ingress.address().port + path, init);
  for (const path of ["/", "/ar", "/api/graphql", "/dashboard", "/account", "/robots.txt", "/api/webhook", "/healthz/"]) {
    assert.equal((await get(path, { headers: { "x-middleware-subrequest": "bypass-attempt" } })).status, 401);
  }
  assert.equal((await get("/healthz")).status, 204);
  assert.equal(calls.length, 0);

  const body = '{"livemode":false}';
  const stamp = Math.floor(Date.now() / 1000);
  const signed = time => "t=" + time + ",v1=" + createHmac("sha256", secret).update(time + "." + body).digest("hex");
  assert.equal((await get("/api/webhook", { method: "POST", body })).status, 403);
  assert.equal((await get("/api/webhook", { method: "POST", body, headers: { "stripe-signature": signed(stamp - 301) } })).status, 403);
  assert.equal((await get("/api/webhook", { method: "POST", body: body + " ", headers: { "stripe-signature": signed(stamp) } })).status, 403);
  assert.equal((await get("/api/webhook?extra=1", { method: "POST", body, headers: { "stripe-signature": signed(stamp) } })).status, 401);
  assert.equal(calls.length, 0);
  assert.equal((await get("/api/webhook", { method: "POST", body, headers: { "stripe-signature": signed(stamp) } })).status, 200);
  assert.equal(calls[0].body, body);

  const res = await get("/account", { headers: { authorization: auth, "x-forwarded-host": "other.invalid", "x-middleware-subrequest": "spoofed", "x-csrf-token": "fixture" } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  assert.equal(calls[1].headers.authorization, undefined);
  assert.equal(calls[1].headers["x-middleware-subrequest"], undefined);
  assert.equal(calls[1].headers["x-forwarded-host"], "preview.example.invalid");
  assert.equal(calls[1].headers["x-csrf-token"], "fixture");
});

test("protected Preview keeps checkout redirects on the configured HTTPS origin", async t => {
  const token = "x".repeat(43);
  const origin = new URL("https://preview.example.invalid");
  const query = "?orderId=fixture%2Fabc%2B123&ref=a%20b";
  let location;
  let status;
  const next = createServer((_req, res) => {
    res.writeHead(status, { Location: location, "Set-Cookie": "fixture=1; Secure" }).end();
  });
  next.listen(0, "127.0.0.1");
  await once(next, "listening");
  const upstreamPort = next.address().port;
  const ingress = createPreviewIngress({ origin, token, upstreamPort });
  ingress.listen(0, "127.0.0.1");
  await once(ingress, "listening");
  t.after(() => {
    for (const server of [ingress, next]) {
      server.closeAllConnections();
      server.close();
    }
  });

  const headers = {
    authorization: "Basic " + Buffer.from("preview:" + token).toString("base64"),
    "x-forwarded-host": "untrusted.invalid",
    "x-forwarded-proto": "http",
  };
  const base = "http://127.0.0.1:" + ingress.address().port;
  const request = path => fetch(base + path + query, { headers, redirect: "manual" });
  const success = "/checkout/success";
  assert.equal((await fetch(base + success)).status, 401);

  for (const [name, from, to, host, code] of [
    ["English", "/en" + success, success, "http://127.0.0.1", 308],
    ["Arabic", success, "/ar" + success, "https://localhost", 307],
    ["Arabic checkout return", "/checkout", "/ar/checkout", "http://localhost", 307],
  ]) {
    await t.test(name, async () => {
      status = code;
      location = host + ":" + upstreamPort + to + query;
      const response = await request(from);
      assert.equal(response.status, code);
      assert.equal(response.headers.get("location"), origin.origin + to + query);
      assert.equal(response.headers.get("cache-control"), "private, no-store");
      assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
      assert.equal(response.headers.get("set-cookie"), "fixture=1; Secure");
    });
  }

  status = 302;
  for (location of [
    success + query, "https://payments.example.invalid/checkout/success",
    "http://localhost:" + upstreamPort + "/account",
    "http://localhost:" + upstreamPort + "@untrusted.invalid" + success,
    "http://localhost:" + upstreamPort + "//untrusted.invalid" + success,
    "http://localhost:1" + success,
  ]) {
    assert.equal((await request(success)).headers.get("location"), location);
  }
});
