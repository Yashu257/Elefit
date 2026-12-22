import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  ChartCountDatum,
  FeedbackDashboardAnalytics,
  FeedbackFilterOptions,
  NormalizedFeedbackRecord,
} from '../data/feedbackSurveyConfig';

export interface FeedbackPdfExportParams {
  analytics: FeedbackDashboardAnalytics;
  filters: FeedbackFilterOptions;
  challengeLabel?: string;
}

const CHARCOAL: [number, number, number] = [17, 22, 25];
const ELEFIT_GREEN: [number, number, number] = [154, 230, 46];
const SLATE_TEXT: [number, number, number] = [51, 65, 85];
const MUTED_TEXT: [number, number, number] = [100, 116, 139];
const LIGHT_BG: [number, number, number] = [248, 250, 252];
const BORDER_COLOR: [number, number, number] = [226, 232, 240];

function formatPdfDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate || '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  });
}

function cleanPdfText(value: string | null | undefined): string {
  const cleaned = (value ?? '').replace(/\s+/g, ' ').trim();
  return cleaned || '—';
}

function formatSubmitterCell(record: NormalizedFeedbackRecord): string {
  if (record.isAnonymous) return 'Anonymous';
  const name = record.submitterName || 'Profile unavailable';
  return record.submitterEmail ? `${name}\n${record.submitterEmail}` : name;
}

function formatRatingsCell(record: NormalizedFeedbackRecord): string {
  const ch = record.challengeRating !== null ? `Challenge: ${record.challengeRating}/5` : 'Challenge: —';
  const app = record.didNotUseApp
    ? 'App: Did not use'
    : record.appRating !== null
      ? `App: ${record.appRating}/5`
      : 'App: —';
  return `${ch}\n${app}`;
}

function formatWrittenCell(record: NormalizedFeedbackRecord): string {
  const parts: string[] = [];
  const achievement = cleanPdfText(record.personalAchievement);
  if (achievement !== '—') {
    parts.push(`Achievement: ${achievement}`);
  }
  const written = [
    record.writtenFeedback,
    record.legacySuggestions ? `Suggestions: ${record.legacySuggestions}` : '',
  ]
    .filter(Boolean)
    .join(' | ');
  const cleanedWritten = cleanPdfText(written);
  if (cleanedWritten !== '—') {
    parts.push(`Feedback: ${cleanedWritten}`);
  }
  return parts.length > 0 ? parts.join('\n') : '—';
}

function addBreakdownSection(
  doc: jsPDF,
  title: string,
  subtitle: string,
  rows: ChartCountDatum[],
  startY: number,
  marginX: number,
  tableWidth: number,
): number {
  const body =
    rows.length > 0
      ? rows.map((item) => [item.label, String(item.count), `${item.pct}%`])
      : [['No responses recorded for this question', '0', '0%']];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...CHARCOAL);
  doc.text(title, marginX, startY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED_TEXT);
  doc.text(subtitle, marginX, startY + 11);

  autoTable(doc, {
    startY: startY + 16,
    margin: { left: marginX, right: marginX },
    tableWidth,
    head: [['Option', 'Responses', 'Share']],
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: { top: 4.5, right: 6, bottom: 4.5, left: 6 },
      textColor: SLATE_TEXT,
      lineColor: BORDER_COLOR,
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: CHARCOAL,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    alternateRowStyles: {
      fillColor: LIGHT_BG,
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 62, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 52, halign: 'right' },
    },
  });

  const lastTable = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable;
  return (lastTable?.finalY ?? startY + 60) + 18;
}

/**
 * Builds the EleFit Admin Feedback Analytics PDF document in A4 landscape layout.
 */
export function buildFeedbackPdfDocument({
  analytics,
  filters,
  challengeLabel,
}: FeedbackPdfExportParams): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;

  // Header banner
  doc.setFillColor(...CHARCOAL);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setFillColor(...ELEFIT_GREEN);
  doc.rect(0, 82, pageWidth, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text('EleFit Challenge — Feedback Analytics Report', marginX, 34);

  const scopeChallenge =
    challengeLabel ||
    (filters.challengeId && filters.challengeId !== 'all'
      ? filters.challengeId
      : 'All Challenges');
  const scopeDates =
    filters.startDate || filters.endDate
      ? `${filters.startDate || 'Start'} to ${filters.endDate || 'Present'}`
      : 'All Dates';
  const generatedAt = formatPdfDate(new Date().toISOString()) + ' UTC';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Scope: ${scopeChallenge}  |  Date Filter: ${scopeDates}  |  Generated: ${generatedAt}`,
    marginX,
    53,
  );
  doc.setTextColor(...ELEFIT_GREEN);
  doc.text(
    'Privacy Enforced: Anonymous responses contain zero UID, email, or profile identity.',
    marginX,
    68,
  );

  // Executive KPI Summary (5 cards)
  let cursorY = 104;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...CHARCOAL);
  doc.text('Executive Summary', marginX, cursorY);
  cursorY += 10;

  const identifiedCount = analytics.totalResponses - analytics.anonymousCount;
  const kpis = [
    {
      label: 'TOTAL RESPONSES',
      value: String(analytics.totalResponses),
      sub: `${analytics.anonymousCount} anonymous · ${identifiedCount} identified`,
    },
    {
      label: 'AVG CHALLENGE RATING',
      value: analytics.avgChallengeRating !== null ? `${analytics.avgChallengeRating} / 5` : '—',
      sub: `Based on n = ${analytics.challengeRatingCount} valid ratings`,
    },
    {
      label: 'AVG APP RATING',
      value: analytics.avgAppRating !== null ? `${analytics.avgAppRating} / 5` : '—',
      sub: `n = ${analytics.appRatingCount} users · ${analytics.appNonUserCount} non-users`,
    },
    {
      label: 'NEW YEAR 2027 INTEREST',
      value:
        analytics.nextChallengeInterestedPct !== null
          ? `${analytics.nextChallengeInterestedPct}%`
          : '—',
      sub: `${analytics.nextChallengeInterestedCount} of n = ${analytics.nextChallengeInterestDenominator}`,
    },
    {
      label: 'RECOMMEND ELEFIT',
      value:
        analytics.wouldRecommendDefinitelyPct !== null
          ? `${analytics.wouldRecommendDefinitelyPct}%`
          : '—',
      sub: `${analytics.wouldRecommendDefinitelyCount} Definitely · ${analytics.wouldRecommendMaybeCount} Maybe`,
    },
  ];

  const cardGap = 10;
  const cardWidth = (contentWidth - cardGap * (kpis.length - 1)) / kpis.length;
  const cardHeight = 62;

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (cardWidth + cardGap);
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER_COLOR);
    doc.setLineWidth(0.75);
    doc.roundedRect(x, cursorY, cardWidth, cardHeight, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_TEXT);
    doc.text(kpi.label, x + 10, cursorY + 16);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...CHARCOAL);
    doc.text(kpi.value, x + 10, cursorY + 37);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED_TEXT);
    doc.text(kpi.sub, x + 10, cursorY + 52, { maxWidth: cardWidth - 18 });
  });

  cursorY += cardHeight + 22;

  // 6 Survey Breakdown Sections
  const sections: Array<{ title: string; subtitle: string; rows: ChartCountDatum[] }> = [
    {
      title: '1. Challenge Completion Status',
      subtitle: `Q2 · Single selection (n = ${analytics.completionStatusDenominator} responses)`,
      rows: analytics.completionStatusChart,
    },
    {
      title: '2. Reasons Participants Could Not Finish',
      subtitle: `Q3 · Multiple selection among non-completers (n = ${analytics.completionBarriersRespondents} respondents)`,
      rows: analytics.completionBarriersChart,
    },
    {
      title: '3. Most Enjoyed Challenge Features',
      subtitle: `Q4 · Multiple selection (n = ${analytics.challengeHighlightsRespondents} respondents)`,
      rows: analytics.challengeHighlightsChart,
    },
    {
      title: '4. Most Requested App Improvements',
      subtitle: `Q6 · Multiple selection (n = ${analytics.improvementAreasRespondents} respondents)`,
      rows: analytics.improvementAreasChart,
    },
    {
      title: '5. Preferred New Year Challenge Formats',
      subtitle: `Q9 · Multiple selection among interested participants (n = ${analytics.preferredChallengeTypesRespondents} respondents)`,
      rows: analytics.preferredChallengeTypesChart,
    },
    {
      title: '6. Most Requested Support Features',
      subtitle: `Q10 · Multiple selection (n = ${analytics.preferredSupportRespondents} respondents)`,
      rows: analytics.preferredSupportChart,
    },
  ];

  for (const section of sections) {
    if (cursorY > pageHeight - 135) {
      doc.addPage();
      cursorY = 44;
    }
    cursorY = addBreakdownSection(
      doc,
      section.title,
      section.subtitle,
      section.rows,
      cursorY,
      marginX,
      contentWidth,
    );
  }

  // Individual Responses Table on a clean page
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...CHARCOAL);
  doc.text(`Individual Feedback Responses (${analytics.records.length})`, marginX, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED_TEXT);
  doc.text(
    'Identified submissions show trusted EleFit profile name and email. Anonymous submissions remain strictly unlinked.',
    marginX,
    55,
  );

  const responseRows = analytics.records.map((r, index) => {
    const statusCell = [
      r.completionStatus ?? '—',
      r.wouldRecommend ? `Rec: ${r.wouldRecommend}` : 'Rec: —',
      r.nextChallengeInterest ? `NY27: ${r.nextChallengeInterest}` : 'NY27: —',
    ].join('\n');

    const testimonialCell = r.isAnonymous
      ? 'No (Anonymous)'
      : r.testimonialConsent
        ? 'Contact OK'
        : 'No';

    return [
      String(index + 1),
      formatSubmitterCell(r),
      `${formatPdfDate(r.createdAt)}\nUTC`,
      formatRatingsCell(r),
      statusCell,
      formatWrittenCell(r),
      testimonialCell,
    ];
  });

  autoTable(doc, {
    startY: 66,
    margin: { left: marginX, right: marginX, bottom: 38 },
    head: [
      [
        '#',
        'Submitted By',
        'Date',
        'Ratings',
        'Status & Next Challenge',
        'Achievements & Written Feedback',
        'Testimonial',
      ],
    ],
    body: responseRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: { top: 5, right: 5, bottom: 5, left: 5 },
      textColor: SLATE_TEXT,
      lineColor: BORDER_COLOR,
      lineWidth: 0.5,
      valign: 'top',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: CHARCOAL,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    alternateRowStyles: {
      fillColor: LIGHT_BG,
    },
    columnStyles: {
      0: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 120 },
      2: { cellWidth: 78 },
      3: { cellWidth: 88 },
      4: { cellWidth: 136 },
      5: { cellWidth: 'auto' },
      6: { cellWidth: 66, halign: 'center' },
    },
  });

  // Page numbers & footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED_TEXT);
    doc.text(
      'EleFit Challenge Portal · Admin Feedback Report · Confidential',
      marginX,
      pageHeight - 18,
    );
    doc.text(`Page ${page} of ${totalPages}`, pageWidth - marginX, pageHeight - 18, {
      align: 'right',
    });
  }

  return doc;
}

/**
 * Generates and downloads the EleFit Admin Feedback Analytics PDF report.
 */
export function exportFeedbackPdfReport(params: FeedbackPdfExportParams): string {
  const doc = buildFeedbackPdfDocument(params);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `elefit-feedback-report-${dateStamp}.pdf`;
  doc.save(filename);
  return filename;
}
