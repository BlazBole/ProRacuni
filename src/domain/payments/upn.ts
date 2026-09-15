export type UpnQrInput = {
  payerIban?: string;
  deposit?: boolean;
  withdrawal?: boolean;
  payerReference?: string;
  payerName?: string;
  payerAddress?: string;
  payerCity?: string;
  amount: number | string;
  paymentDate?: string;
  urgent?: boolean;
  purposeCode?: string;
  purpose: string;
  dueDate?: string;
  recipientIban: string;
  recipientReference: string;
  recipientName: string;
  recipientAddress: string;
  recipientCity: string;
};

const MAX_PAYLOAD_LENGTH = 411;

function clean(value: string | undefined): string {
  return (value ?? "").replace(/[\r\n]/g, " ").trim();
}

function compact(value: string | undefined): string {
  return clean(value).replace(/\s+/g, "");
}

export function formatUpnAmount(value: number | string): string {
  const raw = typeof value === "string" ? value.replace(/\s|€/g, "") : value;
  const normalized = typeof raw === "string" && raw.includes(",")
    ? raw.replace(/\./g, "").replace(",", ".")
    : raw;
  const amount = Number(normalized);

  if (!Number.isFinite(amount) || amount < 0 || amount > 999_999_999_999.99) {
    throw new RangeError("Invalid UPN amount.");
  }

  return Math.round(amount * 100).toString().padStart(11, "0");
}

export function buildUpnQrPayload(input: UpnQrInput): string {
  const fields = [
    "UPNQR",
    compact(input.payerIban),
    input.deposit ? "X" : "",
    input.withdrawal ? "X" : "",
    compact(input.payerReference),
    clean(input.payerName),
    clean(input.payerAddress),
    clean(input.payerCity),
    formatUpnAmount(input.amount),
    clean(input.paymentDate),
    input.urgent ? "X" : "",
    clean(input.purposeCode ?? "OTHR").toUpperCase(),
    clean(input.purpose),
    clean(input.dueDate),
    compact(input.recipientIban).toUpperCase(),
    compact(input.recipientReference).toUpperCase(),
    clean(input.recipientName),
    clean(input.recipientAddress),
    clean(input.recipientCity),
  ];

  if (fields[11].length !== 4 || !/^[A-Z]{4}$/.test(fields[11])) {
    throw new RangeError("UPN purpose code must contain four uppercase letters.");
  }

  const checksum = fields.reduce((length, field) => length + field.length + 1, 0);
  const payload = [...fields, checksum.toString().padStart(3, "0")].join("\n") + "\n";

  if (payload.length > MAX_PAYLOAD_LENGTH) {
    throw new RangeError("UPN QR payload is longer than 411 characters.");
  }

  return payload;
}
