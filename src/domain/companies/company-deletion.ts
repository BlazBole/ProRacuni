export function matchesCompanyDeletionConfirmation(input: string, taxNumber: string): boolean {
  return input.trim() === taxNumber;
}
