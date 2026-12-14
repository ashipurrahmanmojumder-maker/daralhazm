import assert from "node:assert/strict";
import test from "node:test";
import { assertDevelopmentDatabaseEnvironment, queryFailure, validateUrl } from "./verify-development-db.mjs";

const secretMarker = "do-not-print-this";

test("classifies DNS failures without exposing underlying messages", () => {
  const cause = Object.assign(new Error(`lookup failed for ${secretMarker}`), { code: "ENOTFOUND" });
  const result = queryFailure("DATABASE_URL", Object.assign(new Error("fetch failed"), { cause }));

  assert.equal(result.category, "DNS");
  assert.equal(result.message.includes(secretMarker), false);
});

test("classifies transport failures", () => {
  const result = queryFailure("DATABASE_URL_UNPOOLED", Object.assign(new Error("fetch failed"), { code: "ETIMEDOUT" }));

  assert.equal(result.category, "network");
});

test("classifies SSL failures without exposing endpoint details", () => {
  const cause = Object.assign(new Error(`certificate rejected for ${secretMarker}`), { code: "ERR_TLS_CERT_ALTNAME_INVALID" });
  const result = queryFailure("DATABASE_URL", Object.assign(new Error("fetch failed"), { cause }));

  assert.equal(result.category, "SSL");
  assert.equal(result.message.includes(secretMarker), false);
});

test("classifies authentication and SQL errors by safe PostgreSQL codes", () => {
  const authentication = queryFailure("DATABASE_URL", Object.assign(new Error("authentication details suppressed"), { code: "28P01" }));
  const sql = queryFailure("DATABASE_URL_UNPOOLED", Object.assign(new Error("query details suppressed"), { code: "42601" }));

  assert.equal(authentication.category, "authentication");
  assert.equal(sql.category, "SQL");
  assert.equal(sql.code, "42601");
});

test("accepts only the fixed pooled and direct development hosts", () => {
  const cases = [
    ["DATABASE_URL", "ep-lucky-pine-bbofj4f1-pooler.c-15.us-east-1.aws.neon.tech"],
    ["DATABASE_URL_UNPOOLED", "ep-lucky-pine-bbofj4f1.c-15.us-east-1.aws.neon.tech"],
  ];

  for (const [key, host] of cases) {
    const url = `postgresql://neondb_owner:unit-test@${host}/neondb?sslmode=require`;
    assert.equal(validateUrl(key, url).url.hostname, host);
  }
});

test("rejects a different endpoint without echoing its URL", () => {
  const url = `postgresql://neondb_owner:unit-test@${secretMarker}.c-15.us-east-1.aws.neon.tech/neondb?sslmode=require`;

  assert.throws(
    () => validateUrl("DATABASE_URL", url),
    (error) => error.category === "configuration" && !error.message.includes(secretMarker),
  );
});

test("development startup rejects Preview and mixed bindings, including in fixture mode", () => {
  const fixture = "postgresql://fixture:fixture@127.0.0.1:1/neondb";
  const preview = "postgresql://neondb_owner:unit-test@ep-delicate-bird-bbixyhs1.c-15.us-east-1.aws.neon.tech/neondb?sslmode=require";
  const pooled = "postgresql://neondb_owner:unit-test@ep-lucky-pine-bbofj4f1-pooler.c-15.us-east-1.aws.neon.tech/neondb?sslmode=require";
  const direct = "postgresql://neondb_owner:unit-test@ep-lucky-pine-bbofj4f1.c-15.us-east-1.aws.neon.tech/neondb?sslmode=require";
  assert.doesNotThrow(() => assertDevelopmentDatabaseEnvironment({ DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: direct }));
  assert.throws(() => assertDevelopmentDatabaseEnvironment({ DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: preview }), /DATABASE_URL_UNPOOLED/);
  assert.throws(() => assertDevelopmentDatabaseEnvironment({
    NEXT_PUBLIC_PERFUME_PREVIEW: "true", DATABASE_URL: fixture, DATABASE_URL_UNPOOLED: preview,
  }), /development-db/);
  assert.doesNotThrow(() => assertDevelopmentDatabaseEnvironment({
    NEXT_PUBLIC_PERFUME_PREVIEW: "true", DATABASE_URL: fixture, DATABASE_URL_UNPOOLED: fixture,
  }));
  assert.throws(() => assertDevelopmentDatabaseEnvironment({ DATABASE_URL: fixture, DATABASE_URL_UNPOOLED: fixture }), /development-db/);
});