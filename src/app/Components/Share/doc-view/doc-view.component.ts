// Xem và tải một giấy tờ doanh nghiệp nộp.
//
// Dùng ở ba chỗ: hàng đợi xác minh (chỉ tải), hồ sơ xác minh, hồ sơ doanh
// nghiệp. Gom vào đây vì cả ba đều phải đi qua cùng một vòng: tải Blob có gắn
// token rồi mới đưa cho trình duyệt — xem FileService để biết tại sao.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, Input, OnDestroy, OnInit} from '@angular/core';
import {DomSanitizer, SafeResourceUrl} from '@angular/platform-browser';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {FileInfo, fileIdFromUrl} from '../../../Models/file';
import {ResponseBackend} from '../../../Models/response';
import {FileService, saveBlob} from '../../../Services/fileService';

@Component({
  selector: 'app-doc-view',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './doc-view.component.html',
  styleUrl: './doc-view.component.scss'
})
export class DocViewComponent implements OnInit, OnDestroy {
  /** URL file do backend trả. Rỗng thì component không hiện gì. */
  @Input() url: string | null = null;

  /** Chỉ hiện nút tải, không cho xem tại chỗ. Dùng cho hàng đợi. */
  @Input() compact: boolean = false;

  fileId: number | null = null;
  info: FileInfo | null = null;

  /** Blob URL đang gắn vào iframe hoặc img. */
  preview: SafeResourceUrl | null = null;
  /** Giữ bản chưa bọc để thu hồi khi rời màn. */
  private objectUrl: string | null = null;
  previewIsImage: boolean = false;

  loading: boolean = false;
  saving: boolean = false;
  error: string = '';

  constructor(private http: HttpClient,
              private sanitizer: DomSanitizer,
              private translate: TranslateService) {
  }

  fileService: FileService = new FileService(this.http);

  ngOnInit(): void {
    this.fileId = fileIdFromUrl(this.url);
    if (this.fileId !== null) {
      this.loadInfo();
    }
  }

  ngOnDestroy(): void {
    this.releasePreview();
  }

  private releasePreview(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    this.preview = null;
  }

  /** Tên file là phần phụ: hỏng thì vẫn tải được, chỉ là không có tên đẹp. */
  private loadInfo(): void {
    const id = this.fileId;
    if (id === null) {
      return;
    }
    this.fileService.getInfo(id).subscribe({
      next: (response: ResponseBackend) => {
        this.info = response.success ? (response.data as FileInfo) : null;
      },
      error: () => {
        this.info = null;
      }
    });
  }

  get fileName(): string {
    return this.info?.fileName || this.translate.instant('doc.unnamed');
  }

  /* ---------- Xem tại chỗ ---------- */

  onPreview(): void {
    const url = this.url;
    if (!url || this.loading) {
      return;
    }
    this.error = '';
    this.loading = true;

    this.fileService.fetchBlob(url, false).subscribe({
      next: (blob: Blob) => {
        this.loading = false;
        this.releasePreview();
        this.objectUrl = URL.createObjectURL(blob);
        this.previewIsImage = blob.type.startsWith('image/');
        // Blob URL do chính mình tạo nên tin được; Angular vẫn chặn nếu không
        // nói rõ, vì nó không phân biệt được nguồn.
        this.preview = this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
      },
      error: (httpError: HttpErrorResponse) => {
        this.loading = false;
        this.error = this.readError(httpError);
      }
    });
  }

  onClosePreview(): void {
    this.releasePreview();
  }

  /* ---------- Tải xuống ---------- */

  onDownload(): void {
    const url = this.url;
    if (!url || this.saving) {
      return;
    }
    this.error = '';
    this.saving = true;

    this.fileService.fetchBlob(url, true).subscribe({
      next: (blob: Blob) => {
        this.saving = false;
        saveBlob(blob, this.info?.fileName ?? '');
      },
      error: (httpError: HttpErrorResponse) => {
        this.saving = false;
        this.error = this.readError(httpError);
      }
    });
  }

  private readError(httpError: HttpErrorResponse): string {
    if (httpError.status === 401) {
      return this.translate.instant('doc.needLogin');
    }
    if (httpError.status === 403) {
      return this.translate.instant('doc.noPermission');
    }
    if (httpError.status === 404) {
      return this.translate.instant('doc.notFound');
    }
    if (httpError.status === 0) {
      return this.translate.instant('common.networkError');
    }
    return this.translate.instant('doc.loadFailed');
  }
}
