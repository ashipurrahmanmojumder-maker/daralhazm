jest.mock("@/src/lib/session", () => ({ getSessionUserId: jest.fn() }));
jest.mock("@/src/lib/isAdmin", () => ({ isAdmin: jest.fn() }));
jest.mock("@/src/lib/db", () => ({ prisma: { notification: { findMany: jest.fn() } } }));

import { GET } from "@/src/app/api/notification/route";
import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { prisma } from "@/src/lib/db";

test("notification stream rejects unauthenticated and non-admin requests before reading data", async () => {
  const request = new Request("http://localhost/api/notification");
  getSessionUserId.mockResolvedValueOnce(null).mockResolvedValueOnce("fixture");
  isAdmin.mockResolvedValueOnce({ role: "USER" });
  expect((await GET(request)).status).toBe(401);
  expect((await GET(request)).status).toBe(403);
  expect(prisma.notification.findMany).not.toHaveBeenCalled();
});

test("notification reads are bounded, privately cached and stop on abort", async () => {
  getSessionUserId.mockResolvedValueOnce("fixture");
  isAdmin.mockResolvedValueOnce({ role: "ADMIN" });
  prisma.notification.findMany.mockResolvedValue([{ id: "fixture", createdAt: new Date() }]);
  const controller = new AbortController();
  const result = await GET(new Request("http://localhost/api/notification", { signal: controller.signal }));
  const reader = result.body.getReader();
  try {
    expect(new TextDecoder().decode((await reader.read()).value)).toContain("fixture");
    expect(result.headers.get("cache-control")).toContain("private, no-store");
    expect(prisma.notification.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 50 }));
  } finally {
    controller.abort();
  }
  expect((await reader.read()).done).toBe(true);
});
