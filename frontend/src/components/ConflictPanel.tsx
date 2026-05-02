import React, { useState } from 'react';
import type { Conflict, ResolutionChoice } from '../types';
import { DiffView } from './DiffView';
import { resolveConflict, resolveConflictsBulk } from '../api';

interface Props {
  conflicts: Conflict[];
  user: string;
  onResolved?: (id: string) => void;
  /** Called once after a successful bulk operation (rather than once per id). */
  onBulkResolved?: (ids: string[]) => void;
  /** Injectable for tests; window.confirm by default. */
  confirmFn?: (msg: string) => boolean;
}

export const ConflictPanel: React.FC<Props> = ({
  conflicts,
  user,
  onResolved,
  onBulkResolved,
  confirmFn,
}) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask =
    confirmFn ??
    ((m: string) =>
      typeof window !== 'undefined' && typeof window.confirm === 'function'
        ? window.confirm(m)
        : true);

  async function handleResolve(c: Conflict, choice: ResolutionChoice) {
    setError(null);
    setBusyId(c.id);
    try {
      await resolveConflict(c.id, choice, user);
      onResolved?.(c.id);
      setOpenId(null);
    } catch (err: any) {
      setError(err?.response?.data?.error || err.message || 'Failed to resolve');
    } finally {
      setBusyId(null);
    }
  }

  async function handleBulk(choice: ResolutionChoice) {
    if (conflicts.length === 0) return;
    const verb = choice === 'old' ? 'KEEP existing' : 'USE incoming';
    if (
      !ask(
        `This will ${verb} for ALL ${conflicts.length} pending conflict${
          conflicts.length === 1 ? '' : 's'
        }. This cannot be undone. Continue?`
      )
    ) {
      return;
    }
    setError(null);
    setBulkBusy(true);
    try {
      const ids = conflicts.map((c) => c.id);
      const r = await resolveConflictsBulk(ids, choice, user);
      onBulkResolved?.(ids);
      if (r.failed.length > 0) {
        setError(
          `Resolved ${r.resolved}, but ${r.failed.length} failed: ${r.failed
            .slice(0, 3)
            .map((f) => f.reason)
            .join('; ')}`
        );
      }
    } catch (err: any) {
      setError(err?.response?.data?.error || err.message || 'Bulk resolve failed');
    } finally {
      setBulkBusy(false);
    }
  }

  if (conflicts.length === 0) {
    return <div className="muted">No pending conflicts.</div>;
  }

  return (
    <div className="conflicts">
      {conflicts.length >= 2 && (
        <div className="bulk-bar" data-testid="bulk-bar">
          <span className="bulk-label">
            Apply to all <strong>{conflicts.length}</strong> conflicts:
          </span>
          <button
            onClick={() => handleBulk('old')}
            disabled={bulkBusy}
            data-testid="bulk-keep-all"
          >
            Keep all existing
          </button>
          <button
            onClick={() => handleBulk('new')}
            disabled={bulkBusy}
            data-testid="bulk-use-all"
          >
            Use all incoming
          </button>
        </div>
      )}

      {conflicts.map((c) => {
        const open = openId === c.id;
        const disabled = busyId === c.id || bulkBusy;
        return (
          <div key={c.id} className="conflict card" data-testid={`conflict-${c.recordId}`}>
            <div className="conflict-header">
              <div>
                <strong>Conflict on record #{c.recordId}</strong>
                <div className="muted small">
                  Detected at {new Date(c.createdAt).toLocaleTimeString()}
                </div>
              </div>
              <div className="actions">
                <button onClick={() => setOpenId(open ? null : c.id)} disabled={disabled}>
                  {open ? 'Hide diff' : 'View diff'}
                </button>
                <button onClick={() => handleResolve(c, 'old')} disabled={disabled}>
                  Keep existing
                </button>
                <button onClick={() => handleResolve(c, 'new')} disabled={disabled}>
                  Use incoming
                </button>
              </div>
            </div>

            {open && <DiffView oldData={c.oldData} newData={c.newData} />}
          </div>
        );
      })}

      {error && <div className="error" role="alert">{error}</div>}
    </div>
  );
};
