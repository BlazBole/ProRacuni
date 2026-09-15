-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'EXPIRED', 'CONVERTED');

-- Use the wording recommended by SPOT for small taxable persons while
-- preserving every company that already customized its legal note.
ALTER TABLE "companies" ALTER COLUMN "legalNote" SET DEFAULT 'DDV ni obračunan na podlagi 1. odstavka 94. člena ZDDV-1 (nismo zavezanci za DDV).';
UPDATE "companies"
SET "legalNote" = 'DDV ni obračunan na podlagi 1. odstavka 94. člena ZDDV-1 (nismo zavezanci za DDV).'
WHERE "legalNote" = 'DDV ni obračunan v skladu s 94. členom ZDDV-1';

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN "sourceQuoteId" UUID;

-- CreateTable
CREATE TABLE "quote_series" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "prefix" VARCHAR(20) NOT NULL DEFAULT 'P',
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quote_series_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotes" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "number" VARCHAR(50) NOT NULL,
    "sequenceNumber" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "status" "QuoteStatus" NOT NULL DEFAULT 'DRAFT',
    "place" VARCHAR(120) NOT NULL,
    "issueDate" DATE NOT NULL,
    "validUntil" DATE NOT NULL,
    "workLocationName" VARCHAR(200),
    "workLocationAddress" VARCHAR(300),
    "notes" TEXT,
    "terms" TEXT,
    "currency" CHAR(3) NOT NULL DEFAULT 'EUR',
    "subtotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "taxTotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "issuerSnapshot" JSONB NOT NULL,
    "clientSnapshot" JSONB NOT NULL,
    "sentAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "expiredAt" TIMESTAMP(3),
    "convertedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_lines" (
    "id" UUID NOT NULL,
    "quoteId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "type" "InvoiceLineType" NOT NULL DEFAULT 'SERVICE',
    "description" VARCHAR(500) NOT NULL,
    "quantity" DECIMAL(15,4) NOT NULL DEFAULT 1,
    "unit" VARCHAR(20) NOT NULL DEFAULT 'kos',
    "unitPrice" DECIMAL(15,4) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quote_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "invoices_sourceQuoteId_key" ON "invoices"("sourceQuoteId");

-- CreateIndex
CREATE UNIQUE INDEX "quote_series_companyId_year_prefix_key" ON "quote_series"("companyId", "year", "prefix");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_companyId_number_key" ON "quotes"("companyId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_companyId_year_sequenceNumber_key" ON "quotes"("companyId", "year", "sequenceNumber");

-- CreateIndex
CREATE INDEX "quotes_companyId_status_validUntil_idx" ON "quotes"("companyId", "status", "validUntil");

-- CreateIndex
CREATE INDEX "quotes_clientId_issueDate_idx" ON "quotes"("clientId", "issueDate");

-- CreateIndex
CREATE UNIQUE INDEX "quote_lines_quoteId_sortOrder_key" ON "quote_lines"("quoteId", "sortOrder");

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_sourceQuoteId_fkey" FOREIGN KEY ("sourceQuoteId") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_series" ADD CONSTRAINT "quote_series_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_lines" ADD CONSTRAINT "quote_lines_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
