import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { Pool } from "@neondatabase/serverless";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; pool?: Pool };
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not configured. Add your Neon connection string in Vercel Environment Variables.");
const pool = globalForPrisma.pool ?? new Pool({ connectionString });
const adapter = new PrismaNeon(pool);
export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter });
if (process.env.NODE_ENV !== "production") { globalForPrisma.prisma = db; globalForPrisma.pool = pool; }
