import { useCheckout } from "@/src/hooks/useCheckout";
import { csrfFetch } from "@/src/lib/csrf-fetch";
import { useMutation } from "@apollo/client";

jest.mock("react", () => ({
  useState: (value) => [value, jest.fn()],
  useRef: (value) => ({ current: value }),
  useCallback: (callback) => callback,
}));
jest.mock("react-hook-form", () => ({
  useForm: () => ({
    watch: (name) => ({ deliveryType: "STANDARD", paymentMethod: "STRIPE", hasGiftCard: false })[name],
  }),
}));
jest.mock("@hookform/resolvers/zod", () => ({ zodResolver: jest.fn() }));
jest.mock("@apollo/client", () => ({ useMutation: jest.fn(), useQuery: () => ({}) }));
jest.mock("@/src/i18n/client", () => ({ useLocaleRouter: () => ({ push: jest.fn() }) }));
jest.mock("sonner", () => ({ toast: { error: jest.fn(), success: jest.fn() } }));
jest.mock("@/src/modules/order/operations", () => ({ CREATE_ORDER: {} }));
jest.mock("@/src/modules/system/opration", () => ({ GET_STORE_SETTINGS: {} }));
jest.mock("@/src/store/cartStore", () => ({
  useCartStore: () => ({
    items: [{ product: { id: "perfume", price: 100 }, quantity: 1 }],
    getTotalPrice: () => 100,
    clearCart: jest.fn(),
    couponDiscount: 0,
  }),
}));
jest.mock("@/src/lib/csrf-fetch", () => ({ csrfFetch: jest.fn() }));

const details = { email: "customer@example.test", paymentMethod: "STRIPE" };
const orderResponse = { data: { createOrder: { id: "order-1" } } };
const stripeUnavailable = () => Response.json({ error: "Unavailable" }, { status: 503 });

beforeEach(() => {
  csrfFetch.mockImplementation(async () => stripeUnavailable());
});

test("an immediate second checkout submission cannot create another order", async () => {
  let finish;
  const createOrder = jest.fn(() => new Promise((resolve) => { finish = resolve; }));
  useMutation.mockReturnValue([createOrder, {}]);
  const { handleSubmit } = useCheckout("customer-1");

  const pending = handleSubmit(details);
  await handleSubmit(details);
  await Promise.resolve();
  expect(createOrder).toHaveBeenCalledTimes(1);
  finish(orderResponse);
  await pending;
  expect(csrfFetch).toHaveBeenCalledTimes(1);
});

test("retrying unchanged details after payment initiation fails reuses the created order", async () => {
  const createOrder = jest.fn().mockResolvedValue(orderResponse);
  useMutation.mockReturnValue([createOrder, {}]);
  const { handleSubmit } = useCheckout("customer-1");

  await handleSubmit(details);
  await handleSubmit(details);
  expect(createOrder).toHaveBeenCalledTimes(1);
  expect(csrfFetch).toHaveBeenCalledTimes(2);
  for (const [path, request] of csrfFetch.mock.calls) {
    expect(path).toBe("/api/payment-intent");
    expect(JSON.parse(request.body).orderId).toBe("order-1");
  }
});

test("a lost order response retries with the original checkout attempt", async () => {
  const createOrder = jest.fn().mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(orderResponse);
  useMutation.mockReturnValue([createOrder, {}]);
  const { handleSubmit } = useCheckout("customer-1");
  await handleSubmit(details);
  await handleSubmit(details);
  expect(createOrder).toHaveBeenCalledTimes(2);
  expect(createOrder.mock.calls[0][0].variables.input.checkoutAttemptId)
    .toEqual(createOrder.mock.calls[1][0].variables.input.checkoutAttemptId);
});

test.each([["customer-1", false], [undefined, true]])(
  "COD preserves account intent and ignores repeat submits during navigation (%s)",
  async (userId, isGuest) => {
    const createOrder = jest.fn().mockResolvedValue(orderResponse);
    useMutation.mockReturnValue([createOrder, {}]);
    const { handleSubmit } = useCheckout(userId);
    const data = { ...details, paymentMethod: "COD" };
    await handleSubmit(data);
    await handleSubmit(data);
    expect(createOrder).toHaveBeenCalledTimes(1);
    const input = createOrder.mock.calls[0][0].variables.input;
    expect(input.isGuest).toBe(isGuest);
    expect(input.userId).toBe(userId);
    expect(csrfFetch).not.toHaveBeenCalled();
  },
);
