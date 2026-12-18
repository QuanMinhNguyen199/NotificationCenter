/**
 * Chuẩn hóa chữ để tìm kiếm tiếng Việt: bỏ dấu, đ → d, chữ thường.
 * Người dùng hay gõ không dấu ("nguyen") nên phải khớp cả tên có dấu ("Nguyễn").
 */
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

/** Mọi từ trong từ khóa đều có trong chuỗi (không phân biệt dấu, thứ tự từ). */
export function matchesQuery(text: string, query: string) {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = fold(text);
  return terms.every((t) => hay.includes(t));
}
