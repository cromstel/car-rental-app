import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { calculateTax, type ActiveTaxRule, type TaxBreakdownLine } from '@/lib/tax';
import { format } from 'date-fns';

/**
 * Invoice PDF generation — PRD §6.4a, GRA (Ghana Revenue Authority) format.
 *
 * Generates compliant invoice PDFs with per-line tax rounding that sums
 * to the visible total (see lib/tax rounding invariant).
 */

export type InvoiceData = {
  // Company info
  companyName: string;
  companyAddress: string;
  companyTin: string;
  companyPhone?: string;
  companyEmail?: string;

  // Customer info
  customerName: string;
  customerAddress: string;
  customerTin?: string;

  // Invoice details
  invoiceNumber: string;
  invoiceDate: Date;
  dueDate: Date;

  // Line items
  lineItems: {
    description: string;
    quantity: number;
    unitPriceGhs: number;
    totalGhs: number;
  }[];

  // Tax configuration (only active rules)
  taxRules: ActiveTaxRule[];

  // Totals
  subtotalGhs: number;
  totalTaxGhs: number;
  totalGhs: number;

  // Payment info
  paymentTermsDays: number;
  paymentUrl?: string;
};

/**
 * GRA requires per-line tax rounding where each levy line rounds to pesewas
 * individually, and the total tax equals the sum of those rounded lines.
 * This function mirrors lib/tax.calculateTax for the PDF.
 */
export const calculateInvoiceTax = (
  baseAmountGhs: number,
  activeTaxRules: ActiveTaxRule[],
): { taxLines: TaxBreakdownLine[]; totalTaxGhs: number } => {
  const result = calculateTax(baseAmountGhs, activeTaxRules);
  return { taxLines: result.taxLines, totalTaxGhs: result.totalTaxGhs };
};

/**
 * Format GHS amount with 2 decimal places and GHS symbol.
 */
export const formatGhs = (amount: number): string => {
  return `GHS ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/**
 * Generate invoice PDF as Uint8Array.
 */
export const generateInvoicePdf = async (data: InvoiceData): Promise<Uint8Array> => {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage();
  const { width, height } = page.getSize();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const margin = 50;
  let y = height - margin;

  // Helper to draw text
  const drawText = (
    text: string,
    x: number,
    yPos: number,
    size = 10,
    fontRef = font,
    color = rgb(0, 0, 0),
  ) => {
    page.drawText(text, { x, y: yPos, size, font: fontRef, color });
  };

  const drawRightText = (text: string, x: number, yPos: number, size = 10, fontRef = font) => {
    const textWidth = fontRef.widthOfTextAtSize(text, size);
    page.drawText(text, { x: x - textWidth, y: yPos, size, font: fontRef, color: rgb(0, 0, 0) });
  };

  // Header - Company info
  drawText(data.companyName, margin, y, 18, boldFont);
  y -= 25;
  drawText(data.companyAddress, margin, y, 10);
  y -= 15;
  drawText(`TIN: ${data.companyTin}`, margin, y, 10);
  if (data.companyPhone) {
    y -= 15;
    drawText(`Tel: ${data.companyPhone}`, margin, y, 10);
  }
  if (data.companyEmail) {
    y -= 15;
    drawText(`Email: ${data.companyEmail}`, margin, y, 10);
  }

  // Invoice title and number
  y -= 30;
  drawText('TAX INVOICE', width - margin - 150, y, 16, boldFont, rgb(0.8, 0, 0));
  y -= 20;
  drawText(`Invoice No: ${data.invoiceNumber}`, width - margin - 150, y, 10, boldFont);
  y -= 15;
  drawText(`Date: ${format(data.invoiceDate, 'dd/MM/yyyy')}`, width - margin - 150, y, 10);
  y -= 15;
  drawText(`Due Date: ${format(data.dueDate, 'dd/MM/yyyy')}`, width - margin - 150, y, 10);

  // Customer info
  y = height - margin - 120;
  drawText('Bill To:', margin, y, 10, boldFont);
  y -= 15;
  drawText(data.customerName, margin, y, 10);
  y -= 15;
  drawText(data.customerAddress, margin, y, 10);
  if (data.customerTin) {
    y -= 15;
    drawText(`TIN: ${data.customerTin}`, margin, y, 10);
  }

  // Line items table
  y -= 30;
  const colWidths = {
    desc: 250,
    qty: 50,
    unit: 80,
    total: 80,
  };
  const tableLeft = margin;
  const rowHeight = 20;

  // Table header
  page.drawRectangle({
    x: tableLeft,
    y: y - rowHeight,
    width: colWidths.desc + colWidths.qty + colWidths.unit + colWidths.total,
    height: rowHeight,
    color: rgb(0.9, 0.9, 0.9),
  });
  drawText('Description', tableLeft + 5, y - 14, 9, boldFont);
  drawText('Qty', tableLeft + colWidths.desc + 5, y - 14, 9, boldFont);
  drawText('Unit Price', tableLeft + colWidths.desc + colWidths.qty + 5, y - 14, 9, boldFont);
  drawRightText(
    'Total',
    tableLeft + colWidths.desc + colWidths.qty + colWidths.unit + colWidths.total - 5,
    y - 14,
    9,
    boldFont,
  );

  // Table rows
  y -= rowHeight;
  data.lineItems.forEach((item) => {
    if (y < margin + 50) {
      // Add new page if needed
      pdfDoc.addPage();
      y = height - margin;
    }

    page.drawRectangle({
      x: tableLeft,
      y: y - rowHeight,
      width: colWidths.desc + colWidths.qty + colWidths.unit + colWidths.total,
      height: rowHeight,
      borderColor: rgb(0.8, 0.8, 0.8),
      borderWidth: 0.5,
    });

    drawText(item.description.substring(0, 40), tableLeft + 5, y - 14, 9);
    drawText(String(item.quantity), tableLeft + colWidths.desc + 5, y - 14, 9);
    drawText(
      formatGhs(item.unitPriceGhs),
      tableLeft + colWidths.desc + colWidths.qty + 5,
      y - 14,
      9,
    );
    drawRightText(
      formatGhs(item.totalGhs),
      tableLeft + colWidths.desc + colWidths.qty + colWidths.unit + colWidths.total - 5,
      y - 14,
      9,
    );

    y -= rowHeight;
  });

  // Subtotal
  y -= 10;
  page.drawRectangle({
    x: tableLeft + colWidths.desc + colWidths.qty + colWidths.unit,
    y: y - rowHeight,
    width: colWidths.total,
    height: rowHeight,
    color: rgb(0.95, 0.95, 0.95),
  });
  drawText(
    'Subtotal',
    tableLeft + colWidths.desc + colWidths.qty + colWidths.unit + 5,
    y - 14,
    9,
    boldFont,
  );
  drawRightText(
    formatGhs(data.subtotalGhs),
    tableLeft + colWidths.desc + colWidths.qty + colWidths.unit + colWidths.total - 5,
    y - 14,
    9,
    boldFont,
  );

  // Tax lines
  y -= rowHeight;
  const taxResult = calculateInvoiceTax(data.subtotalGhs, data.taxRules);
  taxResult.taxLines.forEach((taxLine) => {
    page.drawRectangle({
      x: tableLeft + colWidths.desc + colWidths.qty + colWidths.unit,
      y: y - rowHeight,
      width: colWidths.total,
      height: rowHeight,
      color: rgb(0.98, 0.98, 0.98),
    });
    drawText(
      `${taxLine.name} (${taxLine.ratePct}%)`,
      tableLeft + colWidths.desc + colWidths.qty + colWidths.unit + 5,
      y - 14,
      9,
    );
    drawRightText(
      formatGhs(taxLine.amountGhs),
      tableLeft + colWidths.desc + colWidths.qty + colWidths.unit + colWidths.total - 5,
      y - 14,
      9,
    );
    y -= rowHeight;
  });

  // Total
  y -= 10;
  page.drawRectangle({
    x: tableLeft + colWidths.desc + colWidths.qty + colWidths.unit,
    y: y - rowHeight,
    width: colWidths.total,
    height: rowHeight + 5,
    color: rgb(0.9, 0.9, 0.9),
    borderColor: rgb(0, 0, 0),
    borderWidth: 1,
  });
  drawText(
    'TOTAL',
    tableLeft + colWidths.desc + colWidths.qty + colWidths.unit + 5,
    y - 14,
    10,
    boldFont,
  );
  drawRightText(
    formatGhs(data.totalGhs),
    tableLeft + colWidths.desc + colWidths.qty + colWidths.unit + colWidths.total - 5,
    y - 14,
    10,
    boldFont,
  );

  // Footer
  y -= 50;
  drawText(`Payment Terms: ${data.paymentTermsDays} working days`, margin, y, 9, boldFont);
  y -= 15;
  if (data.paymentUrl) {
    drawText(`Pay online: ${data.paymentUrl}`, margin, y, 9);
    y -= 15;
  }
  drawText('Thank you for your business.', margin, y, 9);

  // Page numbers
  const pages = pdfDoc.getPages();
  pages.forEach((page, index) => {
    drawText(`Page ${index + 1} of ${pages.length}`, width - margin - 60, margin - 15, 8);
  });

  return pdfDoc.save();
};

/**
 * Generate invoice filename.
 */
export const generateInvoiceFilename = (invoiceNumber: string): string => {
  return `Invoice-${invoiceNumber}.pdf`;
};
