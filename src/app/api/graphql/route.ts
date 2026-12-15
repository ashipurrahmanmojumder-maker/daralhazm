import { getSessionUserId } from "@/src/lib/session";
import { createSchema, createYoga } from "graphql-yoga";
import { mergeResolvers, mergeTypeDefs } from "@graphql-tools/merge";
import { ProductResolvers } from "@/src/modules/product/productResolvers";
import { ProductTypeDefs } from "@/src/modules/product/product-typedefs";
import { rateLimit } from "@/src/lib/ratelimit";
import { emailLocale, type EmailLocale } from "@/src/lib/transactional-email";
import { OrderTypeDefs } from "@/src/modules/order/order-typedefs";
import { OrderResolvers } from "@/src/modules/order/orderResolvers";
import { UserTypeDefs } from "@/src/modules/user/user-typeDefs";
import { UserResolvers } from "@/src/modules/user/userResolvers";
import { dashboardTypeDefs } from "@/src/modules/dashboard/dashboard-typedefs";
import { DashboardResolvers } from "@/src/modules/dashboard/dasboardResolvers";
import { couponTypeDefs } from "@/src/modules/coupon/coupon-typedefs";
import { CouponResolvers } from "@/src/modules/coupon/couponResolvers";
import { CategoryTypeDefs } from "@/src/modules/category/category-typedefs";
import { CategoryResolvers } from "@/src/modules/category/category-resolvers";
import { ReviewTypeDefs } from "@/src/modules/review/review-typeDefs";
import { ReviewResolvers } from "@/src/modules/review/review-resolvers";
import { PaymentTypeDefs } from "@/src/modules/payment/paymentTypeDefs";
import { paymentResolvers } from "@/src/modules/payment/paymentResolvers";
import { salesResolvers } from "@/src/modules/sales/salesResovers";
import { salesTypeDefs } from "@/src/modules/sales/salesTypeDefs";
import { themeResolvers } from "@/src/modules/theme/systemResolvers";
import { ThemeTypeDefs } from "@/src/modules/theme/systemTypeDefs";
import { settingTypeDefs } from "@/src/modules/system/settingTypeDefs";
import { SettingResolvers } from "@/src/modules/system/settingResolvers";
import { ManagementTypeDefs } from "@/src/modules/contentManagment/managmentTypeDefs";
import { ManagementResolvers } from "@/src/modules/contentManagment/ManagmentResolvers";
import { PromotionResolvers } from "@/src/modules/promotion/promotionResolvers";
import { PromotionTypeDefs } from "@/src/modules/promotion/promotionTypeDefs";
import { notificationTypeDefs } from "@/src/modules/notification/notificationTypeDefs";
import { notificationResolvers } from "@/src/modules/notification/notificationResolvers";
import { membershipTypeDefs } from "@/src/modules/membership/membershipTypeDefs";
import { membershipResolvers } from "@/src/modules/membership/membershipResolvers";
import { footerTypeDefs } from "@/src/modules/content/footerTypeDefs";
import { footerResolvers } from "@/src/modules/content/footerResolvers";
import { SubscribeTypeDefs } from "@/src/modules/subscribe/subscribeTypeDefs";
import { SubscribeResolvers } from "@/src/modules/subscribe/subscribeResolvers";

const typeDefs = mergeTypeDefs([
  `
  type Query {
      _empty: String
    }
    type Mutation {
      _empty: String
    }
  `,
  ProductTypeDefs,
  OrderTypeDefs,
  UserTypeDefs,
  dashboardTypeDefs,
  couponTypeDefs,
  CategoryTypeDefs,
  ReviewTypeDefs,
  PaymentTypeDefs,
  salesTypeDefs,
  ThemeTypeDefs,
  settingTypeDefs,
  ManagementTypeDefs,
  PromotionTypeDefs,
  notificationTypeDefs,
  membershipTypeDefs,
  footerTypeDefs,
  SubscribeTypeDefs
]);

interface ContextType {
  userId: string | null;
  emailLocale: EmailLocale;
}

const resolvers = mergeResolvers([
  ProductResolvers,
  OrderResolvers,
  UserResolvers,
  DashboardResolvers,
  CouponResolvers,
  CategoryResolvers,
  ReviewResolvers,
  paymentResolvers,
  salesResolvers,
  themeResolvers,
  SettingResolvers,
  ManagementResolvers,
  PromotionResolvers,
  notificationResolvers,
  membershipResolvers,
  footerResolvers,
  SubscribeResolvers
]);

const schema = createSchema<ContextType>({
  typeDefs,
  // Yoga and the resolver merger use independent versions of GraphQL Tools.
  // Validate the merged resolver map against the executable schema in Yoga.
  resolvers: resolvers as unknown as Parameters<typeof createSchema<ContextType>>[0]["resolvers"],
});

const yoga = createYoga<ContextType>({
  schema,
  cors: false,
  fetchAPI: { Request, Response },
  context: async ({ request }) => {
    let stage = "session";
    try {
      const userId = await getSessionUserId();
      const ip = request.headers.get("x-forwarded-for") || "unknown";
      const key = userId ? `graphql:user:${userId}` : `graphql:anonymous:${ip}`;
      const limit = userId ? 150 : 60;

      stage = "rate-limit";
      const allowed = await rateLimit(key, limit, "1 m");
      if (!allowed) {
        throw new Error("Too many requests. Please try again later.");
      }
      return { userId, emailLocale: emailLocale(request.headers.get("accept-language")) };
    } catch (error: any) {
      // If it's the rate limit error, propagate it
      if (error.message?.includes("Too many requests")) {
        throw error;
      }

      const code = error?.code ?? error?.cause?.code;
      const reason = typeof code === "string" && /^(?:P\d{4}|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|UND_ERR_CONNECT_TIMEOUT)$/.test(code)
        ? code
        : error?.name === "TimeoutError" ? "timeout" : error?.name === "AbortError" ? "aborted" : "unclassified";
      console.error("[graphql-context]", { stage, reason });
      throw new Error("Internal Server Error");
    }
  },
});

const handleGraphQLRequest = async (request: Request): Promise<Response> => {
  if (request.method === "POST") {
    const origin = request.headers.get("origin");
    const requestUrl = new URL(request.url);
    const appUrl = process.env.APP_URL;
    const localApp = appUrl && URL.canParse(appUrl) ? new URL(appUrl) : null;
    const localHosts = ["localhost", "127.0.0.1", "[::1]"];
    // Next dev can use a different loopback hostname in the Request URL.
    const trustedLocalOrigin = process.env.NODE_ENV === "development" &&
      localApp && origin === localApp.origin &&
      localHosts.includes(localApp.hostname) && localHosts.includes(requestUrl.hostname) &&
      localApp.protocol === requestUrl.protocol && localApp.port === requestUrl.port;
    // The portable gateway fixes the public HTTPS origin while Next listens on loopback.
    const portablePreview = process.env.APP_DEPLOYMENT_ENV === "preview" && !process.env.VERCEL_ENV && !process.env.VERCEL;
    const trustedPortableOrigin = localApp?.protocol === "https:" && origin === localApp.origin &&
      request.headers.get("x-forwarded-host") === localApp.host && request.headers.get("x-forwarded-proto") === "https";
    const trustedOrigin = portablePreview ? trustedPortableOrigin : origin === requestUrl.origin || trustedLocalOrigin;
    if (origin && !trustedOrigin) {
      return Response.json({ errors: [{ message: "Cross-origin requests are forbidden" }] }, { status: 403 });
    }
    const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    if (contentType !== "application/json") {
      return Response.json({ errors: [{ message: "Expected a JSON request" }] }, { status: 415 });
    }
  }
  const response = await yoga(request);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
};

export { handleGraphQLRequest as GET, handleGraphQLRequest as POST };
