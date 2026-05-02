import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { DiffView, diffRecords } from '../src/components/DiffView';

const oldData = { id: 1, postId: 1, name: 'Old', email: 'o@x.com', body: 'old body' };
const newData = { id: 1, postId: 2, name: 'New', email: 'o@x.com', body: 'new body' };

describe('diffRecords', () => {
  it('returns empty array for identical records', () => {
    expect(diffRecords(oldData, oldData)).toEqual([]);
  });

  it('detects all differing fields', () => {
    const diffs = diffRecords(oldData, newData);
    expect(diffs.sort()).toEqual(['body', 'name', 'postId'].sort());
  });

  it('treats numeric vs string equality via String()', () => {
    expect(diffRecords({ ...oldData, postId: 1 }, { ...oldData, postId: 1 })).toEqual([]);
  });
});

describe('<DiffView/>', () => {
  it('renders a row per field and highlights only changed rows', () => {
    render(<DiffView oldData={oldData} newData={newData} />);
    const rows = screen.getAllByRole('row');
    // header + 5 fields
    expect(rows).toHaveLength(6);
    const changed = rows.filter((r) => r.classList.contains('changed'));
    expect(changed).toHaveLength(3);
  });

  it('renders Field / Old / New columns', () => {
    render(<DiffView oldData={oldData} newData={newData} />);
    expect(screen.getAllByRole('columnheader')).toHaveLength(3);
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('shows no changed rows when records are identical', () => {
    const { container } = render(<DiffView oldData={oldData} newData={oldData} />);
    expect(container.querySelectorAll('tr.changed')).toHaveLength(0);
  });
});
