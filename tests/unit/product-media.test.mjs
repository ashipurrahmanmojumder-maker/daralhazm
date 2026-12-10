import assert from "node:assert/strict";
import { test } from "node:test";
import { moveProductImage, productGalleryError, productImageAlt, replaceProductImage } from "../../src/lib/product-media.ts";
import { isDevelopmentMediaId, matchesImageHeader } from "../../src/lib/media-upload.ts";

const front = { publicId: "front", url: "https://example.test/front.jpg" };
const back = { publicId: "back", url: "https://example.test/back.jpg" };
const replacement = { publicId: "new", url: "https://example.test/new.jpg" };

test("uses the selected language and falls back for blank descriptive text", () => {
  const image = { altEn: " Amber perfume bottle ", altAr: "زجاجة عطر عنبر" };
  assert.equal(productImageAlt(image, "en", "Perfume"), "Amber perfume bottle");
  assert.equal(productImageAlt(image, "ar", "عطر"), "زجاجة عطر عنبر");
  assert.equal(productImageAlt({ altEn: " ", altAr: image.altAr }, "en", "Perfume"), "Perfume");
});

test("moving either image keeps the same featured asset", () => {
  assert.deepEqual(moveProductImage([front, back], 0, 1, 0), {
    images: [back, front], featuredIndex: 1,
  });
  assert.deepEqual(moveProductImage([front, back], 0, 1, 1), {
    images: [back, front], featuredIndex: 0,
  });
});

test("replacement preserves position and rejects missing targets and duplicate references", () => {
  const images = [front, back];
  assert.deepEqual(replaceProductImage(images, back.publicId, replacement), [front, replacement]);
  assert.equal(replaceProductImage(images, back.publicId, front), images);
  assert.equal(replaceProductImage(images, "removed", replacement), images);
});

test("gallery validation rejects duplicate URLs or IDs, invalid positions and excess images", () => {
  assert.equal(productGalleryError([front, back], 1), undefined);
  assert.match(productGalleryError([front, { ...back, url: front.url }], 0), /duplicate/);
  assert.match(productGalleryError([front, { ...back, publicId: front.publicId }], 0), /duplicate/);
  assert.match(productGalleryError([front], 1), /featured/);
  assert.match(productGalleryError([], 0), /1 to 10/);
  assert.match(productGalleryError(Array.from({ length: 11 }, (_, i) => ({ publicId: String(i), url: String(i) }))), /1 to 10/);
});

test("ownership checks require the exact development namespace, purpose and UUID", () => {
  const id = "1e4c26d1-104b-4274-a03c-8deb914c4cb6";
  assert.equal(isDevelopmentMediaId(`daralhazm/development/products/${id}`, "products"), true);
  assert.equal(isDevelopmentMediaId(`daralhazm/development/hero/${id}`, "products"), false);
  assert.equal(isDevelopmentMediaId(`another-project/development/products/${id}`, "products"), false);
  assert.equal(isDevelopmentMediaId(`daralhazm/development/products/../${id}`, "products"), false);
});

test("file signatures must match the declared image format", () => {
  const jpeg = Uint8Array.of(0xff, 0xd8, 0xff);
  assert.equal(matchesImageHeader("image/jpeg", jpeg), true);
  assert.equal(matchesImageHeader("image/png", jpeg), false);
  assert.equal(matchesImageHeader("image/svg+xml", jpeg), false);
});
