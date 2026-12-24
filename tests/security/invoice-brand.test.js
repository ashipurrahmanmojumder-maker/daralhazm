import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useQuery } from "@apollo/client";
import InvoicePage from "@/src/app/(admin)/dashboard/sales/invoice/[id]/page";

jest.mock("@apollo/client", () => ({ gql: jest.fn(), useQuery: jest.fn() }));
jest.mock("next/navigation", () => ({
  useParams: () => ({ id: "sample" }),
  useRouter: () => ({}),
}));
jest.mock("next/dynamic", () => () => require("@/src/components/pdf/InvoicePDFViewer").default);
jest.mock("@react-pdf/renderer", () => {
  const content = ({ children }) => children;
  return {
    Document: content, Page: content, View: content, PDFViewer: content,
    Text: ({ children }) => require("react").createElement("span", null, children),
    StyleSheet: { create: styles => styles },
  };
});

test.each(["", "Fine fragrances"])("sales invoice shows only the store name and configured description %j", description => {
  const storeName = "DAR AL-HAZM PERFUME";
  const sale = {
    id: "sample", createdAt: "1798000000000", orderItems: [],
    subtotal: 0, vat: 0, discount: 0, grandTotal: 0, paymentMethod: "CASH",
  };
  useQuery.mockReturnValueOnce({ data: { sale } })
    .mockReturnValueOnce({ data: { getStoreSettings: { storeName, description } } });
  const html = renderToStaticMarkup(createElement(InvoicePage));
  const subtitle = description ? `<span>${description}</span>` : "";
  expect(html).toContain(`<span>${storeName}</span>${subtitle}<span>INVOICE</span>`);
});
