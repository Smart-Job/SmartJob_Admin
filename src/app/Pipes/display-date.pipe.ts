// Pipe hiện ngày giờ thống nhất cho mọi màn:
//
//   {{ item.createdAt | displayDate }}             -> 09/11/2026
//   {{ item.createdAt | displayDate:'datetime' }}  -> 09/11/2026 14:05
//   {{ log.createdAt | displayDate:'seconds' }}    -> 09/11/2026 14:05:33
//   {{ bucket | displayDate:'month' }}             -> 11/2026
//
// Thay cho `| date:'dd/MM/yyyy ...'` rải rác từng màn: một chỗ quyết định định
// dạng, khỏi trôi mỗi màn một kiểu. Logic nằm ở Models/dateFormat.ts.

import {Pipe, PipeTransform} from '@angular/core';
import {DateDisplay, displayDate} from '../Models/dateFormat';

@Pipe({
  name: 'displayDate',
  standalone: true
})
export class DisplayDatePipe implements PipeTransform {
  transform(value: string | number | Date | null | undefined, kind: DateDisplay = 'date'): string {
    return displayDate(value, kind);
  }
}
