import { useCartStore } from "@/src/store/cartStore";
import { trackItems } from "@/src/lib/analytics/browser";

jest.mock("@/src/lib/analytics/browser", () => ({ trackItems: jest.fn() }));
// Test the real Zustand state transitions without browser storage or network I/O.
jest.mock("zustand/middleware", () => ({ persist: (initializer) => initializer }));

const royal = { id: "qa-royal-oud", name: "Royal Oud", price: 149, quantity: 25 };
const amber = { id: "qa-amber-noir", name: "Amber Noir", price: 129, quantity: 30 };
const state = () => useCartStore.getState();
const coupon = { discountType: "FIXED_AMOUNT", discountValue: 10 };

beforeEach(() => {
  state().clearCart();
  jest.clearAllMocks();
});

test.each([-1, 0, 1.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1])(
  "rejects invalid add quantity %s without changing the cart or analytics", quantity => {
    state().addItem(royal);
    state().applyCoupon(coupon);
    const before = state().items;
    trackItems.mockClear();
    expect(state().addItem(royal, quantity).success).toBe(false);
    expect(state().items).toBe(before);
    expect(state().couponDiscount).toBe(10);
    expect(trackItems).not.toHaveBeenCalled();
  }
);

test("blocks zero stock, excessive stock, invalid stock and fixture items", () => {
  expect(state().addItem({ ...royal, quantity: 0 }).success).toBe(false);
  expect(state().addItem(royal, 26).success).toBe(false);
  expect(state().addItem({ ...royal, quantity: NaN }).success).toBe(false);
  expect(state().addItem({ ...royal, id: "preview-royal" }).success).toBe(false);
  expect(state().getTotalItems()).toBe(0);
  expect(trackItems).not.toHaveBeenCalled();
});

test("allows valid adds, merges quantities, calculates prices, and rejects excess cumulative stock", () => {
  expect(state().addItem(royal).success).toBe(true);
  expect(state().addItem(royal).success).toBe(true);
  expect(state().addItem(amber).success).toBe(true);
  expect(state().getTotalItems()).toBe(3);
  expect(state().getTotalPrice()).toBe(427);
  expect(state().addItem(royal, 24).success).toBe(false);
  expect(state().getTotalPrice()).toBe(427);
});

test.each([-1, 1.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1, 26])(
  "ignores invalid direct quantity update %s without clearing the coupon", quantity => {
    state().addItem(royal);
    state().applyCoupon(coupon);
    const before = state().items;
    trackItems.mockClear();
    state().updateQuantity(royal.id, quantity);
    expect(state().items).toBe(before);
    expect(state().couponDiscount).toBe(10);
    expect(trackItems).not.toHaveBeenCalled();
  }
);

test("valid direct updates honor current stock and preserve restock functionality", () => {
  state().addItem(royal);
  state().updateQuantity(royal.id, 3, 2);
  expect(state().getTotalItems()).toBe(1);
  state().updateQuantity(royal.id, 26, 30);
  expect(state().getTotalItems()).toBe(26);
  expect(state().getTotalPrice()).toBe(26 * 149);
  state().updateQuantity(royal.id, 2, 2);
  expect(state().getTotalItems()).toBe(2);
  state().updateQuantity(royal.id, 3);
  expect(state().getTotalItems()).toBe(2);
});

test("successful changes clear coupons, and zero explicitly removes while negatives do not", () => {
  state().addItem(royal, 2);
  state().applyCoupon(coupon);
  state().updateQuantity(royal.id, 1);
  expect(state().couponDiscount).toBe(0);
  expect(state().getTotalPrice()).toBe(149);
  state().updateQuantity(royal.id, -1);
  expect(state().getTotalItems()).toBe(1);
  state().updateQuantity(royal.id, 0);
  expect(state().getTotalItems()).toBe(0);
});

test("cannot update missing or malformed stock and does not mutate fixture items", () => {
  state().updateQuantity("missing", 1);
  state().addItem(royal);
  state().updateQuantity(royal.id, 2, NaN);
  expect(state().getTotalItems()).toBe(1);
  useCartStore.setState({ items: [{ product: { ...royal, id: "preview-royal" }, quantity: 1 }] });
  state().updateQuantity("preview-royal", 2);
  expect(state().getTotalItems()).toBe(1);
});
