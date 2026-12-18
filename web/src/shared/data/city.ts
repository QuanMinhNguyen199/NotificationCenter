// Dữ liệu minh họa cho 25 Thuế cơ sở (thêm 18/12/2026 theo yêu cầu người dùng).
// Thuế cơ sở 1 giữ nguyên dữ liệu gốc (mock.ts, org.ts, mục 5 đặc tả). 24 cơ sở còn lại là dữ liệu giả lập,
// nhân bản ổn định từ mẫu của cơ sở 1: mỗi hộ gốc có 0, 1 hoặc 2 bản sao tùy quy mô cơ sở, kèm hệ số riêng
// (tỷ lệ tuân thủ, xử lý thành công, thời gian phản hồi, dùng ứng dụng) để các cơ sở khác nhau thật sự.
// Một hộ được chọn thì mọi dữ liệu gắn với hộ đó (thông báo, nghĩa vụ, nợ, hóa đơn) đi theo, nên KPI và danh sách luôn khớp.
// Dữ liệu từng cơ sở chỉ sinh khi được xem lần đầu rồi giữ lại.
import { DEM, HO, HO_KD, TEN, buildRuns, notifications, taxpayers } from './mock';
import { STAFF, TEAMS, officerOf } from './org';
import { CITY_UNITS } from './taxUnits';
import { seededRandom } from '@/shared/lib/random';
import type { Notification, SendRun, Staff, Taxpayer, Team } from './types';

/** NNT còn nghĩa vụ của Thuế cơ sở 1 (mock.ts). */
export const BASE_TAXPAYERS = taxpayers.length;
/** HKD đã tuân thủ đầy đủ, thêm ở hkdApi để có tổng thể (3.600). */
export const HKD_EXTRA = 3600;
/** Tổng HKD của Thuế cơ sở 1. */
export const BASE_HKD = BASE_TAXPAYERS + HKD_EXTRA;

// Mã hộ toàn thành phố: khối 20.000 mã cho mỗi cơ sở, hai bản sao cách nhau 10.000. Cơ sở 1 giữ đúng mã gốc.
const SLOT = 10_000;
const BLOCK = 2 * SLOT;
export const UNIT_COUNT = CITY_UNITS.length;
export const ALL_UNIT_INDEXES = CITY_UNITS.map((_, k) => k);

export const globalId = (k: number, copy: number, base: number) => k * BLOCK + copy * SLOT + base;
export const unitOfId = (id: number) => Math.floor(id / BLOCK);
export const baseOfId = (id: number) => (id % BLOCK) % SLOT;

export const unitLetter = (k: number) => CITY_UNITS[k].value;
export const unitLabel = (k: number) => CITY_UNITS[k].label;
export const unitIndex = (letter: string) => CITY_UNITS.findIndex((u) => u.value === letter);

/* ---------- Hệ số từng cơ sở ---------- */

export interface UnitShape {
  /** Quy mô so với cơ sở 1 (số hộ, số thông báo). */
  size: number;
  /** Tỷ lệ xử lý tờ khai thành công đặc trưng của cơ sở. */
  ok: number;
  /** Tỷ lệ nộp tờ khai (mẫu số tạm). */
  file: number;
  /** Thời gian phản hồi trung bình của cán bộ (giờ). */
  hours: number;
  /** Tỷ lệ HKD dùng ứng dụng. */
  app: number;
  /** Lệch tỷ lệ hộ đã tuân thủ đầy đủ so với cơ sở 1 (âm: ít hộ tuân thủ hơn). */
  comply: number;
}

// Cùng hạt giống và thứ tự với bảng So sánh 25 Thuế cơ sở trước đây, để số các cơ sở không đổi nhiều.
const shapeRand = seededRandom(28102026);
const complyRand = seededRandom(18122026);
export const SHAPES: UnitShape[] = CITY_UNITS.map((_, k) => {
  const s = {
    size: 0.55 + shapeRand() * 1.05,
    ok: 0.875 + shapeRand() * 0.105,
    file: 0.74 + shapeRand() * 0.22,
    hours: 16 + shapeRand() ** 1.4 * 46,
    app: 0.42 + shapeRand() * 0.34,
    comply: (complyRand() - 0.5) * 0.5,
  };
  // Cơ sở 1 dùng số thật của bản mẫu: hệ số trung tính.
  return k === 0 ? { ...s, size: 1, ok: 0.95, file: 0.86, app: 0.63, comply: 0 } : s;
});

/** Số trong [0, 1) cố định theo cơ sở, mã gốc và loại số (không dùng chung dãy với các mock khác). */
export function hash01(a: number, b: number, salt = 0) {
  let t = (Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263) + Math.imul(salt + 1, 362437)) | 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177);
  t ^= t >>> 16;
  t = Math.imul(t ^ (t >>> 15), 2246822519);
  t ^= t >>> 13;
  return (t >>> 0) / 4294967296;
}

// Hộ đã tuân thủ: các HKD thêm ở hkdApi (mã gốc ≥ 6.200). Mọi NNT trong mock.ts còn nghĩa vụ.
const EXTRA_SHARE = HKD_EXTRA / BASE_TAXPAYERS;
/** Số bản sao của hộ gốc `base` trong cơ sở `k` (0, 1 hoặc 2). */
export function copiesOf(k: number, base: number) {
  if (k === 0) return 1;
  const s = SHAPES[k];
  const weight = base >= BASE_TAXPAYERS ? 1 + s.comply : 1 - s.comply * EXTRA_SHARE;
  const x = s.size * weight;
  const whole = Math.floor(x);
  return whole + (hash01(k, base, 1) < x - whole ? 1 : 0);
}

/** Mã các hộ (cả NNT còn nghĩa vụ và HKD đã tuân thủ) của một cơ sở, theo thứ tự mã gốc. */
const memberCache = new Map<number, number[]>();
export function unitMembers(k: number): number[] {
  let ids = memberCache.get(k);
  if (!ids) {
    ids = [];
    for (let b = 0; b < BASE_HKD; b++) for (let c = 0; c < copiesOf(k, b); c++) ids.push(globalId(k, c, b));
    memberCache.set(k, ids);
  }
  return ids;
}

/* ---------- Tên người ---------- */

const pickOf = <T,>(r: () => number, arr: readonly T[]) => arr[Math.floor(r() * arr.length)];
const personName = (r: () => number) => `${pickOf(r, HO)} ${pickOf(r, DEM)} ${pickOf(r, TEN)}`;
const householdName = (r: () => number, id: number) => (r() < 0.22 ? `${pickOf(r, HO_KD)} ${(id % 97) + 1}` : personName(r));

/* ---------- Cán bộ và tổ ---------- */

/** Mã cán bộ trong cơ sở `k` ứng với cán bộ gốc (cơ sở 1 giữ mã gốc: 'binh', 'T1'…). */
export const localId = (k: number, base: string) => (k === 0 ? base : `${unitLetter(k)}.${base}`);
/** Cơ sở của một mã cán bộ hoặc mã tổ. */
export const unitOfLocal = (id: string) => (id.includes('.') ? unitIndex(id.split('.')[0]) : 0);

const staffCache = new Map<number, { staff: Staff[]; teams: Team[] }>();
/** Cán bộ và tổ của cơ sở 2–25 (cùng cơ cấu với cơ sở 1, tên giả lập). Cơ sở 1 lấy từ kho tài khoản ở mockApi. */
export function cloneOrg(k: number) {
  let org = staffCache.get(k);
  if (!org) {
    const r = seededRandom(9100 + k);
    const L = unitLetter(k);
    org = {
      teams: TEAMS.map((t) => ({ id: localId(k, t.id), name: t.name })),
      staff: STAFF.map((s) => ({
        ...s,
        id: localId(k, s.id),
        name: personName(r),
        username: `${s.username}.${L.toLowerCase()}`,
        team: s.team && localId(k, s.team),
      })),
    };
    staffCache.set(k, org);
  }
  return org;
}

/* ---------- NNT ---------- */

const tpCache = new Map<number, Taxpayer[]>();
const tpById = new Map<number, Taxpayer>();
/** NNT còn nghĩa vụ của một cơ sở. */
export function unitTaxpayers(k: number): Taxpayer[] {
  if (k === 0) return taxpayers;
  let list = tpCache.get(k);
  if (!list) {
    list = unitMembers(k)
      .filter((id) => baseOfId(id) < BASE_TAXPAYERS)
      .map((id) => {
        const t = taxpayers[baseOfId(id)];
        const clone: Taxpayer = {
          ...t,
          id,
          name: householdName(seededRandom(id * 7 + 13), id),
          // 10 chữ số: 9 + mã cơ sở (2 số) + số thứ tự; không trùng dải 999… của cơ sở 1.
          mst: `9${String(k).padStart(2, '0')}${String((id % BLOCK) + 1).padStart(7, '0')}`,
        };
        tpById.set(id, clone);
        return clone;
      });
    tpCache.set(k, list);
  }
  return list;
}

export function taxpayerById(id: number): Taxpayer | undefined {
  if (id < BASE_TAXPAYERS) return taxpayers[id];
  const k = unitOfId(id);
  if (k <= 0 || k >= UNIT_COUNT) return undefined;
  unitTaxpayers(k);
  return tpById.get(id);
}

/** Cán bộ phụ trách một NNT (mã toàn thành phố). */
export function officerOfTaxpayer(id: number): string | undefined {
  const base = officerOf[baseOfId(id)];
  return base && localId(unitOfId(id), base);
}

/* ---------- Thông báo và đợt gửi ---------- */

const notifCache = new Map<number, Notification[]>();
/** Thông báo của một cơ sở, mới nhất trước (bản sao đi theo NNT được chọn của cơ sở đó). */
export function unitNotifications(k: number): Notification[] {
  if (k === 0) return notifications;
  let list = notifCache.get(k);
  if (!list) {
    const L = unitLetter(k);
    list = [];
    for (const n of notifications) {
      const b = n.taxpayerId;
      const copies = copiesOf(k, b);
      for (let c = 0; c < copies; c++) {
        list.push({ ...n, id: `${n.id}-${L}${c + 1}`, taxpayerId: globalId(k, c, b), runId: n.runId.replace(/-A$/, `-${L}`) });
      }
    }
    notifCache.set(k, list);
  }
  return list;
}

let cityNotifs: Notification[] | null = null;
/** Thông báo của cả 25 cơ sở, mới nhất trước. */
export function cityNotifications(): Notification[] {
  if (!cityNotifs) {
    cityNotifs = ALL_UNIT_INDEXES.flatMap((k) => unitNotifications(k));
    cityNotifs.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : a.id < b.id ? 1 : -1));
  }
  return cityNotifs;
}

/** Cơ sở của một mã thông báo: bản sao có hậu tố "-B1", "-C2"…; mã gốc thuộc cơ sở 1. */
export const unitOfNotification = (id: string) => {
  const m = /-([A-Y])\d$/.exec(id);
  return m ? unitIndex(m[1]) : 0;
};

export const notificationById = (id: string) => unitNotifications(unitOfNotification(id)).find((n) => n.id === id);

/** Đợt gửi của một cơ sở (dựng từ thông báo của cơ sở đó). */
export const unitRunsSeed = (k: number): SendRun[] => buildRuns(unitNotifications(k), unitLetter(k));

/** Cơ sở của một mã đợt ("DG-20261028-B"). */
export const unitOfRun = (id: string) => Math.max(0, unitIndex(id.slice(-1)));
