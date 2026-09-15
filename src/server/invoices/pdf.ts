import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Encoded } from "@nuintun/qrcode";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import { buildUpnQrPayload } from "@/domain/payments/upn";
import { encodeUpnQrPayload } from "@/domain/payments/upn-qr";

type Party = {
  name: string;
  addressLine1?: string | null;
  postalCode?: string | null;
  city?: string | null;
  taxNumber?: string | null;
  registrationNumber?: string | null;
  email?: string | null;
  phone?: string | null;
};

export type InvoicePdfData = {
  invoice: {
    kind?: "INVOICE" | "QUOTE";
    number: string | null;
    status: string;
    place: string;
    issueDate: Date;
    serviceDate: Date;
    dueDate: Date;
    workLocationName: string | null;
    workLocationAddress: string | null;
    notes: string | null;
    currency: string;
    subtotal: number;
    taxTotal: number;
    total: number;
    paidAmount: number;
    validUntil?: Date;
    terms?: string | null;
  };
  issuer: Party & { iban: string; legalNote: string };
  client: Party;
  lines: Array<{
    sortOrder: number;
    type: string;
    description: string;
    notes?: string | null;
    quantity: number;
    unit: string;
    unitPrice: number;
    lineTotal: number;
  }>;
  logo?: Buffer | null;
};

export type QuotePdfData = {
  quote: {
    number: string;
    status: string;
    place: string;
    issueDate: Date;
    validUntil: Date;
    workLocationName: string | null;
    workLocationAddress: string | null;
    notes: string | null;
    terms: string | null;
    currency: string;
    subtotal: number;
    taxTotal: number;
    total: number;
  };
  issuer: Party & { iban: string; legalNote: string };
  client: Party;
  lines: InvoicePdfData["lines"];
  logo?: Buffer | null;
};

// The dimensions and coordinates intentionally mirror the invoice used by the
// legacy Pro Inštrukcije application. Keeping the page in US Letter format is
// deliberate: the supplied historical PDF is 612 x 792 pt.
const PAGE_HEIGHT = 792;
const LEFT = 53.9;
const RIGHT = 559.8;
const TOTAL_RIGHT = 554.2;
const TABLE_LEFT = 52.5;
const TABLE_WIDTH = 507.3;
const INK = "#000000";
const MUTED = "#888888";
const TABLE_HEADER = "#f2f2f2";
const RULE = "#9a9a9a";
const DEFAULT_ACCENT = "#45b8e3";

type TableColumn = { label: string; x: number; width: number; align: "center" };

const STANDARD_COLUMNS: TableColumn[] = [
  { label: "Poz.", x: 52.5, width: 55.7, align: "center" as const },
  { label: "Vrsta blaga - storitev", x: 108.2, width: 226.5, align: "center" as const },
  { label: "Kol.", x: 334.7, width: 52.2, align: "center" as const },
  { label: "EM", x: 386.9, width: 45.9, align: "center" as const },
  { label: "Cena", x: 432.8, width: 63.5, align: "center" as const },
  { label: "EUR", x: 496.3, width: 63.5, align: "center" as const },
];

const DETAIL_COLUMNS: TableColumn[] = [
  { label: "Poz.", x: 52.5, width: 57.9, align: "center" },
  { label: "Vrsta blaga - storitev", x: 110.4, width: 203.9, align: "center" },
  { label: "Kol.", x: 314.3, width: 55, align: "center" },
  { label: "EM", x: 369.3, width: 48, align: "center" },
  { label: "Cena", x: 417.3, width: 65.6, align: "center" },
  { label: "EUR", x: 482.9, width: 76.9, align: "center" },
];

function fontPath(fileName: string) {
  const dockerPath = join(process.cwd(), "fonts", fileName);
  if (existsSync(dockerPath)) return dockerPath;
  return join(process.cwd(), "node_modules", "dejavu-fonts-ttf", "ttf", fileName);
}

function formatDate(date: Date) {
  return `${date.getUTCDate()}. ${String(date.getUTCMonth() + 1).padStart(2, "0")}. ${date.getUTCFullYear()}`;
}

function formatUpnDate(date: Date) {
  return `${String(date.getUTCDate()).padStart(2, "0")}.${String(date.getUTCMonth() + 1).padStart(2, "0")}.${date.getUTCFullYear()}`;
}

function formatAmount(value: number) {
  return new Intl.NumberFormat("sl-SI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatQuantity(value: number) {
  return new Intl.NumberFormat("sl-SI", { maximumFractionDigits: 4 }).format(value);
}

function currencySymbol(currency: string) {
  return currency.toUpperCase() === "EUR" ? "€" : currency.toUpperCase();
}

function formatIban(iban: string) {
  return iban.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim();
}

function address(party: Party) {
  return [party.addressLine1, [party.postalCode, party.city].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
}

function commaTerminated(value: string | null | undefined) {
  if (!value) return null;
  return /[,.;:]$/.test(value) ? value : `${value},`;
}

function shortIssuerName(name: string) {
  return (name.split(",")[0] || name).trim().toUpperCase();
}

function toHex(value: number) {
  return Math.round(value * 255).toString(16).padStart(2, "0");
}

function hslToHex(hue: number, saturation: number, lightness: number) {
  const channel = (offset: number) => {
    const k = (offset + hue * 12) % 12;
    const amount = saturation * Math.min(lightness, 1 - lightness);
    return lightness - amount * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return `#${toHex(channel(0))}${toHex(channel(8))}${toHex(channel(4))}`;
}

async function detectBrandAccent(logo: Buffer | null | undefined) {
  if (!logo) return DEFAULT_ACCENT;

  try {
    const image = await sharp(logo)
      .resize({ width: 64, height: 64, fit: "inside", withoutEnlargement: true })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    let hueX = 0;
    let hueY = 0;
    let saturationTotal = 0;
    let lightnessTotal = 0;
    let weightTotal = 0;

    for (let index = 0; index < image.data.length; index += image.info.channels) {
      const alpha = image.data[index + 3] / 255;
      if (alpha < 0.15) continue;
      const red = image.data[index] / 255;
      const green = image.data[index + 1] / 255;
      const blue = image.data[index + 2] / 255;
      const maximum = Math.max(red, green, blue);
      const minimum = Math.min(red, green, blue);
      const delta = maximum - minimum;
      const lightness = (maximum + minimum) / 2;
      if (delta < 0.08 || lightness > 0.96 || lightness < 0.08) continue;
      const saturation = delta / (1 - Math.abs(2 * lightness - 1));
      let hue = 0;
      if (maximum === red) hue = ((green - blue) / delta) % 6;
      else if (maximum === green) hue = (blue - red) / delta + 2;
      else hue = (red - green) / delta + 4;
      hue = ((hue * 60 + 360) % 360) / 360;
      const weight = alpha * saturation * (0.35 + Math.min(maximum, 0.85));
      hueX += Math.cos(hue * Math.PI * 2) * weight;
      hueY += Math.sin(hue * Math.PI * 2) * weight;
      saturationTotal += saturation * weight;
      lightnessTotal += lightness * weight;
      weightTotal += weight;
    }

    if (weightTotal < 0.1) return DEFAULT_ACCENT;
    let hue = (Math.atan2(hueY, hueX) / (Math.PI * 2) + 1) % 1;
    const hueDegrees = hue * 360;
    let saturation = Math.min(0.92, Math.max(0.68, saturationTotal / weightTotal));
    let lightness = Math.min(0.58, Math.max(0.43, lightnessTotal / weightTotal));
    if (hueDegrees >= 60 && hueDegrees <= 160) {
      hue = ((hueDegrees + 8) % 360) / 360;
      saturation = 0.78;
      lightness = 0.41;
    } else if (hueDegrees >= 180 && hueDegrees <= 250) {
      saturation = Math.max(0.76, saturation);
      lightness = 0.59;
    }
    return hslToHex(hue, saturation, lightness);
  } catch {
    return DEFAULT_ACCENT;
  }
}

function detailItems(notes: string | null | undefined) {
  return (notes ?? "")
    .split(/\r?\n/)
    .map((item) => item.trim().replace(/^[•*-]\s*/, ""))
    .filter(Boolean);
}

function columnsFor(data: InvoicePdfData) {
  const detailed = Boolean(
    data.invoice.workLocationName
    || data.invoice.workLocationAddress
    || data.lines.some((line) => detailItems(line.notes).length > 0),
  );
  return { columns: detailed ? DETAIL_COLUMNS : STANDARD_COLUMNS, detailed };
}

function drawLabelValue(
  doc: PDFKit.PDFDocument,
  label: string,
  value: string,
  x: number,
  valueX: number,
  y: number,
) {
  doc
    .fillColor(INK)
    .font("Arial-Narrow-Bold")
    .fontSize(10.7)
    .text(label, x, y, { lineBreak: false })
    .font("Arial-Narrow")
    .fontSize(11.3)
    .text(value, valueX, y, { width: RIGHT - valueX, lineBreak: false });
}

function drawLogo(doc: PDFKit.PDFDocument, logo: Buffer | null | undefined) {
  if (!logo) return;

  try {
    doc.image(logo, 101.9, 35.5, { width: 70.6, height: 70.6 });
  } catch {
    // A damaged optional logo must not block the invoice itself.
  }
}

function drawQrCode(doc: PDFKit.PDFDocument, qr: Encoded, x: number, y: number, size: number) {
  const quietZone = 4;
  const moduleSize = size / (qr.size + quietZone * 2);
  doc.save().fillColor("#ffffff").rect(x, y, size, size).fill().fillColor(INK);

  for (let row = 0; row < qr.size; row += 1) {
    let runStart = -1;
    for (let column = 0; column <= qr.size; column += 1) {
      const dark = column < qr.size && qr.get(column, row) === 1;
      if (dark && runStart < 0) runStart = column;
      if (!dark && runStart >= 0) {
        doc
          .rect(
            x + (quietZone + runStart) * moduleSize,
            y + (quietZone + row) * moduleSize,
            (column - runStart) * moduleSize + 0.08,
            moduleSize + 0.08,
          )
          .fill();
        runStart = -1;
      }
    }
  }

  doc.restore();
}

function createUpnQr(data: InvoicePdfData): Encoded | null {
  const isQuote = data.invoice.kind === "QUOTE";
  if (!data.invoice.number) return null;
  if (isQuote && ["DRAFT", "REJECTED", "EXPIRED", "CONVERTED"].includes(data.invoice.status)) return null;
  if (!isQuote && ["DRAFT", "CANCELED"].includes(data.invoice.status)) return null;

  const payload = buildUpnQrPayload({
    payerName: data.client.name,
    payerAddress: data.client.addressLine1 ?? "",
    payerCity: [data.client.postalCode, data.client.city].filter(Boolean).join(" "),
    amount: data.invoice.total,
    purposeCode: "OTHR",
    purpose: `${isQuote ? "Plačilo predračuna" : "Plačilo računa"} ${data.invoice.number}`,
    dueDate: formatUpnDate(data.invoice.validUntil ?? data.invoice.dueDate),
    recipientIban: data.issuer.iban,
    recipientReference: "SI99",
    recipientName: data.issuer.name,
    recipientAddress: data.issuer.addressLine1 ?? "",
    recipientCity: [data.issuer.postalCode, data.issuer.city].filter(Boolean).join(" "),
  });

  return encodeUpnQrPayload(payload);
}

function drawTableHeader(doc: PDFKit.PDFDocument, columns: TableColumn[], y: number, currency: string) {
  doc.rect(TABLE_LEFT, y, TABLE_WIDTH, 24).fill(TABLE_HEADER);
  const labels = columns.map((column) => column.label);
  labels[5] = currency.toUpperCase();

  columns.forEach((column, index) => {
    doc
      .fillColor(INK)
      .font("Arial-Narrow-Bold")
      .fontSize(11.3)
      .text(labels[index], column.x, y + 4.7, {
        width: column.width,
        align: column.align,
        lineBreak: false,
        characterSpacing: index === 1 ? -0.45 : 0,
      });
  });
}

function rowHeight(doc: PDFKit.PDFDocument, description: string, columns: TableColumn[]) {
  doc.font("Arial-Narrow").fontSize(11.3);
  return Math.max(24, doc.heightOfString(description, { width: columns[1].width - 10.8, lineGap: 1 }) + 10);
}

function drawTableRow(doc: PDFKit.PDFDocument, columns: TableColumn[], line: InvoicePdfData["lines"][number], y: number, height: number) {
  const values = [
    String(line.sortOrder),
    line.description,
    formatQuantity(line.quantity),
    line.unit,
    formatAmount(line.unitPrice),
    formatAmount(line.lineTotal),
  ];

  columns.forEach((column, index) => {
    doc
      .fillColor(INK)
      .font("Arial-Narrow")
      .fontSize(11.3)
      .text(values[index], column.x + (index === 1 ? 5.4 : 0), y + 4.7, {
        width: column.width - (index === 1 ? 10.8 : 0),
        height: height - 8,
        align: index === 1 ? "left" : "center",
        lineGap: 1,
        ellipsis: true,
        characterSpacing: index === 1 ? -0.15 : 0,
      });
  });
}

function drawLineDetails(doc: PDFKit.PDFDocument, columns: TableColumn[], items: string[], y: number) {
  const textX = columns[1].x + 33.6;
  items.forEach((item, index) => {
    const rowY = y + index * 12.7;
    doc.circle(textX - 10.5, rowY + 10.2, 1.65).fill(INK);
    doc
      .font("Arial-Narrow")
      .fontSize(11.3)
      .fillColor(INK)
      .text(item, textX, rowY + 4.7, {
        width: Math.max(100, columns[1].width - 39),
        lineBreak: false,
        characterSpacing: -0.15,
      });
  });
  return items.length * 12.7;
}

function invoiceNoteHeight(doc: PDFKit.PDFDocument, notes: string | null) {
  if (!notes) return 0;
  doc.font("Arial-Narrow").fontSize(10.2);
  return Math.max(15, doc.heightOfString(notes, { width: 405, lineGap: 1.5 }) + 5);
}

function drawContinuationHeading(doc: PDFKit.PDFDocument, data: InvoicePdfData, pageNumber: number) {
  const title = data.invoice.kind === "QUOTE" ? "PREDRAČUN" : "RAČUN";
  doc.fillColor(INK).font("Arial-Bold").fontSize(13.2).text(title, 383, 50, { width: 120 });
  doc
    .font("Arial")
    .fontSize(9.4)
    .fillColor(MUTED)
    .text(`${data.invoice.number ?? "OSNUTEK"} - nadaljevanje`, LEFT, 53, { width: 250 });
  doc.text(`Stran ${pageNumber}`, RIGHT - 80, 53, { width: 80, align: "right" });
}

function drawClientAndLocation(doc: PDFKit.PDFDocument, data: InvoicePdfData) {
  let y = 258.9;
  const line = 15.5;
  doc.fillColor(INK).font("Arial-Narrow-Bold").fontSize(11.3).text(data.client.name, LEFT, y, { width: 300 });
  y += line;

  const clientAddress = address(data.client);
  const legalClient = Boolean(data.client.taxNumber || data.client.registrationNumber);
  if (clientAddress) {
    doc
      .font("Arial-Narrow")
      .text(`${legalClient ? "PE" : "Naslov"}: ${clientAddress}`, LEFT, y, { width: 350 });
    y += line;
  }
  if (data.client.taxNumber) {
    doc.font("Arial-Narrow").text(`Davčna številka: ${data.client.taxNumber}`, LEFT, y, { width: 350 });
    y += line;
  }
  if (data.client.email) {
    doc.font("Arial-Narrow").text(`E-mail: ${data.client.email}`, LEFT, y, { width: 350 });
    y += line;
  }

  if (data.invoice.workLocationName || data.invoice.workLocationAddress) {
    y += 10.7;
    doc.font("Arial-Narrow-Bold").text("Objekt:", LEFT, y, { width: 350 });
    y += line;
    if (data.invoice.workLocationName) {
      doc.font("Arial-Narrow").text(`Naziv objekta: ${data.invoice.workLocationName}`, LEFT, y, { width: 350 });
      y += line;
    }
    if (data.invoice.workLocationAddress) {
      doc.font("Arial-Narrow").text(`Naslov: ${data.invoice.workLocationAddress}`, LEFT, y, { width: 350 });
      y += line;
    }
  }

  return y;
}

export async function renderInvoicePdf(data: InvoicePdfData): Promise<Buffer> {
  const accent = await detectBrandAccent(data.logo);
  const { columns, detailed } = columnsFor(data);
  const isQuote = data.invoice.kind === "QUOTE";
  const documentTitle = isQuote ? "Predračun" : "Račun";

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "LETTER",
      margin: 0,
      bufferPages: true,
      info: {
        Title: `${documentTitle} ${data.invoice.number ?? "osnutek"}`,
        Author: data.issuer.name,
        Creator: "ProRačuni",
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));

    doc.registerFont("Arial", fontPath("DejaVuSans.ttf"));
    doc.registerFont("Arial-Bold", fontPath("DejaVuSans-Bold.ttf"));
    doc.registerFont("Arial-Narrow", fontPath("DejaVuSansCondensed.ttf"));
    doc.registerFont("Arial-Narrow-Bold", fontPath("DejaVuSansCondensed-Bold.ttf"));

    drawLogo(doc, data.logo);
    doc.fillColor(INK).font("Arial-Narrow-Bold").fontSize(13.2).text(isQuote ? "PREDRAČUN" : "RAČUN", 383, 89.9, { width: 130 });

    const issuerLines = [
      data.issuer.name,
      commaTerminated(data.issuer.addressLine1),
      [data.issuer.postalCode, data.issuer.city].filter(Boolean).join(" "),
      `Davčna številka: ${data.issuer.taxNumber ?? "-"}`,
      `TRR: ${formatIban(data.issuer.iban)}`,
      data.issuer.email ? `E-mail: ${data.issuer.email}` : null,
      data.issuer.phone ? `Tel. št.: ${data.issuer.phone}` : null,
    ].filter((value): value is string => Boolean(value));

    doc
      .fillColor(INK)
      .font("Arial")
      .fontSize(11.3)
      .text(issuerLines.join("\n"), LEFT, 129.1, { width: 280, lineGap: 2.3 });

    drawLabelValue(doc, "Številka:", data.invoice.number ?? "OSNUTEK", 383, 432.6, 160.1);
    drawLabelValue(doc, "Kraj:", data.invoice.place, 383, 411.9, 175.6);
    drawLabelValue(doc, "Datum:", formatDate(data.invoice.issueDate), 383, 425.1, 191.1);
    if (isQuote) {
      drawLabelValue(doc, "Velja do:", formatDate(data.invoice.validUntil ?? data.invoice.dueDate), 383, 432.2, 206.6);
    } else {
      drawLabelValue(doc, "Opravljeno:", formatDate(data.invoice.serviceDate), 383, 448.9, 206.6);
      drawLabelValue(doc, "Zapade:", formatDate(data.invoice.dueDate), 383, 429.5, 222.1);
    }

    if (data.invoice.status === "DRAFT") {
      doc
        .save()
        .rotate(-28, { origin: [306, 420] })
        .font("Arial-Bold")
        .fontSize(45)
        .fillColor("#eeeeee")
        .text("OSNUTEK", 130, 396, { width: 352, align: "center" })
        .restore();
    }

    const clientBottom = drawClientAndLocation(doc, data);
    const hasLocation = Boolean(data.invoice.workLocationName || data.invoice.workLocationAddress);
    let tableY = hasLocation ? clientBottom + 25 : Math.max(330.4, clientBottom + 18);
    drawTableHeader(doc, columns, tableY, data.invoice.currency);
    let y = tableY + 24;
    let pageNumber = 1;
    let hasLineDetails = false;

    for (const line of data.lines) {
      const items = detailItems(line.notes);
      const height = rowHeight(doc, line.description, columns);
      const detailsHeight = items.length * 12.7;
      if (y + height + detailsHeight + 28.2 > 570) {
        doc.addPage();
        pageNumber += 1;
        drawContinuationHeading(doc, data, pageNumber);
        tableY = 82;
        drawTableHeader(doc, columns, tableY, data.invoice.currency);
        y = tableY + 24;
      }
      drawTableRow(doc, columns, line, y, height);
      y += height;
      if (items.length) {
        y += drawLineDetails(doc, columns, items, y);
        hasLineDetails = true;
      }
    }

    const documentNotes = [
      data.invoice.notes ? { label: "Opomba:", text: data.invoice.notes } : null,
      isQuote && data.invoice.terms ? { label: "Pogoji:", text: data.invoice.terms } : null,
    ].filter((item): item is { label: string; text: string } => Boolean(item));
    for (const note of documentNotes) {
      const noteHeight = invoiceNoteHeight(doc, `${note.label} ${note.text}`);
      if (y + noteHeight + 28.2 > 570) {
        doc.addPage();
        pageNumber += 1;
        drawContinuationHeading(doc, data, pageNumber);
        y = 82;
      }
      doc
        .font("Arial-Narrow-Bold")
        .fontSize(10.2)
        .fillColor(INK)
        .text(note.label, LEFT, y + 4.7, { continued: true })
        .font("Arial-Narrow")
        .text(` ${note.text}`, { width: 440, lineGap: 1.5 });
      y += noteHeight;
    }

    const ruleY = y + (hasLineDetails || documentNotes.length ? 28.2 : 17);
    doc.rect(TABLE_LEFT, ruleY, TABLE_WIDTH, 0.7).fill(RULE);

    const totalY = ruleY + 10.5;
    const totalCurrency = isQuote && data.invoice.currency.toUpperCase() === "EUR"
      ? "€ EUR"
      : currencySymbol(data.invoice.currency);
    doc
      .fillColor(INK)
      .font("Arial-Bold")
      .fontSize(11.3)
      .text(`SKUPAJ ZA PLAČILO: ${formatAmount(data.invoice.total)} ${totalCurrency}`, 300, totalY + 0.6, {
        width: TOTAL_RIGHT - 300,
        align: "right",
        characterSpacing: 0.08,
      });
    doc
      .font("Arial-Narrow")
      .text(data.issuer.legalNote, 285, totalY + 15.5, {
        width: TOTAL_RIGHT - 285,
        align: "right",
        lineGap: 1,
      });

    const qr = createUpnQr(data);
    const qrLabelY = Math.max(532, totalY + 73.7);
    if (qr) {
      const labelX = detailed ? 398.5 : 406.7;
      const qrX = detailed ? 398.9 : 407.4;
      const labelSpacing = detailed ? -0.39 : -0.3;
      doc
        .font("Arial-Bold")
        .fontSize(11.3)
        .fillColor(INK)
        .text("SLIKAJ IN PLAČAJ!", labelX, qrLabelY, { characterSpacing: labelSpacing, lineBreak: false })
        .fillColor(accent)
        .text("SLIKAJ", labelX, qrLabelY, { characterSpacing: labelSpacing, lineBreak: false });
      drawQrCode(doc, qr, qrX, qrLabelY + 13.6, 105.8);
    } else {
      doc
        .font("Arial-Bold")
        .fontSize(10)
        .fillColor(MUTED)
        .text(isQuote && data.invoice.status !== "DRAFT" ? "PONUDBA NI VEČ VELJAVNA" : "PREDOGLED - NI ZA PLAČILO", 374, qrLabelY + 15, {
          width: 180,
          align: "center",
        });
    }

    const footerY = qrLabelY + 105.8;
    doc
      .font("Arial-Narrow")
      .fontSize(11.3)
      .fillColor(INK)
      .text(isQuote ? "Ponudbo izdala:" : detailed ? "Račun izdala:" : "Račun izdale:", LEFT, footerY, { continued: true })
      .font("Arial-Narrow-Bold")
      .fillColor(MUTED)
      .text(` ${shortIssuerName(data.issuer.name)}`);
    if (!detailed) {
      doc.font("Arial-Narrow").fontSize(9.4).fillColor(MUTED).text("Poslujemo brez žiga.", LEFT, footerY + 23);
    }

    if (pageNumber > 1) {
      const range = doc.bufferedPageRange();
      for (let pageIndex = range.start; pageIndex < range.start + range.count; pageIndex += 1) {
        doc.switchToPage(pageIndex);
        doc
          .font("Arial")
          .fontSize(7)
          .fillColor(MUTED)
          .text(`Stran ${pageIndex + 1} / ${range.count}`, RIGHT - 80, PAGE_HEIGHT - 25, {
            width: 80,
            align: "right",
          });
      }
    }

    doc.end();
  });
}

export async function renderQuotePdf(data: QuotePdfData): Promise<Buffer> {
  return renderInvoicePdf({
    invoice: {
      kind: "QUOTE",
      number: data.quote.number,
      status: data.quote.status,
      place: data.quote.place,
      issueDate: data.quote.issueDate,
      serviceDate: data.quote.issueDate,
      dueDate: data.quote.validUntil,
      validUntil: data.quote.validUntil,
      workLocationName: data.quote.workLocationName,
      workLocationAddress: data.quote.workLocationAddress,
      notes: data.quote.notes,
      terms: data.quote.terms,
      currency: data.quote.currency,
      subtotal: data.quote.subtotal,
      taxTotal: data.quote.taxTotal,
      total: data.quote.total,
      paidAmount: 0,
    },
    issuer: data.issuer,
    client: data.client,
    lines: data.lines,
    logo: data.logo,
  });
}
