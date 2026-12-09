import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('App UI Integration & WCAG 2.1 AA Accessibility', () => {
  it('renders semantic landmarks, skip link, clean hero pills (no backticks), and completes initial 3-agent run', async () => {
    render(<App />);

    expect(screen.getByText('Skip to main content')).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    // Verify hero badge has no raw markdown backticks
    expect(screen.getByText('Google Gemini API (@google/genai)')).toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.getByText(/3\. Verified Event Plan/i)).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    expect(screen.getByRole('tab', { name: /Schedule/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Budget Split/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Checklist/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Caught & Fixed Diff/i })).toBeInTheDocument();
  });

  it('supports WAI-ARIA ArrowRight/ArrowLeft keyboard navigation across workspace tabs', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('tab', { name: /Schedule/i })).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    const scheduleTab = screen.getByRole('tab', { name: /Schedule/i });
    scheduleTab.focus();
    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: /Budget Split/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /Caught & Fixed Diff/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: /Schedule/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('triggers live Devil’s Advocate alert when budget slider exceeds cap and rebalances on click', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('tab', { name: /Budget Split/i })).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    await user.click(screen.getByRole('tab', { name: /Budget Split/i }));

    const sliders = screen.getAllByRole('slider');
    fireEvent.change(sliders[0], { target: { value: '55000' } });

    expect(
      await screen.findByText(/Devil’s Advocate Live Warning/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Auto-Rebalance to Cap/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Devil’s Advocate Live Warning/i)).not.toBeInTheDocument();
    });
  });

  it('validates custom form errors with aria-invalid and aria-describedby', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: /Run Agent Trio/i })).toBeEnabled();
      },
      { timeout: 5000 }
    );

    const budgetInput = screen.getByLabelText(/Total Budget/i);
    await user.clear(budgetInput);
    await user.type(budgetInput, '200');
    await user.click(screen.getByRole('button', { name: /Run Agent Trio/i }));

    expect(budgetInput).toHaveAttribute('aria-invalid', 'true');
    expect(budgetInput).toHaveAttribute('aria-describedby', 'budget-error');
    expect(screen.getByText(/Minimum budget is ₹1,000/i)).toBeInTheDocument();
  });

  it('sanitizes custom checklist tasks and toggles completion state', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('tab', { name: /Checklist/i })).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    await user.click(screen.getByRole('tab', { name: /Checklist/i }));

    const taskInput = screen.getByLabelText(/Add custom checklist task/i);
    await user.type(taskInput, '<b>Arrange backup HDMI cables</b>');
    await user.click(screen.getByRole('button', { name: /Add Task/i }));

    const checkbox = screen.getByLabelText('Arrange backup HDMI cables');
    expect(checkbox).not.toBeChecked();
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
  });

  it('opens and closes Agent Prompts & Gemini API modals cleanly with Escape and validates key errors', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Prompts modal (lazy-loaded chunk)
    await user.click(screen.getByRole('button', { name: /Agent Prompts/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Structured Multi-Agent System Prompts/i)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // API Key modal (lazy-loaded chunk)
    await user.click(screen.getByRole('button', { name: /Connect Gemini Key/i }));
    const keyInput = await screen.findByLabelText(/Google Gemini API Key \(gemini-2\.5-flash\)/i);
    await user.type(keyInput, 'bad');
    await user.click(screen.getByRole('button', { name: /Save Key/i }));
    expect(keyInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(/API key looks invalid/i);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('exposes WCAG slider ARIA attributes and triggers live clash warning when schedule times overlap', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('tab', { name: /Budget Split/i })).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    // Check budget slider ARIA attributes
    await user.click(screen.getByRole('tab', { name: /Budget Split/i }));
    const sliders = screen.getAllByRole('slider');
    expect(sliders[0]).toHaveAttribute('aria-valuemin', '0');
    expect(sliders[0]).toHaveAttribute('aria-valuemax');
    expect(sliders[0]).toHaveAttribute('aria-valuenow');
    expect(sliders[0].getAttribute('aria-valuetext')).toMatch(/% of budget/);

    // Switch back to Schedule and introduce a live time overlap
    await user.click(screen.getByRole('tab', { name: /Schedule/i }));
    const startInputs = screen.getAllByLabelText(/Start time for/i);
    fireEvent.change(startInputs[1], { target: { value: '08:20' } });

    expect(
      await screen.findByText(/Devil’s Advocate Live Warning/i)
    ).toBeInTheDocument();

    // Restore Verified v2 clears the live clash warning
    await user.click(screen.getByRole('button', { name: /Restore Verified v2/i }));
    await waitFor(() => {
      expect(screen.queryByText(/Devil’s Advocate Live Warning/i)).not.toBeInTheDocument();
    });
  });
});
