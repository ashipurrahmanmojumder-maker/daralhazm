jest.mock("server-only", () => ({}), { virtual: true });

import { readOptionalStorefrontContent, readRequiredStorefrontContent } from "@/src/lib/storefront-read";

afterEach(() => jest.restoreAllMocks());

test("optional branding survives a transport rejection and logs only the safe code", async () => {
  const log = jest.spyOn(console, "warn").mockImplementation(() => {});
  const read = async () => { throw { code: "ECONNRESET", message: "private provider details" }; };
  await expect(readOptionalStorefrontContent("footer", read)).resolves.toBeNull();
  expect(log.mock.calls).toEqual([["[storefront-read] Optional footer read failed (ECONNRESET). Using defaults."]]);
});

test("optional metadata keeps a wrapped WebSocket failure useful without exposing its message", async () => {
  const log = jest.spyOn(console, "warn").mockImplementation(() => {});
  const errorEvent = { type: "error", constructor: { name: "ErrorEvent" }, error: { code: "ETIMEDOUT", message: "private" } };
  await expect(readOptionalStorefrontContent("metadata", async () => {
    throw new Error("connection failure", { cause: errorEvent });
  })).resolves.toBeNull();
  expect(log.mock.calls).toEqual([["[storefront-read] Optional metadata read failed (ETIMEDOUT). Using defaults."]]);
});

test("required catalog reads surface a plain error instead of leaking a transport object", async () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  class TransportEvent { constructor() { this.message = "private provider details"; } }
  const read = async () => { throw new TransportEvent(); };
  await expect(readRequiredStorefrontContent("home-catalog", read)).rejects.toThrow("The fragrance catalog couldn’t load.");
  expect(log.mock.calls).toEqual([["[storefront-read]", { area: "home-catalog", reason: "unclassified" }]]);
});
