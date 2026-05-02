import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Uploader } from './components/Uploader';
import { SearchBar } from './components/SearchBar';
import { Pagination } from './components/Pagination';
import { RecordsTable } from './components/RecordsTable';
import { ConflictPanel } from './components/ConflictPanel';
import { clearAll, fetchConflicts, fetchRecords } from './api';
import { getSocket, SocketEvents } from './socket';
import { getOrCreateSessionId } from './identity';
import type { Conflict, PaginatedRecords } from './types';

const SESSION_HINT =
  'Browser-scoped session id. Identifies this window for realtime ' +
  'collaboration and conflict ownership. No authentication is required ' +
  'for this demo — see README › Design decisions.';

const App: React.FC = () => {
  const [user] = useState<string>(getOrCreateSessionId);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [data, setData] = useState<PaginatedRecords | null>(null);
  const [loading, setLoading] = useState(false);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const reloadRef = useRef<() => void>(() => {});

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchRecords(page, pageSize, search);
      setData(res);
      // If current page is now out of range (e.g. records were deleted), step back.
      if (res.totalPages > 0 && page > res.totalPages) {
        setPage(res.totalPages);
      }
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search]);
  reloadRef.current = loadRecords;

  const loadConflicts = useCallback(async () => {
    try {
      // Only ask the server for conflicts that belong to this browser's user
      // (plus orphan ones with no owner). Other users' conflicts stay private
      // to them — they're the only ones who get to choose old/new/merge.
      const list = await fetchConflicts(user);
      setConflicts(list);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => { loadRecords(); }, [loadRecords]);
  useEffect(() => { loadConflicts(); }, [loadConflicts]);

  // Socket subscription for real-time updates.
  useEffect(() => {
    const socket = getSocket();

    const onRecordsChanged = (payload?: {
      reason?: string;
      count?: number;
      uploader?: string;
    }) => {
      reloadRef.current();
      // Quiet awareness toast for actions taken by *other* users.
      if (
        payload?.uploader &&
        payload.uploader !== user &&
        typeof payload.count === 'number' &&
        payload.count > 0
      ) {
        if (payload.reason === 'inserted') {
          setToast(
            `${payload.uploader} added ${payload.count} new record${payload.count === 1 ? '' : 's'}`
          );
        } else if (payload.reason === 'bulk-resolved') {
          setToast(
            `${payload.uploader} resolved ${payload.count} conflict${payload.count === 1 ? '' : 's'} in bulk`
          );
        }
      }
    };
    const onConflictNew = (payload: { conflict: Conflict; uploader: string }) => {
      const isMine =
        !payload.conflict.ownerName || payload.conflict.ownerName === user;
      if (isMine) {
        // Show the picker to the uploader (and to anyone if it's an orphan).
        setConflicts((prev) =>
          prev.some((c) => c.id === payload.conflict.id) ? prev : [...prev, payload.conflict]
        );
        setToast(`New conflict on record #${payload.conflict.recordId}`);
      } else {
        // Other users get a heads-up only — no picker.
        setToast(
          `${payload.uploader} is resolving a conflict on record #${payload.conflict.recordId}`
        );
      }
    };
    const onConflictResolved = (payload: { conflict: Conflict }) => {
      setConflicts((prev) => prev.filter((c) => c.id !== payload.conflict.id));
      setToast(
        `Conflict on #${payload.conflict.recordId} resolved (${payload.conflict.resolvedAs}) by ${payload.conflict.resolvedBy}`
      );
    };
    const onConflictBulkResolved = (payload: {
      resolvedIds: string[];
      choice: 'old' | 'new';
      resolvedBy: string;
    }) => {
      setConflicts((prev) => prev.filter((c) => !payload.resolvedIds.includes(c.id)));
    };

    socket.on(SocketEvents.RecordsChanged, onRecordsChanged);
    socket.on(SocketEvents.ConflictNew, onConflictNew);
    socket.on(SocketEvents.ConflictResolved, onConflictResolved);
    socket.on(SocketEvents.ConflictBulkResolved, onConflictBulkResolved);

    return () => {
      socket.off(SocketEvents.RecordsChanged, onRecordsChanged);
      socket.off(SocketEvents.ConflictNew, onConflictNew);
      socket.off(SocketEvents.ConflictResolved, onConflictResolved);
      socket.off(SocketEvents.ConflictBulkResolved, onConflictBulkResolved);
    };
  }, [user]);

  // Auto-clear toast.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const onSearchChange = useCallback((next: string) => {
    setPage(1);
    setSearch(next);
  }, []);

  const onClearAll = useCallback(async () => {
    if (!confirm('Delete ALL records and conflicts? This cannot be undone.')) return;
    await clearAll();
    setConflicts([]);
    setPage(1);
    await loadRecords();
  }, [loadRecords]);

  const summary = useMemo(() => {
    if (!data) return '';
    const start = (data.page - 1) * data.pageSize + 1;
    const end = Math.min(data.page * data.pageSize, data.total);
    return data.total === 0 ? '0 records' : `Showing ${start}-${end} of ${data.total}`;
  }, [data]);

  return (
    <div className="app">
      <header className="topbar">
        <h1>CSV Sync</h1>
        <div className="user" data-testid="session-label">
          <span className="session-prefix">Session</span>
          <span className="session-sep">·</span>
          <strong className="session-id">{user}</strong>
          <span
            className="session-hint"
            tabIndex={0}
            role="img"
            aria-label="What is this?"
            title={SESSION_HINT}
          >
            (?)
          </span>
        </div>
      </header>

      <main className="layout">
        <section className="left-col">
          <Uploader uploader={user} onUploaded={() => { loadRecords(); loadConflicts(); }} />

          <div className="card">
            <div className="card-head">
              <h3>
                Conflicts
                <span
                  className={`count-badge ${conflicts.length > 0 ? 'pending' : 'empty'}`}
                  data-testid="conflict-count-badge"
                >
                  {conflicts.length}
                </span>
              </h3>
            </div>
            <ConflictPanel
              conflicts={conflicts}
              user={user}
              onResolved={() => { loadConflicts(); loadRecords(); }}
              onBulkResolved={() => { loadConflicts(); loadRecords(); }}
            />
          </div>
        </section>

        <section className="right-col card">
          <div className="card-head row">
            <h3>Records</h3>
            <div className="row gap">
              <SearchBar value={search} onChange={onSearchChange} />
              <button className="danger" onClick={onClearAll} title="Delete all data">
                Delete all
              </button>
            </div>
          </div>

          <div className="muted small" data-testid="summary">{summary}</div>

          <RecordsTable records={data?.data ?? []} loading={loading} search={search} />

          {data && (
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              onChange={setPage}
            />
          )}
        </section>
      </main>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
};

export default App;
