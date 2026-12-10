import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";

// Polyfill WebSocket for environments where it's not natively available (like Node.js)
if (typeof global.WebSocket === 'undefined') {
  neonConfig.webSocketConstructor = ws;
}

const prismaClientSingleton = () => {
  const connectionString = (process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED);
  
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }


  // Reject accidental production access from preview and local development.
  const expectedHost = process.env.VERCEL_ENV === "preview" ? "ep-delicate-bird-bbixyhs1.c-15.us-east-1.aws.neon.tech" : process.env.VERCEL_ENV === "production" ? "ep-twilight-tooth-bbz5j0ii.c-15.us-east-1.aws.neon.tech" : "ep-lucky-pine-bbofj4f1.c-15.us-east-1.aws.neon.tech";
  const url = new URL(connectionString);
  if (url.hostname.replace("-pooler.", ".") !== expectedHost || !["require", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
    throw new Error("Database endpoint or TLS configuration mismatch");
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
