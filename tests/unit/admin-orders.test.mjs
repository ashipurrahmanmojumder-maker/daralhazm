import test from "node:test";
import { readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { aed, cancellationAllowed, customerName, orderDate, orderReference, orderSearchTerms, orderThumbnail } from "../../src/lib/admin-orders.ts";
import { growthPercent, paidOrderAverage, reportingWindow } from "../../src/lib/marketing/reporting.ts";
import { localSalePreview } from "../../src/lib/checkout-money.ts";

test("English and Arabic order names preserve both parts and trim blanks", () => {
  assert.equal(customerName({ firstName: "  Guest ", lastName: " Buyer " }), "Guest Buyer");
  assert.equal(customerName({ firstName: " زائر ", lastName: " المتجر " }), "زائر المتجر");
  assert.equal(customerName({ firstName: " ", lastName: null }), "");
});

test("order search accepts displayed references, multi-part names and literal LIKE characters", () => {
  assert.equal(orderReference("synthetic-ab12cd"), "#AB12CD");
  assert.deepEqual(orderSearchTerms("  #AB12CD  "), ["AB12CD"]);
  assert.deepEqual(orderSearchTerms("زائر   المتجر"), ["زائر", "المتجر"]);
  assert.deepEqual(orderSearchTerms("a_b%c\\"), ["a\\_b\\%c\\\\"]);
  assert.deepEqual(orderSearchTerms(""), []);
  assert.throws(() => orderSearchTerms("x".repeat(121)));
});

test("dates use Dubai midnight for GraphQL milliseconds and ISO timestamps", () => {
  const midnight = "2026-12-31T20:00:00.000Z";
  assert.equal(orderDate(midnight), "1 Jan 2027");
  assert.equal(orderDate(String(Date.parse(midnight) - 1)), "31 Dec 2026");
  assert.equal(orderDate("unknown"), "Date unavailable");
});

test("Dubai reporting window includes today only up to now and compares equal elapsed periods", () => {
  const now = new Date("2027-01-01T00:10:00.000Z");
  const { current, previous, todayStart } = reportingWindow(7, now);
  assert.equal(todayStart.toISOString(), "2026-12-31T20:00:00.000Z");
  assert.equal(current.gte.toISOString(), "2026-12-25T20:00:00.000Z");
  assert.equal(current.lte, now);
  assert.equal(previous.gte.toISOString(), "2026-12-18T20:00:00.000Z");
  assert.equal(previous.lte.toISOString(), "2026-12-25T00:10:00.000Z");
  for (const invalid of [0, 91, 1.5, NaN]) assert.throws(() => reportingWindow(invalid));
});

test("missing baselines stay unavailable, zero sales and half-fils averages display correctly", () => {
  assert.equal(growthPercent(2, 0), null);
  assert.equal(growthPercent(2, 3), -33.3);
  assert.equal(growthPercent(0, 1), -100);
  assert.equal(paidOrderAverage(0, 0), null);
  assert.equal(paidOrderAverage(2.01, 2), 1.01);
  assert.equal(aed(0), "AED 0.00");
});

test("order images use the featured trusted upload and fail closed for unexpected URLs", () => {
  const root = "https://res.cloudinary.com/store/image/upload/";
  const images = [{ url: root + "a.jpg" }, { url: root + "b.jpg" }];
  assert.equal(orderThumbnail({ images, featuredImage: 1 }), images[1].url);
  assert.equal(orderThumbnail({ images, featuredImage: 4 }), images[0].url);
  for (const url of ["javascript:alert(1)", "https://res.cloudinary.com.attacker.invalid/image/upload/img", "http://example.invalid"]) {
    assert.equal(orderThumbnail({ featuredImage: 0, images: [{ url }] }), null);
  }
  assert.equal(orderThumbnail({ featuredImage: 0 }), null);
});

test("every bundled product WebP is accepted at its exact local path", () => {
  const names = readdirSync(new URL("../../public/images/products/", import.meta.url));
  assert.ok(names.includes("sadeem-oud-preview.webp"));
  for (const name of names.filter(name => name.endsWith(".webp"))) {
    const url = "/images/products/" + name;
    assert.equal(orderThumbnail({ featuredImage: 0, images: [{ url }] }), url);
  }
});

test("arbitrary local files, aliases, schemes and unsafe Cloudinary paths are rejected", () => {
  const local = "/images/products/sadeem-oud-preview.webp";
  const cloud = "https://res.cloudinary.com/demo/image/upload/";
  for (const url of [
    "", null, undefined, [local], "/images/products/unlisted.webp", "/images/products/file.svg",
    "/api/admin/orders", "/" + local, "." + local, "https://example.test" + local,
    local + "?v=1", local + "#fragment", local + "\n", " " + local, local.replace("sadeem", "%73adeem"),
    local.replace("products/", "products/../products/"), local.replace("products/", "products\\"),
    "/images/products/%2e%2e/api", "//res.cloudinary.com/demo/image/upload/a.png",
    "data:image/png;base64,AA", "blob:https://example.test/a", "javascript:alert(1)",
    "https://res.cloudinary.com@evil.test/demo/image/upload/a", "https://res.cloudinary.com:8443/demo/image/upload/a",
    "https://res.cloudinary.com/demo/image/fetch/a", "https://res.cloudinary.com/demo/video/upload/a",
    "http://res.cloudinary.com/demo/image/upload/a", cloud, cloud + "?x", cloud + "x#fragment",
    cloud + "../fetch/x", cloud + "%2e./x", cloud + "folder/%252e%252e/x", cloud + "a%2fb",
    cloud + "a%5Cb", cloud + "bad%xx", cloud + "a\\b", cloud + "bad name", cloud + "a%00.jpg",
    cloud + "bad\nname", cloud + "bad.SVG", cloud + "a//b", cloud + "folder/",
  ]) {
    assert.equal(orderThumbnail({ featuredImage: 0, images: [{ url }] }), null, String(url));
  }
});

test("mixed galleries prefer the featured photo, skip failures and never retry duplicates", () => {
  const local = "/images/products/silk-musk-preview.webp";
  const cloud = "https://res.cloudinary.com/qa-store/image/upload/c_fill,w_128/v42/products/oud%20spray.jpg?_a=fixture";
  const images = [{ url: "/api/private" }, { url: local }, { url: cloud }, { url: cloud }];
  const gallery = { featuredImage: 2, images };
  assert.equal(orderThumbnail(gallery), cloud);
  assert.equal(orderThumbnail({ featuredImage: 0, images }), local);
  assert.equal(orderThumbnail({ featuredImage: -1, images }), local);
  assert.equal(orderThumbnail(gallery, [cloud]), local);
  assert.equal(orderThumbnail(gallery, [local, cloud]), null);
  assert.equal(orderThumbnail({ featuredImage: 0, images: [] }), null);
});

test("legacy cancellation requires a meaningful reason and explicit stock verification", () => {
  assert.equal(cancellationAllowed("test", true, false), false);
  assert.equal(cancellationAllowed(" x ", true, true), false);
  assert.equal(cancellationAllowed("x".repeat(241), true, true), false);
  assert.equal(cancellationAllowed("test", true, true), true);
  assert.equal(cancellationAllowed("test", false, false), true);
});

test("sales discount rounds before VAT, including half-fils and exact cash", () => {
  const cart = [{ price: 1.01, qty: 1 }];
  assert.deepEqual(localSalePreview(cart, 50, "0.53"), {
    subTotal: 1.01, discountAmount: 0.51, taxAmount: 0.03, grandTotal: 0.53, changeDue: 0, canSubmit: true,
  });
  assert.equal(localSalePreview(cart, 50, "0.52").canSubmit, false);
  assert.equal(localSalePreview(cart, 50, "1").changeDue, 0.47);
  assert.equal(localSalePreview(cart, 100, "0").canSubmit, true);
  assert.equal(localSalePreview(cart, 0, null).canSubmit, true);
});

test("sales reject unsupported price precision, invalid discounts and missing or fractional cash", () => {
  const cart = [{ price: 1, qty: 1 }];
  for (const discount of [-1, 100.1, 1.001, Infinity]) assert.equal(localSalePreview(cart, discount, null), null);
  assert.equal(localSalePreview([{ price: 1.001, qty: 1 }], 0, null), null);
  for (const cash of ["", "2.001", "-1", "x"]) assert.equal(localSalePreview(cart, 0, cash).canSubmit, false);
});
