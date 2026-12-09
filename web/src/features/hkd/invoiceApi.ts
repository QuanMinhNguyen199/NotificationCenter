// Mock đối chiếu hóa đơn bán ra với sổ doanh thu của HKD (thêm 09/12/2026). TOÀN BỘ là dữ liệu minh họa.
// Quy tắc đối chiếu (theo yêu cầu người dùng): mỗi dòng doanh thu trong sổ có ô ghi hóa đơn tương ứng.
// Hóa đơn bán ra trong kỳ mà không có dòng sổ nào trỏ tới là hóa đơn chưa ghi sổ.
// Dòng sổ không ghi hóa đơn (bán lẻ không xuất hóa đơn) là bình thường, không tính là lỗi.
// Hộ không xuất hóa đơn nào trong kỳ thì không có gì để đối chiếu: đếm riêng, không tính là đã khớp.
import { taxpayers } from '@/shared/data/mock';
import { TEAMS } from '@/shared/data/org';
import { orgSnapshot } from '@/shared/api/mockApi';
import { hkdFacts } from './hkdApi';

const wait = (ms = 420) => new Promise((r) => setTimeout(r, ms));
// Bộ sinh số riêng theo từng hộ và từng kỳ: kết quả ổn định, không làm lệch các mock khác.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Kỳ đối chiếu theo tháng; tháng 10/2026 tính tới ngày có dữ liệu cuối (28/10). */
export const INVOICE_PERIODS = [
  { key: '2026-10', label: 'Tháng 10/2026', days: 28, note: 'tính tới 28/10/2026' },
  { key: '2026-09', label: 'Tháng 09/2026', days: 30 },
  { key: '2026-08', label: 'Tháng 08/2026', days: 31 },
] as const;
export type InvoicePeriod = (typeof INVOICE_PERIODS)[number]['key'];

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

/** Tình hình xuất hóa đơn và ghi sổ của một hộ trong một kỳ; null nếu hộ không xuất hóa đơn. */
function householdPeriod(id: number, period: InvoicePeriod) {
  const p = INVOICE_PERIODS.find((x) => x.key === period)!;
  const m = Number(period.slice(5));
  const { revenue } = hkdFacts(id);
  const r = rng(id * 131 + m * 7919);
  // Giả định: hộ doanh thu từ 1 tỷ/năm dùng hóa đơn điện tử từ máy tính tiền nên tháng nào cũng xuất;
  // hộ nhỏ hơn chỉ một phần xuất hóa đơn khi khách yêu cầu.
  const big = revenue >= 1e9;
  const issues = big ? r() < 0.97 : r() < (revenue >= 5e8 ? 0.22 : 0.08);
  if (!issues) return null;
  const issued = big ? 25 + Math.floor(r() * 95) : 1 + Math.floor(r() * 7);
  // Số hóa đơn chạy liên tục trong năm: số đầu kỳ = số hóa đơn đã xuất các tháng trước (ước lượng).
  const firstNo = 1 + Math.round(issued * (m - 1) * (0.85 + ((id % 7) / 20)));
  const series = `2C26M${String.fromCharCode(65 + (id % 26))}${String.fromCharCode(65 + ((id >> 3) % 26))}`;
  // Ba nhóm minh họa: đa số ghi sổ đủ; một phần sót vài hóa đơn; số ít chưa ghi dòng sổ nào trong kỳ.
  const kind = r();
  const noLedger = kind < 0.05;
  const missRate = noLedger ? 1 : kind < 0.3 ? 0.02 + r() * 0.1 : 0;
  const avg = big ? 0.4e6 + r() * 4e6 : 2e6 + r() * 25e6;
  const invoices: UnrecordedInvoice[] = [];
  for (let i = 0; i < issued; i++) {
    const day = 1 + Math.floor(((i + r()) / issued) * p.days);
    const amount = Math.max(20_000, Math.round((avg * (0.3 + r() * 1.4)) / 1000) * 1000);
    if (r() < missRate) invoices.push({ series, no: firstNo + i, date: `${period}-${String(Math.min(day, p.days)).padStart(2, '0')}`, amount });
  }
  // Hộ có tỷ lệ sót > 0 luôn sót ít nhất một hóa đơn, để nhóm "sót vài hóa đơn" không rỗng.
  if (missRate > 0 && !invoices.length) invoices.push({ series, no: firstNo + issued - 1, date: `${period}-${String(p.days).padStart(2, '0')}`, amount: Math.round(avg / 1000) * 1000 });
  return { issued, noLedger, invoices };
}

function scopeOwners(scope: string): Set<string> | null {
  if (scope === 'ALL') return null;
  if (TEAMS.some((t) => t.id === scope)) return new Set(orgSnapshot().filter((s) => s.team === scope).map((s) => s.id));
  return new Set([scope]);
}

/** Nhóm hộ trong danh sách: chưa ghi dòng sổ nào cả kỳ, hoặc có ghi sổ nhưng sót một vài hóa đơn. */
export type UnrecordedGroup = 'noLedger' | 'partial';
export const UNRECORDED_GROUPS: { key: UnrecordedGroup; label: string }[] = [
  { key: 'noLedger', label: 'Chưa có dòng sổ nào' },
  { key: 'partial', label: 'Sót một vài hóa đơn' },
];

export interface InvoiceQuery {
  scope: string;
  period: InvoicePeriod;
  q?: string;
  group?: UnrecordedGroup | null;
  page: number;
  size: number;
}

export async function fetchInvoiceCheck({ scope, period, q, group, page, size }: InvoiceQuery) {
  await wait();
  const owners = scopeOwners(scope);
  const staff = orgSnapshot();
  let households = 0;
  let checked = 0;
  let checkedInvoices = 0;
  const flagged: UnrecordedHousehold[] = [];
  for (const t of taxpayers) {
    const facts = hkdFacts(t.id);
    if (owners && !owners.has(facts.officer)) continue;
    households++;
    const hp = householdPeriod(t.id, period);
    if (!hp) continue;
    checked++;
    checkedInvoices += hp.issued;
    if (!hp.invoices.length) continue;
    flagged.push({
      id: t.id,
      name: t.name,
      mst: t.mst,
      ward: facts.ward,
      officer: facts.officer,
      officerName: staff.find((s) => s.id === facts.officer)?.name ?? facts.officer,
      issued: hp.issued,
      noLedger: hp.noLedger,
      invoices: hp.invoices,
      total: hp.invoices.reduce((s, i) => s + i.amount, 0),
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
    unrecorded: flagged.reduce((s, h) => s + h.invoices.length, 0),
    unrecordedAmount: flagged.reduce((s, h) => s + h.total, 0),
  };
  const needle = q?.trim().toLowerCase();
  const found = needle ? flagged.filter((h) => h.name.toLowerCase().includes(needle) || h.mst.includes(needle)) : flagged;
  // Số hộ mỗi nhóm tính sau khi tìm, trước khi lọc nhóm: badge luôn cho biết bấm vào sẽ ra bao nhiêu hộ.
  const groups: Record<UnrecordedGroup, number> = { noLedger: found.filter((h) => h.noLedger).length, partial: found.filter((h) => !h.noLedger).length };
  const rows = group ? found.filter((h) => h.noLedger === (group === 'noLedger')) : found;
  return { summary, groups, total: rows.length, rows: rows.slice((page - 1) * size, page * size) };
}
