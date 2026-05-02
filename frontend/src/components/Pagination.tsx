import React from 'react';

interface Props {
  page: number;
  totalPages: number;
  total: number;
  onChange: (next: number) => void;
}

export const Pagination: React.FC<Props> = ({ page, totalPages, total, onChange }) => {
  const prevDisabled = page <= 1;
  const nextDisabled = page >= totalPages;
  return (
    <div className="pagination" role="navigation" aria-label="Pagination">
      <button onClick={() => onChange(1)} disabled={prevDisabled}>« First</button>
      <button onClick={() => onChange(page - 1)} disabled={prevDisabled}>‹ Prev</button>
      <span className="page-info" data-testid="page-info">
        Page {page} of {totalPages} · {total} records
      </span>
      <button onClick={() => onChange(page + 1)} disabled={nextDisabled}>Next ›</button>
      <button onClick={() => onChange(totalPages)} disabled={nextDisabled}>Last »</button>
    </div>
  );
};
