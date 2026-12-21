import { test } from "node:test";
import assert from "node:assert/strict";
import { translator } from "../../src/i18n/messages.ts";
import {
  formatInvoiceCurrency, invoiceAmounts, orderTotalLabel, stripeConfirmationLabel, matchesTrackingRequest, trackingReference, trackingSteps,
} from "../../src/lib/order-presentation.ts";

for (const [locale, labels, statuses] of [
  ["en", ["Order Placed", "Processing", "On the Way", "Delivered"],
    ["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"]],
  ["ar", ["تم تقديم الطلب", "قيد التجهيز", "في الطريق", "تم التسليم"],
    ["قيد الانتظار", "قيد التجهيز", "تم الشحن", "تم التسليم", "ملغى"]],
]) {
  test(locale + " tracking steps, account statuses and recovery messages", () => {
    const t = translator(locale);
    assert.equal(t(orderTotalLabel("PENDING")), locale === "ar" ? "المبلغ الإجمالي" : "Total Amount");
    assert.equal(t(orderTotalLabel("PAID")), locale === "ar" ? "المبلغ المدفوع" : "Total Paid");
    assert.deepEqual(trackingSteps.map(step => t(step.label)), labels);
    assert.deepEqual([...trackingSteps.map(step => step.id), "CANCELLED"].map(t), statuses);
    for (const key of ["Checking out as a guest", "We could not verify your session.",
      "Order history is unavailable.", "Copy order reference", "Pending Schedule",
      "Invoice unavailable. Please try again.", "Payment confirmation pending",
      "For guest orders, sign out and use the full reference and email from checkout."]) {
      if (locale === "ar") assert.match(t(key), /\p{Script=Arabic}/u);
      else assert.equal(t(key), key);
    }
  });
}

test("old printed uppercase references and copied prefixes work without changing legacy IDs", () => {
  const id = "0a1b".repeat(8);
  assert.equal(trackingReference("  #" + id.toUpperCase() + " "), id);
  assert.equal(trackingReference(id.toUpperCase()), id);
  assert.equal(trackingReference(" Store-AbC "), "Store-AbC");
  assert.equal(trackingReference("#ABC123"), "#ABC123");
});

test("editing or replacing a lookup cannot display the previous order", () => {
  const query = { id: "a", email: "demo@example.invalid" };
  assert.ok(matchesTrackingRequest(query, { id: "a", email: " DEMO@example.invalid " }));
  assert.equal(matchesTrackingRequest(null, query), false);
  assert.equal(matchesTrackingRequest(query, null), false);
  assert.equal(matchesTrackingRequest(query, { ...query, id: "b" }), false);
  assert.equal(matchesTrackingRequest(query, { ...query, email: "other@example.invalid" }), false);
});

test("historical invoice reconciles delivery, COD, gift, VAT and discount in fils", () => {
  const result = invoiceAmounts({
    items: [{ price: 19.95, quantity: 3 }, { price: 0.1, quantity: 2 }],
    deliveryCost: 15, codFee: 5, giftCardFee: 7.5, vatAmount: 2.5,
    discount: 10, totalAmount: 80.05,
  });
  assert.deepEqual(result, { subtotal: 60.05, deliveryFee: 15, codFee: 5,
    giftCardFee: 7.5, taxAmount: 2.5, discount: 10, totalAmount: 80.05 });
  const { subtotal, deliveryFee, codFee, giftCardFee, taxAmount, discount } = result;
  assert.equal(Math.round(100 * (subtotal + deliveryFee + codFee + giftCardFee + taxAmount - discount)), 8005);
});

test("absent fees stay zero and the recorded total is never recalculated", () => {
  assert.deepEqual(invoiceAmounts({ items: [{ price: 25, quantity: 2 }],
    codFee: null, giftCardFee: null, totalAmount: 50 }), {
    subtotal: 50, deliveryFee: 0, codFee: 0, giftCardFee: 0,
    taxAmount: 0, discount: 0, totalAmount: 50,
  });
});

test("fractional fils are preserved until the whole invoice subtotal is calculated", () => {
  const single = invoiceAmounts({ items: [{ price: 1.004, quantity: 3 }], totalAmount: 3.01 });
  assert.equal(single.subtotal, 3.01);
  assert.equal(single.totalAmount, 3.01);
  const multiple = invoiceAmounts({
    items: [{ price: 1.004, quantity: 1 }, { price: 2.004, quantity: 1 }],
    deliveryCost: 5, totalAmount: 8.01,
  });
  assert.equal(multiple.subtotal, 3.01);
  assert.equal(multiple.totalAmount, 8.01);
});

for (const [locale, refunded, pending, failed] of [
  ["en", "Payment refunded", "Payment confirmation pending", "Payment not confirmed"],
  ["ar", "تم ردّ المبلغ", "بانتظار تأكيد الدفع", "لم يتم تأكيد الدفع"],
]) {
  test(locale + " Stripe confirmation distinguishes refunds, pending, failed and paid payments", () => {
    const t = translator(locale);
    assert.equal(t(stripeConfirmationLabel("REFUNDED")), refunded);
    assert.equal(t(stripeConfirmationLabel("PENDING")), pending);
    assert.equal(t(stripeConfirmationLabel("FAILED")), failed);
    assert.equal(t(stripeConfirmationLabel(null)), failed);
    assert.equal(stripeConfirmationLabel("PAID"), null);
  });
}

test("visible line totals plus rounding reconcile before fees and discount", () => {
  const items = [{ price: 1.004, quantity: 1 }, { price: 2.004, quantity: 1 }];
  const invoice = invoiceAmounts({
    items, deliveryCost: 5, codFee: 1.5, giftCardFee: 2, vatAmount: 0.13,
    discount: 0.5, totalAmount: 11.14,
  });
  const printed = amount => formatInvoiceCurrency(amount).replace(/\s/g, " ");
  assert.deepEqual(items.map(item => printed(item.price * item.quantity)), ["AED 1.00", "AED 2.00"]);
  assert.equal(printed(invoice.roundingAdjustment), "AED 0.01");
  assert.equal(printed(invoice.subtotal), "AED 3.01");
  const total = invoice.subtotal + invoice.deliveryFee + invoice.codFee + invoice.giftCardFee
    + invoice.taxAmount - invoice.discount;
  assert.equal(printed(total), "AED 11.14");
  assert.equal(invoice.totalAmount, 11.14);
});

test("rounding can reduce displayed lines or be omitted when they already balance", () => {
  const amounts = (...prices) => invoiceAmounts({
    items: prices.map(price => ({ price, quantity: 1 })), totalAmount: 3.01,
  });
  assert.equal(amounts(1.006, 2.006).roundingAdjustment, -0.01);
  assert.equal(amounts(1.005, 2.005).roundingAdjustment, -0.01);
  assert.equal(amounts(1, 2.01).roundingAdjustment, undefined);
  assert.equal(amounts(1.004, 2.006).roundingAdjustment, undefined);
});
