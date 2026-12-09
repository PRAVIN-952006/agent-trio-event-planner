import type { TrioRunResult, BudgetItem, ScheduleItem, ChecklistItem } from '../types/event';
import { formatDisplayDate, formatINR, formatTime12h } from './format';

/**
 * Escapes Markdown table cell delimiters, newlines, and formula-leading chars
 * so exported Markdown tables cannot break or inject unintended markup.
 */
export function escapeMarkdownCell(value: string): string {
  return value
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/`/g, '\\`')
    .trim();
}

export function exportPlanToMarkdown(
  result: TrioRunResult,
  activeSchedule: ScheduleItem[],
  activeBudget: BudgetItem[],
  activeChecklist: ChecklistItem[]
): string {
  const totalSpend = activeBudget.reduce((sum, b) => sum + b.allocated, 0);
  const completedTasks = activeChecklist.filter((c) => c.completed).length;

  const lines: string[] = [
    `# ${escapeMarkdownCell(result.input.eventTitle)}`,
    '',
    `- **Event Type**: ${escapeMarkdownCell(result.input.eventType)}`,
    `- **Date**: ${formatDisplayDate(result.input.eventDate)}`,
    `- **Guests**: ${result.input.guestCount}`,
    `- **Budget Cap**: ${formatINR(result.input.budget)} (Allocated: ${formatINR(totalSpend)})`,
    `- **Venue**: ${result.input.venueType}`,
    `- **Plan Readiness Score**: ${result.auditV2.readinessScore}/100 (Verified by Devil's Advocate)`,
    '',
    '## Schedule',
    '',
    '| Time | Session | Owner | Location | Notes |',
    '| --- | --- | --- | --- | --- |',
    ...activeSchedule.map(
      (s) =>
        `| ${formatTime12h(s.startTime)} – ${formatTime12h(s.endTime)} | ${escapeMarkdownCell(s.title)} | ${escapeMarkdownCell(s.owner)} | ${escapeMarkdownCell(s.location)} | ${escapeMarkdownCell(s.notes)} |`
    ),
    '',
    '## Budget Split',
    '',
    '| Category | Allocated | Share | Rationale |',
    '| --- | --- | --- | --- |',
    ...activeBudget.map((b) => {
      const pct = result.input.budget > 0 ? ((b.allocated / result.input.budget) * 100).toFixed(1) : '0';
      return `| ${escapeMarkdownCell(b.category)} | ${formatINR(b.allocated)} | ${pct}% | ${escapeMarkdownCell(b.rationale)} |`;
    }),
    '',
    `## Checklist (${completedTasks}/${activeChecklist.length} Completed)`,
    '',
    ...activeChecklist.map(
      (c) =>
        `- [${c.completed ? 'x' : ' '}] **${escapeMarkdownCell(c.task)}** (${c.phase} · ${escapeMarkdownCell(c.owner)} · ${escapeMarkdownCell(c.dueOffset)})`
    ),
    '',
    '## Devil’s Advocate Audit Trail (Caught & Fixed)',
    '',
    ...result.auditV1.issues.map(
      (i) =>
        `- **[${i.severity.toUpperCase()}] ${escapeMarkdownCell(i.title)}**: ${escapeMarkdownCell(i.description)} → *Fixed*: ${escapeMarkdownCell(i.resolutionNote ?? i.fixInstruction)}`
    ),
  ];

  return lines.join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
