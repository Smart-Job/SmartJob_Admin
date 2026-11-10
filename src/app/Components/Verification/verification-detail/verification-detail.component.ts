// Bộ hồ sơ của một lần nộp xác minh: /company-verification/:id
//
// Một request lấy được cả ba thứ: thông tin công ty, chính yêu cầu đó, và lịch
// sử xử lý. Hàng đợi cho duyệt nhanh tại hàng; màn này để xem kỹ trước khi
// quyết, nên cũng có duyệt và từ chối ở đây.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {CompanyDetail, VerificationHistory, companyTone} from '../../../Models/company';
import {ResponseBackend} from '../../../Models/response';
import {VerificationDossier, VerificationRequest, statusTone} from '../../../Models/verification';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {VerificationService} from '../../../Services/verificationService';
import {DocViewComponent} from '../../Share/doc-view/doc-view.component';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';

@Component({
  selector: 'app-verification-detail',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, TranslateModule, MenuComponent, DocViewComponent],
  templateUrl: './verification-detail.component.html',
  styleUrl: './verification-detail.component.scss'
})
export class VerificationDetailComponent implements OnInit {
  readonly tone = statusTone;
  readonly coTone = companyTone;

  requestId: number | null = null;
  request: VerificationRequest | null = null;
  company: CompanyDetail | null = null;
  histories: VerificationHistory[] = [];
  historyError: string = '';

  loading: boolean = false;
  loadError: string = '';

  pending: 'approve' | 'reject' | null = null;
  reason: string = '';
  note: string = '';
  reasonError: string = '';
  sending: boolean = false;

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  verificationService: VerificationService = new VerificationService(this.http);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loadError = this.translate.instant('vrf.notFound');
      return;
    }
    this.requestId = Number(id);
    this.load();
  }

  load(): void {
    const id = this.requestId;
    if (id === null) {
      return;
    }
    this.loading = true;
    this.loadError = '';
    this.closeAsk();

    this.verificationService.getDossier(id).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success && response.data) {
          const dossier = response.data as VerificationDossier;
          this.company = dossier.company ?? null;
          // `verificationRequest`, không phải `request` — xem ghi chú ở
          // VerificationDossier: Swagger khai sai tên trường này.
          this.request = dossier.verificationRequest ?? null;
          this.loadHistories();
        } else {
          this.loadError = response.message || this.translate.instant('vrf.loadFailed');
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.loadError = this.readError(error);
      }
    });
  }

  /**
   * Lịch sử phải gọi riêng kể từ 29/10/2026 — bộ hồ sơ không còn kèm nữa.
   *
   * Là phần phụ: hỏng thì vẫn xem và quyết được, chỉ ghi chú là thiếu.
   */
  private loadHistories(): void {
    const id = this.requestId;
    if (id === null) {
      return;
    }
    this.historyError = '';

    this.verificationService.getHistories(id).subscribe({
      next: (response: ResponseBackend) => {
        this.histories = response.success && Array.isArray(response.data) ? response.data : [];
      },
      error: () => {
        this.histories = [];
        this.historyError = this.translate.instant('vrf.historyFailed');
      }
    });
  }

  private readError(error: HttpErrorResponse): string {
    if (error.status === 403) {
      return this.translate.instant('vrf.noPermission');
    }
    if (error.status === 404) {
      return this.translate.instant('vrf.notFound');
    }
    if (error.status === 0) {
      return this.translate.instant('common.networkError');
    }
    return error.error?.message ?? this.translate.instant('vrf.loadFailed');
  }

  /* ---------- Duyệt và từ chối ---------- */

  get canDecide(): boolean {
    return this.request?.status === 'PENDING';
  }

  ask(kind: 'approve' | 'reject'): void {
    this.pending = kind;
    this.reason = '';
    this.note = '';
    this.reasonError = '';
  }

  closeAsk(): void {
    this.pending = null;
    this.reason = '';
    this.note = '';
    this.reasonError = '';
  }

  confirm(): void {
    const request = this.request;
    const kind = this.pending;
    if (!request || !kind || this.sending) {
      return;
    }
    if (kind === 'reject' && !this.reason.trim()) {
      this.reasonError = this.translate.instant('vrf.reasonRequired');
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('vrf.needLogin'));
      return;
    }

    this.sending = true;
    const note = this.note.trim();

    const call = kind === 'approve'
      ? this.verificationService.approve(request.id, request.version, note)
      : this.verificationService.reject(request.id, request.version, this.reason.trim(), note);

    call.subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success) {
          this.toast.error(response.message || this.translate.instant('vrf.sendFailed'));
          return;
        }
        this.toast.success(this.translate.instant(
          kind === 'approve' ? 'vrf.approved' : 'vrf.rejected'));
        // Tải lại thay vì sửa tại chỗ: trạng thái, version và lịch sử đều đổi.
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        if (error.status === 409) {
          this.toast.error(this.translate.instant('vrf.conflict'));
          this.load();
          return;
        }
        this.toast.error(this.readError(error));
      }
    });
  }

  /* ---------- Hiển thị ---------- */

  get place(): string {
    const address = this.company?.address;
    if (!address) {
      return '';
    }
    return [address.detailAddress, address.ward?.name, address.province?.name]
      .filter(part => !!part && part.trim() !== '')
      .join(', ');
  }

  goQueue(): void {
    this.router.navigate(['/company-verification']);
  }

  openCompany(): void {
    const companyId = this.company?.id ?? this.request?.companyId;
    if (companyId) {
      this.router.navigate(['/companies', companyId]);
    }
  }

  reload(): void {
    this.load();
  }
}
