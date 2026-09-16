export const invoiceFilterStatuses = ["ALL", "DRAFT", "OPEN", "PAID", "OVERDUE", "CANCELED", "UNKNOWN"] as const;
export const invoiceFilterSources = ["ALL", "CURRENT", "LEGACY"] as const;

export type InvoiceFilterStatus = typeof invoiceFilterStatuses[number];
export type InvoiceFilterSource = typeof invoiceFilterSources[number];

type SearchValue = string | string[] | undefined;

function first(value: SearchValue): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function dateValue(value: SearchValue): string {
  const candidate = first(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return "";
  const parsed = new Date(`${candidate}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== candidate ? "" : candidate;
}

export function parseInvoiceFilters(query: Record<string, SearchValue>) {
  const statusValue = first(query.status);
  const sourceValue = first(query.source);
  const yearValue = Number(first(query.year));
  const pageValue = Number(first(query.page));
  return {
    q: first(query.q).trim().slice(0, 100),
    status: (invoiceFilterStatuses.includes(statusValue as InvoiceFilterStatus) ? statusValue : "ALL") as InvoiceFilterStatus,
    source: (invoiceFilterSources.includes(sourceValue as InvoiceFilterSource) ? sourceValue : "ALL") as InvoiceFilterSource,
    year: Number.isInteger(yearValue) && yearValue >= 2000 && yearValue <= 2100 ? yearValue : null,
    from: dateValue(query.from),
    to: dateValue(query.to),
    page: Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1,
  };
}
