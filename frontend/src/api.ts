import axios, { AxiosProgressEvent } from 'axios';
import type { Conflict, CsvRecord, PaginatedRecords, ResolutionChoice } from './types';

const API_URL =
  (import.meta as any).env?.VITE_API_URL || 'http://localhost:4000';

export const api = axios.create({ baseURL: API_URL });

export interface UploadResponse {
  totalRows: number;
  validRows: number;
  invalidRows: { row: number; reason: string }[];
  inserted: number;
  unchanged: number;
  conflicts: number;
  conflictsList: Conflict[];
}

export async function uploadCsv(
  file: File,
  uploader: string,
  onProgress?: (pct: number) => void
): Promise<UploadResponse> {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('uploader', uploader);

  const { data } = await api.post<UploadResponse>('/api/upload', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (evt: AxiosProgressEvent) => {
      if (evt.total && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    },
  });
  return data;
}

export async function fetchRecords(
  page: number,
  pageSize: number,
  search: string
): Promise<PaginatedRecords> {
  const { data } = await api.get<PaginatedRecords>('/api/records', {
    params: { page, pageSize, search },
  });
  return data;
}

export async function fetchConflicts(owner?: string): Promise<Conflict[]> {
  const { data } = await api.get<{ data: Conflict[] }>('/api/conflicts', {
    params: owner ? { owner } : undefined,
  });
  return data.data;
}

export async function resolveConflict(
  id: string,
  choice: ResolutionChoice,
  resolvedBy: string
): Promise<{ conflict: Conflict; finalRecord: CsvRecord }> {
  const { data } = await api.post(`/api/conflicts/${id}/resolve`, {
    choice,
    resolvedBy,
  });
  return data;
}

export interface BulkResolveResponse {
  resolved: number;
  failed: { id: string; reason: string }[];
}

export async function resolveConflictsBulk(
  ids: string[],
  choice: 'old' | 'new',
  resolvedBy: string
): Promise<BulkResolveResponse> {
  const { data } = await api.post<BulkResolveResponse>('/api/conflicts/resolve-bulk', {
    ids,
    choice,
    resolvedBy,
  });
  return data;
}

export async function clearAll(): Promise<void> {
  await api.delete('/api/records');
}

export const apiBase = API_URL;
