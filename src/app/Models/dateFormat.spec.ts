// Cách hiện ngày giờ dùng chung: luôn ngày/tháng/năm, chuỗi lịch không lệch múi giờ.

import {displayDate} from './dateFormat';
import {DisplayDatePipe} from '../Pipes/display-date.pipe';

describe('displayDate', () => {

  it('chuỗi lịch cắt thẳng, không qua Date nên không lùi một ngày', () => {
    expect(displayDate('2026-11-01')).toBe('01/11/2026');
    expect(displayDate('2026-11-01', 'month')).toBe('11/2026');
    expect(displayDate('2026-11')).toBe('11/2026');
    expect(displayDate('2026-11-01T07:05', 'datetime')).toBe('01/11/2026 07:05');
    expect(displayDate('2026-11-01T07:05')).toBe('01/11/2026');
  });

  it('mốc thời gian đầy đủ đổi sang giờ máy, đúng khuôn dd/MM/yyyy HH:mm(:ss)', () => {
    const at = new Date(2026, 10, 9, 14, 5, 33);
    expect(displayDate(at)).toBe('09/11/2026');
    expect(displayDate(at, 'datetime')).toBe('09/11/2026 14:05');
    expect(displayDate(at, 'seconds')).toBe('09/11/2026 14:05:33');
    expect(displayDate(at.toISOString(), 'datetime')).toBe('09/11/2026 14:05');
  });

  it('rỗng hoặc hỏng thì trả chuỗi rỗng, không ném lỗi', () => {
    expect(displayDate(null)).toBe('');
    expect(displayDate(undefined)).toBe('');
    expect(displayDate('')).toBe('');
    expect(displayDate('không phải ngày')).toBe('');
  });

  it('pipe displayDate dùng đúng hàm trên', () => {
    const pipe = new DisplayDatePipe();
    expect(pipe.transform('2026-02-28')).toBe('28/02/2026');
    expect(pipe.transform(new Date(2026, 0, 2, 3, 4), 'datetime')).toBe('02/01/2026 03:04');
  });
});
