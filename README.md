# Điện Việt Nam 2000–2025: dự án biểu đồ tĩnh

Trang HTML/CSS/JS tĩnh, phong cách Apple tối giản, trực quan hóa sản lượng điện Việt Nam theo nguồn và so sánh với ASEAN bằng 8 dạng biểu đồ tương tác.

## Chạy

Mở `index.html` bằng trình duyệt. Không cần build, không cần mạng (chỉ font Inter tải từ Google Fonts, thiếu mạng thì dùng font hệ thống).

Nếu muốn chạy qua server cục bộ: `npx http-server .` rồi mở `http://localhost:8080`.

## Cấu trúc

```
index.html                 Nội dung, các section
css/style.css              Giao diện (sáng/tối theo hệ thống)
js/data.js                 Dữ liệu đã trích (window.DATA), sinh từ owid-energy-data.csv
js/charts.js               8 biểu đồ viết tay bằng SVG/HTML, không dùng thư viện chart
js/app.js                  Kết nối điều khiển, bảng số liệu, nhận xét, Lenis + Motion
js/vendor/motion.js        Motion 11.11.17 (bản vanilla của Framer Motion), UMD
js/vendor/lenis.min.js     Lenis 1.1.18 (smooth scroll)
data/*.csv                 Bảng số liệu trích xuất (Việt Nam, ASEAN)
```

## Dữ liệu

- Nguồn: Our World in Data, Energy dataset, https://github.com/owid/energy-data (CC BY 4.0), tổng hợp từ Ember và Energy Institute Statistical Review of World Energy.
- File gốc `owid-energy-data.csv`: 23.377 dòng × 130 cột, tải ngày 10/12/2026.
- "Khác" = dầu + sinh khối + tái tạo khác. Nhu cầu = sản lượng + nhập khẩu ròng.
- Số liệu 2025 là sơ bộ [cần xác nhận]. Indonesia, Myanmar, Lào, Brunei chưa có 2025 nên phần ASEAN dừng ở 2024.

## Biểu đồ và tương tác

| # | Dạng | Góc nhìn | Tương tác |
|---|------|----------|-----------|
| Hero | Area | Tổng sản lượng 25 năm | Crosshair, KPI đếm số, parallax khi cuộn |
| 1 | Line | Xu hướng | Chọn khoảng năm, bật đường nhu cầu, tooltip, bảng số liệu |
| 2 | Stacked area | Cơ cấu theo thời gian | Đổi TWh/%, ẩn hiện từng nguồn |
| 3 | Donut | Tỷ trọng một năm | Thanh trượt năm, nút Phát, hover phóng to lát |
| 4 | Grouped column | So sánh hai năm | Chọn năm A, năm B, chênh lệch |
| 5 | Ranked bar | Xếp hạng ASEAN | 4 chỉ số, thanh trượt năm, Phát, sắp xếp lại có hiệu ứng |
| 6 | Bubble scatter | Tương quan | Thanh trượt năm, Phát (chuyển động mượt), vệt hành trình Việt Nam |
| 7 | Heatmap | Mẫu hình 26 năm × 6 nguồn | Hover từng ô |
| 8 | Multi-line | So sánh xu hướng nhóm | Ẩn hiện từng đường, crosshair |

Bảng màu 6 nguồn đã kiểm tra độ tách màu cho người mù màu (CVD) ở cả nền sáng và tối. Hiệu ứng tự tắt khi hệ thống bật "giảm chuyển động".
