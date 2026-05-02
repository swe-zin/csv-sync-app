import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { Pagination } from '../src/components/Pagination';

describe('<Pagination/>', () => {
  it('disables prev buttons on first page', () => {
    render(<Pagination page={1} totalPages={3} total={50} onChange={() => {}} />);
    expect(screen.getByText(/« First/).closest('button')).toBeDisabled();
    expect(screen.getByText(/‹ Prev/).closest('button')).toBeDisabled();
    expect(screen.getByText(/Next ›/).closest('button')).not.toBeDisabled();
  });

  it('disables next buttons on last page', () => {
    render(<Pagination page={3} totalPages={3} total={50} onChange={() => {}} />);
    expect(screen.getByText(/Next ›/).closest('button')).toBeDisabled();
    expect(screen.getByText(/Last »/).closest('button')).toBeDisabled();
  });

  it('emits page changes', async () => {
    const onChange = vi.fn();
    render(<Pagination page={2} totalPages={5} total={100} onChange={onChange} />);
    await userEvent.click(screen.getByText(/Next ›/));
    expect(onChange).toHaveBeenCalledWith(3);
    await userEvent.click(screen.getByText(/« First/));
    expect(onChange).toHaveBeenCalledWith(1);
    await userEvent.click(screen.getByText(/Last »/));
    expect(onChange).toHaveBeenCalledWith(5);
  });

  it('shows page info text', () => {
    render(<Pagination page={2} totalPages={5} total={100} onChange={() => {}} />);
    expect(screen.getByTestId('page-info').textContent).toMatch(/Page 2 of 5.*100/);
  });
});
