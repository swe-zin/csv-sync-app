import { getPool } from '../db';
import { CsvRecord } from '../types';

export interface PaginatedResult {
  data: CsvRecord[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

const MAX_PAGE_SIZE = 200;

export async function listRecords(
  page = 1,
  pageSize = 20,
  search = ''
): Promise<PaginatedResult> {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(pageSize)));
  const offset = (safePage - 1) * safeSize;
  const term = (search || '').trim();

  const pool = getPool();
  let whereSql = '';
  let params: any[] = [];

  if (term.length > 0) {
    // Uses LIKE so partial / numeric / short terms always work; falls back well
    // if FULLTEXT isn't available. Search across id, name, email, body.
    whereSql = `WHERE id LIKE ? OR name LIKE ? OR email LIKE ? OR body LIKE ?`;
    const wildcard = `%${term}%`;
    params = [wildcard, wildcard, wildcard, wildcard];
  }

  const [countRows] = await pool.query<any[]>(
    `SELECT COUNT(*) AS c FROM records ${whereSql}`,
    params
  );
  const total = Number(countRows[0]?.c || 0);

  const [rows] = await pool.query<any[]>(
    `SELECT id, postId, name, email, body
       FROM records
       ${whereSql}
       ORDER BY id ASC
       LIMIT ? OFFSET ?`,
    [...params, safeSize, offset]
  );

  return {
    data: rows as CsvRecord[],
    page: safePage,
    pageSize: safeSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / safeSize)),
  };
}

export async function getRecord(id: number): Promise<CsvRecord | null> {
  const [rows] = await getPool().query<any[]>(
    `SELECT id, postId, name, email, body FROM records WHERE id = ? LIMIT 1`,
    [id]
  );
  return (rows[0] as CsvRecord) || null;
}

export async function getRecordsByIds(ids: number[]): Promise<Map<number, CsvRecord>> {
  if (ids.length === 0) return new Map();
  const [rows] = await getPool().query<any[]>(
    `SELECT id, postId, name, email, body FROM records WHERE id IN (?)`,
    [ids]
  );
  const map = new Map<number, CsvRecord>();
  for (const r of rows as CsvRecord[]) map.set(r.id, r);
  return map;
}

export async function insertRecords(records: CsvRecord[]): Promise<number> {
  if (records.length === 0) return 0;
  const values = records.map((r) => [r.id, r.postId, r.name, r.email, r.body]);
  const [result] = await getPool().query<any>(
    `INSERT INTO records (id, postId, name, email, body) VALUES ?`,
    [values]
  );
  return result.affectedRows || 0;
}

export async function upsertRecord(record: CsvRecord): Promise<void> {
  await getPool().query(
    `INSERT INTO records (id, postId, name, email, body)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       postId = VALUES(postId),
       name   = VALUES(name),
       email  = VALUES(email),
       body   = VALUES(body)`,
    [record.id, record.postId, record.name, record.email, record.body]
  );
}

export async function clearAll(): Promise<void> {
  const pool = getPool();
  await pool.query('DELETE FROM conflicts');
  await pool.query('DELETE FROM records');
}
