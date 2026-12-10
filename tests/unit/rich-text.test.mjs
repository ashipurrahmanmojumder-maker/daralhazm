import assert from "node:assert/strict";
import { test } from "node:test";
import { renderableRichText } from "../../src/lib/rich-text.ts";

test("preserves formatting and removes unapproved elements and attributes", () => {
  assert.equal(
    renderableRichText('<p class="editor"><strong>Oud</strong><iframe title="embed"></iframe></p>'),
    "<p><strong>Oud</strong></p>",
  );
});

test("retains an ordinary catalog link and removes an insecure image source", () => {
  assert.equal(
    renderableRichText('<a href="/products">Catalog</a><img src="http://example.test/image" alt="Perfume">'),
    '<a href="/products">Catalog</a><img alt="Perfume" />',
  );
});
