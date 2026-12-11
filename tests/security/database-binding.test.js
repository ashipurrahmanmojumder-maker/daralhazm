jest.mock("@prisma/client", () => ({ PrismaClient: jest.fn(() => ({ marker: true })) }));
jest.mock("@prisma/adapter-neon", () => ({ PrismaNeon: jest.fn() }));
jest.mock("@neondatabase/serverless", () => ({ neonConfig: {} }));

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
