// Mock API cho phần thống kê của lãnh đạo trong màn Thống kê (view.docx).
// Số của từng Thuế cơ sở lấy từ cùng nguồn với màn Quản lý HKD (dailyStats/structureStats/supportStats) để hai màn khớp nhau.
// Thuế cơ sở 1 là dữ liệu gốc của bản mẫu; 24 cơ sở còn lại là dữ liệu giả lập (shared/data/city.ts). Cần API cấp thành phố khi có.
import { dailyStats, hkdCount, supportStats } from '@/features/hkd/hkdApi';
import { scopeSel, staffOfUnit, teamsOfUnit } from '@/shared/api/mockApi';
import { SHAPES, unitLabel } from '@/shared/data/city';
import { CITY_UNITS } from '@/shared/data/taxUnits';
import { seededRandom } from '@/shared/lib/random';

const wait = (ms = 380) => new Promise((r) => setTimeout(r, ms));

export interface UnitRow {
  id: string;
  name: string;
  own: boolean;
  /** Tờ khai tiếp nhận trong 30 ngày. */
  received: number;
  /** Tờ khai xử lý thành công. */
  accepted: number;
  /** Tờ khai phải nộp trong kỳ (mẫu số tạm của tỷ lệ nộp tờ khai). */
  expected: number;
  /** Tỷ lệ nộp tờ khai = tờ khai đã nộp ÷ tờ khai phải nộp. */
  fileRate: number;
  okRate: number;
  failRate: number;
  /** Thời gian phản hồi trung bình của cán bộ (giờ). */
  avgHours: number;
  /** HKD đã đăng ký ứng dụng. */
  users: number;
  /** Tổng HKD trên địa bàn. */
  hkd: number;
}

/** So sánh 25 Thuế cơ sở trong 30 ngày đến 28/10/2026. */
export async function fetchCityComparison() {
  await wait();
  const units = CITY_UNITS.map((unit, k): UnitRow => {
    const daily = dailyStats(unit.value);
    const received = daily.series.reduce((s, x) => s + x.received, 0);
    const accepted = daily.series.reduce((s, x) => s + x.accepted, 0);
    // Tỷ lệ nộp tờ khai: mẫu số tạm suy từ tỷ lệ đặc trưng của cơ sở (cơ sở 1: 86%).
    const file = SHAPES[k].file;
    return {
      id: unit.value,
      name: unit.label,
      own: k === 0,
      received,
      accepted,
      expected: Math.round(received / file),
      fileRate: file,
      okRate: received ? accepted / received : 0,
      failRate: received ? 1 - accepted / received : 0,
      avgHours: supportStats(unit.value).avgHours ?? 0,
      users: daily.registered,
      hkd: hkdCount(unit.value),
    };
  });
  const sum = (k: keyof Omit<UnitRow, 'id' | 'name' | 'own'>) => units.reduce((t, u) => t + u[k], 0);
  const n = units.length;
  const receivedTotal = sum('received');
  const acceptedTotal = sum('accepted');
  const expectedTotal = sum('expected');
  // Trung bình thành phố: tỷ lệ tính trên tổng (không trung bình cộng các tỷ lệ), thời gian phản hồi lấy trung bình đơn vị.
  const avg = {
    received: receivedTotal / n,
    accepted: acceptedTotal / n,
    expected: expectedTotal / n,
    fileRate: expectedTotal ? receivedTotal / expectedTotal : 0,
    okRate: receivedTotal ? acceptedTotal / receivedTotal : 0,
    failRate: receivedTotal ? 1 - acceptedTotal / receivedTotal : 0,
    avgHours: sum('avgHours') / n,
    users: sum('users') / n,
    hkd: sum('hkd') / n,
  };
  const total = {
    ...avg,
    received: receivedTotal,
    accepted: acceptedTotal,
    expected: expectedTotal,
    users: sum('users'),
    hkd: sum('hkd'),
  };
  return { units, avg, total };
}

export interface OfficerPerf {
  id: string;
  name: string;
  team: string;
  teamName: string;
  /** Thuế cơ sở của cán bộ (để xếp chung khi xem toàn thành phố). */
  unitName: string;
  /** Tờ khai xử lý thành công của NNT do cán bộ phụ trách (30 ngày). */
  declarations: number;
  /** Yêu cầu hỗ trợ đã tiếp nhận (30 ngày). */
  requests: number;
  avgHours: number | null;
  /** Tỷ lệ yêu cầu phản hồi trong hạn 48 giờ (giả lập). */
  onTime: number | null;
}

/** Hiệu quả từng cán bộ trong phạm vi (một Thuế cơ sở hoặc cả 25 cơ sở), 30 ngày. */
export async function fetchOfficerPerf(scope: string): Promise<OfficerPerf[]> {
  await wait();
  return scopeSel(scope).units.flatMap((k) => {
    const support = supportStats(CITY_UNITS[k].value);
    const teams = teamsOfUnit(k);
    return staffOfUnit(k).filter((s) => s.role === 'officer' && s.active).map((o) => {
      const sup = support.officers.find((r) => r.name === o.name);
      const r = seededRandom([...o.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
      const h = sup?.avgHours ?? null;
      return {
        id: o.id,
        name: o.name,
        team: o.team ?? '',
        teamName: teams.find((t) => t.id === o.team)?.name ?? '',
        unitName: unitLabel(k),
        declarations: dailyStats(o.id).series.reduce((s, x) => s + x.accepted, 0),
        requests: sup?.total ?? 0,
        avgHours: h,
        onTime: h == null ? null : Math.max(0.55, Math.min(0.99, 0.97 - (h - 24) / 120 + (r() - 0.5) * 0.06)),
      };
    });
  });
}
