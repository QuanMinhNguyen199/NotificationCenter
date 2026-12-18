// Mock đối chiếu hóa đơn bán ra với sổ doanh thu của HKD (thêm 09/12/2026). TOÀN BỘ là dữ liệu minh họa.
// Quy tắc đối chiếu (theo yêu cầu người dùng): mỗi dòng doanh thu trong sổ có ô ghi hóa đơn tương ứng.
// Hóa đơn bán ra trong kỳ mà không có dòng sổ nào trỏ tới là hóa đơn chưa ghi sổ.
// Dòng sổ không ghi hóa đơn (bán lẻ không xuất hóa đơn) là bình thường, không tính là lỗi.
// Hộ không xuất hóa đơn nào trong kỳ thì không có gì để đối chiếu: đếm riêng, không tính là đã khớp.
import { findStaff, scopeSel } from '@/shared/api/mockApi';
import { matchesQuery } from '@/shared/lib/search';
import { unitTaxpayers } from '@/shared/data/city';
import { seededRandom } from '@/shared/lib/random';
import { hkdFacts } from './hkdApi';

/* ---------- Danh mục ---------- */

export type InvoicePeriod = '2026-10' | '2026-09' | '2026-08';

export interface InvoicePeriodInfo {
  key: InvoicePeriod;
  label: string;
  /** Số ngày có dữ liệu trong kỳ. */
  days: number;
  /** Nhãn trong ô chọn kỳ; mặc định bằng `label`. */
  optionLabel?: string;
}

/** Kỳ đối chiếu theo tháng; tháng 10/2026 tính tới ngày có dữ liệu cuối (28/10). */
export const INVOICE_PERIODS: readonly InvoicePeriodInfo[] = [
  { key: '2026-10', label: 'Tháng 10/2026', days: 28, optionLabel: 'Tháng 10/2026 (tới 28/10)' },
  { key: '2026-09', label: 'Tháng 09/2026', days: 30 },
  { key: '2026-08', label: 'Tháng 08/2026', days: 31 },
];
export const DEFAULT_INVOICE_PERIOD = INVOICE_PERIODS[0].key;
export const periodInfo = (key: InvoicePeriod) => INVOICE_PERIODS.find((p) => p.key === key)!;

/** Nhóm hộ trong danh sách: chưa ghi dòng sổ nào cả kỳ, hoặc có ghi sổ nhưng sót một vài hóa đơn. */
export type UnrecordedGroup = 'noLedger' | 'partial';
export const UNRECORDED_GROUPS: readonly { key: UnrecordedGroup; label: string }[] = [
  { key: 'noLedger', label: 'Chưa có dòng sổ nào' },
  { key: 'partial', label: 'Sót một vài hóa đơn' },
];
export const groupLabel = (key: UnrecordedGroup) => UNRECORDED_GROUPS.find((g) => g.key === key)!.label;

/* ---------- Kiểu dữ liệu ---------- */

export interface UnrecordedInvoice {
  /** Ký hiệu hóa đơn, ví dụ 2C26MAB (hóa đơn bán hàng khởi tạo từ máy tính tiền). */
  series: string;
  no: number;
  date: string;
  /** Tổng tiền thanh toán ghi trên hóa đơn (đồng). */
  amount: number;
}

export interface UnrecordedHousehold {
  id: number;
  name: string;
  mst: string;
  ward: string;
  officer: string;
  officerName: string;
  /** Số hóa đơn bán ra trong kỳ. */
  issued: number;
  /** Trong kỳ hộ chưa ghi dòng sổ doanh thu nào. */
  noLedger: boolean;
  invoices: UnrecordedInvoice[];
  total: number;
}

export interface InvoiceFilter {
  scope: string;
  period: InvoicePeriod;
  q?: string;
  group?: UnrecordedGroup | null;
}

export interface InvoiceQuery extends InvoiceFilter {
  page: number;
  size: number;
}

/* ---------- Sinh dữ liệu minh họa ---------- */

interface HouseholdPeriod {
  issued: number;
  noLedger: boolean;
  invoices: UnrecordedInvoice[];
}

const wait = (ms = 420) => new Promise((r) => setTimeout(r, ms));
const isoDay = (period: InvoicePeriod, day: number) => `${period}-${String(day).padStart(2, '0')}`;

/** Tình hình xuất hóa đơn và ghi sổ của một hộ trong một kỳ; null nếu hộ không xuất hóa đơn. */
function householdPeriod(id: number, period: InvoicePeriod): HouseholdPeriod | null {
  const { days } = periodInfo(period);
  const month = Number(period.slice(5));
  const { revenue } = hkdFacts(id);
  // Hạt giống theo hộ và kỳ: mỗi hộ mỗi tháng có kết quả ổn định, không làm lệch các mock khác.
  const r = seededRandom(id * 131 + month * 7919);
  // Giả định: hộ doanh thu từ 1 tỷ/năm dùng hóa đơn điện tử từ máy tính tiền nên tháng nào cũng xuất;
  // hộ nhỏ hơn chỉ một phần xuất hóa đơn khi khách yêu cầu.
  const big = revenue >= 1e9;
  const issues = big ? r() < 0.97 : r() < (revenue >= 5e8 ? 0.22 : 0.08);
  if (!issues) return null;
  const issued = big ? 25 + Math.floor(r() * 95) : 1 + Math.floor(r() * 7);
  // Số hóa đơn chạy liên tục trong năm: số đầu kỳ = số hóa đơn đã xuất các tháng trước (ước lượng).
  const firstNo = 1 + Math.round(issued * (month - 1) * (0.85 + (id % 7) / 20));
  const series = `2C26M${String.fromCharCode(65 + (id % 26))}${String.fromCharCode(65 + ((id >> 3) % 26))}`;
  // Ba nhóm minh họa: đa số ghi sổ đủ; một phần sót vài hóa đơn; số ít chưa ghi dòng sổ nào trong kỳ.
  const kind = r();
  const noLedger = kind < 0.05;
  const missRate = noLedger ? 1 : kind < 0.3 ? 0.02 + r() * 0.1 : 0;
  const avg = big ? 0.4e6 + r() * 4e6 : 2e6 + r() * 25e6;
  const invoices: UnrecordedInvoice[] = [];
  for (let i = 0; i < issued; i++) {
    const day = Math.min(days, 1 + Math.floor(((i + r()) / issued) * days));
    const amount = Math.max(20_000, Math.round((avg * (0.3 + r() * 1.4)) / 1000) * 1000);
    if (r() < missRate) invoices.push({ series, no: firstNo + i, date: isoDay(period, day), amount });
  }
  // Hộ có tỷ lệ sót > 0 luôn sót ít nhất một hóa đơn, để nhóm "sót vài hóa đơn" không rỗng.
  if (missRate > 0 && !invoices.length) invoices.push({ series, no: firstNo + issued - 1, date: isoDay(period, days), amount: Math.round(avg / 1000) * 1000 });
  return { issued, noLedger, invoices };
}

// Dữ liệu một kỳ của một cơ sở không đổi theo phạm vi hay bộ lọc: sinh một lần (cùng thứ tự với danh sách NNT của cơ sở), các lần gọi sau chỉ lọc.
const periodCache = new Map<string, (HouseholdPeriod | null)[]>();
function periodData(period: InvoicePeriod, k: number) {
  const key = `${period}:${k}`;
  let rows = periodCache.get(key);
  if (!rows) {
    rows = unitTaxpayers(k).map((t) => householdPeriod(t.id, period));
    periodCache.set(key, rows);
  }
  return rows;
}

/* ---------- API ---------- */

/** Kết quả đối chiếu trong phạm vi: số liệu tổng, số hộ mỗi nhóm và một trang danh sách hộ có hóa đơn chưa ghi sổ. */
export async function fetchInvoiceCheck({ scope, period, q, group, page, size }: InvoiceQuery) {
  await wait();
  const { units, owners } = scopeSel(scope);
  let households = 0;
  let checked = 0;
  let checkedInvoices = 0;
  const flagged: UnrecordedHousehold[] = [];
  for (const k of units) {
    const data = periodData(period, k);
    unitTaxpayers(k).forEach((t, i) => {
      const facts = hkdFacts(t.id);
      if (owners && !owners.has(facts.officer)) return;
      households++;
      const hp = data[i];
      if (!hp) return;
      checked++;
      checkedInvoices += hp.issued;
      if (!hp.invoices.length) return;
      flagged.push({
        id: t.id,
        name: t.name,
        mst: t.mst,
        ward: facts.ward,
        officer: facts.officer,
        officerName: findStaff(facts.officer)?.name ?? facts.officer,
        issued: hp.issued,
        noLedger: hp.noLedger,
        invoices: hp.invoices,
        total: hp.invoices.reduce((sum, inv) => sum + inv.amount, 0),
      });
    });
  }
  // Hộ sót nhiều tiền nhất lên đầu: cán bộ nhắc hộ ảnh hưởng lớn trước.
  flagged.sort((a, b) => b.total - a.total || a.id - b.id);

  const summary = {
    households,
    checked,
    notIssuing: households - checked,
    checkedInvoices,
    flaggedHouseholds: flagged.length,
    unrecorded: flagged.reduce((sum, h) => sum + h.invoices.length, 0),
    unrecordedAmount: flagged.reduce((sum, h) => sum + h.total, 0),
  };

  const needle = q?.trim();
  const found = needle ? flagged.filter((h) => matchesQuery(h.name, needle) || h.mst.includes(needle)) : flagged;
  // Số hộ mỗi nhóm tính sau khi tìm, trước khi lọc nhóm: cho biết chọn nhóm nào sẽ ra bao nhiêu hộ.
  const groups: Record<UnrecordedGroup, number> = {
    noLedger: found.filter((h) => h.noLedger).length,
    partial: found.filter((h) => !h.noLedger).length,
  };
  const rows = group ? found.filter((h) => h.noLedger === (group === 'noLedger')) : found;
  return { summary, groups, total: rows.length, rows: rows.slice((page - 1) * size, page * size) };
}

export type InvoiceCheck = Awaited<ReturnType<typeof fetchInvoiceCheck>>;
