import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SearchBar } from '../src/components/SearchBar';

describe('<SearchBar/>', () => {
  it('debounces typing before calling onChange', () => {
    vi.useFakeTimers();
    try {
      const onChange = vi.fn();
      render(<SearchBar value="" onChange={onChange} debounceMs={300} />);

      fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'abc' } });

      // Still inside debounce window — should not have fired yet.
      act(() => { vi.advanceTimersByTime(100); });
      expect(onChange).not.toHaveBeenCalled();

      act(() => { vi.advanceTimersByTime(300); });
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenLastCalledWith('abc');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not fire when local value matches incoming prop', () => {
    vi.useFakeTimers();
    try {
      const onChange = vi.fn();
      render(<SearchBar value="hello" onChange={onChange} debounceMs={50} />);
      act(() => { vi.advanceTimersByTime(200); });
      expect(onChange).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('only fires for the latest value (cancels intermediate timers)', () => {
    vi.useFakeTimers();
    try {
      const onChange = vi.fn();
      render(<SearchBar value="" onChange={onChange} debounceMs={300} />);

      const input = screen.getByTestId('search-input');
      fireEvent.change(input, { target: { value: 'a' } });
      act(() => { vi.advanceTimersByTime(150); });
      fireEvent.change(input, { target: { value: 'ab' } });
      act(() => { vi.advanceTimersByTime(150); });
      fireEvent.change(input, { target: { value: 'abc' } });
      act(() => { vi.advanceTimersByTime(310); });

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenLastCalledWith('abc');
    } finally {
      vi.useRealTimers();
    }
  });
});
