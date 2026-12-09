import { describe, expect, it, vi } from 'vitest';
import { escapeMarkdownCell, exportPlanToMarkdown, triggerFileDownload } from '../lib/export';
import { runAgentTrio } from '../agents/orchestrator';
import { EVENT_PRESETS } from '../data/presets';

describe('export utilities', () => {
  it('escapes Markdown table pipes, newlines, and backticks cleanly', () => {
    expect(escapeMarkdownCell('  Stage | Main\nHall\r\n`VIP`  ')).toBe(
      'Stage \\| Main Hall \\`VIP\\`'
    );
  });

  it('preserves plain alphanumeric text unchanged in Markdown cells', () => {
    expect(escapeMarkdownCell('Main Auditorium')).toBe('Main Auditorium');
    expect(escapeMarkdownCell('')).toBe('');
  });

  it('exports a complete Markdown plan with escaped cells, budget shares, and audit trail', async () => {
    const baseInput = {
      ...EVENT_PRESETS[0].input,
      eventTitle: 'InnovateX | Live `2026`',
    };
    const result = await runAgentTrio(baseInput, { stepDelayMs: 0, bypassCache: true });

    const checklist = result.verifiedV2.checklist.map((item, idx) =>
      idx === 0 ? { ...item, completed: true } : item
    );

    const md = exportPlanToMarkdown(
      result,
      result.verifiedV2.schedule,
      result.verifiedV2.budget,
      checklist
    );

    expect(md).toContain('# InnovateX \\| Live \\`2026\\`');
    expect(md).toContain('## Schedule');
    expect(md).toContain('## Budget Split');
    expect(md).toContain(`## Checklist (1/${checklist.length} Completed)`);
    expect(md).toContain('## Devil’s Advocate Audit Trail (Caught & Fixed)');
    expect(md).toContain('- [x] **');
    expect(md).toContain('- [ ] **');
    expect(md).not.toContain('NaN%');
  });

  it('handles zero budget safely without producing NaN or Infinity shares', async () => {
    const result = await runAgentTrio(EVENT_PRESETS[0].input, {
      stepDelayMs: 0,
      bypassCache: true,
    });
    const zeroBudgetResult = {
      ...result,
      input: { ...result.input, budget: 0 },
    };

    const md = exportPlanToMarkdown(
      zeroBudgetResult,
      result.verifiedV2.schedule,
      result.verifiedV2.budget,
      result.verifiedV2.checklist
    );

    expect(md).toContain('| 0% |');
    expect(md).not.toContain('NaN');
    expect(md).not.toContain('Infinity');
  });

  it('triggers a Blob file download and revokes the object URL', () => {
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURL,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectURL,
      writable: true,
      configurable: true,
    });

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    triggerFileDownload('# Plan', 'event-plan.md', 'text/markdown;charset=utf-8');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    expect(document.querySelector('a[download="event-plan.md"]')).toBeNull();

    clickSpy.mockRestore();
  });
});
