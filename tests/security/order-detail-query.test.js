import { print } from "graphql";
import { GET_ADMIN_ORDER_BY_ID, GET_ORDER_BY_ID, GET_ORDER_BY_ID_WITH_ANALYTICS } from "@/src/modules/order/operations";

test("order details work without an analytics directive and consent uses a distinct query", () => {
  const regular = print(GET_ORDER_BY_ID);
  const consented = print(GET_ORDER_BY_ID_WITH_ANALYTICS);
  expect(regular).toContain("orderById(id: $id, email: $email)");
  expect(regular).not.toMatch(/analyticsPurchase|@include/);
  expect(consented).toContain("analyticsPurchase");
  expect(consented).not.toContain("@include");
  for (const document of [regular, consented]) {
    expect(document).toContain("fragment OrderDetailFields on Order");
    expect(document).toContain("paymentStatus");
  }
});

test("only the administrator detail operation requests gallery URLs", () => {
  for (const query of [GET_ORDER_BY_ID, GET_ORDER_BY_ID_WITH_ANALYTICS]) {
    expect(print(query)).not.toMatch(/featuredImage|images/);
  }
  const admin = print(GET_ADMIN_ORDER_BY_ID);
  expect(admin).toMatch(/featuredImage\s+images\s*\{\s*url/);
  expect(admin).not.toMatch(/analyticsPurchase|publicId|stripePaymentId/);
});
