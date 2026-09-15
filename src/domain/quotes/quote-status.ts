export function isQuoteExpired(status: string, validUntil: Date, now = new Date()) {
  if (status !== "SENT") return false;
  const endOfValidity = new Date(validUntil);
  endOfValidity.setUTCHours(23, 59, 59, 999);
  return endOfValidity < now;
}

export function quoteStatus(status: string, validUntil: Date, now = new Date()) {
  const effectiveStatus = isQuoteExpired(status, validUntil, now) ? "EXPIRED" : status;
  return ({
    DRAFT: { label: "Osnutek", tone: "violet" },
    SENT: { label: "Poslana", tone: "blue" },
    APPROVED: { label: "Odobrena", tone: "green" },
    REJECTED: { label: "Zavrnjena", tone: "red" },
    EXPIRED: { label: "Potekla", tone: "amber" },
    CONVERTED: { label: "Pretvorjena v račun", tone: "green" },
  } as Record<string, { label: string; tone: string }>)[effectiveStatus] ?? { label: effectiveStatus, tone: "blue" };
}
