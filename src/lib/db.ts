import { databaseConnection } from "./deployment-environment.mjs";
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";

// The Prisma adapter runs in Node. Keep the working Node transport even when
// Node exposes its browser-compatible WebSocket implementation.
neonConfig.webSocketConstructor = ws;

const prismaClientSingleton = () => {
  const connectionString = databaseConnection();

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
