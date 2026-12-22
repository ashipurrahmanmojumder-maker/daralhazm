import { test } from "node:test";
import assert from "node:assert/strict";
import { translator } from "../../src/i18n/messages.ts";
import { orderTotalLabel } from "../../src/lib/order-presentation.ts";
import { registerHooks } from "node:module";
import { previewCodEnabled } from "../../src/lib/preview-cod.ts";

const hook = registerHooks({
  resolve(name, context, next) {
    return next(name === "./checkout-money" ? name + ".ts" : name, context);
  },
});
const { applyCod } = await import("../../src/lib/cod-transition.ts");
hook.deregister();

const cancel = { orderId: "fixture", requestKey: "one", expected: "PENDING",
  action: "CANCELLED", reason: "Duplicate submission", legacyVerified: false };
const cash = { orderId: "fixture", requestKey: "cash", expected: "DELIVERED",
  action: "COLLECT", receivedMinor: 301, courierReference: "receipt" };

function fixture(status = "PENDING") {
  const order = {
    paymentMethod: "COD", paymentStatus: "PENDING", status, stripePaymentId: null,
    totalAmount: 3.01, paymentAttempts: [], codCollections: [],
    items: [1, 2].map(quantity => ({ id: String(quantity), productId: "p", quantity,
      inventoryReservation: { quantity, releasedAt: null, consumedAt: null } })),
  };
  const events = [], receipts = order.codCollections;
  let stock = 4, locked = false;
  const tx = {
    $queryRaw(sql, id) { assert.match(sql.join("?"), /FOR UPDATE/); assert.equal(id, "fixture"); locked = true; },
    order: { findUnique: () => order, update: ({ data }) => Object.assign(order, data) },
    codEvent: {
      findUnique({ where }) { assert.ok(locked); return events.find(e => e.requestKey === where.requestKey); },
      create: ({ data }) => events.push(data),
    },
    codCollection: { create: ({ data }) => receipts.push(data) },
    product: { update({ data }) { stock += data.quantity.increment; } },
    inventoryReservation: { updateMany({ where, data }) {
      const r = order.items.find(i => i.id === where.orderItemId).inventoryReservation;
      if (r.quantity !== where.quantity || r.releasedAt || r.consumedAt) return { count: 0 };
      Object.assign(r, data);
      return { count: 1 };
    } },
  };
  return { order, tx, events, receipts, stock: () => stock,
    run: (input, actor = "admin") => applyCod(tx, actor, input) };
}

test("only the opted-in isolated Render Preview with TLS is eligible", () => {
  const env = { NODE_ENV: "production", APP_DEPLOYMENT_ENV: "preview", RENDER_SERVICE_ID: "srv-dcghasrl550s73f3l3ng",
    PREVIEW_DATABASE_URL: "postgresql://fixture:placeholder@ep-delicate-bird-bbixyhs1-pooler.c-15.us-east-1.aws.neon.tech/neondb?sslmode=require" };
  assert.equal(previewCodEnabled(env), false);
  env.PREVIEW_COD_LIFECYCLE_ENABLED = "true";
  assert.equal(previewCodEnabled(env), true);
  for (const change of [{ NODE_ENV: "development" }, { APP_DEPLOYMENT_ENV: "production" }, { VERCEL: "1" }, { DATABASE_URL: "other" },
    { RENDER_SERVICE_ID: "other" }, { SEO_INDEXING_ENABLED: "true" }, { PREVIEW_DATABASE_URL: "invalid" },
    { PREVIEW_DATABASE_URL: env.PREVIEW_DATABASE_URL.replace("require", "disable") }]) {
    assert.throws(() => previewCodEnabled({ ...env, ...change }));
  }
});

for (const expected of ["PENDING", "PROCESSING"]) {
  test("restore all lines once from " + expected, async () => {
    const f = fixture(expected), cmd = { ...cancel, expected };
    assert.equal(await f.run(cmd), "CANCELLED");
    assert.equal(await f.run(cmd), "CANCELLED");
    assert.equal(await f.run(cmd, "other"), null);
    assert.equal(await f.run({ ...cmd, reason: "changed" }), null);
    assert.equal(await f.run({ ...cmd, requestKey: "new" }), null);
    assert.equal(f.stock(), 7);
    assert.equal(f.events.length, 1);
    assert.equal(f.events[0].restoredUnits, 3);
    assert.equal(f.events[0].operatorId, "admin");
    assert.ok(f.order.items.every(i => i.inventoryReservation.releasedAt));
  });
}

test("legacy cancellation needs explicit verification and cannot repeat", async () => {
  const f = fixture();
  f.order.items.forEach(i => i.inventoryReservation = null);
  assert.equal(await f.run(cancel), null);
  const cmd = { ...cancel, legacyVerified: true };
  assert.equal(await f.run(cmd), "CANCELLED");
  assert.equal(await f.run({ ...cmd, requestKey: "two" }), null);
  assert.equal(f.stock(), 7);
  assert.equal(f.events[0].legacyVerified, true);
});

test("reject invalid inventory, partial reservations and unsafe payment states before writes", async () => {
  for (const corrupt of [
    o => o.items = [],
    o => o.items[1].inventoryReservation = null,
    o => o.items[1].quantity = 0,
    o => o.items[1].inventoryReservation.quantity++,
    o => o.items[1].inventoryReservation.releasedAt = new Date(),
    o => o.items[1].inventoryReservation.consumedAt = new Date(),
    o => o.paymentStatus = "PAID", o => o.paymentStatus = "REFUNDED",
    o => o.paymentMethod = "STRIPE", o => o.paymentAttempts.push({}),
    o => o.stripePaymentId = "unexpected", o => o.codCollections.push({}),
    o => o.status = "PROCESSING", o => o.status = "SHIPPED",
  ]) {
    const f = fixture();
    corrupt(f.order);
    assert.equal(await f.run(cancel), null);
    assert.equal(f.stock(), 4);
    assert.equal(f.events.length, 0);
  }
});

test("shipment consumes reservations, blocks cancellation and permits delivery", async () => {
  const f = fixture();
  assert.equal(await f.run(cash), null);
  assert.equal(await f.run({ ...cancel, action: "SHIPPED" }), null);
  for (const action of ["PROCESSING", "SHIPPED", "DELIVERED"]) {
    assert.equal(await f.run({ ...cancel, expected: f.order.status, action, requestKey: action }), action);
  }
  assert.equal(await f.run(cancel), null);
  assert.equal(f.events.length, 3);
  assert.ok(f.order.items.every(i => i.inventoryReservation.consumedAt));
  assert.equal(f.stock(), 4);
});

test("discrepancy stays pending, exact receipt marks paid and binds replay to operator and payload", async () => {
  const f = fixture("DELIVERED");
  for (const receivedMinor of [-1, 0.5, 100_000_000]) assert.equal(await f.run({ ...cash, receivedMinor }), null);
  assert.equal(await f.run({ ...cash, requestKey: "short", courierReference: "other", receivedMinor: 300 }), "DISCREPANCY");
  assert.equal(f.order.paymentStatus, "PENDING");
  assert.equal(await f.run(cash), "VERIFIED");
  assert.equal(await f.run(cash), "VERIFIED");
  assert.equal(await f.run(cash, "another"), null);
  for (const change of [{ requestKey: "again" }, { courierReference: "changed" }, { receivedMinor: 300 }]) {
    assert.equal(await f.run({ ...cash, ...change }), null);
  }
  assert.equal(f.order.paymentStatus, "PAID");
  assert.equal(f.receipts.length, 2);
  assert.deepEqual(f.events.map(e => [e.expectedMinor, e.receivedMinor]), [[301, 300], [301, 301]]);
});

test("reservation and audit failures propagate to the transaction owner for rollback", async () => {
  const f = fixture();
  f.tx.inventoryReservation.updateMany = () => ({ count: 0 });
  await assert.rejects(f.run(cancel), /Reservation conflict/);
  const g = fixture();
  g.tx.codEvent.create = () => { throw Error("audit failure"); };
  await assert.rejects(g.run(cancel), /audit failure/);
});

for (const [locale, cancelled, due, paid] of [
  ["en", "CANCELLED", "Total Amount", "Total Paid"],
  ["ar", "ملغى", "المبلغ الإجمالي", "المبلغ المدفوع"],
]) {
  test(locale + " COD cancellation and receipt labels follow recorded state", async () => {
    const t = translator(locale);
    const f = fixture();
    await f.run(cancel);
    assert.equal(t(f.order.status), cancelled);
    const g = fixture("DELIVERED");
    await g.run({ ...cash, requestKey: "over", receivedMinor: 302 });
    assert.equal(t(orderTotalLabel(g.order.paymentStatus)), due);
    await g.run({ ...cash, correctionReason: "Rechecked receipt" });
    assert.equal(t(orderTotalLabel(g.order.paymentStatus)), paid);
  });
}

test("zero balance requires delivery evidence, settles once and retains an exact zero audit", async () => {
  const f = fixture("DELIVERED");
  f.order.totalAmount = 0;
  const zero = { ...cash, receivedMinor: 0 };
  assert.equal(await f.run({ ...zero, courierReference: " " }), null);
  assert.equal(await f.run(zero), "VERIFIED");
  assert.equal(await f.run(zero), "VERIFIED");
  assert.equal(await f.run({ ...zero, requestKey: "new" }), null);
  assert.equal(f.order.paymentStatus, "PAID");
  assert.deepEqual(f.receipts.map(r => r.amountMinor), [0]);
  assert.deepEqual(f.events.map(e => [e.expectedMinor, e.receivedMinor, e.outcome]), [[0, 0, "VERIFIED"]]);
});

test("positive cash against zero due and zero cash against a positive total stay pending", async () => {
  for (const [due, receivedMinor] of [[0, 1], [3.01, 0]]) {
    const f = fixture("DELIVERED");
    f.order.totalAmount = due;
    assert.equal(await f.run({ ...cash, receivedMinor }), "DISCREPANCY");
    assert.equal(f.order.paymentStatus, "PENDING");
    assert.equal(f.events[0].receivedMinor, receivedMinor);
  }
});

test("fresh keys and other operators cannot duplicate a discrepancy or disguise it as a correction", async () => {
  const f = fixture("DELIVERED");
  const short = { ...cash, receivedMinor: 300 };
  assert.equal(await f.run(short), "DISCREPANCY");
  assert.equal(await f.run(short), "DISCREPANCY");
  for (const correctionReason of [undefined, "Rechecked amount"]) {
    assert.equal(await f.run({ ...short, requestKey: "fresh", courierReference: "  RECEIPT ", correctionReason }, "other"), null);
  }
  assert.equal(f.receipts.length, 1);
  assert.equal(f.events.length, 1);
  assert.equal(f.order.paymentStatus, "PENDING");
});

test("correcting cash preserves history, rejects prior versions and binds the reason to replay", async () => {
  const f = fixture("DELIVERED");
  const amend = { ...cash, requestKey: "second", receivedMinor: 299, correctionReason: "Receipt rechecked" };
  assert.equal(await f.run(amend), null);
  await f.run({ ...cash, receivedMinor: 300 });
  assert.equal(await f.run({ ...amend, correctionReason: undefined }), null);
  assert.equal(await f.run(amend), "DISCREPANCY");
  assert.equal(await f.run(amend), "DISCREPANCY");
  assert.equal(await f.run({ ...amend, correctionReason: "Different" }), null);
  assert.equal(await f.run({ ...amend, requestKey: "third", receivedMinor: 300 }), null);
  assert.equal(await f.run({ ...amend, requestKey: "final", receivedMinor: 301 }), "VERIFIED");
  assert.deepEqual(f.receipts.map(r => r.amountMinor), [300, 299, 301]);
  assert.deepEqual(f.events.map(e => e.reason), [null, "Receipt rechecked", "Receipt rechecked"]);
  assert.equal(f.order.paymentStatus, "PAID");
});

test("receipt references containing punctuation match literally and only within one order", async () => {
  const f = fixture("DELIVERED");
  for (const ref of ["INV_2", "INV%2", "INV12"]) {
    assert.equal(await f.run({ ...cash, requestKey: ref, courierReference: ref, receivedMinor: 300 }), "DISCREPANCY");
  }
  const other = fixture("DELIVERED");
  assert.equal(await other.run({ ...cash, courierReference: "INV_2", receivedMinor: 300 }), "DISCREPANCY");
  assert.equal(f.events.length, 3);
});
