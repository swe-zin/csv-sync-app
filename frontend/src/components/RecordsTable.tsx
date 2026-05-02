import React from 'react';
import type { CsvRecord } from '../types';
import { Highlight } from './Highlight';

interface Props {
  records: CsvRecord[];
  loading: boolean;
  /** Current search term — matched substrings are highlighted in cells. */
  search?: string;
}

export const RecordsTable: React.FC<Props> = ({ records, loading, search = '' }) => {
  if (loading) return <div className="muted">Loading records…</div>;
  if (records.length === 0) {
    return <div className="muted">No records found.</div>;
  }

  return (
    <div className="table-wrap">
      <table className="records">
        <thead>
          <tr>
            <th style={{ width: 60 }}>ID</th>
            <th style={{ width: 60 }}>Post</th>
            <th style={{ width: 180 }}>Name</th>
            <th style={{ width: 200 }}>Email</th>
            <th>Body</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.id}>
              <td><Highlight text={r.id} term={search} /></td>
              <td>{r.postId}</td>
              <td><Highlight text={r.name} term={search} /></td>
              <td><Highlight text={r.email} term={search} /></td>
              <td className="body-cell"><Highlight text={r.body} term={search} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
