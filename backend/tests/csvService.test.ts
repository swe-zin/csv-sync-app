import { parseCsv, recordsEqual } from '../src/services/csvService';

const HEADER = '"postId","id","name","email","body"';

describe('parseCsv', () => {
  it('parses a valid CSV', () => {
    const csv = `${HEADER}\n"1","1","Alice","alice@x.com","hello"\n"2","2","Bob","bob@x.com","world"`;
    const result = parseCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.records).toHaveLength(2);
    expect(result.records[0]).toEqual({
      id: 1,
      postId: 1,
      name: 'Alice',
      email: 'alice@x.com',
      body: 'hello',
    });
  });

  it('throws on completely empty input', () => {
    expect(() => parseCsv('')).toThrow(/empty/i);
    expect(() => parseCsv(Buffer.alloc(0))).toThrow(/empty/i);
  });

  it('reports header-only CSV as no data rows', () => {
    const result = parseCsv(HEADER);
    expect(result.records).toHaveLength(0);
    expect(result.errors[0].reason).toMatch(/no data rows/i);
  });

  it('rejects CSV missing required columns', () => {
    expect(() => parseCsv('"id","name"\n"1","Alice"')).toThrow(/missing required columns/i);
  });

  it('flags rows with invalid email', () => {
    const csv = `${HEADER}\n"1","1","Alice","not-an-email","hi"`;
    const result = parseCsv(csv);
    expect(result.records).toHaveLength(0);
    expect(result.errors[0].reason).toMatch(/invalid email/i);
  });

  it('flags rows with non-integer or non-positive id', () => {
    const csv = `${HEADER}\n"1","abc","A","a@x.com","b"\n"1","-3","B","b@x.com","b"`;
    const result = parseCsv(csv);
    expect(result.records).toHaveLength(0);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0].reason).toMatch(/invalid id/i);
    expect(result.errors[1].reason).toMatch(/invalid id/i);
  });

  it('flags rows with missing required fields', () => {
    const csv = `${HEADER}\n"1","1","","a@x.com","hi"`;
    const result = parseCsv(csv);
    expect(result.records).toHaveLength(0);
    expect(result.errors[0].reason).toMatch(/missing required field/i);
  });

  it('dedupes by id within the same upload', () => {
    const csv = `${HEADER}\n"1","1","First","a@x.com","b1"\n"1","1","Second","a@x.com","b2"`;
    const result = parseCsv(csv);
    expect(result.records).toHaveLength(1);
    expect(result.records[0].name).toBe('Second');
  });

  it('handles bodies with embedded newlines', () => {
    const csv = `${HEADER}\n"1","1","Name","a@x.com","line1\nline2"`;
    const result = parseCsv(csv);
    expect(result.records[0].body).toBe('line1\nline2');
  });

  it('throws on truly malformed CSV', () => {
    // Unterminated quote forces csv-parse to throw even with relaxed options.
    const csv = `${HEADER}\n"1","1","Name","a@x.com","unterminated`;
    expect(() => parseCsv(csv)).toThrow(/csv parse error/i);
  });

  it('rejects fields exceeding max length', () => {
    const longName = 'x'.repeat(501);
    const csv = `${HEADER}\n"1","1","${longName}","a@x.com","b"`;
    const result = parseCsv(csv);
    expect(result.errors[0].reason).toMatch(/maximum length/i);
  });

  it('strips a UTF-8 BOM at the start of the file', () => {
    const csv = '\uFEFF' + `${HEADER}\n"1","1","Alice","alice@x.com","hi"`;
    const result = parseCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.records).toHaveLength(1);
    expect(result.records[0].postId).toBe(1);
  });

  it('handles a BOM passed as a Buffer', () => {
    const bom = Buffer.from([0xef, 0xbb, 0xbf]);
    const body = Buffer.from(`${HEADER}\n"1","1","Alice","alice@x.com","hi"`);
    const result = parseCsv(Buffer.concat([bom, body]));
    expect(result.errors).toEqual([]);
    expect(result.records).toHaveLength(1);
  });

  it('error message includes the headers actually found', () => {
    const csv = `"foo","bar","baz"\n"1","2","3"`;
    expect(() => parseCsv(csv)).toThrow(/Found columns: foo, bar, baz/);
  });
});

describe('recordsEqual', () => {
  const base = { id: 1, postId: 1, name: 'A', email: 'a@x.com', body: 'b' };

  it('returns true for identical records', () => {
    expect(recordsEqual(base, { ...base })).toBe(true);
  });

  it('returns false when any field differs', () => {
    expect(recordsEqual(base, { ...base, name: 'B' })).toBe(false);
    expect(recordsEqual(base, { ...base, email: 'b@x.com' })).toBe(false);
    expect(recordsEqual(base, { ...base, body: 'b2' })).toBe(false);
    expect(recordsEqual(base, { ...base, postId: 2 })).toBe(false);
  });
});
