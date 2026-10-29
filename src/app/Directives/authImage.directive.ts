// Hiện ảnh nằm sau endpoint đòi token.
//
// `<img src="...">` không gửi được header Authorization, nên trỏ thẳng vào
// `/files/{id}/download` là ra 401 và ô ảnh vỡ. Directive này tải ảnh bằng
// HttpClient (có gắn token) rồi gán blob URL vào chính thẻ img.
//
// Dùng cho mọi đường ảnh backend trả: `thumbnailUrl` của template, `logoUrl`
// và `imageUrls` của doanh nghiệp.
//
//   <img [appAuthSrc]="item.thumbnailUrl" [alt]="item.name"/>

import {HttpClient} from '@angular/common/http';
import {Directive, ElementRef, Input, OnChanges, OnDestroy} from '@angular/core';
import {FileService} from '../Services/fileService';

@Directive({
  selector: 'img[appAuthSrc]',
  standalone: true
})
export class AuthImageDirective implements OnChanges, OnDestroy {
  @Input() appAuthSrc: string | null = null;

  private objectUrl: string | null = null;

  constructor(private http: HttpClient,
              private el: ElementRef<HTMLImageElement>) {
  }

  fileService: FileService = new FileService(this.http);

  ngOnChanges(): void {
    this.release();
    const url = this.appAuthSrc;
    const img = this.el.nativeElement;

    if (!url) {
      img.removeAttribute('src');
      img.hidden = true;
      return;
    }

    this.fileService.fetchBlob(url, false).subscribe({
      next: (blob: Blob) => {
        this.objectUrl = URL.createObjectURL(blob);
        img.src = this.objectUrl;
        img.hidden = false;
      },
      error: () => {
        // Ẩn hẳn thay vì để ô ảnh vỡ: chỗ gọi đã có sẵn ô giữ chỗ phía sau.
        img.removeAttribute('src');
        img.hidden = true;
      }
    });
  }

  ngOnDestroy(): void {
    this.release();
  }

  private release(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
