import { listRecords } from '../src/services/recordService';

// Mock the db pool used by recordService.
jest.mock('../src/db', () => {
  const query = jest.fn();
  return { getPool: () => ({ query }), __query: query };
});

// Re-import to get the mocked __query handle.
const { __query } = jest.requireMock('../src/db');

describe('listRecords pagination & search', () => {
  beforeEach(() => __query.mockReset());

  it('caps pageSize and clamps page to 1', async () => {
    __query
      .mockResolvedValueOnce([[{ c: 0 }]])
      .mockResolvedValueOnce([[]]);
    await listRecords(0, 9999, '');
    const [, countParams] = __query.mock.calls[0];
    expect(countParams).toEqual([]);
    const [sql, params] = __query.mock.calls[1];
    expect(sql).toMatch(/LIMIT \? OFFSET \?/);
    expect(params).toEqual([200, 0]); // capped to MAX_PAGE_SIZE
  });

  it('builds LIKE WHERE clause when search term provided', async () => {
    __query
      .mockResolvedValueOnce([[{ c: 1 }]])
      .mockResolvedValueOnce([[{ id: 1, postId: 1, name: 'A', email: 'a@x.com', body: 'b' }]]);
    const result = await listRecords(1, 10, 'Alice');
    expect(__query.mock.calls[0][0]).toMatch(/WHERE/);
    const params = __query.mock.calls[0][1];
    expect(params).toEqual(['%Alice%', '%Alice%', '%Alice%', '%Alice%']);
    expect(result.total).toBe(1);
    expect(result.totalPages).toBe(1);
  });

  it('computes totalPages with remainder', async () => {
    __query
      .mockResolvedValueOnce([[{ c: 25 }]])
      .mockResolvedValueOnce([[]]);
    const r = await listRecords(2, 10, '');
    expect(r.totalPages).toBe(3);
    expect(r.page).toBe(2);
  });

  it('returns at least 1 page even when no rows', async () => {
    __query
      .mockResolvedValueOnce([[{ c: 0 }]])
      .mockResolvedValueOnce([[]]);
    const r = await listRecords(1, 20, '');
    expect(r.totalPages).toBe(1);
    expect(r.total).toBe(0);
  });

  it('trims whitespace-only search to empty', async () => {
    __query
      .mockResolvedValueOnce([[{ c: 0 }]])
      .mockResolvedValueOnce([[]]);
    await listRecords(1, 10, '   ');
    expect(__query.mock.calls[0][0]).not.toMatch(/WHERE/);
  });
});
