import assert from "node:assert/strict";

const origin = "http://127.0.0.1:3487";
const visits = [
  ["/", "en"],
  ["/ar", "ar"],
  ["/ar?utm_source=review&utm_medium=qa", "ar"],
  ["/?utm_source=review", "en"],
  ["/ar?utm_source=review&utm_medium=qa", "ar"],
];

for (const [path, locale] of visits) {
  const conflictingLocale = locale === "ar" ? "en" : "ar";
  const headers = {
    cookie: `storefront-language=${conflictingLocale}`,
    "x-storefront-locale": conflictingLocale,
  };
  const response = await fetch(origin + path, { headers, redirect: "manual" });
  assert.equal(response.status, 200, `Document status for ${path}`);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/, `Cache policy for ${path}`);
  const html = await response.text();
  const skipText = locale === "ar" ? "انتقل إلى المحتوى" : "Skip to content";
  const direction = locale === "ar" ? "rtl" : "ltr";
  assert.ok(html.includes(`lang="${locale}-AE" dir="${direction}"`), `Document locale for ${path}`);
  assert.ok(html.includes(`>${skipText}</a>`), `Server-rendered skip link for ${path}`);

  const flight = await fetch(origin + path, { headers: { ...headers, RSC: "1" }, redirect: "manual" });
  assert.equal(flight.status, 200, `React payload status for ${path}`);
  const payload = await flight.text();
  assert.ok(payload.includes(skipText), `React payload locale for ${path}`);
  assert.ok(payload.includes(`["locale","${locale}","d"]`), `Distinct React router segment for ${path}`);
}
console.log("Storefront locale document and React payload checks passed.");
