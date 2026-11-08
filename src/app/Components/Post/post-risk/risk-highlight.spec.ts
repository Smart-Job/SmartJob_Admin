// Cắt nội dung tin theo trích dẫn của AI: hoa thường, khoảng trắng, chồng nhau,
// ký tự đặc biệt, và không khớp gì.

import {plainText, quotePattern, segmentText} from './risk-highlight';

const texts = (text: string, quotes: (string | null)[]) => segmentText(text, quotes).map(s => s.text);

describe('segmentText', () => {

  it('không khớp gì thì trả nguyên chuỗi, không tô', () => {
    expect(segmentText('Tuyển nhân viên', ['đóng phí'])).toEqual([{text: 'Tuyển nhân viên', ids: [], starts: []}]);
  });

  it('chuỗi rỗng thì không có đoạn nào', () => {
    expect(segmentText('', ['a'])).toEqual([]);
    expect(segmentText(null, ['a'])).toEqual([]);
  });

  it('trích dẫn rỗng hoặc null bị bỏ qua', () => {
    expect(segmentText('abc', [null, '   ', ''])).toEqual([{text: 'abc', ids: [], starts: []}]);
  });

  it('không phân biệt hoa thường, kể cả chữ có dấu', () => {
    const segments = segmentText('Ứng viên PHẢI ĐÓNG PHÍ trước', ['phải đóng phí']);
    expect(segments.map(s => s.text)).toEqual(['Ứng viên ', 'PHẢI ĐÓNG PHÍ', ' trước']);
    expect(segments[1].ids).toEqual([0]);
    expect(segments[1].starts).toEqual([0]);
  });

  it('khoảng trắng trong tin khác trong trích dẫn vẫn khớp', () => {
    const segments = segmentText('Liên hệ\n  zalo   0901', ['liên hệ zalo 0901']);
    expect(segments.length).toBe(1);
    expect(segments[0].ids).toEqual([0]);
  });

  it('ký tự đặc biệt của regex được coi là chữ thường', () => {
    expect(texts('Lương 10.000.000+ (thưởng) [x] a-b $5 c/d?', ['10.000.000+ (thưởng)']))
      .toEqual(['Lương ', '10.000.000+ (thưởng)', ' [x] a-b $5 c/d?']);
    expect(texts('ab a.b', ['a.b'])).toEqual(['ab ', 'a.b']);
    expect(() => quotePattern('a-b \' " $ ^ | \\ {2}')).not.toThrow();
  });

  it('mọi lần xuất hiện đều được tô', () => {
    const segments = segmentText('phí, phí và phí', ['phí']);
    expect(segments.filter(s => s.ids.length).length).toBe(3);
  });

  it('hai trích dẫn chồng nhau: tách tại mọi mép, đoạn giữa mang cả hai', () => {
    const segments = segmentText('nộp tiền cọc ngay hôm nay', ['nộp tiền cọc', 'cọc ngay']);
    expect(segments.map(s => [s.text, s.ids, s.starts])).toEqual([
      ['nộp tiền ', [0], [0]],
      ['cọc', [0, 1], [1]],
      [' ngay', [1], []],
      [' hôm nay', [], []]
    ]);
  });

  it('trích dẫn nằm gọn trong trích dẫn khác', () => {
    const segments = segmentText('xyz đóng phí giữ chỗ xyz', ['đóng phí giữ chỗ', 'phí']);
    expect(segments.map(s => [s.text, s.ids])).toEqual([
      ['xyz ', []],
      ['đóng ', [0]],
      ['phí', [0, 1]],
      [' giữ chỗ', [0]],
      [' xyz', []]
    ]);
  });

  it('ghép lại các đoạn luôn ra đúng chuỗi gốc', () => {
    const text = 'A b C d E f';
    expect(texts(text, ['b c', 'c D e', 'f']).join('')).toBe(text);
  });
});

describe('plainText', () => {

  it('chữ trơn giữ nguyên', () => {
    expect(plainText('a < b và 2 > 1')).toBe('a < b và 2 > 1');
  });

  it('bỏ thẻ HTML, giữ ranh giới đoạn, không chạy script', () => {
    const text = plainText('<p>Đóng <b>phí</b></p><p>giữ chỗ</p><script>window.x = 1</script>');
    expect(text).toBe('Đóng phí\ngiữ chỗ');
    expect((window as unknown as {x?: number}).x).toBeUndefined();
  });

  it('null thành chuỗi rỗng', () => {
    expect(plainText(null)).toBe('');
  });
});
