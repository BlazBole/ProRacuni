import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/client";

const command = z.enum(["grant", "revoke"]).parse(process.argv[2]);
const email = z.string().trim().toLowerCase().email().parse(process.argv[3]);
const databaseUrl = z.string().url().parse(process.env.DATABASE_URL);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

async function main() {
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, email: true, displayName: true, status: true, platformRole: true },
  });
  if (!user) throw new Error(`Uporabnik ${email} ne obstaja. Najprej ga registrirajte v aplikaciji.`);
  if (user.status !== "ACTIVE") throw new Error("Administratorsko vlogo je mogoče dodeliti samo aktivnemu in potrjenemu uporabniku.");

  if (command === "revoke" && user.platformRole === "PLATFORM_ADMIN") {
    const administratorCount = await db.user.count({ where: { platformRole: "PLATFORM_ADMIN", status: "ACTIVE" } });
    if (administratorCount <= 1) throw new Error("Zadnjega aktivnega platformskega administratorja ni mogoče odstraniti.");
  }

  const platformRole = command === "grant" ? "PLATFORM_ADMIN" : "USER";
  const action = command === "grant" ? "ADMIN_ROLE_GRANTED" : "ADMIN_ROLE_REVOKED";

  await db.$transaction(async (transaction) => {
    await transaction.user.update({ where: { id: user.id }, data: { platformRole } });
    await transaction.session.updateMany({
      where: { userId: user.id, status: "ACTIVE" },
      data: { status: "REVOKED", revokedAt: new Date() },
    });
    await transaction.auditEvent.create({
      data: {
        actorUserId: user.id,
        action,
        category: "ADMIN",
        outcome: "SUCCESS",
        severity: "WARNING",
        entityType: "User",
        entityId: user.id,
        metadata: { source: "admin-cli" },
      },
    });
  });

  console.log(`${user.displayName} (${user.email}): vloga je zdaj ${platformRole}.`);
  console.log("Vse obstoječe seje tega uporabnika so bile preklicane; potrebna je nova prijava z MFA.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Administratorske vloge ni bilo mogoče spremeniti.");
    process.exitCode = 1;
  })
  .finally(async () => db.$disconnect());
