// Trang tổng quan: /dashboard
//
// Bốn endpoint, một bộ lọc chung ở trên cùng. Mọi số trên trang đều cùng một
// khoảng thời gian, nên các con số luôn nói cùng một chuyện.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  AccountsStats,
  ApplicationsStats,
  CompaniesStats,
  DashboardQuery,
  PostsStats,
  RANGE_PRESETS,
  RangeDays,
  Tally,
  rangeOf,
  tallyRows
} from '../../../Models/dashboard';
import {ResponseBackend} from '../../../Models/response';
import {DashboardService} from '../../../Services/dashboardService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {TrendChartComponent} from '../../Share/trend-chart/trend-chart.component';

/** Thứ tự cố định để cột không nhảy chỗ giữa hai lần tải. */
const ROLE_ORDER = ['ADMIN', 'EMPLOYER', 'JOB_SEEKER'];
const CO_STATUS_ORDER = ['PENDING', 'VERIFIED', 'REJECTED', 'NOT_SUBMITTED'];
const POST_STATUS_ORDER = ['DRAFT', 'ACTIVE', 'CLOSED', 'EXPIRED'];
const MOD_STATUS_ORDER = ['PENDING', 'APPROVED', 'REJECTED', 'HIDDEN', 'NOT_SUBMITTED'];
const APP_STATUS_ORDER = ['APPLIED', 'REVIEWING', 'INTERVIEW', 'OFFER', 'HIRED',
  'REJECTED', 'WITHDRAWN'];

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, TranslateModule, RouterLink, MenuComponent, TrendChartComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  readonly presets = RANGE_PRESETS;

  accounts: AccountsStats | null = null;
  companies: CompaniesStats | null = null;
  posts: PostsStats | null = null;
  applications: ApplicationsStats | null = null;

  days: RangeDays = 30;
  groupBy: 'DAY' | 'MONTH' = 'DAY';

  /** Lần tải đầu: chưa có gì để giữ trên màn. */
  loading: boolean = false;
  /** Tải lại: giữ bản vẽ cũ và làm mờ, khỏi giật bố cục. */
  reloading: boolean = false;
  loadError: string = '';

  constructor(private http: HttpClient,
              private translate: TranslateService) {
  }

  dashboardService: DashboardService = new DashboardService(this.http);

  ngOnInit(): void {
    this.load();
  }

  private query(): DashboardQuery {
    const {from, to} = rangeOf(this.days);
    return {from, to, groupBy: this.groupBy};
  }

  load(): void {
    const first = !this.accounts && !this.companies && !this.posts && !this.applications;
    this.loading = first;
    this.reloading = !first;
    this.loadError = '';

    const q = this.query();
    let left = 4;
    const done = () => {
      if (--left === 0) {
        this.loading = false;
        this.reloading = false;
      }
    };

    // Bốn lệnh gọi song song: chúng độc lập, và một cái hỏng thì ba cái kia
    // vẫn hiện được. Lỗi chỉ ghi một dòng chung ở đầu trang.
    this.dashboardService.accounts(q).subscribe({
      next: r => {
        this.accounts = this.read<AccountsStats>(r);
        done();
      },
      error: (e: HttpErrorResponse) => {
        this.fail(e);
        done();
      }
    });

    this.dashboardService.companies(q).subscribe({
      next: r => {
        this.companies = this.read<CompaniesStats>(r);
        done();
      },
      error: (e: HttpErrorResponse) => {
        this.fail(e);
        done();
      }
    });

    this.dashboardService.posts(q).subscribe({
      next: r => {
        this.posts = this.read<PostsStats>(r);
        done();
      },
      error: (e: HttpErrorResponse) => {
        this.fail(e);
        done();
      }
    });

    this.dashboardService.applications(q).subscribe({
      next: r => {
        this.applications = this.read<ApplicationsStats>(r);
        done();
      },
      error: (e: HttpErrorResponse) => {
        this.fail(e);
        done();
      }
    });
  }

  private read<T>(response: ResponseBackend): T | null {
    return response.success && response.data ? (response.data as T) : null;
  }

  private fail(error: HttpErrorResponse): void {
    // Giữ lỗi đầu tiên: bốn lệnh hỏng cùng một nguyên nhân thì nói một lần đủ.
    if (this.loadError) {
      return;
    }
    if (error.status === 403) {
      this.loadError = this.translate.instant('dash.noPermission');
    } else if (error.status === 0) {
      this.loadError = this.translate.instant('common.networkError');
    } else {
      this.loadError = error.error?.message ?? this.translate.instant('dash.loadFailed');
    }
  }

  /* ---------- Bộ lọc ---------- */

  setDays(value: RangeDays): void {
    if (this.days === value) {
      return;
    }
    this.days = value;
    // Mốc 90 ngày thì gom theo tháng dễ đọc hơn 90 cột sát nhau.
    this.groupBy = value >= 90 ? 'MONTH' : 'DAY';
    this.load();
  }

  setGroupBy(value: 'DAY' | 'MONTH'): void {
    if (this.groupBy === value) {
      return;
    }
    this.groupBy = value;
    this.load();
  }

  /* ---------- Số dẫn đầu trang ---------- */

  /**
   * Việc đang chờ quản trị xử lý — con số duy nhất được phóng to trên trang.
   *
   * CHỈ đếm hồ sơ chờ xác minh. Trước đây cộng thêm số tin chờ kiểm duyệt,
   * nhưng duyệt và từ chối nội dung tin đã bỏ khỏi phạm vi cổng này: tin chờ
   * không còn là việc làm được ở đây, nên gộp vào đây là hứa hẹn sai. Số tin
   * chờ vẫn hiện nguyên trong khối Tin tuyển dụng bên dưới, dưới dạng số liệu
   * chứ không phải việc tồn.
   */
  get waiting(): number {
    return this.companies?.summary?.pendingVerificationRequests ?? 0;
  }

  get pendingCompanies(): number {
    return this.companies?.summary?.pendingVerificationRequests ?? 0;
  }

  /* ---------- Bóc map trạng thái thành hàng ---------- */

  rolesOf(tally: Tally | undefined): {key: string; count: number}[] {
    return tallyRows(tally, ROLE_ORDER);
  }

  coStatusOf(tally: Tally | undefined): {key: string; count: number}[] {
    return tallyRows(tally, CO_STATUS_ORDER);
  }

  postStatusOf(tally: Tally | undefined): {key: string; count: number}[] {
    return tallyRows(tally, POST_STATUS_ORDER);
  }

  modStatusOf(tally: Tally | undefined): {key: string; count: number}[] {
    return tallyRows(tally, MOD_STATUS_ORDER);
  }

  appStatusOf(tally: Tally | undefined): {key: string; count: number}[] {
    return tallyRows(tally, APP_STATUS_ORDER);
  }

  /**
   * Bề rộng thanh, theo phần trăm của giá trị lớn nhất trong cùng nhóm.
   *
   * Thanh chỉ mang ĐỘ LỚN nên cả nhóm dùng một màu; danh tính do nhãn bên trái
   * và chấm trạng thái gánh. Tô thanh theo trạng thái là double-encode, và bốn
   * màu trạng thái lại không phân biệt được dưới mù màu.
   */
  barWidth(count: number, rows: {count: number}[]): string {
    const max = Math.max(1, ...rows.map(r => r.count));
    // Giá trị 0 vẫn để lại một vạch mảnh, để hàng không trông như bị thiếu.
    return (count === 0 ? 0 : Math.max(2, (count / max) * 100)) + '%';
  }

  /** Mã màu chấm cho trạng thái công ty và trạng thái kiểm duyệt. */
  tone(key: string): 'wait' | 'done' | 'deny' | 'off' {
    switch (key) {
      case 'PENDING':
        return 'wait';
      case 'VERIFIED':
      case 'APPROVED':
      case 'ACTIVE':
      case 'HIRED':
        return 'done';
      case 'REJECTED':
      case 'HIDDEN':
        return 'deny';
      default:
        return 'off';
    }
  }

  /** Thời điểm backend chốt số, lấy từ bất cứ khối nào đã về. */
  get generatedAt(): string | null {
    return this.accounts?.generatedAt ?? this.companies?.generatedAt
      ?? this.posts?.generatedAt ?? this.applications?.generatedAt ?? null;
  }

  get zone(): string | null {
    return this.accounts?.period?.zoneId ?? this.companies?.period?.zoneId ?? null;
  }
}
