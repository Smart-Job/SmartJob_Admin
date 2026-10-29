# ---------- Giai đoạn 1: build ----------
FROM node:20-alpine AS build

WORKDIR /app

# Cài dependency trước, tách khỏi source code. Sửa code mà package.json không đổi
# thì Docker dùng lại lớp cache này, khỏi npm ci lại từ đầu.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Thay URL backend bằng một chỗ giữ chỗ, để lúc chạy container mới điền vào.
# Nhờ vậy một image dùng được cho cả dev / staging / production, không phải
# build lại mỗi khi đổi backend.
#
# File là app.constants.ts, KHÔNG phải app.config.ts: hằng số đã được tách ra
# file riêng để phá chu trình import (app.config -> app.routes -> component ->
# service -> app.config). Đổi chỗ khai API_URL thì phải sửa dòng dưới đây theo.
#
# grep -q là chốt an toàn: sed không báo lỗi khi không khớp gì, nên nếu thiếu
# nó thì image sẽ build xong với URL backend cắm cứng và chỉ phát hiện lúc chạy.
RUN sed -i "s#^export const API_URL = .*#export const API_URL = '__API_BASE_URL__/api/v1/';#" src/app/app.constants.ts \
    && grep -q "__API_BASE_URL__" src/app/app.constants.ts

RUN npm run build

# ---------- Giai đoạn 2: phục vụ ----------
FROM nginx:1.27-alpine

# URL backend mặc định. Ghi đè lúc chạy bằng -e API_BASE_URL=...
ENV API_BASE_URL=https://api.phhjob.click

COPY nginx.conf /etc/nginx/conf.d/default.conf

# Angular 17 xuất file tĩnh vào dist/<tên project>/browser
COPY --from=build /app/dist/qlbs/browser /usr/share/nginx/html

# Image nginx chính thức tự chạy mọi script trong /docker-entrypoint.d/ lúc khởi
# động, nên không cần khai báo lại ENTRYPOINT.
COPY docker-entrypoint.sh /docker-entrypoint.d/40-smartjob-api-url.sh
RUN chmod +x /docker-entrypoint.d/40-smartjob-api-url.sh

EXPOSE 80
