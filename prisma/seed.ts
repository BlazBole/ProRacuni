import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/server/auth/password";

const databaseUrl = process.env.DATABASE_URL;
const email = process.env.SEED_ADMIN_EMAIL;
const password = process.env.SEED_ADMIN_PASSWORD;

if (!databaseUrl || !email || !password || password.length < 14) {
  throw new Error("Set DATABASE_URL, SEED_ADMIN_EMAIL and a 14+ character SEED_ADMIN_PASSWORD.");
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

async function main() {
  const passwordHash = await hashPassword(password!);
  await db.user.upsert({
    where: { email: email!.toLowerCase() },
    update: { displayName: "Administrator", credential: { update: { passwordHash } } },
    create: {
      email: email!.toLowerCase(),
      displayName: "Administrator",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      credential: { create: { passwordHash } },
    },
  });
}

main().finally(() => db.$disconnect());
