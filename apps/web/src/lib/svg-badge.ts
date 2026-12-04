import type { PqcGrade } from '@quantumtrust/pqc-scanner';

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function gradeColor(grade: PqcGrade | null): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return '#10b981';
    case 'B':
      return '#06b6d4';
    case 'C':
      return '#f59e0b';
    case 'D':
      return '#f97316';
    case 'F':
      return '#ef4444';
    default:
      return '#64748b';
  }
}

export function renderPqcBadgeSvg(
  label: string,
  value: string,
  grade: PqcGrade | null
): string {
  const safeLabel = escapeXml(label.slice(0, 40));
  const safeValue = escapeXml(value.slice(0, 40));
  const color = gradeColor(grade);

  const labelWidth = Math.max(96, safeLabel.length * 7 + 16);
  const valueWidth = Math.max(88, safeValue.length * 7 + 18);
  const totalWidth = labelWidth + valueWidth;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="24" role="img" aria-label="${safeLabel}: ${safeValue}">
  <title>${safeLabel}: ${safeValue}</title>
  <clipPath id="r">
    <rect width="${totalWidth}" height="24" rx="4" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth}" height="24" fill="#0f172a"/>
    <rect x="${labelWidth}" width="${valueWidth}" height="24" fill="${color}"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="11" font-weight="600">
    <text x="${Math.round(labelWidth / 2)}" y="16">${safeLabel}</text>
    <text x="${labelWidth + Math.round(valueWidth / 2)}" y="16">${safeValue}</text>
  </g>
</svg>`;
}
