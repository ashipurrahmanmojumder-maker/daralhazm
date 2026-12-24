import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useQuery, useMutation } from "@apollo/client";
import Products from "@/src/app/(admin)/dashboard/products/page";
import Sales from "@/src/app/(admin)/dashboard/sales/page";
import Dashboard from "@/src/app/(admin)/dashboard/page";
import Orders from "@/src/app/(admin)/dashboard/orders/page";
import OrderDetails from "@/src/app/(admin)/dashboard/orders/[id]/page";

jest.mock("@/src/hooks/useCategories", () => ({ useCategories: () => ({ data: [] }) }));
jest.mock("@apollo/client", () => ({
  ...jest.requireActual("@apollo/client"),
  useQuery: jest.fn(),
  useMutation: jest.fn(),
}));
jest.mock("next/navigation", () => ({
  useParams: () => ({ id: "fixture-ab12cd" }),
  useRouter: () => ({}),
}));

const render = Component => renderToStaticMarkup(createElement(Component));
const order = {
  id: "fixture-ab12cd", createdAt: "2026-12-31T20:05:00Z", status: "PENDING",
  firstName: "Guest", lastName: "Buyer", paymentMethod: "COD", paymentStatus: "PENDING",
  totalAmount: 3.01, email: "guest@example.test", phone: "000", address: "Fixture",
  items: [1.004, 2.004].map((price, index) => ({
    id: "line" + index, price, quantity: 1,
    product: { name: "Sample", featuredImage: 0, images: [{ url: "https://res.cloudinary.com/qa/image/upload/sample.jpg" }] },
  })),
};

test.each(["Guest Buyer", "زائر المتجر"])("recent orders show %s, product, actual total and short link", name => {
  useQuery.mockReturnValue({ data: { dashboardMetrics: {
    totalRevenue: 0, totalOrders: 1, paidOrders: 0, paidCouponOrders: 0, averagePaidOrderValue: null,
    activeProducts: 1, totalCustomers: 0, confirmedRefundAmount: 0, lowStockItems: 0,
    newReviews: 0, pendingOrders: 1, completedToday: 0,
    recentOrders: [{ ...order, total: order.totalAmount, customer: { name } }], topProducts: [],
  } } });
  const html = render(Dashboard);
  for (const value of [name, "Sample", "AED 3.01", "#AB12CD", "No paid orders", "/dashboard/orders/fixture-ab12cd"]) {
    expect(html).toContain(value);
  }
  expect(html).not.toMatch(/Unknown Customer|Unavailable|0% vs previous|NaN/);
  expect(useQuery.mock.calls[0][1].fetchPolicy).toBe("no-cache");
});

test("order list separates order status from payment, date and amount", () => {
  useQuery.mockReturnValue({ data: { orderStats: { totalOrders: 1, pending: 1 }, adminOrderPage: { total: 1, rows: [order] } } });
  const html = render(Orders);
  for (const value of ["Order status", "Payment · COD", "1 Jan 2027", "#AB12CD", "Guest Buyer", "AED 3.01"]) {
    expect(html).toContain(value);
  }
  expect(useQuery.mock.calls[1][1]).toMatchObject({
    fetchPolicy: "no-cache", variables: { page: 1, search: "", status: null },
  });
});

test("order details show the image, rounding and recorded total without inventing an account anniversary", () => {
  const mutate = jest.fn();
  useMutation.mockReturnValue([mutate, {}]);
  useQuery.mockReturnValue({ data: { orderById: order } });
  const html = render(OrderDetails);
  expect(html).toContain("sample.jpg");
  expect(html).toContain("Rounding");
  expect(html).toContain("0.01");
  expect(html.match(/3\.01/g)).toHaveLength(2);
  expect(html).toContain("Contact on this order");
  expect(html).not.toContain("Customer since");
  expect(mutate).not.toHaveBeenCalled();
});

test.each([
  ["order details", OrderDetails],
  ["product list", Products],
  ["sales catalog", Sales],
])("%s renders local files directly, transforms Cloudinary only and hides unsafe URLs", (_, Page) => {
  const local = "/images/products/sadeem-oud-preview.webp";
  const cloud = "https://res.cloudinary.com/qa/image/upload/";
  const unsafe = "https://attacker.invalid/missing.png";
  const products = [[cloud + "other.jpg", local], [cloud + "photo.jpg", unsafe], [unsafe]].map((urls, i) => ({
    id: "product" + i, name: ["عود", "Musk", "Missing"][i], slug: "fixture" + i,
    price: 1, quantity: 2, status: "active", featuredImage: 1, images: urls.map(url => ({ url })),
  }));
  const items = products.map(product => ({ id: product.id, product, price: 1, quantity: 1 }));
  const mutate = jest.fn();
  useMutation.mockReturnValue([mutate, {}]);
  useQuery.mockReturnValue({ data: { products, orderById: { ...order, items } } });
  const html = render(Page);
  expect(html).toContain("عود");
  expect(html).toContain("Musk");
  expect(html).toContain('src="' + local + '"');
  expect(html).toContain(cloud + "f_auto,c_limit,w_");
  expect(html).toContain("/photo.jpg");
  expect(html).toContain("No photo available");
  expect(html).not.toMatch(/attacker\.invalid|other\.jpg|_next\/image/);
  expect(mutate).not.toHaveBeenCalled();
});

test("the product list strikes through only genuine discounts and uses configured stock thresholds", () => {
  const products = [100, 0, 120].map((compareAtPrice, index) => ({
    id: String(index), name: "Sample " + index, price: 100, compareAtPrice, status: "active",
    trackQuantity: true, lowStockThreshold: index === 2 ? 12 : 1, quantity: 11, images: [],
  }));
  useMutation.mockReturnValue([jest.fn(), {}]);
  useQuery.mockReturnValue({data: {products}});
  const html = render(Products);
  expect(html.match(/line-through/g)).toHaveLength(1);
  expect(html).toContain("AED 120");
  expect(html.match(/11 units · Low stock/g)).toHaveLength(1);
});

test("Sales disables sold-out items and excludes archived and draft products", () => {
  const products = ["active", "archived", "draft"].map((status, i) => ({
    id: String(i), name: "Oud " + status, status, quantity: i, price: 100, images: [],
  }));
  useMutation.mockReturnValue([jest.fn(), {}]);
  useQuery.mockReturnValue({data: {products}});
  const html = render(Sales);
  expect(html).toMatch(/<button disabled=""[^>]*>.*?Oud active.*?Out of stock/);
  expect(html).not.toMatch(/Oud (archived|draft)/);
});
