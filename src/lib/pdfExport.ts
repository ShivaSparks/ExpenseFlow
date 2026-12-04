import { formatDayHeader, formatINR, formatMonthTitle, parseLocalDate } from './format';
import { sanitizeHexColor } from './validation';
import type { Category, Entry, Group, UserProfile } from '../types/domain';

interface BuildPdfReportOptions {
  entries: Entry[];
  categories: Category[];
  groups: Group[];
  profile: UserProfile;
  periodLabel: string;
  monthlyBudgetPaise?: number;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function generateExpenseReportHtml({
  entries,
  categories,
  groups,
  profile,
  periodLabel,
  monthlyBudgetPaise,
}: BuildPdfReportOptions): string {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const groupMap = new Map(groups.map((g) => [g.id, g]));

  const sorted = [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
  );

  const byDate = new Map<string, Entry[]>();
  let totalPaise = 0;
  for (const e of sorted) {
    totalPaise += e.amountPaise;
    const list = byDate.get(e.date);
    if (list) list.push(e);
    else byDate.set(e.date, [e]);
  }

  const dayBlocks = Array.from(byDate.entries())
    .map(([date, dayEntries]) => {
      const dayTotal = dayEntries.reduce((s, e) => s + e.amountPaise, 0);
      const rowsHtml = dayEntries
        .map((e) => {
          const cat = catMap.get(e.categoryId);
          const grp = cat ? groupMap.get(cat.groupId) : undefined;
          return `
            <tr>
              <td class="col-cat">
                <span class="dot" style="background:${sanitizeHexColor(grp?.color)}"></span>
                <span class="cat-name">${escapeHtml(cat?.name ?? 'Unknown')}</span>
                ${cat?.lumpy ? '<span class="rare-pill">Rare</span>' : ''}
              </td>
              <td class="col-note">${e.note ? escapeHtml(e.note) : '<span class="muted">—</span>'}</td>
              <td class="col-amt">${escapeHtml(formatINR(e.amountPaise))}</td>
            </tr>
          `;
        })
        .join('');

      return `
        <section class="day-block">
          <div class="day-header">
            <span>${escapeHtml(formatDayHeader(date))} <span class="raw-date">(${escapeHtml(date)})</span></span>
            <span class="day-total">${escapeHtml(formatINR(dayTotal))}</span>
          </div>
          <table>
            <tbody>${rowsHtml}</tbody>
          </table>
        </section>
      `;
    })
    .join('');

  const generatedAt = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const budgetCard =
    monthlyBudgetPaise !== undefined
      ? `<div class="kpi">
           <div class="kpi-label">Monthly Budget</div>
           <div class="kpi-val">${escapeHtml(formatINR(monthlyBudgetPaise))}</div>
         </div>`
      : `<div class="kpi">
           <div class="kpi-label">Active Days</div>
           <div class="kpi-val">${byDate.size}</div>
         </div>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>ExpenseFLOW — ${escapeHtml(periodLabel)}</title>
  <style>
    @page { size: A4; margin: 16mm 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: "Manrope", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #14141F;
      background: #FFFFFF;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding-bottom: 16px;
      border-bottom: 2px solid #14141F;
      margin-bottom: 18px;
    }
    .brand {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 28px;
      letter-spacing: -0.02em;
      margin: 0;
    }
    .brand span {
      background: #14141F;
      color: #C6FF3D;
      padding: 2px 8px;
      border-radius: 6px;
      margin-left: 2px;
    }
    .subtitle {
      font-size: 12px;
      color: #55596A;
      margin-top: 4px;
    }
    .meta {
      text-align: right;
      font-size: 11px;
      color: #55596A;
      line-height: 1.5;
    }
    .meta strong { color: #14141F; font-size: 13px; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 22px;
    }
    .kpi {
      border: 1px solid #E4E6EC;
      border-radius: 12px;
      padding: 12px 14px;
      background: #F9FAFB;
    }
    .kpi-label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #6B7280;
      font-weight: 700;
    }
    .kpi-val {
      font-family: Georgia, serif;
      font-size: 24px;
      margin-top: 4px;
      color: #14141F;
    }
    .day-block {
      border: 1px solid #E4E6EC;
      border-radius: 12px;
      overflow: hidden;
      margin-bottom: 14px;
      break-inside: avoid;
    }
    .day-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 9px 14px;
      background: #F3F4F6;
      border-bottom: 1px solid #E4E6EC;
      font-size: 12px;
      font-weight: 700;
      color: #14141F;
    }
    .raw-date {
      font-weight: 500;
      color: #6B7280;
      font-size: 11px;
      margin-left: 4px;
    }
    .day-total {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    tr + tr td {
      border-top: 1px solid #F1F2F6;
    }
    td {
      padding: 8px 14px;
      font-size: 12px;
      vertical-align: middle;
    }
    .col-cat {
      width: 34%;
      font-weight: 600;
    }
    .dot {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      margin-right: 7px;
      vertical-align: middle;
    }
    .rare-pill {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 6px;
      font-size: 9px;
      border-radius: 999px;
      background: #EDE9FE;
      color: #6D28D9;
      font-weight: 700;
      text-transform: uppercase;
    }
    .col-note {
      width: 44%;
      color: #4B5563;
    }
    .muted { color: #9CA3AF; }
    .col-amt {
      width: 22%;
      text-align: right;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 600;
      color: #14141F;
    }
    .footer-total {
      margin-top: 18px;
      padding: 12px 16px;
      border-radius: 12px;
      background: #14141F;
      color: #FFFFFF;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      font-weight: 600;
    }
    .footer-total span:last-child {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 18px;
      color: #C6FF3D;
    }
  </style>
</head>
<body>
  <header class="header">
    <div>
      <h1 class="brand">Expense<span>FLOW</span></h1>
      <div class="subtitle">Personal Expense Statement · ${escapeHtml(periodLabel)}</div>
    </div>
    <div class="meta">
      <div><strong>${escapeHtml(profile.name)}</strong></div>
      <div>${escapeHtml(profile.email)}</div>
      <div>Exported ${escapeHtml(generatedAt)}</div>
    </div>
  </header>

  <section class="kpis">
    <div class="kpi">
      <div class="kpi-label">Total Spent</div>
      <div class="kpi-val">${escapeHtml(formatINR(totalPaise))}</div>
    </div>
    ${budgetCard}
    <div class="kpi">
      <div class="kpi-label">Entries</div>
      <div class="kpi-val">${sorted.length}</div>
    </div>
  </section>

  ${dayBlocks || '<p style="color:#6B7280;font-size:13px;">No entries recorded for this period.</p>'}

  <footer class="footer-total">
    <span>Grand Total (${sorted.length} ${sorted.length === 1 ? 'entry' : 'entries'})</span>
    <span>${escapeHtml(formatINR(totalPaise))}</span>
  </footer>
</body>
</html>`;
}

export function triggerPdfPrint(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  // Disallow scripts inside the rendered statement document
  iframe.setAttribute('sandbox', 'allow-modals allow-same-origin');

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 500);
  };

  iframe.onload = () => {
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      cleanup();
    }, 80);
  };

  iframe.srcdoc = html;
  document.body.appendChild(iframe);
}

export function getPeriodLabel(
  scope: 'month' | 'custom',
  selectedMonth: string,
  customStart?: string,
  customEnd?: string
): string {
  if (scope === 'month') return formatMonthTitle(selectedMonth);
  if (customStart && customEnd) {
    const [a, b] = customStart <= customEnd ? [customStart, customEnd] : [customEnd, customStart];
    const fmt = (d: string) =>
      parseLocalDate(d).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    return `${fmt(a)} – ${fmt(b)}`;
  }
  return 'Custom Dates';
}
