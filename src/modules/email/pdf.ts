import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Business } from "@/db/schema";
import { fill } from "@/templates/helpers";
import {
  DEFAULT_CONTRACT_TEMPLATE,
  DEFAULT_INVOICE_TEMPLATE,
  type AppSettings,
} from "@/modules/settings/service";
import { templateVars } from "./template-vars";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 54;
const BODY_SIZE = 11;
const LINE_HEIGHT = 16;
const BOTTOM = 70;

function pdfSafe(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E£]/g, "?");
}

function wrapLine(text: string, font: { widthOfTextAtSize: (t: string, size: number) => number }, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, BODY_SIZE) <= maxWidth || !current) {
      current = candidate;
      continue;
    }
    lines.push(current);
    current = word;
  }
  if (current) lines.push(current);
  return lines;
}

async function buildPdf(title: string, body: string, agencyName: string): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;
  const maxWidth = PAGE_WIDTH - MARGIN * 2;

  const newPage = () => {
    page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - MARGIN;
  };

  page.drawText(pdfSafe(title), {
    x: MARGIN,
    y,
    size: 18,
    font: bold,
    color: rgb(0.11, 0.16, 0.29),
  });
  y -= 12;
  page.drawText(pdfSafe(agencyName), {
    x: MARGIN,
    y,
    size: 10,
    font: regular,
    color: rgb(0.42, 0.45, 0.5),
  });
  y -= 28;

  for (const rawLine of pdfSafe(body).split(/\r?\n/)) {
    const wrapped = wrapLine(rawLine, regular, maxWidth);
    for (const line of wrapped) {
      if (y < BOTTOM) newPage();
      page.drawText(line, {
        x: MARGIN,
        y,
        size: BODY_SIZE,
        font: regular,
        color: rgb(0.13, 0.15, 0.18),
      });
      y -= LINE_HEIGHT;
    }
    y -= wrapped.length ? 5 : 0;
  }

  const bytes = await pdf.save();
  return Buffer.from(bytes);
}

export async function generateContractPdf(
  business: Business,
  settings: AppSettings,
  link: string,
): Promise<Buffer> {
  const vars = templateVars(business, settings, { link });
  const body = fill(settings.contractTemplate || DEFAULT_CONTRACT_TEMPLATE, vars);
  return buildPdf("Website design and hosting agreement", body, settings.agencyName || "Our web team");
}

export async function generateInvoicePdf(
  business: Business,
  settings: AppSettings,
  link: string,
  invoiceNumber: string,
): Promise<Buffer> {
  const vars = templateVars(business, settings, { link, invoiceNumber });
  const body = fill(settings.invoiceTemplate || DEFAULT_INVOICE_TEMPLATE, vars);
  return buildPdf("Invoice", body, settings.agencyName || "Our web team");
}
