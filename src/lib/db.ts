import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";

// The Prisma adapter runs in Node. Keep the working Node transport even when
// Node exposes its browser-compatible WebSocket implementation.
neonConfig.webSocketConstructor = ws;

const bindingError = (code: string) =>
  Object.assign(new Error("Database endpoint or TLS configuration mismatch"), { code });

const prismaClientSingleton = () => {
  const isPreview = process.env.VERCEL_ENV === "preview";
  // Give protected Preview its own runtime binding. Generic URLs can be
  // supplied by project integrations and are also used by the Prisma CLI.
  const connectionString = isPreview
    ? process.env.PREVIEW_DATABASE_URL
    : process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;

  if (!connectionString) {
    throw Object.assign(new Error("DATABASE_URL is not set"), { code: "DB_BINDING_MISSING" });
  }

  const expectedHost = isPreview
    ? "ep-delicate-bird-bbixyhs1-pooler.c-15.us-east-1.aws.neon.tech"
    : process.env.VERCEL_ENV === "production"
      ? "ep-twilight-tooth-bbz5j0ii.c-15.us-east-1.aws.neon.tech"
      : "ep-lucky-pine-bbofj4f1.c-15.us-east-1.aws.neon.tech";
  if (!URL.canParse(connectionString)) throw bindingError("DB_BINDING_URL");
  const url = new URL(connectionString);
  if (!["postgres:", "postgresql:"].includes(url.protocol)) throw bindingError("DB_BINDING_PROTOCOL");
  if ((isPreview ? url.hostname : url.hostname.replace("-pooler.", ".")) !== expectedHost) {
    throw bindingError("DB_BINDING_HOST");
  }
  if (url.pathname !== "/neondb") throw bindingError("DB_BINDING_DATABASE");
  const sslModes = url.searchParams.getAll("sslmode");
  if (sslModes.length !== 1 || !["require", "verify-full"].includes(sslModes[0])) {
    throw bindingError("DB_BINDING_TLS");
  }

  // Neon adapter with pooling for serverless stability
  const adapter = new PrismaNeon({ 
    connectionString,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
    max: 10
  });

  return new PrismaClient({ adapter });
};

declare global {
  var prismaGlobal: ReturnType<typeof prismaClientSingleton> | undefined;
}

let client = globalThis.prismaGlobal;

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    client ??= prismaClientSingleton();
    if (process.env.NODE_ENV !== "production") globalThis.prismaGlobal = client;
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
