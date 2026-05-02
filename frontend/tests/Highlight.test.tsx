import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Highlight } from '../src/components/Highlight';

describe('<Highlight/>', () => {
  it('returns the original text unchanged when term is empty', () => {
    const { container } = render(<Highlight text="hello world" term="" />);
    expect(container.textContent).toBe('hello world');
    expect(container.querySelectorAll('mark')).toHaveLength(0);
  });

  it('returns the original text unchanged when term is whitespace only', () => {
    const { container } = render(<Highlight text="hello world" term="   " />);
    expect(container.querySelectorAll('mark')).toHaveLength(0);
  });

  it('wraps a single match', () => {
    const { container } = render(<Highlight text="hello world" term="world" />);
    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(1);
    expect(marks[0].textContent).toBe('world');
  });

  it('wraps multiple matches', () => {
    const { container } = render(<Highlight text="aaa bbb aaa ccc aaa" term="aaa" />);
    expect(container.querySelectorAll('mark')).toHaveLength(3);
  });

  it('matches are case-insensitive', () => {
    const { container } = render(<Highlight text="Hello WORLD world" term="world" />);
    expect(container.querySelectorAll('mark')).toHaveLength(2);
  });

  it('preserves the surrounding text around matches', () => {
    const { container } = render(<Highlight text="prefix-MATCH-suffix" term="match" />);
    expect(container.textContent).toBe('prefix-MATCH-suffix');
  });

  it('escapes regex-special characters in the term', () => {
    // ".*" must be treated literally — without escaping the regex would
    // match every character and explode the result.
    const { container } = render(<Highlight text="foo .* bar .*" term=".*" />);
    expect(container.querySelectorAll('mark')).toHaveLength(2);
    expect(container.textContent).toBe('foo .* bar .*');
  });

  it('coerces numeric text safely', () => {
    const { container } = render(<Highlight text={12345} term="234" />);
    expect(container.querySelectorAll('mark')).toHaveLength(1);
    expect(container.textContent).toBe('12345');
  });

  it('handles null / undefined text', () => {
    const a = render(<Highlight text={null} term="x" />);
    expect(a.container.textContent).toBe('');
    const b = render(<Highlight text={undefined} term="x" />);
    expect(b.container.textContent).toBe('');
  });

  it('returns text unchanged when no occurrences are found', () => {
    const { container } = render(<Highlight text="hello" term="xyz" />);
    expect(container.querySelectorAll('mark')).toHaveLength(0);
    expect(container.textContent).toBe('hello');
  });
});
