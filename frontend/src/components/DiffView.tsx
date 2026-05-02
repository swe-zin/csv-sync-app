import React from 'react';
import type { CsvRecord } from '../types';

interface Props {
  oldData: CsvRecord;
  newData: CsvRecord;
}

const FIELDS: (keyof CsvRecord)[] = ['id', 'postId', 'name', 'email', 'body'];

/** Returns the list of fields that differ between two records. */
export function diffRecords(a: CsvRecord, b: CsvRecord): (keyof CsvRecord)[] {
  return FIELDS.filter((f) => String(a[f]) !== String(b[f]));
}

/**
 * Read-only side-by-side diff. The user picks which version to keep with
 * the "Keep existing" / "Use incoming" buttons in the surrounding
 * ConflictPanel — there is no per-field merge.
 */
export const DiffView: React.FC<Props> = ({ oldData, newData }) => {
  const diffs = diffRecords(oldData, newData);
  return (
    <table className="diff" data-testid="diff-view">
      <thead>
        <tr>
          <th>Field</th>
          <th className="col-old">Existing (Old)</th>
          <th className="col-new">Incoming (New)</th>
        </tr>
      </thead>
      <tbody>
        {FIELDS.map((f) => {
          const changed = diffs.includes(f);
          return (
            <tr key={f} className={changed ? 'changed' : ''}>
              <td className="field">{f}</td>
              <td className="col-old"><pre>{String(oldData[f])}</pre></td>
              <td className="col-new"><pre>{String(newData[f])}</pre></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
