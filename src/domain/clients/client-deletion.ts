export function matchesClientDeletionConfirmation(input: string, displayName: string): boolean {
  return input.trim() === displayName;
}

export function canPermanentlyDeleteClient(invoiceCount: number, quoteCount: number): boolean {
  return Number.isInteger(invoiceCount) && Number.isInteger(quoteCount) && invoiceCount === 0 && quoteCount === 0;
}
