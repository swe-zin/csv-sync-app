export interface CsvRecord {
  id: number;
  postId: number;
  name: string;
  email: string;
  body: string;
}

export interface ConflictRow {
  id: string;
  recordId: number;
  oldData: CsvRecord;
  newData: CsvRecord;
  createdAt: string;
  resolved: 0 | 1;
  resolvedBy?: string | null;
  resolvedAs?: 'old' | 'new' | null;
  /** The user who uploaded the conflicting CSV; only they see the picker. */
  ownerName?: string | null;
}

export interface ParseSummary {
  totalRows: number;
  validRows: number;
  invalidRows: { row: number; reason: string }[];
  inserted: CsvRecord[];
  unchanged: number;
  conflicts: ConflictRow[];
}

export type ResolutionChoice = 'old' | 'new';
