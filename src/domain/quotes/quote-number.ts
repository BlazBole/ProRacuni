export function formatQuoteNumber(year: number, sequenceNumber: number): string {
  if (!Number.isInteger(year) || year < 2000 || year > 9999) {
    throw new RangeError("Invalid quote year.");
  }

  if (!Number.isInteger(sequenceNumber) || sequenceNumber < 1) {
    throw new RangeError("Quote sequence must be a positive integer.");
  }

  return `P-${year}-${sequenceNumber}`;
}

export function sequenceToRestoreAfterQuoteDeletion(
  sequenceNumber: number,
  hasLaterQuote: boolean,
): number | null {
  if (!Number.isInteger(sequenceNumber) || sequenceNumber < 1) {
    throw new RangeError("Quote sequence must be a positive integer.");
  }

  return hasLaterQuote ? null : sequenceNumber;
}
