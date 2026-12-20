import { parsePrimeKeyList } from './prime-key-list';

describe('parsePrimeKeyList', () => {
  it('解析後端 log 的 JSON 陣列，去除空白與重複', () => {
    expect(parsePrimeKeyList(' ["a", "b", " a ", "", 12] ')).toEqual([
      'a',
      'b',
      '12',
    ]);
  });

  it('非 JSON 時以換行或逗號分隔', () => {
    expect(parsePrimeKeyList('a\r\nb, c\n\nb,')).toEqual(['a', 'b', 'c']);
  });

  it('JSON 無效或不是陣列時回傳空陣列，避免整段文字被當成主鍵', () => {
    expect(parsePrimeKeyList('["a", "b"')).toEqual([]);
    expect(parsePrimeKeyList('[{"a": 1}]')).toEqual([]);
    expect(parsePrimeKeyList('   ')).toEqual([]);
  });
});
