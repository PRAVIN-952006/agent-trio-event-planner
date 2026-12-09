import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('App UI Integration & Accessibility', () => {
  it('renders semantic landmarks, skip link, and completes initial 3-agent run', async () => {
    render(<App />);

    // Accessibility landmarks & skip link
    expect(screen.getByText('Skip to main content')).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    // Wait for initial auto-run of flagship preset to complete
    await waitFor(
      () => {
        expect(screen.getByText(/3\. Verified Event Plan/i)).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    // Check tabs exist and are accessible
    expect(screen.getByRole('tab', { name: /Schedule/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Budget Split/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Checklist/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Caught & Fixed Diff/i })).toBeInTheDocument();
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

    // Drag first slider up to exceed the ₹1,50,000 cap
    const sliders = screen.getAllByRole('slider');
    fireEvent.change(sliders[0], { target: { value: '55000' } });

    expect(
      await screen.findByText(/Devil’s Advocate Live Warning/i)
    ).toBeInTheDocument();

    // Click Auto-Rebalance to Cap
    await user.click(screen.getByRole('button', { name: /Auto-Rebalance to Cap/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Devil’s Advocate Live Warning/i)).not.toBeInTheDocument();
    });
  });

  it('opens the Caught & Fixed Diff tab and displays resolved v1 -> v2 defects', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('tab', { name: /Caught & Fixed Diff/i })).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    await user.click(screen.getByRole('tab', { name: /Caught & Fixed Diff/i }));

    expect(
      screen.getByText(/Devil’s Advocate Revision Tickets — Caught in v1 & Verified Fixed in v2/i)
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Fixed in v2/i).length).toBeGreaterThanOrEqual(2);
  });
});
