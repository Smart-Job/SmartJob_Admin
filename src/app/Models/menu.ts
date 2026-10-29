// Mục trên thanh menu. Menu không còn lấy từ server nên không phải theo hình
// dạng response của backend nữa: nhãn là key i18n chứ không phải chữ cứng, và
// mỗi mục mang sẵn route của nó.
export interface Menu {
  /** Key i18n của nhãn, ví dụ 'menu.resumeTemplates'. */
  labelKey: string;
  /** Route để điều hướng. Để rỗng khi màn hình chưa làm xong. */
  path: string;
  /**
   * Thuộc tính `d` của icon, vẽ trong khung 20x20 và tô bằng nét (stroke).
   * Bắt buộc có: lúc thu gọn cột thì chữ bị ẩn, chỉ còn icon để nhận ra mục.
   */
  icon: string;
  /**
   * Chỉ tô sáng khi URL khớp ĐÚNG BẰNG NHAU.
   *
   * Mặc định mục khớp cả route con, để /posts/12 vẫn tô sáng mục danh sách.
   * Nhưng /resume-templates/create là màn ANH EM của /resume-templates chứ
   * không phải trang con của nó, nên mục danh sách phải khớp chính xác, không
   * thì cả hai mục cùng sáng.
   */
  exact?: boolean;
  children?: Menu[];
}
