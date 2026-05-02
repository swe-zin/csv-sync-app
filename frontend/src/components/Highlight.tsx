import React from 'react';

interface Props {
  text: string | number | null | undefined;
  term: string;
}

/** Escape user input so it can be embedded safely in a RegExp. */
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Wraps every case-insensitive occurrence of `term` inside `text` in a
 * <mark> element. Returns the original string unchanged when `term` is
 * empty / whitespace-only / not found, to keep the common path cheap.
 *
 * Pure presentation: no DOM mutation, no useState.
 */
export const Highlight: React.FC<Props> = ({ text, term }) => {
  const value = text == null ? '' : String(text);
  const needle = (term || '').trim();
  if (needle.length === 0 || value.length === 0) return <>{value}</>;

  const re = new RegExp(`(${escapeRegExp(needle)})`, 'gi');
  const parts = value.split(re);
  if (parts.length === 1) return <>{value}</>;

  return (
    <>
      {parts.map((part, i) =>
        // Odd indices are the captured matches.
        i % 2 === 1 ? <mark key={i}>{part}</mark> : <React.Fragment key={i}>{part}</React.Fragment>
      )}
    </>
  );
};
