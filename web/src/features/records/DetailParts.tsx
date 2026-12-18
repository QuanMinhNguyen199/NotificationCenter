import { teamName, useStaff } from '@/shared/demo/useDemo';
import { findStaff } from '@/shared/api/mockApi';
import { officerOfTaxpayer } from '@/shared/data/city';

export const OutOfScope = () => <p className="chart-note">NNT này không thuộc phạm vi tài khoản của bạn.</p>;

/** Cán bộ phụ trách NNT, kèm tổ. */
export function Officer({ taxpayerId }: { taxpayerId: number }) {
  // Cơ sở 1 đọc kho tài khoản (đổi quyền là thấy ngay); cơ sở 2–25 là cán bộ giả lập.
  const id = officerOfTaxpayer(taxpayerId);
  const s = useStaff().find((x) => x.id === id) ?? findStaff(id);
  return <>{s ? `${s.name} · ${teamName(s.team)}` : '—'}</>;
}
