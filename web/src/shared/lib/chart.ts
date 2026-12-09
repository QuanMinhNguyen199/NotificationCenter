import { C } from '@/shared/theme';
import { num } from './format';

/** Font của chữ trong biểu đồ ECharts (SVG không kế thừa font của trang). */
export const CHART_FONT = 'Inter Variable, Inter, sans-serif';

/** Số trên trục theo quy ước Việt Nam (3.500) thay cho mặc định 3,500 của ECharts; nhãn chữ giữ nguyên. */
export const axisNumber = (v: string | number) => (typeof v === 'number' ? num(v) : v);

/** Nhãn trục dùng chung cho mọi biểu đồ. */
export const axisLabel = { color: C.faint, fontSize: 12, fontFamily: CHART_FONT, formatter: axisNumber };
