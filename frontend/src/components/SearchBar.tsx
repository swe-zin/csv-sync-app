import React, { useEffect, useState } from 'react';

interface Props {
  value: string;
  onChange: (next: string) => void;
  debounceMs?: number;
}

export const SearchBar: React.FC<Props> = ({ value, onChange, debounceMs = 300 }) => {
  const [local, setLocal] = useState(value);

  useEffect(() => setLocal(value), [value]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (local !== value) onChange(local);
    }, debounceMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local]);

  return (
    <input
      type="search"
      className="search"
      placeholder="Search by id, name, email, body…"
      value={local}
      onChange={(e) => setLocal(e.target.value)}
      aria-label="Search records"
      data-testid="search-input"
    />
  );
};
