jest.mock("@prisma/client", () => ({ PrismaClient: jest.fn(() => ({ marker: true })) }));
jest.mock("@prisma/adapter-neon", () => ({ PrismaNeon: jest.fn() }));
jest.mock("@neondatabase/serverless", () => ({ neonConfig: {} }));

beforeEach(() => {
  delete globalThis.prismaGlobal;
  jest.clearAllMocks();
});

const host = "ep-lucky-pine-bbofj4f1.c-15.us-east-1.aws.neon.tech";

test.each([
  `postgresql://${host}/other?sslmode=require`,
  `postgresql://${host}/neondb?sslmode=require&sslmode=disable`,
  `https://${host}/neondb?sslmode=require`,
])("Database guard rejects a fixture connection with an invalid binding", url => {
  const env = process.env;
  try {
    process.env = { ...env, VERCEL_ENV: "", DATABASE_URL: url };
    jest.isolateModules(() => {
      const { prisma } = require("@/src/lib/db");
      expect(() => prisma.marker).toThrow("Database endpoint or TLS configuration mismatch");
      expect(require("@prisma/adapter-neon").PrismaNeon).not.toHaveBeenCalled();
      expect(require("@neondatabase/serverless").neonConfig.webSocketConstructor).toBeDefined();
    });
  } finally {
    process.env = env;
  }
});

const previewPooled = "ep-delicate-bird-bbixyhs1-pooler.c-15.us-east-1.aws.neon.tech";
const previewDirect = "ep-delicate-bird-bbixyhs1.c-15.us-east-1.aws.neon.tech";

test("Preview uses only the dedicated pooled URL and never falls back to a generic binding", () => {
  const env = process.env;
  try {
    process.env = { ...env, VERCEL_ENV: "preview", DATABASE_URL: `postgresql://${host}/neondb?sslmode=require` };
    delete process.env.PREVIEW_DATABASE_URL;
    jest.isolateModules(() => {
      const { prisma } = require("@/src/lib/db");
      expect(() => prisma.marker).toThrow(expect.objectContaining({ code: "DB_BINDING_MISSING" }));
      expect(require("@prisma/adapter-neon").PrismaNeon).not.toHaveBeenCalled();
    });
    const url = `postgresql://${previewPooled}/neondb?sslmode=require`;
    process.env.PREVIEW_DATABASE_URL = url;
    jest.isolateModules(() => {
      const { prisma } = require("@/src/lib/db");
      expect(prisma.marker).toBe(true);
      expect(require("@prisma/adapter-neon").PrismaNeon).toHaveBeenCalledWith(
        expect.objectContaining({ connectionString: url }),
      );
    });
  } finally {
    process.env = env;
  }
});

test.each([
  ["invalid url", "DB_BINDING_URL"],
  [`https://${previewPooled}/neondb?sslmode=require`, "DB_BINDING_PROTOCOL"],
  [`postgresql://${previewDirect}/neondb?sslmode=require`, "DB_BINDING_HOST"],
  [`postgresql://${previewPooled}/other?sslmode=require`, "DB_BINDING_DATABASE"],
  [`postgresql://${previewPooled}/neondb?sslmode=disable`, "DB_BINDING_TLS"],
])("Preview binding failure is safe and classified by field", (url, code) => {
  const env = process.env;
  try {
    process.env = { ...env, VERCEL_ENV: "preview", PREVIEW_DATABASE_URL: url };
    jest.isolateModules(() => {
      const { prisma } = require("@/src/lib/db");
      expect(() => prisma.marker).toThrow(expect.objectContaining({ code }));
      expect(require("@prisma/adapter-neon").PrismaNeon).not.toHaveBeenCalled();
    });
  } finally {
    process.env = env;
  }
});
