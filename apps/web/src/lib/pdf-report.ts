import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { PqcGrade, PqcScanReport, ScanRecommendation } from '@pyss/pqc-scanner';
import { computeEvidenceDigest } from './exports.ts';

export interface ExecutivePdfInput {
  subjectName: string;
  reports: PqcScanReport[];
  appBaseUrl: string;
  verificationUrl?: string;
}

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 44;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

/**
 * Normalizes Unicode punctuation to WinAnsi-safe ASCII so pdf-lib standard fonts never throw.
 */
export function sanitizePdfText(input: string): string {
  return input
    .replaceAll('\u2014', ' - ')
    .replaceAll('\u2013', '-')
    .replaceAll('\u2192', '->')
    .replaceAll('\u2265', '>=')
    .replaceAll('\u2264', '<=')
    .replaceAll('\u2018', "'")
    .replaceAll('\u2019', "'")
    .replaceAll('\u201C', '"')
    .replaceAll('\u201D', '"')
    .replaceAll('\u00B7', ' | ')
    .replaceAll('\u2022', '*')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      // Truncate exceptionally long unbreakable tokens
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        current = `${word.slice(0, 48)}...`;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function scoreToGrade(score: number): PqcGrade {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

function gradeRgb(grade: PqcGrade) {
  switch (grade) {
    case 'A+':
    case 'A':
      return { bg: rgb(0.92, 0.99, 0.95), text: rgb(0.02, 0.47, 0.34), border: rgb(0.65, 0.95, 0.82) };
    case 'B':
      return { bg: rgb(0.94, 0.97, 1), text: rgb(0.01, 0.41, 0.63), border: rgb(0.73, 0.9, 0.99) };
    case 'C':
      return { bg: rgb(1, 0.98, 0.92), text: rgb(0.71, 0.33, 0.04), border: rgb(0.99, 0.9, 0.54) };
    default:
      return { bg: rgb(1, 0.95, 0.95), text: rgb(0.75, 0.07, 0.24), border: rgb(0.99, 0.8, 0.83) };
  }
}

export async function buildExecutivePdfReport(input: ExecutivePdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const titleSubject = sanitizePdfText(input.subjectName) || 'Pyss Organization';

  pdfDoc.setTitle(`${titleSubject} - Pyss Post-Quantum Readiness Audit Pack`);
  pdfDoc.setAuthor('Pyss — Post-quantum Yardstick for Security Status');
  pdfDoc.setSubject('NIST IR 8547 / EU NIS2 / India RBI Q-SAFE Post-Quantum Readiness Assessment');
  pdfDoc.setCreator('Pyss PQC Audit Engine');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  const slate950 = rgb(0.06, 0.09, 0.16);
  const slate700 = rgb(0.2, 0.25, 0.33);
  const slate500 = rgb(0.39, 0.45, 0.55);
  const slate200 = rgb(0.89, 0.91, 0.94);
  const slate50 = rgb(0.97, 0.98, 0.99);
  const indigo600 = rgb(0.31, 0.27, 0.9);
  const emerald700 = rgb(0.02, 0.47, 0.34);
  const amber700 = rgb(0.71, 0.33, 0.04);
  const rose700 = rgb(0.75, 0.07, 0.24);
  const white = rgb(1, 1, 1);

  const pages: PDFPage[] = [];
  let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  pages.push(page);
  let y = PAGE_HEIGHT;

  function addNewPage(): void {
    page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pages.push(page);
    // Compact continuation header
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 38,
      width: PAGE_WIDTH,
      height: 38,
      color: slate950,
    });
    page.drawText('PYSS  |  POST-QUANTUM YARDSTICK FOR SECURITY STATUS', {
      x: MARGIN,
      y: PAGE_HEIGHT - 23,
      size: 9,
      font: fontBold,
      color: white,
    });
    page.drawText(titleSubject.slice(0, 48), {
      x: PAGE_WIDTH - MARGIN - Math.min(220, fontRegular.widthOfTextAtSize(titleSubject.slice(0, 48), 9)),
      y: PAGE_HEIGHT - 23,
      size: 9,
      font: fontRegular,
      color: rgb(0.79, 0.84, 0.9),
    });
    y = PAGE_HEIGHT - 64;
  }

  function ensureSpace(requiredHeight: number): void {
    if (y - requiredHeight < 58) {
      addNewPage();
    }
  }

  // ===== PAGE 1 HEADER BANNER =====
  const headerHeight = 84;
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - headerHeight,
    width: PAGE_WIDTH,
    height: headerHeight,
    color: slate950,
  });

  page.drawText('PYSS  |  POST-QUANTUM YARDSTICK FOR SECURITY STATUS', {
    x: MARGIN,
    y: PAGE_HEIGHT - 30,
    size: 11,
    font: fontBold,
    color: rgb(0.65, 0.71, 0.99),
  });
  page.drawText('Post-Quantum Cryptography Readiness Certificate', {
    x: MARGIN,
    y: PAGE_HEIGHT - 52,
    size: 17,
    font: fontBold,
    color: white,
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  page.drawText(`Issued ${dateStamp} UTC  |  Live OpenSSL 3.5+ Verification`, {
    x: MARGIN,
    y: PAGE_HEIGHT - 70,
    size: 9,
    font: fontRegular,
    color: rgb(0.79, 0.84, 0.9),
  });

  y = PAGE_HEIGHT - headerHeight - 24;

  // ===== PORTFOLIO METRICS SUMMARY =====
  const reports = input.reports;
  const total = reports.length;
  const avgScore =
    total > 0 ? Math.round(reports.reduce((acc, r) => acc + r.score, 0) / total) : 0;
  const overallGrade = total > 0 ? scoreToGrade(avgScore) : 'F';
  const mlkemCount = reports.filter((r) => r.tls.supportsHybridMlKem).length;
  const mlkemPct = total > 0 ? Math.round((mlkemCount / total) * 100) : 0;
  const hstsCount = reports.filter((r) => r.authEdge.hstsEnabled).length;

  // Organization title & Grade badge box
  page.drawRectangle({
    x: MARGIN,
    y: y - 78,
    width: CONTENT_WIDTH,
    height: 78,
    color: slate50,
    borderColor: slate200,
    borderWidth: 1,
  });

  page.drawText('ASSESSED ORGANIZATION / TARGET', {
    x: MARGIN + 14,
    y: y - 18,
    size: 7.5,
    font: fontBold,
    color: slate500,
  });
  page.drawText(titleSubject.slice(0, 54), {
    x: MARGIN + 14,
    y: y - 38,
    size: 15,
    font: fontBold,
    color: slate950,
  });

  const summaryLine =
    total > 0
      ? `Endpoints Scanned: ${total}  |  Hybrid ML-KEM: ${mlkemCount}/${total} (${mlkemPct}%)  |  HSTS: ${hstsCount}/${total}`
      : 'No endpoint scans have been recorded yet.';
  page.drawText(summaryLine, {
    x: MARGIN + 14,
    y: y - 58,
    size: 9,
    font: fontRegular,
    color: slate700,
  });

  if (total > 0) {
    const gc = gradeRgb(overallGrade);
    const pillW = 92;
    const pillH = 52;
    const pillX = MARGIN + CONTENT_WIDTH - pillW - 14;
    const pillY = y - 65;

    page.drawRectangle({
      x: pillX,
      y: pillY,
      width: pillW,
      height: pillH,
      color: gc.bg,
      borderColor: gc.border,
      borderWidth: 1,
    });
    page.drawText(`GRADE ${overallGrade}`, {
      x: pillX + 12,
      y: pillY + 30,
      size: 12,
      font: fontBold,
      color: gc.text,
    });
    page.drawText(`${avgScore} / 100`, {
      x: pillX + 12,
      y: pillY + 12,
      size: 10,
      font: fontMono,
      color: gc.text,
    });
  }

  y -= 100;

  // ===== REGULATORY ALIGNMENT SECTION =====
  page.drawText('1. Regulatory & Procurement Framework Alignment', {
    x: MARGIN,
    y,
    size: 11.5,
    font: fontBold,
    color: slate950,
  });
  y -= 16;

  const frameworkRows = [
    {
      name: 'NIST IR 8547 (US Federal / Enterprise)',
      milestone: 'Deprecate classical RSA/ECC by 2030; disallow by 2035',
      status:
        total > 0 && mlkemCount === total
          ? 'ON TRACK'
          : mlkemCount > 0
            ? 'ACTION NEEDED'
            : 'AT RISK',
    },
    {
      name: 'EU NIS2 / DORA (European Union)',
      milestone: 'Cryptographic inventory (CBOM) & critical PQC migration by 2026-2030',
      status:
        total > 0 && mlkemCount === total
          ? 'ON TRACK'
          : mlkemCount > 0
            ? 'ACTION NEEDED'
            : 'AT RISK',
    },
    {
      name: 'India RBI Q-SAFE / CERT-In',
      milestone: 'Quantum readiness inventory & hybrid TLS adoption for BFSI/SaaS',
      status:
        total > 0 && mlkemCount === total
          ? 'ON TRACK'
          : mlkemCount > 0
            ? 'ACTION NEEDED'
            : 'AT RISK',
    },
  ];

  // Table header
  page.drawRectangle({
    x: MARGIN,
    y: y - 18,
    width: CONTENT_WIDTH,
    height: 18,
    color: slate50,
    borderColor: slate200,
    borderWidth: 0.75,
  });
  page.drawText('FRAMEWORK', { x: MARGIN + 8, y: y - 12, size: 7.5, font: fontBold, color: slate500 });
  page.drawText('MILESTONE', { x: MARGIN + 195, y: y - 12, size: 7.5, font: fontBold, color: slate500 });
  page.drawText('STATUS', { x: MARGIN + 448, y: y - 12, size: 7.5, font: fontBold, color: slate500 });
  y -= 18;

  for (const fw of frameworkRows) {
    page.drawRectangle({
      x: MARGIN,
      y: y - 24,
      width: CONTENT_WIDTH,
      height: 24,
      color: white,
      borderColor: slate200,
      borderWidth: 0.5,
    });
    page.drawText(sanitizePdfText(fw.name), {
      x: MARGIN + 8,
      y: y - 15,
      size: 8.5,
      font: fontBold,
      color: slate950,
    });
    page.drawText(sanitizePdfText(fw.milestone).slice(0, 56), {
      x: MARGIN + 195,
      y: y - 15,
      size: 8,
      font: fontRegular,
      color: slate700,
    });
    const statusColor =
      fw.status === 'ON TRACK' ? emerald700 : fw.status === 'ACTION NEEDED' ? amber700 : rose700;
    page.drawText(fw.status, {
      x: MARGIN + 448,
      y: y - 15,
      size: 8,
      font: fontBold,
      color: statusColor,
    });
    y -= 24;
  }

  y -= 22;

  // ===== MONITORED ENDPOINTS TABLE =====
  ensureSpace(70);
  page.drawText(`2. Verified Public Endpoint Inventory (${total})`, {
    x: MARGIN,
    y,
    size: 11.5,
    font: fontBold,
    color: slate950,
  });
  y -= 16;

  function drawEndpointTableHeader(): void {
    page.drawRectangle({
      x: MARGIN,
      y: y - 18,
      width: CONTENT_WIDTH,
      height: 18,
      color: slate50,
      borderColor: slate200,
      borderWidth: 0.75,
    });
    page.drawText('ENDPOINT', { x: MARGIN + 8, y: y - 12, size: 7.5, font: fontBold, color: slate500 });
    page.drawText('GRADE', { x: MARGIN + 188, y: y - 12, size: 7.5, font: fontBold, color: slate500 });
    page.drawText('KEY EXCHANGE', { x: MARGIN + 245, y: y - 12, size: 7.5, font: fontBold, color: slate500 });
    page.drawText('EDGE / ORIGIN', { x: MARGIN + 356, y: y - 12, size: 7.5, font: fontBold, color: slate500 });
    page.drawText('CERT / HSTS', { x: MARGIN + 444, y: y - 12, size: 7.5, font: fontBold, color: slate500 });
    y -= 18;
  }

  if (reports.length === 0) {
    page.drawText('No scanned endpoints are attached to this organization yet.', {
      x: MARGIN,
      y: y - 10,
      size: 9,
      font: fontRegular,
      color: slate500,
    });
    y -= 28;
  } else {
    drawEndpointTableHeader();
    for (const r of reports) {
      if (y - 24 < 58) {
        addNewPage();
        drawEndpointTableHeader();
      }
      page.drawRectangle({
        x: MARGIN,
        y: y - 22,
        width: CONTENT_WIDTH,
        height: 22,
        color: white,
        borderColor: slate200,
        borderWidth: 0.5,
      });

      const gc = gradeRgb(r.grade);
      page.drawText(sanitizePdfText(r.domain).slice(0, 30), {
        x: MARGIN + 8,
        y: y - 14,
        size: 8.5,
        font: fontMono,
        color: slate950,
      });
      page.drawText(`${r.grade} (${r.score})`, {
        x: MARGIN + 188,
        y: y - 14,
        size: 8.5,
        font: fontBold,
        color: gc.text,
      });
      page.drawText(
        sanitizePdfText(r.tls.negotiatedGroup ?? (r.tls.supportsHybridMlKem ? 'ML-KEM' : 'Classical')).slice(
          0,
          19
        ),
        {
          x: MARGIN + 245,
          y: y - 14,
          size: 8,
          font: fontMono,
          color: r.tls.supportsHybridMlKem ? emerald700 : amber700,
        }
      );
      page.drawText(sanitizePdfText(r.authEdge.edgeProvider ?? 'Direct origin').slice(0, 16), {
        x: MARGIN + 356,
        y: y - 14,
        size: 8,
        font: fontRegular,
        color: slate700,
      });
      const certKb = (r.tls.totalCertChainBytes / 1024).toFixed(1);
      page.drawText(`${certKb} KB / ${r.authEdge.hstsEnabled ? 'HSTS' : 'No'}`, {
        x: MARGIN + 444,
        y: y - 14,
        size: 8,
        font: fontMono,
        color: slate700,
      });
      y -= 22;
    }
    y -= 22;
  }

  // ===== PRIORITIZED REMEDIATION ROADMAP =====
  const actionMap = new Map<string, { rec: ScanRecommendation; domains: string[] }>();
  for (const r of reports) {
    for (const rec of r.recommendations) {
      if (rec.severity === 'info') continue;
      const existing = actionMap.get(rec.id);
      if (existing) {
        existing.domains.push(r.domain);
      } else {
        actionMap.set(rec.id, { rec, domains: [r.domain] });
      }
    }
  }
  const priorities = Array.from(actionMap.values()).sort((a, b) => {
    if (a.rec.severity !== b.rec.severity) {
      return a.rec.severity === 'critical' ? -1 : 1;
    }
    return b.domains.length - a.domains.length;
  });

  ensureSpace(64);
  page.drawText('3. Prioritized Engineering Remediation Roadmap', {
    x: MARGIN,
    y,
    size: 11.5,
    font: fontBold,
    color: slate950,
  });
  y -= 16;

  if (priorities.length === 0) {
    page.drawText(
      'No critical or warning PQC regressions were detected across the scanned endpoints.',
      {
        x: MARGIN,
        y: y - 8,
        size: 9,
        font: fontRegular,
        color: emerald700,
      }
    );
    y -= 28;
  } else {
    for (const item of priorities.slice(0, 12)) {
      const remLines = wrapText(item.rec.remediation, fontRegular, 8.5, CONTENT_WIDTH - 24);
      const affectedText = `Affected (${item.domains.length}): ${item.domains.slice(0, 5).join(', ')}${
        item.domains.length > 5 ? ` +${item.domains.length - 5} more` : ''
      }`;
      const blockHeight = 36 + remLines.length * 12;
      ensureSpace(blockHeight + 10);

      page.drawRectangle({
        x: MARGIN,
        y: y - blockHeight,
        width: CONTENT_WIDTH,
        height: blockHeight,
        color: slate50,
        borderColor: slate200,
        borderWidth: 0.6,
      });

      const sevColor = item.rec.severity === 'critical' ? rose700 : amber700;
      page.drawText(`[${item.rec.severity.toUpperCase()}]`, {
        x: MARGIN + 10,
        y: y - 14,
        size: 8,
        font: fontBold,
        color: sevColor,
      });
      page.drawText(sanitizePdfText(item.rec.title).slice(0, 74), {
        x: MARGIN + 66,
        y: y - 14,
        size: 9,
        font: fontBold,
        color: slate950,
      });
      page.drawText(sanitizePdfText(affectedText).slice(0, 92), {
        x: MARGIN + 10,
        y: y - 27,
        size: 7.5,
        font: fontMono,
        color: slate500,
      });

      let lineY = y - 40;
      for (const line of remLines) {
        page.drawText(line, {
          x: MARGIN + 10,
          y: lineY,
          size: 8.5,
          font: fontRegular,
          color: slate700,
        });
        lineY -= 12;
      }

      y -= blockHeight + 8;
    }
  }

  // ===== VERIFICATION ATTESTATION BLOCK =====
  ensureSpace(74);
  y -= 6;
  const verifyLink = sanitizePdfText(input.verificationUrl ?? input.appBaseUrl);
  const evidenceDigest = computeEvidenceDigest(input.reports);
  page.drawRectangle({
    x: MARGIN,
    y: y - 60,
    width: CONTENT_WIDTH,
    height: 60,
    color: rgb(0.95, 0.96, 1),
    borderColor: rgb(0.78, 0.82, 0.99),
    borderWidth: 0.75,
  });
  page.drawText('CRYPTOGRAPHIC EVIDENCE VERIFICATION', {
    x: MARGIN + 12,
    y: y - 15,
    size: 7.5,
    font: fontBold,
    color: indigo600,
  });
  page.drawText(
    'Live OpenSSL 3.5+ external TLS telemetry (X25519MLKEM768 vs X25519). Informational signal only - not formal compliance certification.',
    {
      x: MARGIN + 12,
      y: y - 28,
      size: 7.5,
      font: fontRegular,
      color: slate700,
    }
  );
  page.drawText(`Live verification portal: ${verifyLink.slice(0, 82)}`, {
    x: MARGIN + 12,
    y: y - 40,
    size: 8,
    font: fontMono,
    color: slate950,
  });
  page.drawText(`Evidence SHA-256: ${evidenceDigest}`, {
    x: MARGIN + 12,
    y: y - 52,
    size: 7,
    font: fontMono,
    color: slate500,
  });

  // ===== PAGE FOOTERS =====
  const totalPages = pages.length;
  for (let i = 0; i < totalPages; i++) {
    const p = pages[i];
    if (!p) continue;
    p.drawLine({
      start: { x: MARGIN, y: 38 },
      end: { x: PAGE_WIDTH - MARGIN, y: 38 },
      thickness: 0.5,
      color: slate200,
    });
    p.drawText(
      `Pyss PQC Audit Pack  |  ${sanitizePdfText(input.appBaseUrl).slice(0, 48)}`,
      {
        x: MARGIN,
        y: 24,
        size: 7.5,
        font: fontRegular,
        color: slate500,
      }
    );
    const pageLabel = `Page ${i + 1} of ${totalPages}`;
    p.drawText(pageLabel, {
      x: PAGE_WIDTH - MARGIN - fontRegular.widthOfTextAtSize(pageLabel, 7.5),
      y: 24,
      size: 7.5,
      font: fontRegular,
      color: slate500,
    });
  }

  return pdfDoc.save();
}
