import { parse } from 'csv-parse/sync';
import { CsvRecord } from '../types';

export interface ParsedCsv {
  records: CsvRecord[];
  errors: { row: number; reason: string }[];
}

const REQUIRED_COLUMNS = ['postId', 'id', 'name', 'email', 'body'] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Parse a CSV buffer or string and validate each row.
 * - Validates required columns
 * - Coerces id and postId to integers
 * - Checks email format
 * - Skips rows missing required fields, reporting them as errors
 * - Deduplicates by id within the same upload (last value wins)
 */
export function parseCsv(input: Buffer | string): ParsedCsv {
  if (!input || (Buffer.isBuffer(input) && input.length === 0)) {
    throw new Error('Empty CSV input');
  }

  // Always work with a string and explicitly strip a leading UTF-8 BOM —
  // Excel and many editors prepend one when saving as CSV, which would
  // otherwise turn the first header into "\uFEFFpostId".
  let raw = typeof input === 'string' ? input : input.toString('utf8');
  if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);

  let rows: Record<string, string>[];

  try {
    rows = parse(raw, {
      columns: (header: string[]) =>
        header.map((h) => (h ?? '').replace(/^\uFEFF/, '').trim()),
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_quotes: true,
      relax_column_count: true,
    });
  } catch (err: any) {
    throw new Error(`CSV parse error: ${err.message}`);
  }

  if (rows.length === 0) {
    return { records: [], errors: [{ row: 0, reason: 'No data rows found' }] };
  }

  const headers = Object.keys(rows[0]);
  const missing = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
  if (missing.length > 0) {
    throw new Error(
      `Missing required columns: ${missing.join(', ')}. ` +
        `Found columns: ${headers.length ? headers.join(', ') : '(none)'}. ` +
        `Expected: ${REQUIRED_COLUMNS.join(', ')}.`
    );
  }

  const errors: { row: number; reason: string }[] = [];
  const byId = new Map<number, CsvRecord>();

  rows.forEach((r, idx) => {
    const rowNum = idx + 2; // +2 to account for header line and 1-based numbering
    const idRaw = (r.id ?? '').toString().trim();
    const postIdRaw = (r.postId ?? '').toString().trim();
    const name = (r.name ?? '').toString().trim();
    const email = (r.email ?? '').toString().trim();
    const body = (r.body ?? '').toString();

    if (!idRaw || !postIdRaw || !name || !email || body.length === 0) {
      errors.push({ row: rowNum, reason: 'Missing required field' });
      return;
    }

    const id = Number(idRaw);
    const postId = Number(postIdRaw);
    if (!Number.isInteger(id) || id <= 0) {
      errors.push({ row: rowNum, reason: `Invalid id: ${idRaw}` });
      return;
    }
    if (!Number.isInteger(postId) || postId <= 0) {
      errors.push({ row: rowNum, reason: `Invalid postId: ${postIdRaw}` });
      return;
    }
    if (!EMAIL_RE.test(email)) {
      errors.push({ row: rowNum, reason: `Invalid email: ${email}` });
      return;
    }
    if (name.length > 500 || email.length > 255) {
      errors.push({ row: rowNum, reason: 'Name/email exceeds maximum length' });
      return;
    }

    byId.set(id, { id, postId, name, email, body });
  });

  return { records: Array.from(byId.values()), errors };
}

/** True when two records have the same business content (ignoring id). */
export function recordsEqual(a: CsvRecord, b: CsvRecord): boolean {
  return (
    a.id === b.id &&
    a.postId === b.postId &&
    a.name === b.name &&
    a.email === b.email &&
    a.body === b.body
  );
}
