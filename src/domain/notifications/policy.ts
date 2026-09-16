export const VAT_EARLY_WARNING_EUR = 50_000;
export const VAT_NEXT_YEAR_THRESHOLD_EUR = 60_000;
export const VAT_IMMEDIATE_THRESHOLD_EUR = 66_000;

export type VatAlertStage = "APPROACHING" | "NEXT_YEAR" | "IMMEDIATE";
export type AdvanceReminderStage = "FIRST" | "FINAL";

export type CalendarDateParts = {
  year: number;
  month: number;
  day: number;
};

export function getLjubljanaDateParts(date = new Date()): CalendarDateParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Ljubljana",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day") };
}

export function getAdvanceReminderStages(day: number): AdvanceReminderStage[] {
  if (day < 10) return [];
  return day >= 18 ? ["FIRST", "FINAL"] : ["FIRST"];
}

export function getVatAlertStage(turnover: number): VatAlertStage | null {
  if (turnover > VAT_IMMEDIATE_THRESHOLD_EUR) return "IMMEDIATE";
  if (turnover > VAT_NEXT_YEAR_THRESHOLD_EUR) return "NEXT_YEAR";
  if (turnover >= VAT_EARLY_WARNING_EUR) return "APPROACHING";
  return null;
}

export function getPreviousMonth(year: number, month: number) {
  const date = new Date(Date.UTC(year, month - 2, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export function monthKey({ year, month }: Pick<CalendarDateParts, "year" | "month">) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function slovenianMonthName(month: number) {
  return [
    "januar", "februar", "marec", "april", "maj", "junij",
    "julij", "avgust", "september", "oktober", "november", "december",
  ][month - 1];
}
