import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { RecordsTable } from '../src/components/RecordsTable';

describe('<RecordsTable/>', () => {
  it('shows loading state', () => {
    render(<RecordsTable records={[]} loading={true} />);
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('shows empty state', () => {
    render(<RecordsTable records={[]} loading={false} />);
    expect(screen.getByText(/no records/i)).toBeInTheDocument();
  });

  it('renders rows for records', () => {
    render(
      <RecordsTable
        loading={false}
        records={[
          { id: 1, postId: 1, name: 'Alice', email: 'a@x.com', body: 'hi' },
          { id: 2, postId: 1, name: 'Bob', email: 'b@x.com', body: 'world' },
        ]}
      />
    );
    expect(screen.getByText('Alice')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
  });

  it('highlights matches in name/email/body', () => {
    const { container } = render(
      <RecordsTable
        loading={false}
        search="ali"
        records={[
          { id: 1, postId: 1, name: 'Alice', email: 'alice@x.com', body: 'hello alice' },
        ]}
      />
    );
    // Name: "Ali" + "ce", Email: "ali" + "ce@x.com", Body: "hello " + "ali" + "ce"
    expect(container.querySelectorAll('mark')).toHaveLength(3);
  });

  it('renders no <mark> elements when search is empty', () => {
    const { container } = render(
      <RecordsTable
        loading={false}
        records={[{ id: 1, postId: 1, name: 'Alice', email: 'a@x.com', body: 'hi' }]}
      />
    );
    expect(container.querySelectorAll('mark')).toHaveLength(0);
  });
});
