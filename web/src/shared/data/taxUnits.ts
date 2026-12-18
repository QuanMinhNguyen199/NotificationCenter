export const OWN_UNIT = 'A';
export const ALL_UNITS = 'ALL';
export const ALL_UNITS_LABEL = 'Toàn bộ Thuế cơ sở';

/** Mã A–Y tương ứng với Thuế cơ sở 1–25 trong bản mẫu. */
export const CITY_UNITS = Array.from({ length: 25 }, (_, index) => ({
  value: String.fromCharCode(65 + index),
  label: `Thuế cơ sở ${index + 1}`,
}));

export const CITY_SCOPES = [{ value: ALL_UNITS, label: ALL_UNITS_LABEL }, ...CITY_UNITS];

export const unitName = (id: string) => CITY_SCOPES.find((unit) => unit.value === id)?.label;

/** Phạm vi gồm trọn Thuế cơ sở 1 (toàn thành phố hoặc chính cơ sở 1). */
export const detailIncludesOwnUnit = (scope: string) => scope === ALL_UNITS || scope === OWN_UNIT;

/** Phạm vi là cả một Thuế cơ sở hoặc toàn bộ 25 cơ sở (không hẹp xuống tổ hay cán bộ). */
export const isUnitScope = (scope: string) => scope === ALL_UNITS || CITY_UNITS.some((unit) => unit.value === scope);
