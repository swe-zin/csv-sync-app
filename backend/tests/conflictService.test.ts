import {
  createConflict,
  listOpenConflicts,
  resolveConflict,
  resolveConflictsBulk,
} from '../src/services/conflictService';

const oldData = { id: 1, postId: 1, name: 'Old', email: 'o@x.com', body: 'old' };
const newData = { id: 1, postId: 1, name: 'New', email: 'n@x.com', body: 'new' };

let queryMock: jest.Mock;

jest.mock('../src/db', () => {
  const query = jest.fn();
  return { getPool: () => ({ query }), __query: query };
});

jest.mock('../src/services/recordService', () => ({
  upsertRecord: jest.fn().mockResolvedValue(undefined),
}));

const { __query } = jest.requireMock('../src/db');
const { upsertRecord } = jest.requireMock('../src/services/recordService');

beforeEach(() => {
  queryMock = __query;
  queryMock.mockReset();
  upsertRecord.mockClear();
});

function mockOpenConflict(ownerName: string | null = 'Tiger-1') {
  queryMock.mockResolvedValueOnce([
    [
      {
        id: 'c1',
        recordId: 1,
        oldData: JSON.stringify(oldData),
        newData: JSON.stringify(newData),
        ownerName,
        resolved: 0,
        resolvedBy: null,
        resolvedAs: null,
        createdAt: new Date(),
      },
    ],
  ]);
}
function mockResolvedConflict(choice: 'old' | 'new', ownerName: string | null = 'Tiger-1') {
  queryMock.mockResolvedValueOnce([
    [
      {
        id: 'c1',
        recordId: 1,
        oldData: JSON.stringify(oldData),
        newData: JSON.stringify(newData),
        ownerName,
        resolved: 1,
        resolvedBy: 'tester',
        resolvedAs: choice,
        createdAt: new Date(),
      },
    ],
  ]);
}

describe('createConflict', () => {
  it('persists ownerName in the INSERT', async () => {
    queryMock.mockResolvedValueOnce([{}]);
    const c = await createConflict(1, oldData, newData, 'Tiger-1');
    const [, params] = queryMock.mock.calls[0];
    // Last value bound is the ownerName.
    expect(params[params.length - 1]).toBe('Tiger-1');
    expect(c.ownerName).toBe('Tiger-1');
  });

  it('accepts a null owner', async () => {
    queryMock.mockResolvedValueOnce([{}]);
    const c = await createConflict(1, oldData, newData, null);
    const [, params] = queryMock.mock.calls[0];
    expect(params[params.length - 1]).toBeNull();
    expect(c.ownerName).toBeNull();
  });
});

describe('listOpenConflicts', () => {
  it('returns every open conflict when no owner specified', async () => {
    queryMock.mockResolvedValueOnce([[]]);
    await listOpenConflicts();
    const [sql, params] = queryMock.mock.calls[0];
    // No filter clause on ownerName when no owner supplied.
    expect(sql).not.toMatch(/ownerName\s*=/);
    expect(sql).not.toMatch(/ownerName IS NULL/);
    expect(params).toBeUndefined();
  });

  it('filters by owner, also returns orphan conflicts', async () => {
    queryMock.mockResolvedValueOnce([[]]);
    await listOpenConflicts('Tiger-1');
    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toMatch(/ownerName = \?/);
    expect(sql).toMatch(/ownerName IS NULL/);
    expect(params).toEqual(['Tiger-1']);
  });

  it('treats empty owner as no filter', async () => {
    queryMock.mockResolvedValueOnce([[]]);
    await listOpenConflicts('');
    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).not.toMatch(/ownerName\s*=/);
    expect(sql).not.toMatch(/ownerName IS NULL/);
    expect(params).toBeUndefined();
  });

  it('parses ownerName off rows returned by the DB', async () => {
    queryMock.mockResolvedValueOnce([
      [
        {
          id: 'c1',
          recordId: 1,
          oldData: JSON.stringify(oldData),
          newData: JSON.stringify(newData),
          ownerName: 'Owl-9',
          resolved: 0,
          resolvedBy: null,
          resolvedAs: null,
          createdAt: new Date(),
        },
      ],
    ]);
    const list = await listOpenConflicts('Owl-9');
    expect(list).toHaveLength(1);
    expect(list[0].ownerName).toBe('Owl-9');
  });
});

describe('resolveConflict', () => {
  it('keeps old version', async () => {
    mockOpenConflict();
    queryMock.mockResolvedValueOnce([{}]);
    mockResolvedConflict('old');

    const r = await resolveConflict('c1', 'old', 'tester');
    expect(upsertRecord).toHaveBeenCalledWith(oldData);
    expect(r.finalRecord).toEqual(oldData);
    expect(r.conflict.resolved).toBe(1);
    expect(r.conflict.ownerName).toBe('Tiger-1');
  });

  it('takes new version', async () => {
    mockOpenConflict();
    queryMock.mockResolvedValueOnce([{}]);
    mockResolvedConflict('new');
    const r = await resolveConflict('c1', 'new', 'tester');
    expect(upsertRecord).toHaveBeenCalledWith(newData);
    expect(r.finalRecord).toEqual(newData);
  });

  it('rejects an unknown resolution choice', async () => {
    mockOpenConflict();
    await expect(resolveConflict('c1', 'merge' as any, 'tester')).rejects.toThrow(
      /unknown resolution choice/i
    );
  });

  it('throws when conflict not found', async () => {
    queryMock.mockResolvedValueOnce([[]]);
    await expect(resolveConflict('missing', 'old', 't')).rejects.toThrow(/not found/i);
  });

  it('throws when already resolved', async () => {
    queryMock.mockResolvedValueOnce([
      [
        {
          id: 'c1',
          recordId: 1,
          oldData: JSON.stringify(oldData),
          newData: JSON.stringify(newData),
          ownerName: 'Tiger-1',
          resolved: 1,
          resolvedBy: 't',
          resolvedAs: 'new',
          createdAt: new Date(),
        },
      ],
    ]);
    await expect(resolveConflict('c1', 'old', 't')).rejects.toThrow(/already resolved/i);
  });
});

describe('resolveConflictsBulk', () => {
  it("rejects choice other than 'old' or 'new'", async () => {
    await expect(
      resolveConflictsBulk(['c1'], 'merge' as any, 'tester')
    ).rejects.toThrow(/old.*or.*new/i);
  });

  it('resolves every id with the chosen side', async () => {
    // Each resolveConflict call hits the DB mock 3 times:
    //   getConflict (open) → UPDATE → getConflict (resolved)
    for (let i = 0; i < 2; i++) {
      mockOpenConflict();
      queryMock.mockResolvedValueOnce([{}]);
      mockResolvedConflict('new');
    }
    const r = await resolveConflictsBulk(['c1', 'c2'], 'new', 'tester');
    expect(r.resolved).toHaveLength(2);
    expect(r.failed).toHaveLength(0);
    expect(upsertRecord).toHaveBeenCalledTimes(2);
    expect(upsertRecord).toHaveBeenLastCalledWith(newData);
  });

  it('reports per-id failures without aborting the rest', async () => {
    // c1 succeeds.
    mockOpenConflict();
    queryMock.mockResolvedValueOnce([{}]);
    mockResolvedConflict('old');
    // c2 fails: getConflict returns no row.
    queryMock.mockResolvedValueOnce([[]]);
    // c3 succeeds.
    mockOpenConflict();
    queryMock.mockResolvedValueOnce([{}]);
    mockResolvedConflict('old');

    const r = await resolveConflictsBulk(['c1', 'c2', 'c3'], 'old', 'tester');
    expect(r.resolved).toHaveLength(2);
    expect(r.failed).toEqual([{ id: 'c2', reason: expect.stringMatching(/not found/i) }]);
  });

  it('returns empty arrays for an empty id list', async () => {
    const r = await resolveConflictsBulk([], 'new', 'tester');
    expect(r.resolved).toHaveLength(0);
    expect(r.failed).toHaveLength(0);
    expect(upsertRecord).not.toHaveBeenCalled();
  });
});
