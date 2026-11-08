// Tô những đoạn AI trích nguyên văn ngay trong nội dung tin, để Admin thấy dấu
// hiệu nằm ở đâu thay vì phải tự dò lại bằng mắt.
//
// Trả về một mảng đoạn chữ cho *ngFor, KHÔNG trả HTML: nội dung tin do doanh
// nghiệp gõ, nên dựng HTML từ nó rồi gắn innerHTML là mở cửa cho mã lạ.

/** Một đoạn liền của chuỗi gốc. `ids` rỗng nghĩa là chữ thường, không tô. */
export interface TextSegment {
  text: string;
  /** Chỉ số các dấu hiệu (finding) phủ lên đoạn này — chồng nhau thì có nhiều. */
  ids: number[];
  /** Dấu hiệu nào BẮT ĐẦU đúng tại đoạn này: chỗ để cuộn tới khi bấm dấu hiệu. */
  starts: number[];
}

/**
 * Chỉ thoát đúng các ký tự cú pháp. Cờ `u` coi `\-` hay `\'` là lỗi cú pháp,
 * nên không được thoát tràn lan như cách quen dùng với regex thường.
 */
function escapeRegExp(value: string): string {
  return value.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
}

/**
 * Mẫu tìm một trích dẫn: không phân biệt hoa thường, và một khoảng trắng bất kỳ
 * trong trích dẫn khớp với mọi chuỗi khoảng trắng trong tin — AI hay gộp xuống
 * dòng thành một dấu cách, giống backend dùng Jsoup `.text()` trước khi gửi.
 */
export function quotePattern(quote: string | null | undefined): RegExp | null {
  const words = (quote ?? '').trim().split(/\s+/).filter(word => word !== '');
  if (!words.length) {
    return null;
  }
  return new RegExp(words.map(escapeRegExp).join('\\s+'), 'giu');
}

/**
 * Cắt `text` thành các đoạn theo mọi chỗ khớp của từng trích dẫn.
 *
 * Trích dẫn chồng lên nhau thì tách tại mọi mép rồi ghi mỗi đoạn mang những
 * dấu hiệu nào, thay vì để cái sau đè cái trước: Admin bấm dấu hiệu nào cũng
 * phải thấy đủ chữ của dấu hiệu đó.
 */
export function segmentText(text: string | null | undefined,
                            quotes: (string | null | undefined)[]): TextSegment[] {
  if (!text) {
    return [];
  }

  const ranges: {start: number; end: number; id: number}[] = [];
  quotes.forEach((quote, id) => {
    const pattern = quotePattern(quote);
    if (!pattern) {
      return;
    }
    for (const match of text.matchAll(pattern)) {
      if (match[0].length && match.index !== undefined) {
        ranges.push({start: match.index, end: match.index + match[0].length, id});
      }
    }
  });

  if (!ranges.length) {
    return [{text, ids: [], starts: []}];
  }

  const cuts = new Set<number>([0, text.length]);
  for (const range of ranges) {
    cuts.add(range.start);
    cuts.add(range.end);
  }
  const points = [...cuts].sort((a, b) => a - b);

  const segments: TextSegment[] = [];
  for (let k = 0; k < points.length - 1; k++) {
    const from = points[k];
    const to = points[k + 1];
    const ids = unique(ranges.filter(r => r.start <= from && r.end >= to).map(r => r.id));
    const starts = unique(ranges.filter(r => r.start === from).map(r => r.id));
    const last = segments[segments.length - 1];

    // Gộp với đoạn trước khi cùng một tập dấu hiệu, trừ khi có dấu hiệu bắt đầu
    // ở đây: điểm bắt đầu phải là đầu một phần tử thì mới cuộn tới đúng chỗ.
    if (last && !starts.length && sameIds(last.ids, ids)) {
      last.text += text.slice(from, to);
    } else {
      segments.push({text: text.slice(from, to), ids, starts});
    }
  }
  return segments;
}

function unique(values: number[]): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}

function sameIds(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

/**
 * Mô tả tin có thể là HTML từ trình soạn thảo. Backend gửi AI bản chữ trơn
 * (Jsoup `.text()`), nên trích dẫn chỉ khớp được với chữ trơn — để nguyên thẻ
 * thì một câu vắt qua `<b>` không bao giờ khớp, và màn hình hiện cả thẻ ra.
 *
 * DOMParser dựng một tài liệu trơ: không chạy script, không tải ảnh. Chỉ lấy
 * `textContent`, không gắn gì từ đó vào trang.
 */
export function plainText(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  if (!/<[a-z!/][^>]*>/i.test(value)) {
    return value;
  }
  // Giữ ranh giới đoạn thành dấu xuống dòng, không thì hai đoạn dính chữ vào nhau.
  const marked = value.replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|blockquote)>/gi, '$&\n');
  const doc = new DOMParser().parseFromString(marked, 'text/html');
  // `textContent` gom cả mã trong <script>/<style>; Jsoup `.text()` thì bỏ.
  doc.body.querySelectorAll('script, style, template').forEach(node => node.remove());
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}
