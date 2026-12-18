import { useContext, useMemo, useSyncExternalStore } from 'react';
import { orgSnapshot, subscribeOrg } from '@/shared/api/mockApi';
import { TEAMS } from '@/shared/data/org';
import { officerOfTaxpayer } from '@/shared/data/city';
import { CITY_SCOPES, unitName } from '@/shared/data/taxUnits';
import type { Role, Staff } from '@/shared/data/types';
import { DemoCtx } from './demoContext';

export function useDemo() {
  const v = useContext(DemoCtx);
  if (!v) throw new Error('useDemo cần DemoProvider');
  return v;
}

export const ROLE_LABEL: Record<Role, string> = {
  base: 'Lãnh đạo cơ sở',
  team: 'Lãnh đạo tổ',
  officer: 'Cán bộ',
};

// Tổ của cơ sở 2–25 có mã 'B.T1'…: cùng tên với tổ gốc.
export const teamName = (id: string | null) => TEAMS.find((t) => t.id === id?.split('.').pop())?.name ?? '';
export const initials = (name: string) => name.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase();

/** Danh sách tài khoản, cập nhật khi màn Tài khoản đổi quyền. */
export function useStaff() {
  return useSyncExternalStore(subscribeOrg, orgSnapshot);
}

export function useCurrentUser(): Staff {
  const { userId } = useDemo();
  return useStaff().find((s) => s.id === userId)!;
}

export interface ScopeGroup {
  label: string | null;
  items: { value: string; label: string }[];
}

/** Quyền giao diện; backend vẫn là nơi kiểm tra cuối cùng. */
export function usePermissions() {
  const user = useCurrentUser();
  const staff = useStaff();
  const role = user.role;

  return useMemo(() => {
    const officers = (team: string) => staff.filter((s) => s.team === team && s.role === 'officer' && s.active);
    const teamGroup = (team: string): ScopeGroup => ({
      label: teamName(team),
      items: [{ value: team, label: `Cả ${teamName(team)}` }, ...officers(team).map((s) => ({ value: s.id, label: s.name }))],
    });
    const scopes: ScopeGroup[] =
      role === 'base'
        ? [{ label: null, items: CITY_SCOPES }]
        : role === 'team' && user.team
          ? [teamGroup(user.team)]
          : [{ label: null, items: [{ value: user.id, label: user.name }] }];
    const allowed = scopes.flatMap((g) => g.items.map((i) => i.value));

    const scopeLabel = (v: string) => {
      const taxUnit = unitName(v);
      if (taxUnit) return taxUnit;
      if (TEAMS.some((t) => t.id === v)) return teamName(v);
      const s = staff.find((x) => x.id === v);
      if (!s) return v;
      return s.id === user.id ? 'NNT tôi phụ trách' : `${s.name} (${teamName(s.team)})`;
    };

    /** NNT có nằm trong phạm vi của tài khoản không (chặn mở chi tiết bằng cách sửa link). */
    const canSeeTaxpayer = (id: number) => {
      if (role === 'base') return true;
      const owner = staff.find((s) => s.id === officerOfTaxpayer(id));
      return role === 'team' ? !!owner && owner.team === user.team : owner?.id === user.id;
    };

    return {
      role,
      user,
      canSeeTaxpayer,
      canEditConfig: role === 'base' && user.active,
      // Đợt gửi chung cho cả cơ sở nên chỉ lãnh đạo cơ sở được duyệt, dừng, hủy.
      canOperateRuns: role === 'base' && user.active,
      canViewAccounts: role !== 'officer' && user.active,
      canEditAccounts: role === 'base' && user.active,
      // Gửi chủ động tách khỏi quyền thiết lập: lãnh đạo cơ sở gửi toàn cơ sở, lãnh đạo tổ gửi trong tổ mình.
      canSend: role !== 'officer' && user.active,
      sendTeam: role === 'team' ? user.team : null,
      // Tự soạn nội dung (không theo mẫu) cần quyền riêng: chỉ lãnh đạo cơ sở.
      canFreeText: role === 'base' && user.active,
      canViewTemplates: role !== 'officer' && user.active,
      canEditTemplates: role === 'base' && user.active,
      canViewChannels: role !== 'officer' && user.active,
      canManageChannels: role === 'base' && user.active,
      scopes,
      allowedScopes: allowed,
      fixedScope: role === 'officer' ? user.id : null,
      defaultScope: allowed[0],
      scopeLabel,
    };
  }, [role, user, staff]);
}
