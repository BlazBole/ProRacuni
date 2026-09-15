import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db/client";
import { formatInvoiceNumber } from "@/domain/invoices/invoice-number";

export async function reserveInvoiceNumber(companyId: string, year: number) {
  return db.$transaction(async (transaction) => {
    await transaction.invoiceSeries.upsert({
      where: { companyId_year_prefix: { companyId, year, prefix: "" } },
      update: {},
      create: { companyId, year, prefix: "", nextNumber: 1 },
    });

    const series = await transaction.invoiceSeries.update({
      where: { companyId_year_prefix: { companyId, year, prefix: "" } },
      data: { nextNumber: { increment: 1 } },
      select: { nextNumber: true },
    });

    const sequenceNumber = series.nextNumber - 1;
    return { year, sequenceNumber, number: formatInvoiceNumber(year, sequenceNumber) };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
