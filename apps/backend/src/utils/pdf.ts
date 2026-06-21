import PDFDocument from 'pdfkit';
import type { AssessmentDetail } from '@credit-scoring/shared-types';

const COLORS = {
  heading: '#0f172a',
  muted: '#64748b',
  accent: '#2563eb',
  rule: '#e2e8f0',
};

function humanize(value: string): string {
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
}

/**
 * Render an underwriter credit report PDF and resolve with the full buffer.
 * Streaming directly to the HTTP response is also supported by the caller.
 */
export function generateCreditReport(
  detail: AssessmentDetail,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { applicant } = detail;

    // Header
    doc
      .fillColor(COLORS.accent)
      .fontSize(20)
      .text('AI Credit Scoring Assistant', { align: 'left' });
    doc
      .fillColor(COLORS.muted)
      .fontSize(11)
      .text('Underwriter Credit Report', { align: 'left' });
    doc
      .fontSize(9)
      .text(`Generated: ${new Date().toISOString()}`, { align: 'left' });
    rule(doc);

    // Applicant details
    const txnCount = applicant.transactions?.length ?? 0;
    section(doc, 'Applicant Details');
    keyValueRows(doc, [
      ['Full Name', applicant.fullName],
      ['Income Type', humanize(applicant.incomeType)],
      ['Monthly Income', applicant.monthlyIncome.toLocaleString()],
      ['Monthly Expenses', applicant.monthlyExpenses.toLocaleString()],
      ['Existing Monthly Debt', applicant.existingMonthlyDebt.toLocaleString()],
      ['Average Balance', applicant.avgBalance.toLocaleString()],
      ['Bill Payment Rate', `${applicant.billPaymentRate}%`],
      ['Recent Loan Enquiries', String(applicant.loanEnquiries)],
      [
        'Bank Transaction Months',
        txnCount > 0 ? String(txnCount) : 'Not provided',
      ],
    ]);

    // Decision summary
    section(doc, 'Decision Summary');
    keyValueRows(doc, [
      ['Credit Score', `${detail.creditScore} / 100`],
      ['Risk Grade', humanize(detail.riskGrade)],
      ['Recommendation', humanize(detail.recommendation)],
      ['Explanation Source', detail.explanationSource === 'llm' ? 'AI gateway' : 'Local fallback'],
    ]);

    // Feature breakdown
    section(doc, 'Feature Breakdown');
    detail.contributions.forEach((c) => {
      doc
        .fillColor(COLORS.heading)
        .fontSize(10)
        .text(`${c.label}: ${c.normalizedScore}/100 (weight ${Math.round(c.weight * 100)}%)`);
      doc
        .fillColor(COLORS.muted)
        .fontSize(9)
        .text(c.insight, { indent: 12 });
      doc.moveDown(0.3);
    });

    // AI explanation
    section(doc, 'AI Explanation');
    doc
      .fillColor(COLORS.heading)
      .fontSize(10)
      .text(detail.explanation, { align: 'left' });

    // Improvement suggestions
    if (detail.improvementSuggestions.length) {
      section(doc, 'Improvement Suggestions');
      detail.improvementSuggestions.forEach((s, i) => {
        doc
          .fillColor(COLORS.heading)
          .fontSize(10)
          .text(`${i + 1}. ${s}`);
        doc.moveDown(0.2);
      });
    }

    // Data provenance + footer
    section(doc, 'Data Provenance');
    const usedFeatures = detail.contributions.map((c) => c.label).join(', ');
    doc
      .fillColor(COLORS.muted)
      .fontSize(9)
      .text(
        `Features used in this score (${detail.contributions.length}): ${usedFeatures}.`,
        { align: 'left' },
      );
    if (txnCount === 0) {
      doc.text(
        'No bank transaction summary was provided, so cash-flow stability and spending volatility were excluded and the remaining feature weights were renormalized.',
        { align: 'left' },
      );
    }

    doc.moveDown(2);
    doc
      .fillColor(COLORS.muted)
      .fontSize(8)
      .text(
        'This report is generated from applicant-provided data and an automated scoring model. It is intended to support, not replace, underwriter judgment.',
        { align: 'left' },
      );

    doc.end();
  });
}

function rule(doc: PDFKit.PDFDocument): void {
  doc.moveDown(0.5);
  doc
    .strokeColor(COLORS.rule)
    .lineWidth(1)
    .moveTo(doc.x, doc.y)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y)
    .stroke();
  doc.moveDown(0.5);
}

function section(doc: PDFKit.PDFDocument, title: string): void {
  doc.moveDown(0.8);
  doc.fillColor(COLORS.accent).fontSize(13).text(title);
  doc.moveDown(0.3);
}

function keyValueRows(
  doc: PDFKit.PDFDocument,
  rows: Array<[string, string]>,
): void {
  rows.forEach(([key, value]) => {
    doc
      .fillColor(COLORS.muted)
      .fontSize(10)
      .text(`${key}: `, { continued: true })
      .fillColor(COLORS.heading)
      .text(value);
  });
}
