# CLAUDE.md — Quản trị thông báo (HKD)

File này cụ thể hóa `Desktop/CLAUDE.md` cho dự án này và được ưu tiên khi hai file khác nhau. Bối cảnh sản phẩm nằm ở `PRODUCT.md`, hệ thống thiết kế ở `DESIGN.md`; đọc phần liên quan của hai file trước khi sửa UI. File này chỉ quy định cách phối sáu skill thiết kế: `impeccable`, `design-taste-frontend` (taste), `unslop`, `modern-web-guidance`, `motion`, `humanizer`.

## Dự án trong một đoạn

App nghiệp vụ (dashboard), không phải landing page. Người dùng là cán bộ Thuế thành phố Hà Nội, chủ yếu dùng máy bàn, đôi khi xem nhanh trên điện thoại. Ba cấp quyền: lãnh đạo cơ sở, lãnh đạo tổ, cán bộ. Stack trong `web/`: React 19 + TypeScript + Vite, shadcn/ui (Radix + Tailwind CSS 4), Sonner, ECharts, TanStack Query, `motion` (`motion/react`). Dữ liệu là mock phía client (ví dụ `web/src/features/hkd/hkdApi.ts`), toàn bộ là dữ liệu minh họa.

## Nguồn đúng và thứ tự ưu tiên

1. Yêu cầu trực tiếp của người dùng trong phiên.
2. `PRODUCT.md`: quyền, định nghĩa chỉ tiêu, giả định đã ghi, phần "Chưa làm".
3. `DESIGN.md`: frontmatter màu (đồng bộ từ `:root` trong `web/src/styles/styles.css` và `web/src/shared/theme.ts`) là nguồn màu đúng. Các mục có ngày muộn hơn thay mục cũ; mục ghi "không còn áp dụng" là lịch sử.
4. Logic UX (impeccable).
5. Gợi ý của taste, unslop, motion, humanizer.

Khi một skill gợi ý ngược với `DESIGN.md` (ví dụ unslop bỏ hover nâng card, trong khi `DESIGN.md` giữ nâng 2px theo yêu cầu người dùng), giữ `DESIGN.md` và nêu điểm lệch trong báo cáo. Không tự đổi token, font, palette hay bố cục đã chốt chỉ vì skill khuyên.

## Vai trò từng skill trong dự án này

| Skill | Dùng để | Trong HKD cần lưu ý |
|---|---|---|
| `impeccable` | Chủ trì UX: flow, hierarchy, trạng thái, tiêu chí nghiệm thu, critique/audit | `PRODUCT.md` và `DESIGN.md` đã theo schema của impeccable; không chạy `init` hay `document` để ghi đè. Dùng `shape` cho màn/flow mới, `critique`/`audit` để đánh giá, `harden` cho trạng thái lỗi/rỗng/nhãn dài, `clarify` cho nhãn và thông báo, `adapt` cho mobile, `layout`/`typeset` cho lỗi nhịp và chữ. Sửa nhỏ không bắt đầu bằng `shape` |
| `design-taste-frontend` | Đối chiếu hướng thị giác và độ nhất quán của hệ thống | Skill viết cho trang marketing. Với app này chỉ tham khảo `references/system.md` (token, nút, form, bàn phím), `icons.md`, `copy-tells.md`, `copy-voice.md`, `perf.md`. Không áp dụng hero, ảnh chụp, shader, moments, số chữ mỗi màn hay `gate.mjs --start`/`consistency.mjs` cho màn nghiệp vụ. Bản 2.5.1 đang cài không có `references/app-screens.md` hay cờ `--app` |
| `unslop` | Chủ trì visual khi màn có dấu hiệu AI hoặc thiếu nhất quán | Brand đã chốt (đỏ Pantone 199 C, logo Thuế Hà Nội), nên mặc định là **polish mode**: lấy hướng từ brand hiện có, chỉ sửa những gì audit `references/signs.md` tìm thấy. Không làm hero, "one bright element" hay hình minh họa cho màn nghiệp vụ. Giữ màu trạng thái và màu chuỗi biểu đồ khi mang nghĩa. Giữ credit CC BY 4.0 của Damir Sokolovsky (@heydamir) khi chép hoặc chuyển thể nội dung skill |
| `modern-web-guidance` | Tra cách làm HTML/CSS/JS hiện hành trước khi viết code client | Bắt buộc trước khi sửa UI. Mỗi truy vấn một khả năng, 2–5 từ tiếng Anh, không kèm tên framework hay tên màn. Áp guide vào Radix/shadcn đang dùng: không thay component Radix bằng phần tử native chỉ vì guide dùng vanilla, chỉ lấy hành vi, accessibility và fallback |
| `motion` | Thiết kế và kiểm tra chuyển động | Theo bảng "Chuyển động" trong `DESIGN.md` và token sẵn có; dùng `motion/react`, không thêm thư viện animation khác. MotionScore audit là tính năng Motion+ (trả phí), thiếu tài khoản thì kiểm tra bằng đọc code và quay khung hình |
| `humanizer` | Biên tập chữ trên UI, tài liệu và báo cáo | Skill viết cho tiếng Anh; với tiếng Việt áp các mẫu cấu trúc (nhấn giả, bộ ba ép, thổi phồng, in đậm tràn lan, câu chốt thừa), không áp danh sách từ tiếng Anh. Không sửa code, lệnh, đường dẫn, trích dẫn hay thuật ngữ nghiệp vụ |

Mỗi nhiệm vụ chỉ một skill chủ trì phần visual: `unslop` khi chỉnh màn hiện có (trường hợp phổ biến nhất ở dự án này), `design-taste-frontend` chỉ khi người dùng yêu cầu redesign hẳn một màn. Skill còn lại chỉ góp nhận xét, không đưa ra phương án cạnh tranh.

## Tuyến xử lý theo loại yêu cầu

| Yêu cầu | Trình tự |
|---|---|
| Thêm màn, tab hoặc flow mới | `impeccable shape` (flow, cấu trúc, quyền theo 3 cấp, trạng thái tải/rỗng/lỗi/thành công) → `modern-web-guidance` cho từng pattern (bảng, dialog, form, combobox…) → dựng bằng component có sẵn trong `web/src/shared` và token hiện có → `humanizer` cho nhãn và thông báo → `motion` nếu có chuyển trạng thái cần giải thích → kiểm chứng |
| "Trông AI", "bớt generic", "unslop" | Chụp hiện trạng → `unslop` audit theo `signs.md` → trình audit và hướng (5 dòng, dựa trên brand hiện có), chờ người dùng đồng ý trừ khi họ đã bảo cứ làm → sửa theo thứ tự pass của unslop → `humanizer` ở pass Copy → kiểm chứng |
| Lệch spacing, cỡ chữ, màu, bo góc | Đo/chụp vùng lỗi → sửa theo thang chữ 11/12/13/14/16/18/22–24 và token trong `DESIGN.md` → tra `modern-web-guidance` nếu đụng CSS mới. Không chạy `shape`, không đổi hướng |
| Review hoặc audit | `impeccable critique` hoặc `audit`, thêm checklist của unslop khi hỏi về độ "AI". Chỉ trả phát hiện và đề xuất, không tự sửa code |
| Chỉ sửa câu chữ | `impeccable clarify` quyết định cần nói gì, `humanizer` chỉnh cách nói. Kiểm tra lại xuống dòng ở 360px nếu chữ nằm trên UI |
| Thêm hoặc sửa chuyển động | Chốt trạng thái và trình tự → `modern-web-guidance` → `motion` → quay khung hình và thử `prefers-reduced-motion` |

## Quy tắc riêng của dự án mà mọi skill phải giữ

**Dữ liệu và nghiệp vụ**
- Không tự tạo số liệu, định nghĩa chỉ tiêu hay tính năng. Thiếu số thì hiện "—" kèm chú thích. Mock mới phải nằm trong file `*Api.ts` của feature, seed cố định, và ghi giả định vào `PRODUCT.md`.
- Giữ nguyên thuật ngữ: "Đã tiếp nhận" (không đổi thành "Đã giao"), NNT, HKD, Thuế cơ sở, lãnh đạo cơ sở, lãnh đạo tổ, cán bộ, tên chỉ tiêu trong `PRODUCT.md`.
- Phần do nhóm thiết kế tự đề xuất gắn badge "Đề xuất" nhỏ cạnh tiêu đề; không dùng khối ghi chú chiếm cả dòng, không dùng nhãn "Giả lập".
- UI chỉ ẩn/hiện thao tác theo quyền; mọi thay đổi phải đúng cho cả 3 cấp tài khoản xem thử.
- Không hiện mã nhóm (D1a, D2…), cron, biến môi trường, token, tên queue trên giao diện.
- Tính năng ẩn bằng cờ trong `web/src/shared/lib/features.ts` (`routing`, `aiQa`); không xóa code bị ẩn.

**Định dạng và chữ**
- Số `10.000`, ngày `dd/MM/yyyy`, giờ 24h, giờ Việt Nam. Số trong bảng và KPI dùng `tabular-nums`.
- Câu chữ ngắn, cụ thể, giọng hành chính trung tính; không dấu chấm than, không chào hỏi, không quảng cáo. Nhãn thao tác nói rõ phạm vi và tác động ("Hủy phần chưa gửi", "Áp dụng cho đợt này").
- Hộp thoại xác nhận nói rõ chuyện gì sẽ xảy ra và có hiệu lực khi nào (nguyên tắc 3 và 4 trong `PRODUCT.md`).
- **Không bao giờ để một từ hoặc một mẩu câu đứng riêng một dòng.** Khi chữ xuống dòng, dòng cuối phải có ít nhất 3 từ (không để "mốc này", "NNT", "của cán bộ" rơi xuống một mình). Nhãn ngắn (nút, pill, tiêu đề cột, nhãn KPI, mục điều hướng, nhãn ô nhập) phải nằm trọn một dòng; câu một dòng không bị bẻ thành hai.
  - Cách xử lý theo thứ tự: rút gọn chữ (bỏ từ thừa, dùng tên ngắn đã duyệt) → nới khung chứa hoặc đổi bố cục (đưa phần phụ xuống dòng riêng có chủ đích, giảm cột) → `text-wrap: balance` cho tiêu đề và nhãn nhiều dòng. Body đã có `text-wrap: pretty` nhưng chỉ tránh được một từ mồ côi, không đủ cho mẩu 2 từ.
  - Không giảm cỡ chữ xuống dưới thang chữ của `DESIGN.md`, không cắt bằng dấu "…" thông tin cần đọc, không dùng `white-space: nowrap` làm tràn ngang để né lỗi này.
- **Không gắn số đếm trong ngoặc cạnh tiêu đề, tên mục, nút hay trạng thái** ("Theo khung giờ (5)", "Kết quả hồ sơ (117 hộ)", "Xem danh sách (274.432)", "(còn 112)", "(30 ngày)" sau khoảng ngày). Số cần đọc thì đặt ở ô số, cột hoặc câu riêng. Ngoặc chỉ dùng cho định nghĩa ngưỡng hoặc phạm vi ("Sắp hạn (0–7 ngày)", "Đúng hạn (≤ 48 giờ)", "(cấp xã)").

**Màu và hình**
- Đỏ brand chỉ dành cho "của mình" hoặc "cần xử lý": quá hạn, thất bại, danh sách phải đi nhắc, mốc hoặc đơn vị đang xem. Biểu đồ một chuỗi dùng cột trung tính `#CBD5E1`. Vàng `#FEDB00` chỉ dùng trên nền đỏ đậm.
- Nền app Ghost White `#F8F8FF`, thẻ trắng, bo 12px, bóng theo `--shadow-card` / `--shadow-card-hover` / `--shadow-control`.
- Focus ô nhập: viền brand + quầng 3px; nút và mục điều hướng: viền ngoài 2px.
- Không dùng chữ gạch chân, gradient, glow, emoji trong UI, nhãn chữ hoa giãn chữ.

**Chuyển động** (token trong `styles.css` và `web/src/shared/lib/motion.ts`)
- `--dur-fast` 120ms cho phản hồi nhỏ, `--dur-state` 180ms cho đổi trạng thái, `--dur-overlay` 240ms cho drawer/modal, easing `--ease-out`.
- Chỉ animate `transform`, `opacity`, màu. Không nảy, không lặp, không đếm số, không cho card xuất hiện lần lượt, không chạy lại hiệu ứng sau mỗi lần lọc.
- Đổi bộ lọc: giữ số cũ, làm mờ và khóa bấm tới khi có số mới; lần tải đầu dùng skeleton.
- Tắt dịch chuyển khi `prefers-reduced-motion`; nội dung và thao tác vẫn đủ.

## Cách gọi công cụ (Windows)

- `modern-web-guidance`: `npx.cmd -y modern-web-guidance@latest search "<query>" --skill-version <bản trong SKILL.md>`, rồi `retrieve "<id>"`. Đọc `SKILL.md` để lấy đúng `--skill-version` trước khi gọi. Cần mạng; offline thì thử `--offline` và nêu giới hạn.
- `motion`: tra tài liệu qua MCP `motion` (`search-motion-docs`) trước khi viết animation.
- Đường dẫn cài: `~/.claude/skills/{impeccable,motion}`, `~/.agents/skills/{design-taste-frontend,modern-web-guidance,humanizer}` (symlink từ `~/.claude/skills`), unslop trong `~/.claude/plugins/cache/heydamir/unslop/…/skills/unslop`. Xác minh đường dẫn script trước khi chạy.
- Chụp màn hình và đo trên trình duyệt: dùng skill `design-ops` như công cụ kiểm chứng (không nằm trong bộ sáu, không quyết định hướng visual).
- Thư mục `.impeccable/` và `.taste-skill/` chứa kết quả của các lần chạy trước; dùng để đối chiếu, không xóa.

## Kiểm chứng trước khi bàn giao

1. `cd web && npm run check` (typecheck + oxlint) và `npm run build` phải qua. Dev server chạy ở `http://localhost:5200`.
2. Chụp trước khi sửa, sau khi sửa chụp lại cùng viewport: 360, 390, 768, 1024, 1440px. Không cuộn ngang toàn trang; bảng rộng cuộn trong vùng riêng.
3. Thử bằng cả 3 tài khoản xem thử: Nguyễn Minh An (lãnh đạo cơ sở), Trần Thu Hà (lãnh đạo tổ), Lê Văn Bình (cán bộ).
4. Kiểm tra trạng thái đang tải, rỗng, lỗi, thành công của vùng đã sửa; nhãn dài, số lớn, chữ có dấu không bị cắt; phóng to chữ. Soát ảnh chụp ở mọi viewport: không dòng nào chỉ có một từ hoặc mẩu câu 1–2 từ, nhãn ngắn không bị xuống dòng.
5. Bàn phím: Tab đúng thứ tự, focus nhìn thấy, Esc đóng drawer/modal và trả focus. Vùng chạm ≥44px, input mobile ≥16px, tương phản ≥4.5:1.
6. Gom lỗi desktop và mobile trong một đợt, sửa một lượt, kiểm lại tối đa một đợt nữa. Không mở thêm vòng chỉ để đổi gu.
7. Nếu thiếu trình duyệt, mạng hoặc công cụ trả phí, nói rõ phần nào chưa kiểm được. Không tuyên bố đã kiểm thử khi chưa chạy.

## Ghi lại quyết định

- Quyết định thiết kế mới ghi vào `DESIGN.md`, quyết định nghiệp vụ hoặc giả định ghi vào `PRODUCT.md`, theo cách đang dùng: tiêu đề kèm ngày `dd/MM/yyyy`, nói rõ thay quy tắc nào, ai yêu cầu, phần nào chưa xác nhận.
- Đổi màu thì cập nhật cả `styles.css`, `theme.ts` và frontmatter `DESIGN.md`.
- Khi bàn giao: nêu thay đổi, cách đã kiểm chứng, giới hạn còn lại, quyết định cần người dùng chốt, và một nhiệm vụ thử với người dùng cho phần UX chưa xác nhận.
