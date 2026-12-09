/**
 * Bộ sinh số giả ngẫu nhiên có hạt giống (mulberry32): cùng hạt giống cho cùng dãy số,
 * để dữ liệu minh họa ổn định giữa các lần tải. Mỗi mock dùng hạt giống riêng để không làm lệch mock khác.
 */
export function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
