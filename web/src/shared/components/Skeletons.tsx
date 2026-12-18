// Skeleton đúng hình cho lần tải đầu (18/12/2026): mỗi khối giữ đúng chỗ và dáng của nội dung thật
// (trục và cột của biểu đồ, dòng bảng, ô lịch, thẻ), để khi số về không nhảy bố cục.
// Tĩnh, không nhấp nháy lặp (DESIGN.md: chuyển động không lặp). Ẩn với trình đọc màn hình;
// thông báo "đang tải" nói một lần ở AppShell (LoadingStatus).
import type { CSSProperties } from 'react';
import { Skel } from './Blocks';

// Chiều cao cột/độ dài thanh cố định để skeleton không đổi dáng giữa các lần tải.
const SHAPE = [0.55, 0.72, 0.48, 0.8, 0.66, 0.9, 0.6, 0.76, 0.52, 0.84, 0.7, 0.62, 0.78, 0.58];
const at = (i: number) => SHAPE[i % SHAPE.length];

/** Biểu đồ cột hoặc đường theo thời gian: trục dọc, lưới, cột, nhãn trục ngang và chú giải. */
export function SkelChart({ h, bars = 12, legend = 2 }: { h: number; bars?: number; legend?: number }) {
  return (
    <div className="skel-chart" style={{ height: h } as CSSProperties} aria-hidden="true">
      <div className="skel-chart__y">{[0, 1, 2, 3, 4].map((i) => <Skel key={i} w={24} h={8} />)}</div>
      {/* Khoảng cách cột co theo số cột: 30 cột ngày vẫn còn bề rộng cho từng cột. */}
      <div className="skel-chart__plot" style={{ gap: bars > 12 ? '1%' : '4%' }}>
        {Array.from({ length: bars }, (_, i) => <span key={i} className="skel-chart__col" style={{ height: `${at(i) * 100}%` }} />)}
      </div>
      <div className="skel-chart__x">{[0, 1, 2, 3, 4].map((i) => <Skel key={i} w={32} h={8} />)}</div>
      {legend > 0 && <div className="skel-chart__legend">{Array.from({ length: legend }, (_, i) => <Skel key={i} w={88} h={10} />)}</div>}
    </div>
  );
}

/** Biểu đồ thanh ngang (xếp hạng, cơ cấu theo nhóm): nhãn dòng bên trái, thanh dài ngắn khác nhau. */
export function SkelBars({ rows = 5, rowHeight = 34, label = 110 }: { rows?: number; rowHeight?: number; label?: number }) {
  return (
    <div className="skel-bars" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel-bars__row" style={{ height: rowHeight }}>
          <Skel w={label} h={10} />
          <span className="skel-bars__bar" style={{ width: `${Math.round((1 - i * 0.08) * at(i + 3) * 100) + 10}%` }} />
        </div>
      ))}
    </div>
  );
}

/** Bảng: hàng tiêu đề và các dòng, cột đầu là chữ, các cột sau là số căn phải. */
export function SkelTable({ rows = 4, cols = 4 }: { rows?: number; cols?: number }) {
  const line = (head: boolean, r: number) => (
    <div className={head ? 'skel-table__row skel-table__row--head' : 'skel-table__row'} style={{ gridTemplateColumns: `minmax(0, 2fr) repeat(${cols - 1}, minmax(0, 1fr))` }}>
      <Skel w={head ? 72 : `${50 + at(r) * 40}%`} h={head ? 10 : 12} />
      {Array.from({ length: cols - 1 }, (_, c) => <Skel key={c} w={head ? 56 : 40 + ((r + c) % 3) * 10} h={head ? 10 : 12} className="skel-table__num" />)}
    </div>
  );
  return (
    <div className="skel-table" aria-hidden="true">
      {line(true, 0)}
      {Array.from({ length: rows }, (_, r) => <div key={r}>{line(false, r)}</div>)}
    </div>
  );
}

/** Lưới lịch tháng: hàng thứ và 5 tuần × 7 ngày. */
export function SkelCalendar({ cell = 76 }: { cell?: number }) {
  return (
    <div className="skel-calendar" aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => <Skel key={`h${i}`} w={20} h={10} className="skel-calendar__head" />)}
      {Array.from({ length: 35 }, (_, i) => (
        <span key={i} className="skel-calendar__cell" style={{ height: cell }}>
          <Skel w={14} h={10} />
          <Skel w={`${40 + at(i) * 40}%`} h={16} />
        </span>
      ))}
    </div>
  );
}

/** Danh sách thẻ (lần gửi, mẫu tin): tiêu đề, một dòng mô tả và nhãn trạng thái. */
export function SkelCards({ n = 3 }: { n?: number }) {
  return (
    <div className="skel-cards" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="skel-cards__card">
          <span className="skel-cards__text">
            <Skel w={`${30 + at(i) * 20}%`} h={14} />
            <Skel w={`${55 + at(i + 2) * 30}%`} h={12} />
          </span>
          <Skel w={72} h={22} />
        </div>
      ))}
    </div>
  );
}

/** Cặp nhãn – giá trị (khung chi tiết): giữ cột nhãn như danh sách thật. */
export function SkelKv({ rows = 5 }: { rows?: number }) {
  return (
    <div className="skel-kv" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel-kv__row">
          <Skel w={96} h={12} />
          <Skel w={`${45 + at(i) * 45}%`} h={12} />
        </div>
      ))}
    </div>
  );
}

/** Thẻ thiết lập: tiêu đề, một dòng mô tả và hai ô nhập. */
export function SkelForm() {
  return (
    <div className="skel-form" aria-hidden="true">
      <Skel w={220} h={16} />
      <Skel w={320} h={12} />
      <div className="skel-form__fields">
        {[0, 1].map((i) => <span key={i} className="skel-form__field"><Skel w={80} h={12} /><Skel w="100%" h={40} /></span>)}
      </div>
    </div>
  );
}

/** Dải chỉ số: các ô cùng cỡ, nhãn và số. */
export function SkelKpis({ n = 4 }: { n?: number }) {
  return (
    <div className="hkd-kpis skel-kpis" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="hkd-kpi">
          <Skel w={`${50 + at(i) * 30}%`} h={12} />
          <Skel w={84} h={26} />
        </div>
      ))}
    </div>
  );
}
