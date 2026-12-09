// Xuất Excel cho tab Đối chiếu hóa đơn. Dòng tiêu đề giữ tối đa 3 ô để downloadXlsx nhận đúng dòng tên cột.
import { dmy } from '@/shared/lib/format';
import { downloadXlsx } from '@/shared/lib/xlsx';
import { fetchInvoiceCheck, groupLabel, periodInfo, type InvoiceFilter, type UnrecordedHousehold } from './invoiceApi';

const AMOUNT = 'Tổng tiền thanh toán (đồng)';

/** Toàn bộ hóa đơn chưa ghi sổ theo bộ lọc đang chọn, mỗi hóa đơn một dòng. */
export async function exportInvoiceList(filter: InvoiceFilter, scopeName: string, showOfficer: boolean) {
  const { rows } = await fetchInvoiceCheck({ ...filter, page: 1, size: Number.MAX_SAFE_INTEGER });
  const title = [`Hóa đơn chưa ghi sổ doanh thu – ${periodInfo(filter.period).label}`, filter.group && groupLabel(filter.group)].filter(Boolean).join(' – ');
  downloadXlsx(`hoa-don-chua-ghi-so_${filter.period}`, [
    [title, scopeName, 'Dữ liệu minh họa'],
    [],
    ['Hộ kinh doanh', 'MST', 'Địa bàn', ...(showOfficer ? ['Cán bộ phụ trách'] : []), 'Ký hiệu hóa đơn', 'Số hóa đơn', 'Ngày lập', AMOUNT],
    ...rows.flatMap((h) => h.invoices.map((i) => [h.name, h.mst, h.ward, ...(showOfficer ? [h.officerName] : []), i.series, i.no, dmy(i.date), i.amount])),
  ]);
}

/** Hóa đơn chưa ghi sổ của một hộ, để cán bộ gửi hoặc in khi nhắc hộ. */
export function exportHousehold(h: UnrecordedHousehold, periodLabel: string) {
  downloadXlsx(`hoa-don-chua-ghi-so_${h.mst}`, [
    [`Hóa đơn chưa ghi sổ doanh thu – ${periodLabel}`, `${h.name} – MST ${h.mst}`, 'Dữ liệu minh họa'],
    [],
    ['Ký hiệu hóa đơn', 'Số hóa đơn', 'Ngày lập', AMOUNT],
    ...h.invoices.map((i) => [i.series, i.no, dmy(i.date), i.amount]),
    [],
    ['Cộng', null, null, h.total],
  ]);
}
