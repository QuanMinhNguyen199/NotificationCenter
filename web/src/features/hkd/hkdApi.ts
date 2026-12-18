import { PRIORITY } from '@/shared/lib/status';
// Mock API khu vực "Quản lý HKD": cơ cấu và tuân thủ, nợ thuế, hỗ trợ HKD, chỉ tiêu hằng ngày.
// TOÀN BỘ là dữ liệu minh họa (06/11/2026), sinh ổn định từ hạt giống cố định; thay bằng API quản lý thuế khi có.
// 6.200 HKD đầu lấy từ danh sách NNT còn nghĩa vụ (mock.ts); thêm 3.600 HKD đã tuân thủ đầy đủ để có tổng thể.
import { POLICY_THRESHOLDS } from '@/shared/data/config';
import { PERIOD, taxpayers } from '@/shared/data/mock';
import { officerOf } from '@/shared/data/org';
import type { Priority } from '@/shared/data/types';
import { fetchConfig, findStaff, scopeSel, staffOfUnit, teamsOfUnit, type ScopeSel } from '@/shared/api/mockApi';
import {
  ALL_UNIT_INDEXES, BASE_HKD, HKD_EXTRA, SHAPES, UNIT_COUNT, baseOfId, hash01, localId, unitLabel, unitLetter,
  unitMembers, unitOfId, unitOfLocal,
} from '@/shared/data/city';
import { seededRandom } from '@/shared/lib/random';

const wait = (ms = 420) => new Promise((r) => setTimeout(r, ms));
const rand = seededRandom(6112026);
const pickW = <T,>(items: readonly T[], weights: readonly number[]) => {
  let r = rand() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) if ((r -= weights[i]) <= 0) return items[i];
  return items[items.length - 1];
};

/* ---------- Danh mục ---------- */

export const WARDS = ['Phường Hoàn Kiếm', 'Phường Cửa Nam', 'Phường Ba Đình', 'Phường Ngọc Hà', 'Phường Giảng Võ'] as const;
export const INDUSTRIES = ['Bán lẻ hàng hóa', 'Ăn uống', 'Dịch vụ', 'Sản xuất, gia công', 'Vận tải', 'Cho thuê tài sản'] as const;
export const REVENUE_BANDS = ['Dưới 100 triệu', '100–500 triệu', '500 triệu–1 tỷ', '1–3 tỷ', 'Trên 3 tỷ'] as const;
const BAND_RANGE: [number, number][] = [[30e6, 100e6], [100e6, 500e6], [500e6, 1e9], [1e9, 3e9], [3e9, 8e9]];

export type Compliance = 'COMPLIANT' | 'MISSING_FILE' | 'IN_DEBT' | 'BOTH';
export const COMPLIANCE_LABEL: Record<Compliance, string> = {
  COMPLIANT: 'Đã tuân thủ đầy đủ',
  MISSING_FILE: 'Còn thiếu tờ khai',
  IN_DEBT: 'Còn nợ thuế',
  BOTH: 'Thiếu tờ khai và nợ thuế',
};
export const COMPLIANCE_ORDER: Compliance[] = ['COMPLIANT', 'MISSING_FILE', 'IN_DEBT', 'BOTH'];

interface Hkd {
  id: number;
  ward: string;
  industry: string;
  band: number;
  revenue: number;
  officer: string;
  app: boolean;
  fileMissing: number;
  payMissing: number;
  debt: number;
  debtOverdue: number;
  filePr?: Priority;
  payPr?: Priority;
}

const OFFICERS = ['binh', 'mai', 'hung', 'hanh', 'long', 'trang', 'nam', 'oanh'];
const EXTRA = HKD_EXTRA;

const hkds: Hkd[] = Array.from({ length: taxpayers.length + EXTRA }, (_, id) => {
  const t = taxpayers[id];
  const band = REVENUE_BANDS.indexOf(pickW(REVENUE_BANDS, [0.22, 0.38, 0.2, 0.14, 0.06]));
  const [lo, hi] = BAND_RANGE[band];
  const payMissing = t?.payCount ?? 0;
  const debt = payMissing ? Math.round((2 + rand() * 38) * payMissing) * 1e6 : 0;
  const ward = pickW(WARDS, [0.24, 0.21, 0.2, 0.18, 0.17]);
  const industry = pickW(INDUSTRIES, [0.34, 0.24, 0.2, 0.09, 0.07, 0.06]);
  const revenue = Math.round(lo + rand() * (hi - lo));
  return {
    id,
    ward,
    industry,
    band,
    // Vài hộ rất lớn (minh họa) để mốc 50 tỷ có số liệu; không gọi rand() thêm nên các số khác giữ nguyên.
    revenue: band === 4 && id % 23 === 0 ? 50e9 + (id % 13) * 0.35e9 : revenue,
    officer: t ? officerOf[id] : OFFICERS[Math.floor(rand() * OFFICERS.length)],
    app: rand() < 0.63,
    fileMissing: t?.fileCount ?? 0,
    payMissing,
    debt,
    debtOverdue: t?.payPriority === 'OVERDUE' ? debt : 0,
    filePr: t?.filePriority,
    payPr: t?.payPriority,
  };
});

/* ---------- 25 Thuế cơ sở ---------- */

/** Địa bàn: cơ sở 1 dùng 5 phường minh họa; cơ sở 2–25 dùng nhãn chung để không gán tên phường thật cho cơ sở giả lập. */
export const wardsOf = (k: number): readonly string[] => (k === 0 ? WARDS : WARDS.map((_, i) => `Địa bàn ${i + 1}`));

// HKD của cơ sở 2–25: bản sao của hộ gốc (city.ts), đổi cán bộ phụ trách, địa bàn và việc dùng ứng dụng theo cơ sở.
const hkdCache = new Map<number, Hkd[]>([[0, hkds]]);
const hkdById = new Map<number, Hkd>();
function unitHkds(k: number): Hkd[] {
  let list = hkdCache.get(k);
  if (!list) {
    const wards = wardsOf(k);
    list = unitMembers(k).map((id) => {
      const h = hkds[baseOfId(id)];
      const clone: Hkd = { ...h, id, officer: localId(k, h.officer), ward: wards[WARDS.indexOf(h.ward as (typeof WARDS)[number])], app: hash01(k, id, 2) < SHAPES[k].app };
      hkdById.set(id, clone);
      return clone;
    });
    hkdCache.set(k, list);
  }
  return list;
}
const hkdOf = (id: number) => (id < BASE_HKD ? hkds[id] : (unitHkds(unitOfId(id)), hkdById.get(id)!));

/** Địa bàn và doanh thu năm của một hộ (mã toàn thành phố), cho các mock khác dùng chung. */
export const hkdFacts = (id: number) => {
  const h = hkdOf(id);
  return { ward: h.ward, revenue: h.revenue, officer: h.officer };
};

export const complianceOf =(h: Pick<Hkd, 'fileMissing' | 'payMissing'>): Compliance =>
  h.fileMissing && h.payMissing ? 'BOTH' : h.fileMissing ? 'MISSING_FILE' : h.payMissing ? 'IN_DEBT' : 'COMPLIANT';

/* ---------- Phạm vi: toàn thành phố / cơ sở / tổ / cán bộ, giống màn Thống kê ---------- */

let cityHkds: Hkd[] | null = null;
function hkdsIn(sel: ScopeSel): Hkd[] {
  const list = sel.units.length === 1 ? unitHkds(sel.units[0])
    : sel.units.length === UNIT_COUNT ? (cityHkds ??= ALL_UNIT_INDEXES.flatMap(unitHkds))
      : sel.units.flatMap(unitHkds);
  const owners = sel.owners;
  return owners ? list.filter((h) => owners.has(h.officer)) : list;
}
const inScope = (scope: string) => hkdsIn(scopeSel(scope));
/** Số HKD trong phạm vi. */
export const hkdCount = (scope: string) => inScope(scope).length;
/** Phạm vi gồm nhiều cơ sở: so sánh và chia địa bàn theo Thuế cơ sở thay cho phường. */
const isCity = (scope: string) => scopeSel(scope).units.length > 1;
/** Nhóm "địa bàn" của một hộ: phường trong một cơ sở, hoặc chính Thuế cơ sở khi xem nhiều cơ sở. */
const areaKeys = (scope: string) => (isCity(scope) ? scopeSel(scope).units.map(unitLabel) : [...wardsOf(scopeSel(scope).units[0])]);
const areaOf = (city: boolean, ward: string, id: number) => (city ? unitLabel(unitOfId(id)) : ward);

/** Đơn vị so sánh theo phạm vi: nhiều cơ sở thì so các cơ sở, một cơ sở thì so các tổ, một tổ thì so các cán bộ. */
function units(scope: string): { id: string; name: string; officers: Set<string> }[] {
  const sel = scopeSel(scope);
  if (sel.units.length > 1) return sel.units.map((k) => ({ id: unitLetter(k), name: unitLabel(k), officers: new Set(staffOfUnit(k).map((s) => s.id)) }));
  const k = sel.units[0];
  const staff = staffOfUnit(k);
  const owners = sel.owners;
  if (!owners) return teamsOfUnit(k).map((t) => ({ id: t.id, name: t.name, officers: new Set(staff.filter((s) => s.team === t.id).map((s) => s.id)) }));
  return staff.filter((s) => owners.has(s.id) && s.role === 'officer').map((s) => ({ id: s.id, name: s.name, officers: new Set([s.id]) }));
}

/** Tỷ lệ xử lý thành công đặc trưng của cơ sở so với cơ sở 1. */
const okFactor = (k: number) => (k === 0 ? 1 : SHAPES[k].ok / SHAPES[0].ok);

const TODAY = PERIOD.to; // 28/10/2026, khớp mốc của dữ liệu thông báo.
const dayList = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(`${TODAY}T00:00:00`);
    d.setDate(d.getDate() - (n - 1 - i));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

/* ---------- 1. Cơ cấu và tuân thủ ---------- */

export type Dimension = 'ward' | 'band' | 'industry';
export interface StructureRow {
  key: string;
  total: number;
  counts: Record<Compliance, number>;
}

export async function fetchStructure(scope: string, dim: Dimension) {
  await wait();
  return structureStats(scope, dim);
}

/** Cơ cấu tuân thủ (đồng bộ, dùng chung cho So sánh 25 Thuế cơ sở). Xem nhiều cơ sở thì chiều địa bàn chia theo cơ sở. */
export function structureStats(scope: string, dim: Dimension) {
  const rows = inScope(scope);
  const city = isCity(scope);
  const keys: string[] = dim === 'ward' ? areaKeys(scope) : dim === 'industry' ? [...INDUSTRIES] : [...REVENUE_BANDS];
  const keyOf = (h: Hkd) => (dim === 'ward' ? areaOf(city, h.ward, h.id) : dim === 'industry' ? h.industry : REVENUE_BANDS[h.band]);
  const empty = () => ({ COMPLIANT: 0, MISSING_FILE: 0, IN_DEBT: 0, BOTH: 0 });
  const by = new Map(keys.map((k) => [k, { key: k, total: 0, counts: empty() } as StructureRow]));
  const all = empty();
  rows.forEach((h) => {
    const c = complianceOf(h);
    const r = by.get(keyOf(h))!;
    r.total++;
    r.counts[c]++;
    all[c]++;
  });
  return { total: rows.length, counts: all, rows: [...by.values()], byUnit: city && dim === 'ward' };
}

/* ---------- 2. Nợ thuế ---------- */

const MONTHS = ['11/2025', '12/2025', '01/2026', '02/2026', '03/2026', '04/2026', '05/2026', '06/2026', '07/2026', '08/2026', '09/2026', '10/2026'];
const debtShape = MONTHS.map((_, i) => 0.82 + 0.1 * Math.sin(i / 1.7) + i * 0.012 + (rand() - 0.5) * 0.04);

// Phân bổ số dư nợ của HKD theo chương và tiểu mục MLNS (minh họa, chưa có số liệu sổ thuế thật).
// Chỉ ba chương Hộ gia đình, cá nhân có số dư: 857 cấp xã (Thuế cơ sở quản lý), 557 cấp tỉnh (thuế TNCN, nhà đất do Thuế thành phố quản lý)
// và 757 cấp huyện (đã bãi bỏ từ 01/7/2025, chỉ còn nợ cũ nên toàn bộ là quá hạn). Các chương và tiểu mục khác trong danh mục không có số dư.
// Mỗi tiểu mục: "mã:phần trong hạn/phần quá hạn" (trọng số). Tiền chậm nộp, tiền phạt chỉ có phần quá hạn.
const plan = (chapter: string, spec: string) => ({
  chapter,
  items: spec.trim().split(/\s+/).map((x) => {
    const [code, w] = x.split(':');
    const [current, late] = w.split('/').map(Number);
    return { code, current, late };
  }),
});
const DEBT_PLAN = [
  plan('857', `
    1701:30/22 1003:20/15 1757:4/3 1754:0.9/0.6 1758:0.6/0.4 1749:0.8/0.5 1799:0.2/0.1
    1001:1.2/0.8 1014:2.5/1.6 1049:0.3/0.2
    1601:0.7/0.5 1602:1.6/1.1 1603:1.1/0.8 1649:0.2/0.1 1555:0.3/0.2 1558:0.2/0.1 2007:0.1/0.1
    2801:1.4/0.6 2804:0.3/0.2 2824:0.6/0.3 2852:0.1/0.1 2862:0.6/1.2 2863:0.8/1.4 2864:1/1.8
    2153:0.1/0.1 2618:0.3/0.2 3601:1.5/1.1 3649:0.2/0.1
    4931:0/8 4917:0/6 4934:0/0.8 4927:0/0.1 4944:0/0.6 4254:0/3 4268:0/0.7 4276:0/0.3 4278:0/0.4 4279:0/0.2 4949:0/0.4`),
  plan('557', `
    1014:14/9 1003:4/3 1006:3/1.5 1004:0.6/0.3 1005:0.4/0.2 1007:0.2/0.1 1008:0.3/0.2 1012:0.8/0.4
    2801:1.2/0.5 2802:1.5/0.6 1602:0.6/0.4 4917:0/2.5 4268:0/1 4943:0/0.3`),
  plan('757', `
    1701:0/2.2 1003:0/1.6 1757:0/0.3 1603:0/0.2 2862:0/0.3 2863:0/0.4 2864:0/0.5 4931:0/1 4917:0/0.8 4254:0/0.4`),
];

/** Chia một số theo trọng số, làm tròn lũy kế để tổng các phần đúng bằng số ban đầu. */
function splitBy(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  let prev = 0;
  return weights.map((w) => {
    acc += w;
    const next = sum ? Math.round((total * acc) / sum) : 0;
    const part = next - prev;
    prev = next;
    return part;
  });
}

/** Số dư theo chương/tiểu mục; tỷ trọng lệch nhẹ theo phạm vi để các cơ sở không giống hệt nhau. */
function debtBreakdown(amount: number, overdue: number, seed: number) {
  const flat = DEBT_PLAN.flatMap((g) => g.items.map((item) => ({ chapter: g.chapter, ...item })));
  const jitter = flat.map((_, i) => 0.8 + hash01(seed, i, 4) * 0.4);
  const late = splitBy(overdue, flat.map((x, i) => x.late * jitter[i]));
  const current = splitBy(amount - overdue, flat.map((x, i) => x.current * jitter[i]));
  return DEBT_PLAN.map((g) => ({
    chapter: g.chapter,
    items: flat
      .map((x, i) => ({ chapter: x.chapter, code: x.code, amount: late[i] + current[i], overdue: late[i] }))
      .filter((x) => x.chapter === g.chapter && x.amount > 0)
      .map(({ code, amount: a, overdue: o }) => ({ code, amount: a, overdue: o })),
  })).filter((g) => g.items.length > 0);
}

const seedOf = (scope: string) => [...scope].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 17);

export type DebtSnapshot = Awaited<ReturnType<typeof fetchDebt>>['trend'][number];

export async function fetchDebt(scope: string) {
  await wait();
  const rows = inScope(scope);
  const inDebt = rows.filter((h) => h.debt > 0);
  const total = inDebt.reduce((s, h) => s + h.debt, 0);
  const overdue = inDebt.reduce((s, h) => s + h.debtOverdue, 0);
  const last = debtShape[debtShape.length - 1];
  // Tháng hiện tại khớp số đang có; các tháng trước nội suy theo hình dạng minh họa.
  const trend = MONTHS.map((month, i) => {
    const ratio = debtShape[i] / last;
    const amount = Math.round(total * ratio / 1e6) * 1e6;
    const late = Math.min(amount, Math.round(overdue * ratio));
    const hkd = Math.round((inDebt.length * (0.9 + 0.1 * debtShape[i])) / (0.9 + 0.1 * last));
    return { month, amount, overdue: late, hkd, breakdown: debtBreakdown(amount, late, seedOf(scope)) };
  });
  const byUnit = units(scope).map((u) => {
    const r = inDebt.filter((h) => u.officers.has(h.officer));
    return { name: u.name, hkd: r.length, amount: r.reduce((s, h) => s + h.debt, 0), overdue: r.reduce((s, h) => s + h.debtOverdue, 0) };
  });
  const city = isCity(scope);
  const byWard = areaKeys(scope).map((w) => {
    const r = inDebt.filter((h) => areaOf(city, h.ward, h.id) === w);
    return { name: w, hkd: r.length, amount: r.reduce((s, h) => s + h.debt, 0), overdue: r.reduce((s, h) => s + h.debtOverdue, 0) };
  });
  return { hkd: inDebt.length, total, overdue, avg: inDebt.length ? total / inDebt.length : 0, trend, byUnit, byWard };
}

/** Báo cáo nợ định kỳ theo tháng (CSV) — tháng hiện tại lấy số đang có, tháng trước theo xu hướng minh họa. */
export const REPORT_MONTHS = MONTHS.slice(-4).reverse();

/* ---------- 3. Hỗ trợ HKD ---------- */

export type RequestStatus = 'NEW' | 'PROCESSING' | 'NEED_MORE' | 'RESOLVED' | 'REJECTED';
export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  NEW: 'Mới tiếp nhận',
  PROCESSING: 'Đang xử lý',
  NEED_MORE: 'Chờ bổ sung',
  RESOLVED: 'Đã giải quyết',
  REJECTED: 'Từ chối',
};
export const REQUEST_TYPES = ['Hướng dẫn khai thuế', 'Đăng ký, đăng nhập ứng dụng', 'Điều chỉnh thông tin', 'Hoàn thuế, bù trừ', 'Khác'] as const;

const days30 = dayList(30);
const requests = Array.from({ length: 1450 }, (_, i) => {
  const h = hkds[Math.floor(rand() * hkds.length)];
  const dayIdx = Math.floor(rand() * 30);
  const age = 29 - dayIdx;
  const status: RequestStatus = age < 2
    ? pickW(['NEW', 'PROCESSING', 'NEED_MORE', 'RESOLVED'] as const, [0.45, 0.3, 0.1, 0.15])
    : pickW(['PROCESSING', 'NEED_MORE', 'RESOLVED', 'REJECTED'] as const, age < 7 ? [0.25, 0.15, 0.55, 0.05] : [0.04, 0.06, 0.84, 0.06]);
  return {
    id: `YC-${String(i + 1).padStart(5, '0')}`,
    date: days30[dayIdx],
    officer: h.officer,
    ward: h.ward,
    type: pickW(REQUEST_TYPES, [0.38, 0.24, 0.16, 0.08, 0.14]),
    status,
    hours: status === 'RESOLVED' || status === 'REJECTED' ? Math.round(2 + rand() ** 2 * 94) : null,
  };
});

// Yêu cầu hỗ trợ của cơ sở 2–25: bản sao theo quy mô cơ sở, thời gian xử lý theo thời gian phản hồi đặc trưng của cơ sở.
type SupportRequest = (typeof requests)[number];
const doneHours = requests.filter((r) => r.hours !== null);
const BASE_REQUEST_HOURS = doneHours.reduce((s, r) => s + (r.hours ?? 0), 0) / doneHours.length;
const requestCache = new Map<number, SupportRequest[]>([[0, requests]]);
function unitRequests(k: number): SupportRequest[] {
  let list = requestCache.get(k);
  if (!list) {
    const L = unitLetter(k);
    const wards = wardsOf(k);
    const size = SHAPES[k].size;
    const factor = SHAPES[k].hours / BASE_REQUEST_HOURS;
    list = [];
    requests.forEach((r, i) => {
      const copies = Math.floor(size) + (hash01(k, i, 3) < size - Math.floor(size) ? 1 : 0);
      for (let c = 0; c < copies; c++) {
        list!.push({
          ...r,
          id: `${r.id}-${L}${c + 1}`,
          officer: localId(k, r.officer),
          ward: wards[WARDS.indexOf(r.ward as (typeof WARDS)[number])],
          hours: r.hours === null ? null : Math.max(1, Math.round(r.hours * factor)),
        });
      }
    });
    requestCache.set(k, list);
  }
  return list;
}

export async function fetchSupport(scope: string) {
  await wait();
  return supportStats(scope);
}

/** Hỗ trợ HKD (đồng bộ, dùng chung cho So sánh 25 Thuế cơ sở). */
export function supportStats(scope: string) {
  const sel = scopeSel(scope);
  const all = sel.units.flatMap(unitRequests);
  const owners = sel.owners;
  const rows = owners ? all.filter((r) => owners.has(r.officer)) : all;
  const city = sel.units.length > 1;
  const count = (st: RequestStatus) => rows.filter((r) => r.status === st).length;
  const done = rows.filter((r) => r.hours !== null);
  const summarize = (list: typeof rows) => ({
    total: list.length,
    status: Object.fromEntries((Object.keys(REQUEST_STATUS_LABEL) as RequestStatus[]).map((s) => [s, list.filter((r) => r.status === s).length])) as Record<RequestStatus, number>,
    avgHours: list.filter((r) => r.hours !== null).length ? list.reduce((s, r) => s + (r.hours ?? 0), 0) / list.filter((r) => r.hours !== null).length : null,
  });
  const officers = [...new Set(rows.map((r) => r.officer))].map((id) => ({ name: findStaff(id)?.name ?? id, ...summarize(rows.filter((r) => r.officer === id)) })).sort((a, b) => b.total - a.total);
  const wards = (city ? sel.units.map(unitLabel) : [...wardsOf(sel.units[0])]).map((w) => ({
    name: w,
    ...summarize(rows.filter((r) => (city ? unitLabel(unitOfLocal(r.officer)) : r.ward) === w)),
  }));
  const types = REQUEST_TYPES.map((t) => ({ name: t, total: rows.filter((r) => r.type === t).length }));
  const waiting = rows.filter((r) => r.status === 'NEED_MORE').slice(0, 8).map((r) => ({ ...r, officerName: findStaff(r.officer)?.name ?? r.officer }));
  return {
    total: rows.length,
    resolved: count('RESOLVED'),
    needMore: count('NEED_MORE'),
    rejected: count('REJECTED'),
    open: count('NEW') + count('PROCESSING'),
    avgHours: done.length ? done.reduce((s, r) => s + (r.hours ?? 0), 0) / done.length : null,
    officers,
    wards,
    types,
    waiting,
  };
}

/* ---------- 4. Chỉ tiêu hằng ngày ---------- */

// Hình dạng tiếp nhận tờ khai theo ngày (toàn cơ sở): ngày làm việc cao, cuối tuần thấp, dồn vào tuần cuối trước hạn 30/10.
const declShape = days30.map((d, i) => {
  const wd = new Date(`${d}T00:00:00`).getDay();
  const base = wd === 0 || wd === 6 ? 40 : 190;
  const rush = i >= 22 ? 1.7 : 1;
  return { d, received: base * rush * (0.85 + rand() * 0.3), ok: 0.92 + rand() * 0.06, paid: 0.76 + rand() * 0.1 };
});

export async function fetchDaily(scope: string) {
  await wait();
  return dailyStats(scope);
}

/** Chỉ tiêu hằng ngày (đồng bộ, dùng chung cho So sánh 25 Thuế cơ sở và Hiệu quả cán bộ). */
export function dailyStats(scope: string) {
  const rows = inScope(scope);
  // Mỗi cơ sở tiếp nhận theo quy mô hộ của mình và xử lý theo tỷ lệ thành công đặc trưng; nhiều cơ sở thì cộng lại.
  const perUnit = new Map<number, number>();
  rows.forEach((h) => {
    const k = unitOfId(h.id);
    perUnit.set(k, (perUnit.get(k) ?? 0) + 1);
  });
  const series = declShape.map((s) => {
    let received = 0;
    let accepted = 0;
    let mustPay = 0;
    let paid = 0;
    perUnit.forEach((n, k) => {
      const r = Math.round((s.received * n) / BASE_HKD);
      const a = Math.round(r * Math.min(0.995, s.ok * okFactor(k)));
      const m = Math.round(a * 0.72);
      received += r;
      accepted += a;
      mustPay += m;
      paid += Math.round(m * s.paid);
    });
    return { date: s.d, received, accepted, mustPay, paid };
  });
  const sum = (k: 'received' | 'accepted' | 'mustPay' | 'paid') => series.reduce((a, s) => a + s[k], 0);
  const appMissing = rows.filter((h) => h.app && h.fileMissing > 0).length;
  // 8 tuần gần nhất: số hộ đã đăng ký app nhưng chưa nộp tờ khai giảm dần về số hiện tại.
  // Nhãn trục là khoảng ngày thật (7 ngày, kết thúc ở ngày số liệu cuối) thay cho T1…T8.
  const last = new Date(`${days30[days30.length - 1]}T00:00:00`);
  const ddmm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = new Date(last);
    end.setDate(last.getDate() - (7 - i) * 7);
    const start = new Date(end);
    start.setDate(end.getDate() - 6);
    return { label: `${ddmm(start)}–${ddmm(end)}`, value: Math.round(appMissing * (1 + (7 - i) * 0.045)) };
  });
  const byUnit = units(scope).map((u) => {
    const r = rows.filter((h) => u.officers.has(h.officer));
    const k = r.length / Math.max(rows.length, 1);
    // Chênh lệch minh họa ổn định theo đơn vị để bảng so sánh có ý nghĩa.
    const v = ([...u.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 9) / 100 - 0.04;
    return {
      name: u.name,
      received: Math.round(sum('received') * k),
      okRate: Math.min(0.995, (sum('received') ? sum('accepted') / sum('received') : 0) + v / 2),
      paidRate: Math.min(0.99, (sum('mustPay') ? sum('paid') / sum('mustPay') : 0) + v),
      appMissing: r.filter((h) => h.app && h.fileMissing > 0).length,
      registered: r.filter((h) => h.app).length,
    };
  });
  const today = series[series.length - 1];
  const avg7 = series.slice(-8, -1).reduce((a, s) => a + s.received, 0) / 7;
  return {
    today,
    avg7,
    okRate: sum('received') ? sum('accepted') / sum('received') : 0,
    paidRate: sum('mustPay') ? sum('paid') / sum('mustPay') : 0,
    registered: rows.filter((h) => h.app).length,
    appMissing,
    series,
    weeks,
    byUnit,
  };
}

/* ---------- 5. Thông báo và nhắc việc ---------- */

export type ReminderKind = 'DUE_SOON' | 'OVERDUE' | 'TODO' | 'THRESHOLD';
export const REMINDER_ORDER: ReminderKind[] = ['DUE_SOON', 'OVERDUE', 'TODO', 'THRESHOLD'];
// Tên loại nhắc dùng đúng tên mức ưu tiên của Danh sách nghĩa vụ (shared/lib/status.ts PRIORITY), để bấm từ bảng
// nhắc sang danh sách thấy cùng một tên.
export const REMINDER_LABEL: Record<ReminderKind, string> = {
  DUE_SOON: PRIORITY.DUE_SOON.label,
  OVERDUE: PRIORITY.OVERDUE.label,
  TODO: PRIORITY.IN_TERM.label,
  THRESHOLD: 'Sắp đạt ngưỡng doanh thu',
}

// Giả định minh họa: số thông báo trung bình mỗi HKD trong 30 ngày, tỷ lệ HKD hoàn thành việc sau khi được nhắc, tỷ lệ kênh đã tiếp nhận.
const REM_RATE: Record<ReminderKind, { perHkd: number; done: number | null; accepted: number }> = {
  DUE_SOON: { perHkd: 3.4, done: 0.58, accepted: 0.95 },
  OVERDUE: { perHkd: 7.2, done: 0.29, accepted: 0.93 },
  TODO: { perHkd: 1.6, done: 0.44, accepted: 0.95 },
  THRESHOLD: { perHkd: 1.2, done: null, accepted: 0.96 },
};
const YTD = 301 / 365; // 28/10 là ngày thứ 301 của năm; doanh thu từ đầu năm ước theo doanh thu năm.
const PR_OF: Record<Exclude<ReminderKind, 'THRESHOLD'>, Priority> = { DUE_SOON: 'DUE_SOON', OVERDUE: 'OVERDUE', TODO: 'IN_TERM' };
// Hình dạng gửi theo ngày: sắp hạn dồn vào tuần trước hạn 30/10, việc phải làm dồn đầu kỳ (01/10), ngưỡng doanh thu gửi theo lô đầu tuần.
const remShape: Record<ReminderKind, number[]> = {
  DUE_SOON: days30.map((_, i) => (i >= 21 ? 3 : i >= 13 && i <= 19 ? 1.4 : 0.35)),
  OVERDUE: days30.map((d) => ([0, 6].includes(new Date(`${d}T00:00:00`).getDay()) ? 0.5 : 1) * (0.9 + rand() * 0.2)),
  TODO: days30.map((_, i) => (i < 2 ? 0.3 : Math.max(0.25, 3 - (i - 2) * 0.35))),
  THRESHOLD: days30.map((d) => (new Date(`${d}T00:00:00`).getDay() === 1 ? 1 : 0.05)),
};

export async function fetchReminders(scope: string) {
  const [{ current }] = await Promise.all([fetchConfig(), wait()]);
  const cfg = current.values;
  const near = cfg.nearThresholdPct / 100;
  const rows = inScope(scope);
  const ytd = (h: Hkd) => h.revenue * YTD;
  /** Mốc doanh thu HKD sắp đạt (từ ngưỡng nhắc tới dưới mốc), -1 nếu không có. */
  const nearMilestone = (h: Hkd) => POLICY_THRESHOLDS.findIndex((t) => ytd(h) >= near * t.amount && ytd(h) < t.amount);
  const hits = (h: Hkd, k: ReminderKind) => (k === 'THRESHOLD' ? nearMilestone(h) >= 0 : h.filePr === PR_OF[k] || h.payPr === PR_OF[k]);

  const kinds = REMINDER_ORDER.map((k) => {
    const list = rows.filter((h) => hits(h, k));
    const r = REM_RATE[k];
    const done = r.done == null ? null : Math.round((list.length * r.done) / (1 - r.done));
    const reminded = list.length + (done ?? 0);
    const sent = Math.round(reminded * r.perHkd);
    const subs = k === 'THRESHOLD'
      ? POLICY_THRESHOLDS.map((t, i) => ({ name: `Mốc ${num0(t.amount / 1e9)} tỷ`, hkd: list.filter((h) => nearMilestone(h) === i).length }))
      : [
          { name: 'Tờ khai', hkd: list.filter((h) => h.filePr === PR_OF[k]).length },
          { name: 'Nộp thuế', hkd: list.filter((h) => h.payPr === PR_OF[k]).length },
        ];
    return { kind: k, hkd: list.length, subs, reminded, done, sent, accepted: Math.round(sent * r.accepted), enabled: k === 'THRESHOLD' ? cfg.revenueEnabled : cfg.reminderEnabled };
  });

  const series = days30.map((date, i) => {
    const point: Record<ReminderKind, number> & { date: string } = { date, DUE_SOON: 0, OVERDUE: 0, TODO: 0, THRESHOLD: 0 };
    kinds.forEach((k) => {
      const shape = remShape[k.kind];
      point[k.kind] = Math.round((k.sent * shape[i]) / shape.reduce((a, b) => a + b, 0));
    });
    return point;
  });

  const milestones = POLICY_THRESHOLDS.map((t, i) => {
    const nearList = rows.filter((h) => nearMilestone(h) === i);
    return {
      code: t.code,
      amount: t.amount,
      meaning: t.meaning.replace(/\s*\(minh họa\)/, ''),
      near: nearList.length,
      notified: Math.round(nearList.length * REM_RATE.THRESHOLD.perHkd),
      passed: rows.filter((h) => ytd(h) >= t.amount).length,
    };
  });

  const byUnit = units(scope).map((u) => {
    const r = rows.filter((h) => u.officers.has(h.officer));
    const counts = Object.fromEntries(REMINDER_ORDER.map((k) => [k, r.filter((h) => hits(h, k)).length])) as Record<ReminderKind, number>;
    const sent = kinds.reduce((s, k) => s + Math.round(k.sent * (k.hkd ? counts[k.kind] / k.hkd : 0)), 0);
    return { name: u.name, counts, sent };
  });

  return {
    rule: { daysBefore: cfg.daysBefore, nearPct: cfg.nearThresholdPct },
    totalSent: kinds.reduce((s, k) => s + k.sent, 0),
    totalAccepted: kinds.reduce((s, k) => s + k.accepted, 0),
    kinds,
    series,
    milestones,
    byUnit,
  };
}

const num0 = (v: number) => v.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
