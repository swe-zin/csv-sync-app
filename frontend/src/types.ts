export interface CsvRecord {
  id: number;
  postId: number;
  name: string;
  email: string;
  body: string;
}

export interface Conflict {
  id: string;
  recordId: number;
  oldData: CsvRecord;
  newData: CsvRecord;
  createdAt: string;
  resolved: 0 | 1;
  resolvedAs?: 'old' | 'new' | null;
  resolvedBy?: string | null;
  ownerName?: string | null;
}

export interface PaginatedRecords {
  data: CsvRecord[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export type ResolutionChoice = 'old' | 'new';
