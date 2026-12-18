// Thành phần hiển thị của tab Đối chiếu hóa đơn: ô hộ, tóm tắt hóa đơn trong dòng, tổng tiền và panel chi tiết.
import { dm, dmy, vnd } from '@/shared/lib/format';
import type { UnrecordedHousehold } from './invoiceApi';

/** Số hóa đơn hiện ngay trong dòng; phần còn lại xem trong panel. */
const PREVIEW_COUNT = 3;

/** Tên hộ và MST. Hộ chưa ghi dòng sổ nào được nói ở cột hóa đơn (InvoicePreview), không gắn thêm nhãn ở đây. */
export function Household({ h, place }: { h: UnrecordedHousehold; place?: string }) {
  return (
    <span className="cell-tp">
      <span className="cell-tp__name">{h.name}</span>
      <span className="cell-tp__mst">MST {h.mst}</span>
      {place && <span className="cell-tp__mst">{place}</span>}
    </span>
  );
}

/** Tiền chưa ghi sổ kèm số hóa đơn sót trên số hóa đơn bán ra. */
export function InvoiceTotal({ h }: { h: UnrecordedHousehold }) {
  return (
    <span className="inv-total">
      <span className="num">{vnd(h.total)}</span>
      <small>{h.invoices.length}/{h.issued} hóa đơn</small>
    </span>
  );
}

/** Tóm tắt trong dòng: tối đa vài hóa đơn đầu; danh sách đầy đủ mở ở panel bên cạnh. */
export function InvoicePreview({ h, flag = true }: { h: UnrecordedHousehold; flag?: boolean }) {
  const first = h.invoices[0];
  const last = h.invoices[h.invoices.length - 1];
  // Hộ chưa ghi dòng sổ nào: cả kỳ đều sót, nên tóm tắt dải số thay cho vài số đầu.
  if (h.noLedger) {
    // Số hóa đơn đã có ở cột tiền ("118/118 hóa đơn"): ở đây chỉ nói tình trạng và dải số.
    const range = h.invoices.length > 1 ? `số ${first.no}–${last.no}` : `số ${first.no}`;
    return <p className="inv-lines__summary">
      {flag && <span className="inv-lines__state">Chưa có dòng sổ nào</span>}
      <span className="inv-lines__range">{range.replace(/^s/, 'S')}</span>
    </p>;
  }
  const more = h.invoices.length - PREVIEW_COUNT;
  return (
    <div className="inv-lines">
      <ul>
        {h.invoices.slice(0, PREVIEW_COUNT).map((i) => (
          <li key={i.no}>
            <span><span className="inv-lines__no">Số {i.no}</span> <span className="inv-lines__meta">{dm(i.date)}</span></span>
            <span className="num">{vnd(i.amount)}</span>
          </li>
        ))}
      </ul>
      {more > 0 && <p className="inv-lines__more">và {more} hóa đơn khác</p>}
    </div>
  );
}

/** Toàn bộ hóa đơn chưa ghi sổ của một hộ, mở bên cạnh danh sách để không mất vị trí đang đọc. */
export function HouseholdInvoices({ h, periodLabel, showOfficer }: { h: UnrecordedHousehold; periodLabel: string; showOfficer: boolean }) {
  const period = periodLabel.toLowerCase();
  return (
    <div className="inv-detail">
      <p className="inv-detail__facts">MST {h.mst} · {h.ward}{showOfficer && ` · ${h.officerName}`}</p>
      <div className="inv-detail__sum">
        <div><span className="kpi__label">Tiền chưa ghi sổ</span><span className="inv-detail__value num">{vnd(h.total)}</span></div>
        <div><span className="kpi__label">Hóa đơn chưa ghi sổ</span><span className="inv-detail__value num">{h.invoices.length}/{h.issued}</span></div>
      </div>
      <p className="caption-line caption-line--tight">
        {h.noLedger
          ? `Trong ${period} hộ chưa ghi dòng sổ doanh thu nào, nên cả ${h.invoices.length} hóa đơn bán ra đều chưa ghi sổ.`
          : `${h.invoices.length} trên ${h.issued} hóa đơn bán ra trong ${period} chưa có dòng sổ doanh thu tương ứng.`}{' '}
        Ký hiệu {h.invoices[0].series}.
      </p>
      <table className="inv-detail__table">
        <caption className="sr-only">Hóa đơn chưa ghi sổ của {h.name}</caption>
        <thead><tr><th scope="col">Số hóa đơn</th><th scope="col">Ngày lập</th><th scope="col">Tổng tiền</th></tr></thead>
        <tbody>
          {h.invoices.map((i) => <tr key={i.no}><th scope="row">{i.no}</th><td>{dmy(i.date)}</td><td>{vnd(i.amount)}</td></tr>)}
        </tbody>
        <tfoot><tr><th scope="row">Cộng {h.invoices.length} hóa đơn</th><td /><td>{vnd(h.total)}</td></tr></tfoot>
      </table>
    </div>
  );
}
