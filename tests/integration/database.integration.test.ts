import assert from "node:assert/strict";
import test from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

const connectionString = process.env.TEST_DATABASE_URL;

if (!connectionString) {
  throw new Error("TEST_DATABASE_URL manjka. Integracijske teste zaženite z 'npm run test:integration'.");
}

const parsedUrl = new URL(connectionString);
const resetAllowed = process.env.ALLOW_TEST_DATABASE_RESET === "1"
  && parsedUrl.hostname === "127.0.0.1"
  && parsedUrl.port === "55432"
  && parsedUrl.username === "proracuni_test"
  && parsedUrl.pathname === "/proracuni_test";

if (!resetAllowed) {
  throw new Error("Varnostna blokada: integracijski testi smejo uporabljati samo namensko lokalno bazo proracuni_test na portu 55432.");
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

function hasPrismaCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

async function createUser(email: string) {
  return db.user.create({ data: { email, displayName: email, status: "ACTIVE" } });
}

async function createCompany(suffix: string) {
  return db.company.create({
    data: {
      name: `Podjetje ${suffix}`,
      taxNumber: `T${suffix}`,
      registrationNumber: `R${suffix}`,
      iban: "SI56191000000123456",
      addressLine1: "Testna ulica 1",
      postalCode: "1000",
      city: "Ljubljana",
      email: `${suffix.toLowerCase()}@example.test`,
    },
  });
}

async function createClient(companyId: string, suffix: string) {
  return db.client.create({
    data: {
      companyId,
      type: "BUSINESS",
      displayName: `Stranka ${suffix}`,
      businessName: `Stranka ${suffix}`,
    },
  });
}

async function createInvoice(companyId: string, clientId: string, number: string) {
  return db.invoice.create({
    data: {
      companyId,
      clientId,
      number,
      sequenceNumber: 1,
      year: 2026,
      status: "ISSUED",
      place: "Ljubljana",
      issueDate: new Date("2026-09-17T00:00:00.000Z"),
      serviceDate: new Date("2026-09-17T00:00:00.000Z"),
      dueDate: new Date("2026-09-25T00:00:00.000Z"),
      total: "100.00",
      subtotal: "100.00",
      issuerSnapshot: { name: "Test" },
      clientSnapshot: { displayName: "Test" },
    },
  });
}

test("production database invariants", async (t) => {
  await db.$executeRawUnsafe('TRUNCATE TABLE "users", "companies", "auth_rate_limits" RESTART IDENTITY CASCADE');

  await t.test("all migrations are applied and the administration columns exist", async () => {
    const migrations = await db.$queryRawUnsafe<Array<{ migration_name: string }>>(
      'SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL',
    );
    const columns = await db.$queryRawUnsafe<Array<{ column_name: string }>>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'audit_events'",
    );
    const userColumns = await db.$queryRawUnsafe<Array<{ column_name: string }>>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users'",
    );

    assert.ok(migrations.some((row) => row.migration_name === "20260916300000_platform_admin_audit_center"));
    assert.ok(columns.some((row) => row.column_name === "category"));
    assert.ok(columns.some((row) => row.column_name === "outcome"));
    assert.ok(columns.some((row) => row.column_name === "severity"));
    assert.ok(userColumns.some((row) => row.column_name === "platformRole"));
  });

  await t.test("new users receive the least-privileged platform role", async () => {
    const user = await createUser("default-role@example.test");
    assert.equal(user.platformRole, "USER");
  });

  await t.test("tenant-scoped reads and membership uniqueness keep companies separated", async () => {
    const userA = await createUser("tenant-a@example.test");
    const userB = await createUser("tenant-b@example.test");
    const companyA = await createCompany("TENANTA");
    const companyB = await createCompany("TENANTB");
    const clientB = await createClient(companyB.id, "B");

    await db.companyMembership.createMany({
      data: [
        { userId: userA.id, companyId: companyA.id, role: "OWNER" },
        { userId: userB.id, companyId: companyB.id, role: "OWNER" },
      ],
    });

    const visibleCompanies = await db.companyMembership.findMany({
      where: { userId: userA.id },
      select: { companyId: true },
    });
    const crossTenantClient = await db.client.findFirst({ where: { id: clientB.id, companyId: companyA.id } });

    assert.deepEqual(visibleCompanies, [{ companyId: companyA.id }]);
    assert.equal(crossTenantClient, null);
    await assert.rejects(
      db.companyMembership.create({ data: { userId: userA.id, companyId: companyA.id, role: "ACCOUNTANT" } }),
      (error) => hasPrismaCode(error, "P2002"),
    );
  });

  await t.test("invoice numbers are unique inside one company but reusable by another", async () => {
    const companyA = await createCompany("INVA");
    const companyB = await createCompany("INVB");
    const clientA = await createClient(companyA.id, "Invoice A");
    const clientB = await createClient(companyB.id, "Invoice B");

    await createInvoice(companyA.id, clientA.id, "2026-1");
    await assert.rejects(
      createInvoice(companyA.id, clientA.id, "2026-1"),
      (error) => hasPrismaCode(error, "P2002"),
    );
    const invoiceB = await createInvoice(companyB.id, clientB.id, "2026-1");
    assert.equal(invoiceB.number, "2026-1");

    await assert.rejects(
      db.company.delete({ where: { id: companyA.id } }),
      (error) => hasPrismaCode(error, "P2003"),
    );
  });

  await t.test("authentication records cascade with users and session tokens remain unique", async () => {
    const user = await createUser("session-owner@example.test");
    const now = new Date();
    const tokenHash = "a".repeat(64);

    await db.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(now.getTime() + 60_000),
        idleExpiresAt: new Date(now.getTime() + 30_000),
      },
    });
    await assert.rejects(
      db.session.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(now.getTime() + 60_000),
          idleExpiresAt: new Date(now.getTime() + 30_000),
        },
      }),
      (error) => hasPrismaCode(error, "P2002"),
    );

    await db.user.delete({ where: { id: user.id } });
    assert.equal(await db.session.count({ where: { userId: user.id } }), 0);
  });

  await t.test("audit history survives deletion of its actor", async () => {
    const user = await createUser("audit-actor@example.test");
    const event = await db.auditEvent.create({
      data: {
        actorUserId: user.id,
        action: "INTEGRATION_TEST",
        category: "ADMIN",
        outcome: "SUCCESS",
        severity: "INFO",
      },
    });

    await db.user.delete({ where: { id: user.id } });
    const persistedEvent = await db.auditEvent.findUniqueOrThrow({ where: { id: event.id } });
    assert.equal(persistedEvent.actorUserId, null);
  });

  await t.test("notification deduplication is enforced by PostgreSQL", async () => {
    const user = await createUser("notification-owner@example.test");
    const company = await createCompany("NOTIFY");
    const data = {
      userId: user.id,
      companyId: company.id,
      type: "ADVANCE_PAYMENT_FIRST" as const,
      severity: "INFO" as const,
      dedupeKey: "advance:2026-09:first",
      title: "Test",
      message: "Testno obvestilo",
    };

    await db.notification.create({ data });
    await assert.rejects(db.notification.create({ data }), (error) => hasPrismaCode(error, "P2002"));
  });

  await t.test("company deletion removes business data and preserves a detached audit trail", async () => {
    const user = await createUser("company-delete-owner@example.test");
    const company = await createCompany("DELETE");
    const client = await createClient(company.id, "Delete");
    const invoice = await createInvoice(company.id, client.id, "2026-DELETE");
    await db.companyMembership.create({ data: { userId: user.id, companyId: company.id, role: "OWNER" } });
    await db.invoiceLine.create({ data: { invoiceId: invoice.id, sortOrder: 1, description: "Test", quantity: "1", unit: "kos", unitPrice: "100", lineTotal: "100" } });
    await db.quote.create({
      data: {
        companyId: company.id,
        clientId: client.id,
        number: "P-2026-1",
        sequenceNumber: 1,
        year: 2026,
        place: "Ljubljana",
        issueDate: new Date("2026-09-17T00:00:00.000Z"),
        validUntil: new Date("2026-10-17T00:00:00.000Z"),
        issuerSnapshot: { name: "Test" },
        clientSnapshot: { displayName: "Test" },
      },
    });
    const document = await db.document.create({
      data: {
        companyId: company.id,
        kind: "LOGO",
        storageKey: `${company.id}/logo.png`,
        fileName: "logo.png",
        mimeType: "image/png",
        byteSize: 8,
        sha256: "b".repeat(64),
      },
    });
    await db.company.update({ where: { id: company.id }, data: { logoDocumentId: document.id } });
    await db.statement.create({ data: { companyId: company.id, source: "MANUAL" } });
    await db.notification.create({
      data: {
        userId: user.id,
        companyId: company.id,
        type: "ADVANCE_PAYMENT_FIRST",
        severity: "INFO",
        dedupeKey: "delete-company-test",
        title: "Test",
        message: "Test",
      },
    });
    const oldAuditEvent = await db.auditEvent.create({ data: { companyId: company.id, actorUserId: user.id, action: "COMPANY_UPDATED" } });

    await db.$transaction(async (transaction) => {
      await transaction.auditEvent.create({
        data: {
          actorUserId: user.id,
          action: "COMPANY_DELETED",
          category: "BUSINESS",
          severity: "WARNING",
          entityType: "Company",
          entityId: company.id,
        },
      });
      await transaction.invoice.deleteMany({ where: { companyId: company.id } });
      await transaction.quote.deleteMany({ where: { companyId: company.id } });
      await transaction.company.delete({ where: { id: company.id } });
    });

    assert.equal(await db.company.count({ where: { id: company.id } }), 0);
    assert.equal(await db.client.count({ where: { companyId: company.id } }), 0);
    assert.equal(await db.invoice.count({ where: { companyId: company.id } }), 0);
    assert.equal(await db.quote.count({ where: { companyId: company.id } }), 0);
    assert.equal(await db.document.count({ where: { companyId: company.id } }), 0);
    assert.equal(await db.notification.count({ where: { companyId: company.id } }), 0);
    assert.equal(await db.companyMembership.count({ where: { companyId: company.id } }), 0);
    assert.equal(await db.statement.count({ where: { companyId: company.id } }), 0);
    assert.equal((await db.auditEvent.findUniqueOrThrow({ where: { id: oldAuditEvent.id } })).companyId, null);
    assert.equal(await db.auditEvent.count({ where: { action: "COMPANY_DELETED", entityId: company.id } }), 1);
  });
});

test.after(async () => {
  await db.$disconnect();
});
