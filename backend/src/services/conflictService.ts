import { v4 as uuid } from 'uuid';
import { getPool } from '../db';
import { ConflictRow, CsvRecord, ResolutionChoice } from '../types';
import { upsertRecord } from './recordService';

export async function createConflict(
  recordId: number,
  oldData: CsvRecord,
  newData: CsvRecord,
  ownerName: string | null
): Promise<ConflictRow> {
  const id = uuid();
  await getPool().query(
    `INSERT INTO conflicts (id, recordId, oldData, newData, ownerName, resolved)
     VALUES (?, ?, ?, ?, ?, 0)`,
    [id, recordId, JSON.stringify(oldData), JSON.stringify(newData), ownerName]
  );
  return {
    id,
    recordId,
    oldData,
    newData,
    ownerName,
    createdAt: new Date().toISOString(),
    resolved: 0,
    resolvedAs: null,
    resolvedBy: null,
  };
}

function rowToConflict(r: any): ConflictRow {
  const parse = (v: any) => (typeof v === 'string' ? JSON.parse(v) : v);
  return {
    id: r.id,
    recordId: r.recordId,
    oldData: parse(r.oldData),
    newData: parse(r.newData),
    ownerName: r.ownerName ?? null,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    resolved: r.resolved,
    resolvedAs: r.resolvedAs,
    resolvedBy: r.resolvedBy,
  };
}

/**
 * List unresolved conflicts.
 * - If `owner` is provided, returns conflicts owned by that user (plus
 *   orphan conflicts that have no owner, so they can still be cleaned up).
 * - If `owner` is omitted, returns every open conflict.
 */
export async function listOpenConflicts(owner?: string): Promise<ConflictRow[]> {
  const pool = getPool();
  if (owner && owner.length > 0) {
    const [rows] = await pool.query<any[]>(
      `SELECT id, recordId, oldData, newData, ownerName, resolved, resolvedBy, resolvedAs, createdAt
         FROM conflicts
        WHERE resolved = 0 AND (ownerName = ? OR ownerName IS NULL)
        ORDER BY createdAt ASC`,
      [owner]
    );
    return rows.map(rowToConflict);
  }
  const [rows] = await pool.query<any[]>(
    `SELECT id, recordId, oldData, newData, ownerName, resolved, resolvedBy, resolvedAs, createdAt
       FROM conflicts WHERE resolved = 0 ORDER BY createdAt ASC`
  );
  return rows.map(rowToConflict);
}

export async function getConflict(id: string): Promise<ConflictRow | null> {
  const [rows] = await getPool().query<any[]>(
    `SELECT id, recordId, oldData, newData, ownerName, resolved, resolvedBy, resolvedAs, createdAt
       FROM conflicts WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows[0] ? rowToConflict(rows[0]) : null;
}

/**
 * Resolve a conflict by choosing which version of the data to keep.
 *  - 'old' : keep existing record, ignore new
 *  - 'new' : overwrite existing record with new
 *
 * Per-field merge is intentionally not supported — the spec only requires
 * "choose which version to keep". See README › Design decisions.
 */
export async function resolveConflict(
  conflictId: string,
  choice: ResolutionChoice,
  resolvedBy: string
): Promise<{ conflict: ConflictRow; finalRecord: CsvRecord }> {
  const conflict = await getConflict(conflictId);
  if (!conflict) throw new Error('Conflict not found');
  if (conflict.resolved === 1) throw new Error('Conflict already resolved');

  let finalRecord: CsvRecord;
  if (choice === 'old') {
    finalRecord = conflict.oldData;
  } else if (choice === 'new') {
    finalRecord = conflict.newData;
  } else {
    throw new Error(`Unknown resolution choice: ${choice}`);
  }

  await upsertRecord(finalRecord);
  await getPool().query(
    `UPDATE conflicts SET resolved = 1, resolvedBy = ?, resolvedAs = ? WHERE id = ?`,
    [resolvedBy || 'anonymous', choice, conflictId]
  );

  const updated = (await getConflict(conflictId))!;
  return { conflict: updated, finalRecord };
}

export interface BulkResolveResult {
  resolved: { conflict: ConflictRow; finalRecord: CsvRecord }[];
  failed: { id: string; reason: string }[];
}

/**
 * Bulk resolve many conflicts with the same choice ('old' or 'new').
 * Iterates the existing per-conflict resolver so all the validation is
 * reused. 'merge' is intentionally not supported — per-field merge requires
 * individual user input and cannot be sensibly applied in bulk.
 */
export async function resolveConflictsBulk(
  ids: string[],
  choice: 'old' | 'new',
  resolvedBy: string
): Promise<BulkResolveResult> {
  if (choice !== 'old' && choice !== 'new') {
    throw new Error("Bulk resolve only accepts choice 'old' or 'new'");
  }
  const out: BulkResolveResult = { resolved: [], failed: [] };
  for (const id of ids) {
    try {
      const r = await resolveConflict(id, choice, resolvedBy);
      out.resolved.push(r);
    } catch (err: any) {
      out.failed.push({ id, reason: err?.message || 'Unknown error' });
    }
  }
  return out;
}
