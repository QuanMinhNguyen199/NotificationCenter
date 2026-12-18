import { IconButton } from '@/shared/components/IconButton';
import { ChevronLeft, ChevronRight, RotateCcw, Search as SearchIcon, X } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Skel } from '@/shared/components/Blocks';
import { num } from '@/shared/lib/format';

/* ---------- Thanh công cụ ---------- */

/** Chờ sau lần gõ cuối rồi mới lọc: đủ nhanh để thấy kết quả theo từng chữ, không gọi API ở mỗi phím. */
const SEARCH_DEBOUNCE = 250;

/**
 * Ô tìm kiếm lọc ngay trong lúc gõ (18/12/2026, yêu cầu người dùng). Enter hoặc nút tìm áp dụng tức thì.
 * Bộ gõ tiếng Việt kiểu ghép chữ (Telex/VNI trên điện thoại, macOS): không lọc theo chữ đang ghép dở,
 * chỉ lọc khi ghép xong (compositionend). Form submit gốc vốn đã bỏ qua Enter dùng để chốt chữ của bộ gõ.
 */
export function Search({ value, onSearch, placeholder, label }: { value: string; onSearch: (v: string) => void; placeholder: string; label: string }) {
  const [v, setV] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  const composing = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  // Giá trị đã gửi gần nhất, để không lọc lại khi chỉ thêm khoảng trắng hoặc khi bộ lọc bên ngoài đổi giá trị.
  const sent = useRef(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setV(value);
  }
  useEffect(() => {
    sent.current = value;
  }, [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const apply = (next: string) => {
    window.clearTimeout(timer.current);
    const q = next.trim();
    if (q === sent.current) return;
    sent.current = q;
    onSearch(q);
  };
  const schedule = (next: string) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => apply(next), SEARCH_DEBOUNCE);
  };

  return <form className="table-search" role="search" onSubmit={(e) => { e.preventDefault(); apply(v); }}>
    <Input
      type="search"
      aria-label={label}
      placeholder={placeholder}
      value={v}
      onChange={(e) => {
        setV(e.target.value);
        if (!composing.current) schedule(e.target.value);
      }}
      onCompositionStart={() => { composing.current = true; }}
      onCompositionEnd={(e) => {
        composing.current = false;
        schedule(e.currentTarget.value);
      }}
    />
    {v && <IconButton variant="ghost" icon={X} label="Xóa nội dung tìm kiếm" onClick={() => { setV(''); apply(''); }} />}
    <IconButton type="submit" variant="default" icon={SearchIcon} label="Tìm kiếm" />
  </form>;
}

/** Đặt lại các ô lọc của danh sách; chỉ hiện khi có ô lọc khác mặc định. */
export function ListReset({ show, onReset }: { show: boolean; onReset: () => void }) {
  if (!show) return null;
  return (
    <IconButton variant="ghost" icon={RotateCcw} className="list-reset" onClick={onReset} label="Đặt lại bộ lọc danh sách" />
  );
}

export function Chip({ children, onRemove, label }: { children: ReactNode; onRemove: () => void; label: string }) {
  return (
    <span className="chip">
      {children}
      <button type="button" aria-label={label} onClick={onRemove}>
        <X className="size-4" aria-hidden="true" />
      </button>
    </span>
  );
}

export function Pager({ page, size, total, onChange, mobile }: { page: number; size: number; total: number; onChange: (page: number, size: number) => void; mobile: boolean }) {
  const pages = Math.max(1, Math.ceil(total / size));
  const from = total === 0 ? 0 : (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  if (mobile) {
    return (
      <div className="m-pager">
        <IconButton icon={ChevronLeft} label="Trang trước" disabled={page <= 1} onClick={() => onChange(page - 1, size)} />
        <span className="num">
          {num(from)}–{num(to)} / {num(total)}
        </span>
        <IconButton icon={ChevronRight} label="Trang sau" disabled={page >= pages} onClick={() => onChange(page + 1, size)} />
      </div>
    );
  }
  return null;
}

export function SkeletonRows({ n = 8 }: { n?: number }) {
  return (
    <div className="skel-rows" aria-busy="true" aria-label="Đang tải danh sách">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="skel-rows__row">
          <Skel w={72} />
          <Skel w={180} />
          <Skel w={90} />
          <Skel w="30%" />
          <Skel w={96} h={22} />
        </div>
      ))}
    </div>
  );
}
