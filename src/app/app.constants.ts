// Hằng số dùng chung toàn ứng dụng.
//
// PHẢI nằm riêng khỏi app.config.ts. app.config.ts import app.routes, mà
// app.routes import các component, mà component lại import service — nên nếu
// hằng số đặt trong app.config thì service import về sẽ đóng thành vòng:
//
//   app.config -> app.routes -> login.component -> language-switcher
//              -> languageService -> app.config            ⟲
//
// Vòng đó làm bundler đánh giá module khi module kia chưa xong, và component
// trong imports: [...] có thể còn undefined, sinh ra lỗi khó lần:
//   TypeError: Cannot read properties of undefined (reading 'ɵcmp')
//
// Giữ file này KHÔNG import gì từ trong dự án.

export const API_URL = 'https://api.phhjob.click/api/v1/';

export const GOOGLE_CLIENT_ID = '881169755601-72svkhb53i1igp69p2s26e4it1ddoa5e.apps.googleusercontent.com';

export const SUPPORTED_LANGUAGES = ['vi', 'en'] as const;
export const DEFAULT_LANGUAGE = 'vi';
