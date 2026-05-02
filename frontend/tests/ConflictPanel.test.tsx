import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConflictPanel } from '../src/components/ConflictPanel';
import type { Conflict } from '../src/types';

vi.mock('../src/api', () => ({
  resolveConflict: vi.fn(),
  resolveConflictsBulk: vi.fn(),
}));
import { resolveConflict, resolveConflictsBulk } from '../src/api';

function makeConflict(recordId: number): Conflict {
  return {
    id: `c-${recordId}`,
    recordId,
    oldData: { id: recordId, postId: 1, name: 'Old', email: 'o@x.com', body: 'old' },
    newData: { id: recordId, postId: 1, name: 'New', email: 'o@x.com', body: 'new' },
    createdAt: new Date().toISOString(),
    resolved: 0,
    ownerName: 'tester',
  };
}

beforeEach(() => {
  (resolveConflict as any).mockReset();
  (resolveConflictsBulk as any).mockReset();
});

describe('<ConflictPanel/>', () => {
  it('renders the empty state when there are no conflicts', () => {
    render(<ConflictPanel conflicts={[]} user="tester" />);
    expect(screen.getByText(/no pending conflicts/i)).toBeInTheDocument();
    expect(screen.queryByTestId('bulk-bar')).not.toBeInTheDocument();
  });

  it('hides the bulk bar when only one conflict is pending', () => {
    render(<ConflictPanel conflicts={[makeConflict(1)]} user="tester" />);
    expect(screen.queryByTestId('bulk-bar')).not.toBeInTheDocument();
  });

  it('shows the bulk bar with both buttons when there are >= 2 conflicts', () => {
    render(<ConflictPanel conflicts={[makeConflict(1), makeConflict(2)]} user="tester" />);
    expect(screen.getByTestId('bulk-bar')).toBeInTheDocument();
    expect(screen.getByTestId('bulk-keep-all')).toBeInTheDocument();
    expect(screen.getByTestId('bulk-use-all')).toBeInTheDocument();
  });

  it('does not call bulk endpoint when user cancels confirm', async () => {
    render(
      <ConflictPanel
        conflicts={[makeConflict(1), makeConflict(2)]}
        user="tester"
        confirmFn={() => false}
      />
    );
    await userEvent.click(screen.getByTestId('bulk-use-all'));
    expect(resolveConflictsBulk).not.toHaveBeenCalled();
  });

  it('calls bulk endpoint with the right payload', async () => {
    (resolveConflictsBulk as any).mockResolvedValue({ resolved: 2, failed: [] });
    const onBulk = vi.fn();
    render(
      <ConflictPanel
        conflicts={[makeConflict(1), makeConflict(2)]}
        user="tester"
        onBulkResolved={onBulk}
        confirmFn={() => true}
      />
    );
    await userEvent.click(screen.getByTestId('bulk-keep-all'));
    await waitFor(() =>
      expect(resolveConflictsBulk).toHaveBeenCalledWith(['c-1', 'c-2'], 'old', 'tester')
    );
    expect(onBulk).toHaveBeenCalledWith(['c-1', 'c-2']);
  });

  it('surfaces partial-failure information from the bulk endpoint', async () => {
    (resolveConflictsBulk as any).mockResolvedValue({
      resolved: 1,
      failed: [{ id: 'c-2', reason: 'Conflict not found' }],
    });
    render(
      <ConflictPanel
        conflicts={[makeConflict(1), makeConflict(2)]}
        user="tester"
        confirmFn={() => true}
      />
    );
    await userEvent.click(screen.getByTestId('bulk-use-all'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/1 failed/i);
    expect(alert.textContent).toMatch(/Conflict not found/i);
  });

  it('still resolves a single conflict via per-row buttons', async () => {
    (resolveConflict as any).mockResolvedValue({});
    const onResolved = vi.fn();
    render(
      <ConflictPanel
        conflicts={[makeConflict(1)]}
        user="tester"
        onResolved={onResolved}
      />
    );
    await userEvent.click(screen.getByText('Use incoming'));
    await waitFor(() => expect(resolveConflict).toHaveBeenCalledWith('c-1', 'new', 'tester'));
    await waitFor(() => expect(onResolved).toHaveBeenCalledWith('c-1'));
  });
});
