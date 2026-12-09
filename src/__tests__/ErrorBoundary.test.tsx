import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from '../components/ErrorBoundary';

function FaultyChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Simulated render crash');
  }
  return <p>Healthy planner content</p>;
}

describe('ErrorBoundary', () => {
  it('renders child content normally when no error is thrown', () => {
    render(
      <ErrorBoundary>
        <FaultyChild shouldThrow={false} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Healthy planner content')).toBeInTheDocument();
  });

  it('renders an accessible fallback alert when a child throws and recovers on reset', async () => {
    const user = userEvent.setup();
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    let shouldThrow = true;
    function ToggleableFaultyChild() {
      return <FaultyChild shouldThrow={shouldThrow} />;
    }

    render(
      <ErrorBoundary>
        <ToggleableFaultyChild />
      </ErrorBoundary>
    );

    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('Simulated render crash')).toBeInTheDocument();

    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: /reload planner/i }));

    expect(screen.getByText('Healthy planner content')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it('shows a safe default message when an error with an empty message is thrown', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    function EmptyErrorChild(): never {
      throw new Error('');
    }

    render(
      <ErrorBoundary>
        <EmptyErrorChild />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('An unexpected rendering error occurred.')).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });
});
