export const AUDIT_CATEGORIES = ["BUSINESS", "SECURITY", "ADMIN", "SYSTEM"] as const;
export const AUDIT_OUTCOMES = ["SUCCESS", "FAILURE", "DENIED"] as const;
export const AUDIT_SEVERITIES = ["INFO", "WARNING", "ERROR", "CRITICAL"] as const;

const blockedMetadataKey = /(password|secret|token|cookie|authorization|database.?url|smtp|session|mfa|code|iban)/i;

function safeValue(value: unknown): string | number | boolean | null | Array<string | number | boolean | null> | undefined {
  if (value === null || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") return value.slice(0, 300);
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => {
      if (item === null || typeof item === "boolean" || typeof item === "number") return item;
      return String(item).slice(0, 100);
    });
  }
  return undefined;
}

export function sanitizeAuditMetadata(metadata?: Record<string, unknown> | null) {
  if (!metadata) return undefined;
  const safe: Record<string, string | number | boolean | null | Array<string | number | boolean | null>> = {};
  for (const [key, value] of Object.entries(metadata).slice(0, 30)) {
    if (blockedMetadataKey.test(key)) continue;
    const sanitized = safeValue(value);
    if (sanitized !== undefined) safe[key.slice(0, 80)] = sanitized;
  }
  return Object.keys(safe).length ? safe : undefined;
}

export function auditCategoryLabel(category: string) {
  return ({ BUSINESS: "Poslovno", SECURITY: "Varnost", ADMIN: "Administracija", SYSTEM: "Sistem" } as Record<string, string>)[category] ?? category;
}

export function auditOutcomeLabel(outcome: string) {
  return ({ SUCCESS: "Uspešno", FAILURE: "Napaka", DENIED: "Zavrnjeno" } as Record<string, string>)[outcome] ?? outcome;
}

export function auditSeverityLabel(severity: string) {
  return ({ INFO: "Informacija", WARNING: "Opozorilo", ERROR: "Napaka", CRITICAL: "Kritično" } as Record<string, string>)[severity] ?? severity;
}

export function auditActionLabel(action: string) {
  const labels: Record<string, string> = {
    AUTH_REGISTERED: "Registracija uporabnika",
    AUTH_LOGIN: "Uspešna prijava",
    AUTH_LOGIN_FAILED: "Neuspešna prijava",
    AUTH_RATE_LIMITED: "Omejitev prevelikega števila poskusov",
    AUTH_PASSWORD_CURRENT_FAILED: "Napačno trenutno geslo",
    AUTH_MFA_FAILED: "Napačna MFA koda",
    AUTH_MFA_LOCKED: "MFA izziv zaklenjen",
    AUTH_MFA_RESENT: "Ponovno poslana MFA koda",
    AUTH_LOGOUT: "Odjava",
    AUTH_PASSWORD_RESET_REQUESTED: "Zahtevana ponastavitev gesla",
    AUTH_PASSWORD_RESET: "Ponastavljeno geslo",
    AUTH_PASSWORD_CHANGED: "Spremenjeno geslo",
    AUTH_COMPANY_ACCESS_DENIED: "Zavrnjen dostop do podjetja",
    ADMIN_ACCESS_DENIED: "Zavrnjen administratorski dostop",
    ADMIN_ROLE_GRANTED: "Dodeljena administratorska vloga",
    ADMIN_ROLE_REVOKED: "Odvzeta administratorska vloga",
    ADMIN_AUDIT_VIEWED: "Pregledana revizijska sled",
    ADMIN_SECURITY_VIEWED: "Pregledani varnostni dogodki",
    ADMIN_OVERVIEW_VIEWED: "Pregledano zdravje sistema",
    ADMIN_ERRORS_VIEWED: "Pregledane sistemske napake",
    COMPANY_CREATED: "Ustvarjeno podjetje",
    COMPANY_UPDATED: "Posodobljeno podjetje",
    COMPANY_DELETED: "Izbrisano podjetje",
    CLIENT_CREATED: "Ustvarjena stranka",
    CLIENT_UPDATED: "Posodobljena stranka",
    CLIENT_DELETED: "Izbrisana stranka",
    INVOICE_DRAFT_CREATED: "Ustvarjen osnutek računa",
    INVOICE_DRAFT_UPDATED: "Posodobljen osnutek računa",
    INVOICE_ISSUED: "Izdan račun",
    INVOICE_MARKED_PAID: "Račun označen kot plačan",
    INVOICE_DELETED: "Izbrisan račun",
    QUOTE_CREATED: "Ustvarjena ponudba",
    QUOTE_UPDATED: "Posodobljena ponudba",
    QUOTE_SENT: "Poslana ponudba",
    QUOTE_APPROVED: "Odobrena ponudba",
    QUOTE_REJECTED: "Zavrnjena ponudba",
    QUOTE_CONVERTED_TO_INVOICE: "Ponudba pretvorjena v račun",
    ACCOUNT_PROFILE_UPDATED: "Posodobljen profil",
    SYSTEM_REGISTRATION_ERROR: "Napaka pri registraciji",
    SYSTEM_LOGIN_EMAIL_ERROR: "Napaka pri pošiljanju prijavne kode",
    SYSTEM_MFA_EMAIL_ERROR: "Napaka pri ponovnem pošiljanju MFA",
    SYSTEM_PASSWORD_RESET_EMAIL_ERROR: "Napaka pri pošiljanju kode za ponastavitev gesla",
    SYSTEM_PASSWORD_CHANGE_EMAIL_ERROR: "Napaka pri pošiljanju kode za spremembo gesla",
    SYSTEM_COMPANY_CREATE_ERROR: "Napaka pri ustvarjanju podjetja",
    SYSTEM_COMPANY_UPDATE_ERROR: "Napaka pri posodobitvi podjetja",
    SYSTEM_COMPANY_DELETE_ERROR: "Napaka pri izbrisu podjetja",
    SYSTEM_CLIENT_UPDATE_ERROR: "Napaka pri posodobitvi stranke",
    SYSTEM_CLIENT_DELETE_ERROR: "Napaka pri izbrisu stranke",
    SYSTEM_INVOICE_PDF_ERROR: "Napaka pri izdelavi PDF računa",
    SYSTEM_QUOTE_PDF_ERROR: "Napaka pri izdelavi PDF ponudbe",
  };
  return labels[action] ?? action.replaceAll("_", " ").toLocaleLowerCase("sl-SI");
}
