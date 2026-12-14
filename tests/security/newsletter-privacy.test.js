jest.mock("@/src/lib/db", () => ({
  prisma: {
    $executeRaw: jest.fn(),
    user: { findUnique: jest.fn() },
    newsletterSubscriber: { updateMany: jest.fn() },
  },
}));
jest.mock("next/headers", () => ({
  headers: jest.fn(async () => new Headers({ "x-forwarded-for": "192.0.2.10" })),
}));
jest.mock("@/src/lib/csrf", () => ({ verifyCsrf: jest.fn() }));
jest.mock("@/src/lib/ratelimit", () => ({ rateLimit: jest.fn() }));

import { print } from "graphql";
import { headers } from "next/headers";
import { createSchema, createYoga } from "graphql-yoga";
import { prisma } from "@/src/lib/db";
import { verifyCsrf } from "@/src/lib/csrf";
import { rateLimit } from "@/src/lib/ratelimit";
import { SubscribeResolvers } from "@/src/modules/subscribe/subscribeResolvers";
import { SubscribeTypeDefs } from "@/src/modules/subscribe/subscribeTypeDefs";

const email = "newsletter-fixture@example.invalid";
let userId;
const yoga = createYoga({
  schema: createSchema({
    typeDefs: ["type Query { health: Boolean }", print(SubscribeTypeDefs)],
    resolvers: SubscribeResolvers,
  }),
  context: () => ({ userId }),
  logging: false,
});

async function request(field, address = email, selection = "accepted") {
  const response = await yoga.fetch("http://localhost/graphql", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: "mutation($input: SubscribeInput!) { " + field + "(input: $input) { " + selection + " } }",
      variables: { input: { email: address } },
    }),
  });
  return response.json();
}

beforeEach(() => {
  jest.resetAllMocks();
  userId = null;
  headers.mockResolvedValue(new Headers({ "x-forwarded-for": "192.0.2.10" }));
  verifyCsrf.mockResolvedValue(true);
  rateLimit.mockResolvedValue(true);
  prisma.user.findUnique.mockResolvedValue({ email, emailVerified: true, isGuest: false });
});

test("new and existing subscriptions return identical receipts without subscriber data", async () => {
  prisma.$executeRaw.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
  const created = await request("createSubscriber", " Newsletter-Fixture@EXAMPLE.INVALID ");
  const existing = await request("createSubscriber");
  expect(created).toEqual(existing);
  expect(created.data.createSubscriber).toEqual({ accepted: true });
  expect(JSON.stringify(created)).not.toContain(email);
  const [strings, id, insertEmail, lookupEmail] = prisma.$executeRaw.mock.calls[0];
  expect(id).toEqual(expect.any(String));
  expect(insertEmail).toBe(email);
  expect(lookupEmail).toBe(email);
  expect(strings.join(" ")).toMatch(/lower\("email"\).*ON CONFLICT/s);
  expect(prisma.newsletterSubscriber.updateMany).not.toHaveBeenCalled();
});

test("legacy enumeration fields and private receipt fields are absent", async () => {
  expect((await request("updateSubscriber")).errors).toBeDefined();
  expect((await request("createSubscriber", email, "id email")).errors).toBeDefined();
  expect(prisma.$executeRaw).not.toHaveBeenCalled();
});

test("only the signed-in verified mailbox owner can unsubscribe", async () => {
  expect((await request("unsubscribeSubscriber")).errors[0].extensions.code).toBe("FORBIDDEN");
  userId = "fixture-user";
  for (const owner of [
    { email, emailVerified: false, isGuest: false },
    { email, emailVerified: true, isGuest: true },
    { email: "other@example.invalid", emailVerified: true, isGuest: false },
  ]) {
    prisma.user.findUnique.mockResolvedValueOnce(owner);
    expect((await request("unsubscribeSubscriber")).errors[0].extensions.code).toBe("FORBIDDEN");
  }
  expect(prisma.newsletterSubscriber.updateMany).not.toHaveBeenCalled();

  prisma.newsletterSubscriber.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
  const subscribed = await request("unsubscribeSubscriber");
  const absent = await request("unsubscribeSubscriber");
  expect(subscribed).toEqual(absent);
  expect(subscribed.data.unsubscribeSubscriber).toEqual({ accepted: true });
  expect(prisma.newsletterSubscriber.updateMany).toHaveBeenCalledWith({
    where: { email: { equals: email, mode: "insensitive" }, isActive: true },
    data: { isActive: false },
  });
});

test("verified mailbox owners can explicitly resubscribe", async () => {
  userId = "fixture-user";
  expect((await request("createSubscriber")).data.createSubscriber).toEqual({ accepted: true });
  expect(prisma.newsletterSubscriber.updateMany).toHaveBeenCalledWith({
    where: { email: { equals: email, mode: "insensitive" }, isActive: false },
    data: { isActive: true },
  });
});

test.each(["createSubscriber", "unsubscribeSubscriber"])(
  "requires CSRF, bounds attempts and validates input for %s",
  async field => {
    verifyCsrf.mockResolvedValueOnce(false);
    expect((await request(field)).errors[0].extensions.code).toBe("FORBIDDEN");
    rateLimit.mockResolvedValueOnce(false);
    expect((await request(field)).errors[0].extensions.code).toBe("RATE_LIMITED");
    rateLimit.mockRejectedValueOnce(new Error(email));
    expect(JSON.stringify(await request(field))).not.toContain(email);
    expect((await request(field, "malformed")).errors[0].extensions.code).toBe("BAD_USER_INPUT");
    expect(rateLimit).toHaveBeenCalledWith(expect.stringMatching(/^newsletter:/), 5, "5 m");
    expect(rateLimit.mock.calls.every(([key]) => !key.includes(email))).toBe(true);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.newsletterSubscriber.updateMany).not.toHaveBeenCalled();
  }
);

test("storage failures return a generic response and never log subscriber data", async () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    prisma.$executeRaw.mockRejectedValueOnce(new Error(email));
    const body = await request("createSubscriber");
    expect(body.errors[0].message).toBe("Newsletter is temporarily unavailable.");
    expect(JSON.stringify(body)).not.toContain(email);
    expect(log).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});
