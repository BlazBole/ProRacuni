ALTER TABLE "invoices"
  ADD COLUMN "legacyOriginalNumber" VARCHAR(50),
  ADD COLUMN "legacyMetadata" JSONB,
  ADD COLUMN "isLegacyReadOnly" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "paymentStatusKnown" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "invoices_companyId_isLegacyReadOnly_idx"
  ON "invoices"("companyId", "isLegacyReadOnly");
