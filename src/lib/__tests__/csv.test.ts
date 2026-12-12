import { toCsv } from '../csv';

describe('toCsv', () => {
  it('escapes quotes, commas and newlines', () => {
    expect(toCsv(['a', 'b'], [['x,y', 'he said "hi"'], ['line\nbreak', null]])).toBe(
      'a,b\r\n"x,y","he said ""hi"""\r\n"line\nbreak",',
    );
  });
  it('neutralises spreadsheet formulas but keeps negative numbers', () => {
    expect(toCsv(['v'], [['=SUM(A1)'], ['-12.5']])).toBe("v\r\n'=SUM(A1)\r\n-12.5");
  });
});
