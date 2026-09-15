export function formatInvoiceNumber(year: number, sequenceNumber: number): string {
  if (!Number.isInteger(year) || year < 2000 || year > 9999) {
    throw new RangeError("Invalid invoice year.");
  }

  if (!Number.isInteger(sequenceNumber) || sequenceNumber < 1) {
    throw new RangeError("Invoice sequence must be a positive integer.");
  }

  return `${year}-${sequenceNumber}`;
}

export function sequenceToRestoreAfterDeletion(
  sequenceNumber: number | null,
  hasLaterInvoice: boolean,
): number | null {
  if (sequenceNumber === null) return null;

  if (!Number.isInteger(sequenceNumber) || sequenceNumber < 1) {
    throw new RangeError("Invoice sequence must be a positive integer.");
  }

  return hasLaterInvoice ? null : sequenceNumber;
}
