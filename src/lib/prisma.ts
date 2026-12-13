import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export function getPrisma() {
  // After `prisma generate`, the cached singleton can miss new models — recreate it.
  if (
    globalForPrisma.prisma &&
    typeof (globalForPrisma.prisma as { adminNotification?: unknown }).adminNotification ===
      "undefined"
  ) {
    void globalForPrisma.prisma.$disconnect().catch(() => undefined);
    globalForPrisma.prisma = undefined;
  }

  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createClient();
  }
  return globalForPrisma.prisma;
}

/** Use in server modules after env is loaded. Prefer getPrisma() in auth adapters. */
export const prisma = getPrisma();
