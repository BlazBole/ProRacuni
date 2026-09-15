export const euroFormatter = new Intl.NumberFormat("sl-SI", { style: "currency", currency: "EUR" });
export const dateFormatter = new Intl.DateTimeFormat("sl-SI");

export function formatEuro(value: { toString(): string } | number | string | null | undefined) {
  return euroFormatter.format(Number(value?.toString() ?? 0));
}

export function formatDate(value: Date) {
  return dateFormatter.format(value);
}

export function invoiceStatus(status: string, dueDate?: Date, paymentStatusKnown = true) {
  if (!paymentStatusKnown) return { label: "Plačilo ni znano", tone: "amber" };
  if (status === "ISSUED" && dueDate && dueDate < new Date()) return { label: "Zapadlo", tone: "red" };
  return ({
    DRAFT: { label: "Osnutek", tone: "violet" },
    ISSUED: { label: "Izdano", tone: "blue" },
    PARTIALLY_PAID: { label: "Delno plačano", tone: "amber" },
    PAID: { label: "Plačano", tone: "green" },
    OVERDUE: { label: "Zapadlo", tone: "red" },
    CANCELED: { label: "Preklicano", tone: "red" },
  } as Record<string, { label: string; tone: string }>)[status] ?? { label: status, tone: "blue" };
}
