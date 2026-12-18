# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + TypeScript + Vite, shadcn/ui (Radix + Tailwind CSS 4), Sonner, Apache ECharts, TanStack Query, thư viện Motion (motion/react). Xác nhận ngày 02/11/2026. Dữ liệu là mock API phía front-end (có độ trễ, có thể giả lỗi) cho tới khi backend bổ sung API quản trị.

## Users

Ba cấp tài khoản (thay cho Quản trị trung tâm / Cán bộ đơn vị / Chỉ đọc, chốt 03/11/2026 theo bảng yêu cầu chức năng mục 4–5):

- **Lãnh đạo cơ sở** — chọn xem toàn bộ 25 Thuế cơ sở hoặc từng Thuế cơ sở; sửa thiết lập; duyệt, tạm dừng, hủy đợt gửi; đổi vai trò, tổ và trạng thái tài khoản cán bộ.
- **Lãnh đạo tổ** — xem thống kê của tổ mình, lọc theo cán bộ trong tổ; xem thiết lập và danh sách tài khoản của tổ (không sửa).
- **Cán bộ** — chỉ xem thống kê của NNT mình phụ trách; xem thiết lập (không sửa); không có màn Tài khoản.

Bối cảnh: cán bộ thuế làm việc trên máy bàn tại cơ quan, đôi khi kiểm tra nhanh trên điện thoại.

## Product Purpose

"Quản trị thông báo" — web riêng để thiết lập và theo dõi hệ thống thông báo Engagement gửi tới người nộp thuế (NNT) hộ kinh doanh qua iHanoi. Sáu màn: **Thống kê**, **Gửi thông báo**, **Mẫu tin**, **Kênh gửi**, **Thiết lập** (trước đây gọi là Cấu hình, đổi tên 04/11/2026; đường dẫn `#/thiet-lap`, link cũ `#/cau-hinh` vẫn mở đúng màn) và **Tài khoản** (màn Tài khoản thêm ngày 03/11/2026, chỉ lãnh đạo thấy). Thành công là cán bộ trả lời được: nhóm nào đang bật, job chạy lúc nào, gửi lúc nào, đợt nào đang gửi/lỗi, và thay đổi có hiệu lực khi nào.

## Operating Context

- Chi tiết, xem trước, lịch sử, xác nhận mở bằng drawer/modal/overlay trong hai màn; không có trang phụ.
- **Đăng nhập (09/11/2026, mock):** màn chia đôi (cột thương hiệu đỏ brand / cột form); nhận 3 tài khoản xem thử, mật khẩu bất kỳ; chọn tài khoản xem thử là vào luôn. Chuyển cảnh sang trang chủ: logo + tên gom vào giữa (560ms) → chờ ≥1,6s kèm ba chấm, tới khi trang chủ tải xong → logo bay về đúng hộp logo thật (620ms) → lớp che đỏ `#B5002B` mở lỗ tròn từ tâm logo (980ms). Đăng xuất (chiều ngược): lớp che khép lỗ tròn về tâm logo trên trang chủ (720ms) → logo bay về hộp logo màn đăng nhập (620ms), màn đăng nhập hiện dần; tổng ~1,4s, không có pha chờ. Giảm chuyển động: chỉ fade. Thời lượng theo yêu cầu, chưa kiểm chứng với người dùng; khi nối Keycloak/OIDC cần xác định lại điểm bắt đầu chuyển cảnh.
- Thông báo tự động (Engagement) dùng mẫu cố định, chỉ xem trước. Gửi chủ động dùng màn Mẫu tin: soạn nháp → áp dụng (05/11/2026).
- Giờ Việt Nam, số `10.000`, ngày `dd/MM/yyyy`, giờ 24h.

## Capabilities and Constraints

- Nguồn đặc tả: `web_quan_tri_engagement_views_va_mockup_stitch.md`.
- Quyền kiểm tra ở backend; UI ẩn nút ghi theo vai trò. Phạm vi xem trên URL bị giới hạn theo quyền; sửa link không mở rộng được phạm vi.
- Phạm vi số liệu đi theo cán bộ phụ trách NNT: đổi tổ của cán bộ thì NNT của cán bộ đó chuyển sang tổ mới. Mỗi tổ một lãnh đạo tổ.
- Đợt gửi chung cho cả cơ sở: không tách số liệu đợt theo tổ/cán bộ, chỉ lãnh đạo cơ sở thao tác.
- **Thời gian phản hồi trung bình** = từ lúc tạo thông báo tới khi iHanoi xác nhận đã giao, chỉ tính thông báo đã giao; tách hai chặng Tạo → gửi và Gửi → giao.
- Chưa làm: giao lại NNT giữa cán bộ, tạo/xóa tài khoản, xuất lịch sử hỏi đáp AI (yêu cầu mục 4–5 nhưng ngoài dữ liệu của web này).
- Không đưa cron, biến môi trường, token, tên queue lên form.
- Không có gửi lại hàng loạt hay endpoint simulate. Gửi chủ động có từ 05/11/2026 (xem dưới).

### Phần Notification Center (thêm 05/11/2026, theo `web/doc/Notification Center Service.md`)

Engagement (rà soát nghĩa vụ, tự lập đợt) là hệ thống nghiệp vụ gửi qua Notification Center; ba màn mới thuộc giao diện Notification Center:

- **Gửi thông báo:** chọn người nhận (nhóm NNT theo điều kiện / cả tổ / từng NNT) → kênh → mẫu tin hoặc tự soạn → xem trước (số gửi, số bỏ qua kèm lý do, chia lô 100 NNT) → gửi; theo dõi tiến độ từng kênh, từng người nhận, từng lần thử; hủy phần chưa gửi. Bấm gửi lại dùng cùng khóa, không tạo lần gửi trùng.
- **Mẫu tin:** nháp → áp dụng (bắt buộc lý do); nội dung đã áp dụng không sửa lại; lần gửi đã tạo giữ nội dung cũ. Chữ trên giao diện (16/11/2026): trạng thái Đang áp dụng / Chưa áp dụng / Có thay đổi chưa áp dụng; khối "Lịch sử thay đổi" ghi Lần N + Đang áp dụng / Đã thay thế / Bản nháp, dòng đầu là nội dung thay đổi, dòng sau là người và thời điểm; nút "Áp dụng". Cùng bộ từ với Lịch sử thay đổi ở Thiết lập.
- **Kênh gửi:** Hộp thư, iHanoi đang hoạt động; Email, Zalo chưa kết nối. Lãnh đạo cơ sở tạm dừng / ngắt khẩn cấp (bắt buộc lý do); ngắt khẩn cấp hủy tin đang chờ, không tự chuyển kênh.
- **Quyền:** lãnh đạo cơ sở gửi toàn cơ sở, được tự soạn, sửa mẫu và kênh; lãnh đạo tổ gửi trong tổ mình theo mẫu, chỉ xem mẫu và kênh; cán bộ chỉ xem các lần gửi có NNT mình phụ trách.
- **"Đã tiếp nhận" thay "Đã giao":** iHanoi chưa xác minh có xác nhận tin đã tới máy, nên mức cao nhất là "đã tiếp nhận". Tin "chưa rõ" (hết giờ chờ) không tự gửi lại để tránh gửi trùng.
- Chưa làm: quản lý policy theo loại thông báo (kênh gửi ngay, kênh dự phòng, người dùng được tắt kênh), đối soát thủ công tin "chưa rõ", gửi lại có kiểm soát (DLQ), Email/Zalo thật.
- Đã giao (DELIVERED) là tập con của Đã gửi Noti (SENT); không cộng lẫn lỗi giao vào Gửi thất bại.
- NNT có thông báo trong kỳ ≠ NNT còn nghĩa vụ.

### Phần Quản lý HKD (thêm 06/11/2026, dữ liệu minh họa)

Người dùng yêu cầu 4 nhóm chức năng và đồng ý làm bằng mock trước. Mock nằm ở `web/src/features/hkd/hkdApi.ts` (seed cố định); **mọi con số, định nghĩa nhóm và thời gian xử lý đều là giả định, chưa đối chiếu nghiệp vụ hay nguồn dữ liệu thật.**

- **Chỉ tiêu hằng ngày:** tờ khai tiếp nhận, tỷ lệ xử lý thành công, tỷ lệ nộp thuế theo hồ sơ, số hộ đăng ký app nhưng chưa nộp tờ khai; theo 30 ngày, 8 tuần và theo đơn vị. Giả định: "theo cơ quan thuế" = theo đơn vị quản lý (tổ hoặc cán bộ), vì cơ sở chỉ có một cơ quan thuế.
- **Cơ cấu và tuân thủ:** theo địa bàn (5 phường minh họa), doanh thu năm, loại hình kinh doanh; 4 nhóm loại trừ nhau: đã tuân thủ đầy đủ / còn thiếu tờ khai / còn nợ thuế / thiếu tờ khai và nợ thuế. Thêm 3.600 HKD tuân thủ đầy đủ ngoài 6.200 NNT của mục 5 để có nhóm "đủ".
- **Nợ thuế:** số HKD nợ, tổng nợ, nợ quá hạn; xu hướng 12 tháng; báo cáo định kỳ theo tháng tải về dạng Excel (.xlsx). Số tháng trước suy theo xu hướng minh họa.
- **Hỗ trợ HKD:** yêu cầu 30 ngày theo cán bộ, địa bàn, loại; trạng thái mới / đang xử lý / chờ bổ sung / đã giải quyết / từ chối; danh sách chờ HKD bổ sung.
- **Nhắc việc (mục 5, thêm 06/11/2026):** thống kê 4 loại nhắc: sắp đến hạn (nghĩa vụ khai/nộp còn 0–7 ngày), quá hạn chưa làm, việc phải làm (nghĩa vụ đã phát sinh, còn trên 7 ngày tới hạn), sắp đạt ngưỡng doanh thu (doanh thu từ đầu năm đạt mức "gần ngưỡng" trong Thiết lập, mặc định 80%, của mốc 1 / 3 / 50 tỷ). Mỗi loại có HKD đã nhắc, thông báo đã gửi, tỷ lệ đã tiếp nhận, HKD hoàn thành sau nhắc, HKD còn phải nhắc; biểu đồ 30 ngày; bảng theo mốc doanh thu (nút sang Thiết lập) và theo đơn vị. Số HKD theo hạn lấy từ cùng dữ liệu NNT với Thống kê; số thông báo, tỷ lệ tiếp nhận và tỷ lệ hoàn thành là hệ số giả định. Giả định: "phải làm một việc" = nghĩa vụ trong hạn (chưa tới cửa sổ sắp hạn); "hoàn thành sau nhắc" không áp dụng cho ngưỡng doanh thu. **Tên hiển thị (13/11/2026):** ba loại nhắc theo hạn dùng đúng tên mức ưu tiên của Danh sách nghĩa vụ: Sắp hạn, Quá hạn, Còn trong hạn ("việc phải làm" trong yêu cầu = Còn trong hạn). Bảng hiệu quả nhắc: cả hàng bấm được, mở Danh sách nghĩa vụ lọc đúng mức; không còn dòng ngưỡng doanh thu (đã có bảng riêng).
- **Phạm vi:** giống Thống kê (lãnh đạo cơ sở chọn toàn bộ hoặc từng Thuế cơ sở, lãnh đạo tổ xem cả tổ hoặc từng cán bộ trong tổ, cán bộ cố định NNT mình phụ trách).
- Chưa có: nguồn dữ liệu tờ khai, nợ, yêu cầu hỗ trợ thật; định nghĩa chính thức "xử lý thành công", "nộp thuế theo hồ sơ"; báo cáo định kỳ theo mẫu biểu của cơ quan thuế; lọc theo khoảng thời gian.
- **Nhãn Đề xuất (12/11/2026, yêu cầu người dùng, thay quy tắc nhãn trước đó):** bỏ toàn bộ nhãn Giả lập vì mọi số liệu của bản mẫu đều là dữ liệu giả, ai dùng cũng biết. Không dùng khối ghi chú chiếm cả dòng; chỉ đặt badge "Đề xuất" nhỏ cạnh tiêu đề hoặc nhãn chỉ số của phần do nhóm thiết kế tự đặt (bộ KPI hỗ trợ, nhóm trạng thái/loại yêu cầu, công thức và kỳ thống kê, phân nhóm tuân thủ, nợ bình quân, mẫu báo cáo, định nghĩa nhắc việc, quy tắc ngày nghỉ, mức quá hạn, OTP, dấu hiệu bất thường). Giải thích nằm trong tooltip của badge (rê chuột, focus hoặc chạm). Ô KPI có badge thì badge thay cho icon ⓘ. Badge không có nghĩa là đã được duyệt.

## Brand Commitments

- Tên sản phẩm trên UI: **Quản trị Hộ Kinh Doanh**.
- Logo: biểu trưng Thuế thành phố Hà Nội (`logo/images.jpg`, bản tròn nền trong suốt ở `web/public/logo-thue-ha-noi.png`, favicon `web/public/favicon.png`), kèm dòng "Thuế thành phố Hà Nội" dưới tên sản phẩm.
- Brand theo logo (03/11/2026): đỏ **Pantone 199 C `#D50032`** / hover `#B5002B` / active `#950023` / subtle `#FDF0F3`; vàng **Pantone 108 C `#FEDB00`** chỉ dùng trên nền đỏ đậm (mục đang mở ở sidebar). Mã Pantone là màu gần nhất đo từ ảnh logo, **chưa đối chiếu cẩm nang nhận diện chính thức**; các bậc hover/active/subtle pha từ 199 C. Phần còn lại giữ token 02/11/2026: nền app `#F8F8FF` (Ghost White, từ 16/11/2026), card `#FFFFFF`, viền `#E2E8F0` / hover `#94A3B8`; chữ `#0F172A` / `#64748B`; success `#10B981`, warning `#F59E0B`, danger `#7F1D1D`. Chữ trên màu dùng cặp tương phản đã mô tả tại mục “Màu và phản hồi hiện hành” trong DESIGN.md.
- Phong cách corporate theo mẫu cập nhật 02/11/2026: card dashboard bo 12px, bóng nhẹ khi nghỉ; hover viền Slate 400, bóng nổi và nâng 2px. Nút chính chữ trắng, hover Red 700, active Red 800 và scale 0,98. Đây là yêu cầu thay thế quy tắc flat trước đó.
- Sidebar desktop 272px (tăng từ 240px ngày 04/11/2026: logo 36px, tên 14px đậm một dòng (đổi 18/12/2026 khi tên thành "Quản trị Hộ Kinh Doanh"; trước đó logo 40px, tên 16px), mục điều hướng 15px cao 46px kèm icon 18px); nút thu gọn đặt cạnh logo; thu gọn là ẩn hẳn. Khi ẩn, hover-peek từ nút mở trên topbar hoặc mép trái (đè lên nội dung, không đẩy layout). Mobile: bottom nav theo các màn được phép xem (tối đa 7 mục với lãnh đạo cơ sở; từ 6 mục chữ nhỏ 11px, một dòng).
- **Đỏ chỉ cho "của mình" hoặc "cần xử lý" (unslop polish 09/12/2026, người dùng duyệt):** số KPI chỉ tô đỏ khi là quá hạn, thất bại hoặc danh sách phải đi nhắc; biểu đồ một chuỗi để cột trung tính `#CBD5E1`, chỉ mốc hiện tại hoặc đơn vị đang xem mang đỏ brand (giống xếp hạng 25 cơ sở). Trục biểu đồ ghi số kiểu `3.500`. Danh sách chỉ gắn nhãn trạng thái cho dòng khác biệt (Tài khoản: chỉ "Tạm khóa"). Biểu đồ tuân thủ dùng bảng màu dịu riêng (`#2F7A50`, `#F2D16B`, `#C8463F`, `#8A2B2B`), không đổi màu đèn giao thông của mức ưu tiên.
- Hover lift áp cho card dashboard và mục điều hướng sidebar; tắt dịch chuyển khi prefers-reduced-motion.
- Không có công tắc giả lập trạng thái trong giao diện. Lần tải đầu hiện skeleton; đổi bộ lọc thì vùng kết quả giữ số cũ, làm mờ và tạm khóa bấm tới khi có số mới (05/11/2026, để giữ vị trí đọc và cấu trúc ổn định).
- Không hiển thị mã nhóm (D1a, D2…) trên giao diện. Màn Thiết lập gồm 4 tab thay cho danh mục 240px của đặc tả 3.1 (lệch đặc tả, chưa được nghiệp vụ xác nhận).
- Bộ lọc Thống kê trên desktop/tablet áp dụng ngay khi chọn (lệch đặc tả 4.1 vốn có nút "Áp dụng bộ lọc"; chưa được nghiệp vụ xác nhận).

## Evidence on Hand

Toàn bộ số liệu, tên NNT, MST, đợt gửi là **dữ liệu minh họa** từ mục 5 đặc tả. Không có nghiên cứu người dùng hay analytics. Không tự tạo số liệu ngoài mục 5, trừ hai phần đã được yêu cầu (03/11/2026) và ghi rõ là minh họa: cơ cấu 3 tổ, 13 tài khoản và phân công NNT cho cán bộ (`web/src/data/org.ts`); độ trễ iHanoi giao 1–20 phút (`web/src/data/mock.ts`).

## Product Principles

1. Số liệu tách bạch: thông báo, NNT, nghĩa vụ không trộn; gửi và giao tách riêng.
2. Không giả dữ liệu: thiếu là "—" kèm chú thích; nhóm chưa sử dụng không cho bật.
3. Thay đổi phải nhìn thấy trước khi áp dụng: xem trước, so sánh trước–sau, lý do, hiệu lực.
4. Không thao tác ngầm: đợt đang chạy giữ thiết lập đã ghi nhận; xác nhận nói rõ tác động thực tế.

## Accessibility & Inclusion

Vùng chạm ≥44px, input mobile ≥16px, tương phản ≥4.5:1, focus rõ, dùng được bằng bàn phím, tooltip mở được bằng chạm, không chức năng nào chỉ có qua hover, tôn trọng `prefers-reduced-motion`. Kiểm tra 360/390/768/1024/1440px.


### Đối chiếu hóa đơn với sổ doanh thu (09/12/2026, dữ liệu minh họa)

- **Yêu cầu người dùng:** mỗi dòng doanh thu trong sổ có ô ghi hóa đơn tương ứng. Hóa đơn bán ra mà không có dòng sổ nào trỏ tới là hóa đơn chưa ghi sổ. Kết quả phải là danh sách cụ thể (hộ nào, hóa đơn số mấy, bao nhiêu tiền) để cán bộ cầm đi nhắc. Không phải hộ nào cũng xuất hóa đơn.
- **Triển khai:** tab "Đối chiếu hóa đơn" trong Quản lý HKD, phạm vi giống các tab khác. Chọn kỳ theo tháng (08–10/2026), tìm theo tên/MST. Mỗi dòng là một hộ: hóa đơn chưa ghi sổ (ký hiệu, số, ngày lập, tiền), tổng tiền, x/y hóa đơn bán ra; xếp theo tiền chưa ghi sổ giảm dần. Excel xuất mỗi hóa đơn một dòng. Mock: `web/src/features/hkd/invoiceApi.ts`.
- **Hộ không xuất hóa đơn** trong kỳ không được đối chiếu và không tính là đã khớp; đếm riêng ở ô "Hộ không xuất hóa đơn". Dòng sổ không ghi hóa đơn (bán lẻ) không tính là sai. Hộ có hóa đơn nhưng chưa ghi dòng sổ nào trong kỳ ghi "Chưa có dòng sổ nào" ngay trong ô tóm tắt dải số hóa đơn (bỏ nhãn riêng ở cột hộ từ 18/12/2026 vì lặp với ô này). Danh sách đầy đủ của một hộ mở ở panel bên phải (toàn màn hình trên mobile), có Excel riêng cho hộ; dòng bảng chỉ hiện tối đa 3 hóa đơn. Lọc nhóm hộ bằng ô chọn trong hàng bộ lọc, không kèm số đếm (yêu cầu người dùng 09/12/2026, thay cho badge): Mọi nhóm hộ / Chưa có dòng sổ nào / Sót một vài hóa đơn; khi lọc nhóm đầu, nhãn trên từng dòng được ẩn. Quy tắc đối chiếu nằm trong tooltip ô KPI "Hóa đơn chưa ghi sổ", không có dòng chú thích dưới bộ lọc.
- **Giả định chưa xác nhận:** hộ doanh thu từ 1 tỷ/năm xuất hóa đơn hằng tháng, hộ nhỏ chỉ một phần xuất; số tiền là tổng tiền thanh toán trên hóa đơn; khớp theo ký hiệu + số hóa đơn; chưa loại hóa đơn bị hủy/thay thế; kỳ tháng hiện tại tính tới ngày dữ liệu cuối nên hóa đơn cuối kỳ có thể chỉ là chưa kịp ghi sổ. Chưa có nguồn hóa đơn điện tử và sổ doanh thu thật.

### Rút gọn theo nghiệp vụ (06/11/2026)

Theo yêu cầu gộp chức năng trùng của người dùng, điều hướng còn 5 mục: Thống kê, Quản lý HKD, Thông báo, Thiết lập, Tài khoản (mục Tài khoản vẫn theo quyền).

- **Thống kê:** chỉ số và xu hướng vận hành gửi; danh sách thông báo. Nút xem đợt mở tab Đợt tự động trong Thông báo; KPI NNT có thông báo mở danh sách nghĩa vụ trong Quản lý HKD, giữ phạm vi và kỳ.
- **Thông báo:** ba tab Gửi chủ động / Đợt tự động / Thư viện mẫu. Gửi chủ động có form tạo và theo dõi kết quả; Đợt tự động giữ duyệt, tạm dừng, tiếp tục, hủy theo quyền; thư viện giữ nháp, áp dụng và lịch sử thay đổi. Chọn mẫu trong form Gửi chủ động; thư viện không có nút gửi. Hai loại gửi giữ trạng thái riêng vì luồng nghiệp vụ khác nhau.
- **Quản lý HKD:** bổ sung Danh sách nghĩa vụ, chuyển cả biểu đồ nghĩa vụ từ Thống kê sang đây. Hiệu quả nhắc việc tập trung số HKD còn việc, đã nhắc, hoàn thành sau nhắc, theo loại/đơn vị/ngưỡng; bỏ biểu đồ và cột kết quả truyền thông báo lặp với Thống kê.
- **Thiết lập:** hai tab Quy tắc nhắc tự động / Kênh gửi; quyền cũ giữ nguyên. Đổi sang Kênh gửi khi có quy tắc chưa lưu phải xác nhận bỏ thay đổi. Nhãn thao tác nêu phạm vi toàn kênh / đợt này / tạo đợt mới.
- Link cũ Mẫu tin, Kênh gửi, Thống kê tab NNT/Đợt gửi vẫn mở nội dung tại vị trí mới, giữ bộ lọc.
- **Đề xuất đã triển khai**, chưa xác nhận bằng thử nghiệm người dùng: kiểm chứng hai nhiệm vụ tìm đợt gửi lỗi và tìm HKD quá hạn chưa hoàn thành; đo chọn đúng nơi bắt đầu, tỷ lệ hoàn thành và thời gian. Không suy diễn dữ liệu nhắc việc minh họa thành số liệu vận hành thực.

### Phân chia giao diện theo view.docx (10/11/2026)

- **Bằng chứng:** `web/doc/view.docx` chia nội dung thành Cán bộ và Lãnh đạo, không yêu cầu thêm mục điều hướng hoặc tab Lãnh đạo.
- **Quyết định triển khai:** dùng các màn nghiệp vụ hiện có và hiển thị theo quyền. Số liệu tổng hợp, so sánh cơ sở và hiệu quả cán bộ nằm trong Thống kê cho lãnh đạo cơ sở; bảng Theo đơn vị nằm trong Quản lý HKD cho lãnh đạo; phân quyền nằm trong Tài khoản. Link `#/lanh-dao` từ bản làm sai mở về Thống kê.
- **Phạm vi xem của lãnh đạo cơ sở:** bộ lọc ở Thống kê và Quản lý HKD dùng 25 Thuế cơ sở (mã A–Y), mặc định Toàn bộ Thuế cơ sở. Kết quả cơ sở có số liệu tổng hợp 25 đơn vị và nhấn đơn vị đang chọn trong bảng xếp hạng. Thống kê thông báo giữ bộ lọc riêng. Dữ liệu chi tiết về thông báo, HKD và cán bộ chỉ có tại Thuế cơ sở 1 trong bản mẫu. Phạm vi toàn bộ ghi rõ phần dữ liệu chi tiết hiện có, còn cơ sở 2–25 hiển thị trạng thái chưa có dữ liệu chi tiết.
- **Chưa xác nhận:** giới hạn quyền so sánh 25 Thuế cơ sở sau giai đoạn mở tạm, mẫu số tỷ lệ nộp tờ khai và chỉ số đánh giá cán bộ. Số liệu tổng hợp hiện là mock 30 ngày đến 28/10/2026, có phạm vi và kỳ riêng với bộ lọc thông báo.

### Ngày nghỉ trong lịch thông báo (12/11/2026)

- **Đề xuất của người dùng, áp dụng ở dạng giả lập**, chờ nghiệp vụ thuế xác nhận:
  - Hạn khai, nộp rơi vào thứ Bảy, Chủ nhật hoặc ngày lễ được lùi sang ngày làm việc kế tiếp. Số ngày quá hạn tính từ hạn đã lùi (ví dụ hạn 20/12/2026 rơi vào Chủ nhật thì tính từ 21/12).
  - Ngày nghỉ lễ không gửi tin theo khung giờ. Nhắc hạn và nhắc chữ ký số gửi vào ngày gần nhất trước kỳ nghỉ; quá hạn, doanh thu, dự báo đổi nhóm gửi vào ngày đầu tiên sau kỳ nghỉ. Khi tin bị dời, số ngày quá hạn và mức quá hạn được tính lại theo ngày gửi thực tế. Mỗi nghĩa vụ chỉ nhận một tin quá hạn trong một ngày.
  - Tin theo sự kiện (kết quả hồ sơ, nộp thuế, chuyển tuyến) vẫn gửi ngay. Cuối tuần vẫn gửi như ngày thường.
  - Hạn trả lời ca chuyển tuyến (1 ngày làm việc) cũng bỏ qua ngày lễ.
- **Giả định:** danh sách ngày lễ 2026–2027 trong `web/src/shared/lib/workdays.ts` là bản tạm, chưa theo thông báo nghỉ lễ chính thức. Cần một nơi quản lý ngày nghỉ theo năm (gồm nghỉ bù, làm bù) ở màn Cấu hình.
- **Hệ quả cần lưu ý:** dời tin sau kỳ nghỉ dài làm dồn khối lượng vào ngày đi làm lại. Trong dữ liệu giả lập, 11/02/2027 (ngày đi làm lại sau Tết) có 2.462 tin, cao nhất tháng; phần lớn ngày khác dưới 1.500 tin. Cần xác nhận khung giờ gửi và kênh iHanoi chịu được mức này, hoặc rải tin ra 2–3 ngày.
- **Kiểm chứng:** đối chiếu với nghiệp vụ các hạn rơi vào ngày nghỉ (20/12/2026, 31/01/2027, 30/04/2027); với dữ liệu thật, đếm số hộ nộp vào ngày làm việc kế tiếp mà hệ thống cũ vẫn đánh dấu trễ.

### Tạm ẩn Chuyển tuyến và Hỏi đáp AI (12/11/2026)

- Theo yêu cầu người dùng, hai tính năng chưa đưa vào sử dụng được ẩn bằng cờ trong `web/src/shared/lib/features.ts`; code giữ nguyên, đổi cờ thành `true` để hiện lại.
- `routing: false`: bỏ mục Chuyển tuyến khỏi sidebar và thanh dưới, link `#/chuyen-tuyen` mở Thống kê, chuông chỉ còn hộ có dấu hiệu bất thường.
- `aiQa: false`: bỏ tab Hỏi đáp AI trong Quản lý HKD và tab Hội thoại (với Geo AI) trong hồ sơ hộ.
- Vẫn giữ: loại thông báo "Kết quả chuyển tuyến" (đang giả lập) trong danh mục loại và lịch thông báo, nhóm D3 trong Thiết lập.

### Nợ thuế lũy kế (17/12/2026)

Theo yêu cầu người dùng, mục Nợ thuế bỏ báo cáo định kỳ và hai bảng đơn vị/địa bàn. Biểu đồ toàn chiều ngang có bộ lọc lũy kế tháng, quý, năm và kỳ kết thúc; Excel xuất đúng kỳ/phạm vi đang xem. Thay mô tả báo cáo định kỳ ở trên. Giả định: số dư nợ cuối kỳ, không cộng giữa các kỳ; hiển thị từ đầu năm trong phạm vi dữ liệu sẵn có. Quý/năm chưa đủ dùng tháng cuối có dữ liệu. Nợ quá hạn lịch sử nội suy theo tổng nợ, chưa đối chiếu nghiệp vụ.
- **Điều chỉnh Nợ thuế:** quý gồm đủ 3 tháng, chỉ cho chọn quý đủ dữ liệu; số dư lấy tại cuối quý. Thay giả định cho phép quý thiếu tháng ở trên. Năm vẫn dùng tháng cuối có dữ liệu.

### Nợ thuế theo chương và tiểu mục (18/12/2026)

- **Bằng chứng:** file `web/doc/Info/Danh_muc_Chuong_Tieu_muc_MLNS.xlsx` cung cấp 104 mã chương và 180 mã tiểu mục ở hai danh mục độc lập.
- **Quyết định:** thẻ Số dư nợ cuối kỳ ghi tháng chốt theo bộ lọc. Biểu đồ và bảng chi tiết có tệp Excel riêng. Tệp chi tiết dùng kỳ và từ khóa đang áp dụng.
- **Giả định của bản mẫu (cập nhật 18/12/2026, người dùng yêu cầu đủ danh mục, cho phép mock phần chưa có):** chỉ ba chương Hộ gia đình, cá nhân có số dư: 857 cấp xã (Thuế cơ sở quản lý), 557 cấp tỉnh (thuế TNCN, nhà đất, trước bạ do Thuế thành phố quản lý) và 757 cấp huyện (bãi bỏ từ 01/7/2025, chỉ còn nợ cũ, toàn bộ quá hạn). 47/180 tiểu mục có số dư minh họa, chọn theo khoản hộ gia đình, cá nhân có thể phát sinh: TNCN, GTGT, TTĐB (rượu, bia, hàng hóa dịch vụ khác), sử dụng đất phi nông nghiệp, tài nguyên, lệ phí trước bạ, môn bài, đăng ký kinh doanh, phí bảo vệ môi trường, tiền thuê đất, tiền chậm nộp, tiền phạt. Các chương của cơ quan nhà nước, doanh nghiệp và các tiểu mục không áp dụng cho hộ (thuế TNDN, phí hàng không, hoàn thuế…) vẫn hiện trong danh mục nhưng không gán số giả. Tiền chậm nộp và tiền phạt chỉ có phần quá hạn; tỷ trọng lệch nhẹ theo phạm vi xem. Danh mục ghi hai hướng dẫn xung đột về hạch toán TNCN giữa 557 và 857 (TT 41/2025 và CV 9682/BTC-KBNN). Việc ghép mã và số dư chưa được xác nhận nghiệp vụ.

### Dữ liệu minh họa cho 25 Thuế cơ sở (18/12/2026)

- **Yêu cầu người dùng:** áp dụng mock data cho các Thuế cơ sở. Người dùng chọn: "Toàn bộ Thuế cơ sở" là tổng 25 cơ sở; dữ liệu phủ mọi màn (danh sách NNT, thông báo, đợt gửi, hóa đơn, nợ, nhắc việc, cán bộ).
- **Triển khai:** Thuế cơ sở 1 giữ nguyên dữ liệu gốc (mục 5 đặc tả, 10.000 thông báo, 6.200 NNT). 24 cơ sở còn lại sinh ổn định trong `web/src/shared/data/city.ts`: mỗi hộ gốc có 0–2 bản sao theo quy mô cơ sở, kèm hệ số riêng về tỷ lệ tuân thủ, xử lý thành công, thời gian phản hồi và dùng ứng dụng. Mọi dữ liệu gắn với một hộ đi theo hộ đó nên KPI, biểu đồ và danh sách khớp nhau; bảng So sánh 25 Thuế cơ sở lấy số từ cùng nguồn với màn Quản lý HKD. Mỗi cơ sở có 3 tổ, 13 tài khoản với tên giả lập.
- **Cách hiển thị:** xem toàn thành phố thì chiều "Địa bàn" và bảng so sánh chia theo Thuế cơ sở; Hiệu quả cán bộ xếp chung cán bộ của 25 cơ sở, thêm cột cơ sở; khối đợt đang gửi ở Thống kê gộp các đợt đang chạy. Lãnh đạo cơ sở 1 chỉ duyệt, dừng, hủy đợt của cơ sở 1; đợt cơ sở khác chỉ xem. Lịch thông báo, Hiệu quả gửi, Gửi chủ động, Thiết lập, Tài khoản vẫn là của cơ sở 1.
- **Giả định chưa xác nhận:** quy mô và các hệ số của 24 cơ sở là số giả lập; địa bàn của cơ sở 2–25 ghi "Địa bàn 1–5" để không gán sai tên phường thật; MST giả lập có dạng 9 + mã cơ sở + số thứ tự. Toàn thành phố khoảng 274.000 thông báo, 159.000 NNT có thông báo, 265.000 HKD — chỉ để minh họa giao diện ở quy mô lớn, không phải số vận hành.
