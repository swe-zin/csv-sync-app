import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Uploader } from '../src/components/Uploader';

vi.mock('../src/api', () => ({
  uploadCsv: vi.fn(),
}));
import { uploadCsv } from '../src/api';

beforeEach(() => {
  (uploadCsv as any).mockReset();
});

describe('<Uploader/>', () => {
  it('uploads file and shows summary', async () => {
    (uploadCsv as any).mockResolvedValue({
      totalRows: 3,
      validRows: 3,
      invalidRows: [],
      inserted: 2,
      unchanged: 0,
      conflicts: 1,
      conflictsList: [],
    });
    const onUploaded = vi.fn();
    render(<Uploader uploader="tester" onUploaded={onUploaded} />);
    const file = new File(['postId,id,name,email,body\n1,1,A,a@x.com,b'], 'test.csv', { type: 'text/csv' });
    await userEvent.upload(screen.getByTestId('csv-input'), file);
    await waitFor(() => expect(onUploaded).toHaveBeenCalled());
    expect(screen.getByText(/Upload complete/i)).toBeInTheDocument();
    expect(screen.getByText(/Inserted: 2/)).toBeInTheDocument();
    expect(screen.getByText(/Conflicts: 1/)).toBeInTheDocument();
  });

  it('shows error on failure', async () => {
    (uploadCsv as any).mockRejectedValue({ response: { data: { error: 'Bad file' } } });
    render(<Uploader uploader="tester" onUploaded={() => {}} />);
    const file = new File(['x'], 'x.csv', { type: 'text/csv' });
    await userEvent.upload(screen.getByTestId('csv-input'), file);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/bad file/i));
  });
});
