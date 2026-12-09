import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import Overlay from '@/shared/components/Overlay';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BlockEmpty, BlockError, Skel } from '@/shared/components/Blocks';
import { ChoiceSelect } from '@/shared/components/Controls';
import { DataTable, type DataColumns } from '@/shared/components/DataTable';
import { ExcelButton } from '@/shared/components/ExcelButton';
import { Kpi, KpiStrip } from '@/shared/components/Kpi';
import { ListToolbar } from '@/shared/components/ListToolbar';
import { StatusPill } from '@/shared/components/Status';
import { usePermissions } from '@/shared/demo/useDemo';
import { dm, dmy, num } from '@/shared/lib/format';
import { downloadXlsx } from '@/shared/lib/xlsx';
import { useBreakpoint } from '@/shared/lib/useMedia';
import { Pager, Search, SkeletonRows } from '@/features/records/ListParts';
import { INVOICE_PERIODS, UNRECORDED_GROUPS, fetchInvoiceCheck, type InvoicePeriod, type UnrecordedGroup, type UnrecordedHousehold } from './invoiceApi';
import { money } from './hkdChart';

/* ---------- Tab: Đối chiếu hóa đơn với sổ doanh thu ---------- */

const dong = (v: number) => `${num(v)} đ`;
const SHOWN = 3;

/** Tóm tắt trong dòng: tối đa vài hóa đơn đầu; danh sách đầy đủ mở ở panel bên cạnh. */
function InvoicePreview({ h }: { h: UnrecordedHousehold }) {
  const first = h.invoices[0];
  const last = h.invoices[h.invoices.length - 1];
  // Hộ chưa ghi dòng sổ nào: cả kỳ đều sót, nên tóm tắt dải số thay cho vài số đầu.
  if (h.noLedger) {
    return <p className="inv-lines__summary">Cả {h.invoices.length} hóa đơn trong kỳ, {h.invoices.length > 1 ? `số ${first.no} đến ${last.no}` : `số ${first.no}`}</p>;
  }
  const more = h.invoices.length - SHOWN;
  return (
    <div className="inv-lines">
      <ul>
        {h.invoices.slice(0, SHOWN).map((i) => (
          <li key={i.no}>
            <span><span className="inv-lines__no">Số {i.no}</span> <span className="inv-lines__meta">{dm(i.date)}</span></span>
            <span className="num">{dong(i.amount)}</span>
          </li>
        ))}
      </ul>
      {more > 0 && <p className="inv-lines__more">và {more} hóa đơn khác</p>}
    </div>
  );
}

function exportHousehold(h: UnrecordedHousehold, periodLabel: string) {
  downloadXlsx(`hoa-don-chua-ghi-so_${h.mst}`, [
    [`Hóa đơn chưa ghi sổ doanh thu – ${periodLabel}`, `${h.name} – MST ${h.mst}`, 'Dữ liệu minh họa'],
    [],
    ['Ký hiệu hóa đơn', 'Số hóa đơn', 'Ngày lập', 'Tổng tiền thanh toán (đồng)'],
    ...h.invoices.map((i) => [i.series, i.no, dmy(i.date), i.amount]),
    [],
    ['Cộng', null, null, h.total],
  ]);
}

/** Toàn bộ hóa đơn chưa ghi sổ của một hộ, mở bên cạnh danh sách để không mất vị trí đang đọc. */
function HouseholdInvoices({ h, periodLabel, showOfficer }: { h: UnrecordedHousehold; periodLabel: string; showOfficer: boolean }) {
  return (
    <div className="inv-detail">
      <p className="inv-detail__facts">MST {h.mst} · {h.ward}{showOfficer && ` · ${h.officerName}`}</p>
      <div className="inv-detail__sum">
        <div><span className="kpi__label">Tiền chưa ghi sổ</span><span className="inv-detail__value num">{dong(h.total)}</span></div>
        <div><span className="kpi__label">Hóa đơn chưa ghi sổ</span><span className="inv-detail__value num">{h.invoices.length}/{h.issued}</span></div>
      </div>
      <p className="caption-line caption-line--tight">
        {h.noLedger
          ? `Trong ${periodLabel.toLowerCase()} hộ chưa ghi dòng sổ doanh thu nào, nên cả ${h.invoices.length} hóa đơn bán ra đều chưa ghi sổ.`
          : `${h.invoices.length} trên ${h.issued} hóa đơn bán ra trong ${periodLabel.toLowerCase()} chưa có dòng sổ doanh thu tương ứng.`}{' '}
        Ký hiệu {h.invoices[0].series}.
      </p>
      <table className="inv-detail__table">
        <caption className="sr-only">Hóa đơn chưa ghi sổ của {h.name}</caption>
        <thead><tr><th scope="col">Số hóa đơn</th><th scope="col">Ngày lập</th><th scope="col">Tổng tiền</th></tr></thead>
        <tbody>
          {h.invoices.map((i) => <tr key={i.no}><th scope="row">{i.no}</th><td>{dmy(i.date)}</td><td>{dong(i.amount)}</td></tr>)}
        </tbody>
        <tfoot><tr><th scope="row">Cộng {h.invoices.length} hóa đơn</th><td /><td>{dong(h.total)}</td></tr></tfoot>
      </table>
    </div>
  );
}

const Household = ({ h, flag = true }: { h: UnrecordedHousehold; flag?: boolean }) => (
  <span className="cell-tp">
    <span className="cell-tp__name">{h.name}</span>
    <span className="cell-tp__mst">MST {h.mst}</span>
    {/* Đa số hộ có ghi sổ, chỉ sót vài hóa đơn: chỉ gắn nhãn hộ chưa ghi dòng sổ nào. */}
    {flag && h.noLedger && <span className="inv-flag"><StatusPill tone="warning">Chưa có dòng sổ nào</StatusPill></span>}
  </span>
);

export function InvoiceTab({ scope, scopeName }: { scope: string; scopeName: string }) {
  const bp = useBreakpoint();
  const { role } = usePermissions();
  const showOfficer = role !== 'officer';
  const [period, setPeriod] = useState<InvoicePeriod>(INVOICE_PERIODS[0].key);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [openId, setOpenId] = useState<number | null>(null);
  const [group, setGroup] = useState<UnrecordedGroup | null>(null);
  // Lọc riêng nhóm chưa có dòng sổ thì mọi dòng đều như nhau: không gắn nhãn lặp lại từng dòng.
  const flag = group !== 'noLedger';
  const per = INVOICE_PERIODS.find((p) => p.key === period)!;

  const query = useQuery({
    queryKey: ['hkd-invoices', scope, period, q, group, page, size],
    queryFn: () => fetchInvoiceCheck({ scope, period, q, group, page, size }),
    placeholderData: keepPreviousData,
  });
  const d = query.data;
  const s = d?.summary;
  const opened = d?.rows.find((h) => h.id === openId) ?? null;

  const exportList = async () => {
    const all = await fetchInvoiceCheck({ scope, period, q, group, page: 1, size: 1e6 });
    downloadXlsx(`hoa-don-chua-ghi-so_${period}`, [
      [`Hóa đơn chưa ghi sổ doanh thu – ${per.label}${group ? ` – ${UNRECORDED_GROUPS.find((g) => g.key === group)!.label}` : ''}`, scopeName, 'Dữ liệu minh họa'],
      [],
      ['Hộ kinh doanh', 'MST', 'Địa bàn', ...(showOfficer ? ['Cán bộ phụ trách'] : []), 'Ký hiệu hóa đơn', 'Số hóa đơn', 'Ngày lập', 'Tổng tiền thanh toán (đồng)'],
      ...all.rows.flatMap((h) => h.invoices.map((i) => [h.name, h.mst, h.ward, ...(showOfficer ? [h.officerName] : []), i.series, i.no, dmy(i.date), i.amount])),
    ]);
  };

  const cols: DataColumns<UnrecordedHousehold> = [
    { title: 'Hộ kinh doanh', key: 'h', width: 240, render: (_, h) => <Household h={h} flag={flag} /> },
    { title: 'Địa bàn', dataIndex: 'ward', width: 150 },
    ...(showOfficer ? [{ title: 'Cán bộ phụ trách', dataIndex: 'officerName' as const, width: 160 }] : []),
    { title: 'Hóa đơn chưa ghi sổ', key: 'i', render: (_, h) => <InvoicePreview h={h} /> },
    {
      title: 'Tiền chưa ghi sổ',
      key: 't',
      width: 150,
      align: 'right',
      render: (_, h) => (
        <span className="inv-total">
          <span className="num">{dong(h.total)}</span>
          <small>{h.invoices.length}/{h.issued} hóa đơn</small>
        </span>
      ),
    },
    {
      title: <span className="sr-only">Thao tác</span>,
      key: 'a',
      width: 64,
      align: 'right',
      render: (_, h) => (
        <Button variant="ghost" size="icon" className="row-open" onClick={() => setOpenId(h.id)} aria-label={`Xem ${h.invoices.length} hóa đơn chưa ghi sổ của ${h.name}`}>
          <ChevronRight aria-hidden="true" />
        </Button>
      ),
    },
  ];

  const pickGroup = (g: UnrecordedGroup | null) => { setGroup(g); setPage(1); };

  const list = !d ? <SkeletonRows /> : d.total === 0 ? (
    <div className="pane-results__state">
      {group && d.groups[group] === 0 && !q ? (
        <BlockEmpty action={<button type="button" className="link-btn" onClick={() => pickGroup(null)}>Xem tất cả hộ</button>}>Không có hộ nào thuộc nhóm “{UNRECORDED_GROUPS.find((g) => g.key === group)!.label}” trong {per.label.toLowerCase()}.</BlockEmpty>
      ) : q ? (
        <BlockEmpty action={<button type="button" className="link-btn" onClick={() => { setQ(''); setPage(1); }}>Xóa tìm kiếm</button>}>Không có hộ nào khớp “{q}” trong danh sách hóa đơn chưa ghi sổ.</BlockEmpty>
      ) : s!.checked === 0 ? (
        <BlockEmpty>Trong {per.label.toLowerCase()} không có hộ nào trong phạm vi xuất hóa đơn, nên không có gì để đối chiếu.</BlockEmpty>
      ) : (
        <BlockEmpty>Mọi hóa đơn bán ra trong {per.label.toLowerCase()} đều đã có dòng sổ doanh thu tương ứng.</BlockEmpty>
      )}
    </div>
  ) : bp === 'mobile' ? (
    <>
      <div className="m-list">
        {d.rows.map((h) => (
          <article key={h.id} className="m-card m-card--link" onClick={(e) => !(e.target as HTMLElement).closest('button') && setOpenId(h.id)}>
            <div className="m-card__top">
              <Household h={h} flag={flag} />
              <span className="inv-total">
                <span className="num">{dong(h.total)}</span>
                <small>{h.invoices.length}/{h.issued} hóa đơn</small>
              </span>
            </div>
            <span className="cell-faint">{h.ward}{showOfficer && ` · ${h.officerName}`}</span>
            <InvoicePreview h={h} />
            <button type="button" className="link-btn inv-open" onClick={() => setOpenId(h.id)}>Xem {h.invoices.length} hóa đơn</button>
          </article>
        ))}
      </div>
      <Pager mobile page={page} size={size} total={d.total} onChange={setPage} />
    </>
  ) : (
    <div className="inv-table"><DataTable<UnrecordedHousehold>
      fixed
      rowClassName="row-open"
      onRow={(h) => ({ onClick: (e) => !(e.target as HTMLElement).closest('button,a') && setOpenId(h.id) })}
      rowKey="id"
      columns={cols}
      dataSource={d.rows}
      pagination={{ current: page, pageSize: size, total: d.total, onChange: (p, sz) => { setPage(sz !== size ? 1 : p); setSize(sz); } }}
    /></div>
  );

  if (query.isError) return <div className="hkd-tab"><BlockError message="Không tải được kết quả đối chiếu hóa đơn." onRetry={() => query.refetch()} /></div>;

  return (
    <div className="hkd-tab">
      <KpiStrip label="Kết quả đối chiếu hóa đơn với sổ doanh thu" busy={query.isPlaceholderData}>
        <Kpi label="Hộ có hóa đơn chưa ghi sổ" tone="danger" value={s ? num(s.flaggedHouseholds) : <Skel w={80} h={28} />} note={s && `trên ${num(s.checked)} hộ có xuất hóa đơn`} />
        <Kpi label="Hóa đơn chưa ghi sổ" info="Hóa đơn bán ra trong kỳ mà không có dòng sổ doanh thu nào ghi số hóa đơn đó. Dòng sổ không ghi hóa đơn, như bán lẻ không xuất hóa đơn, không tính là sai." value={s ? num(s.unrecorded) : <Skel w={80} h={28} />} note={s && `trên ${num(s.checkedInvoices)} hóa đơn bán ra`} />
        <Kpi label="Tiền trên hóa đơn chưa ghi sổ" value={s ? money(s.unrecordedAmount) : <Skel w={80} h={28} />} note="tổng tiền thanh toán ghi trên hóa đơn" />
        <Kpi label="Hộ không xuất hóa đơn" info="Hộ không xuất hóa đơn nào trong kỳ thì không có gì để đối chiếu. Số này không có nghĩa là hộ đã ghi sổ đủ." value={s ? num(s.notIssuing) : <Skel w={80} h={28} />} note={s && `không đối chiếu, trên ${num(s.households)} hộ`} />
      </KpiStrip>
      <section aria-label="Danh sách hóa đơn chưa ghi sổ">
        <ListToolbar
          search={<Search value={q} onSearch={(v) => { setQ(v); setPage(1); }} placeholder="Tìm theo tên hoặc MST" label="Tìm hộ theo tên hoặc MST" />}
          filters={<>
            <ChoiceSelect
              aria-label="Kỳ đối chiếu"
              value={period}
              onValueChange={(v) => { setPeriod(v); setPage(1); }}
              options={INVOICE_PERIODS.map((p) => ({ value: p.key, label: 'note' in p ? `${p.label} (tới 28/10)` : p.label }))}
              className="choice-select--w230"
            />
            <ChoiceSelect
              aria-label="Nhóm hộ"
              value={group ?? 'all'}
              onValueChange={(v) => pickGroup(v === 'all' ? null : v)}
              options={[{ value: 'all' as const, label: 'Mọi nhóm hộ' }, ...UNRECORDED_GROUPS.map((g) => ({ value: g.key, label: g.label }))]}
              className="choice-select--w210"
            />
          </>}
          count={<span className="detail__count">{d ? `${num(d.total)} hộ` : ''}</span>}
          activeCount={(period === INVOICE_PERIODS[0].key ? 0 : 1) + (group ? 1 : 0)}
          actions={<ExcelButton className="export-btn" disabled={!d?.total} label="Xuất danh sách hóa đơn chưa ghi sổ ra Excel, mỗi hóa đơn một dòng" onExport={exportList} />}
        />
        <div className={query.isPlaceholderData ? 'pane-results is-stale' : 'pane-results'} aria-busy={query.isPlaceholderData}>
          {list}
        </div>
      </section>
      <Overlay
        open={!!opened}
        onClose={() => setOpenId(null)}
        title={opened?.name ?? ''}
        footer={opened && <Button variant="outline" onClick={() => exportHousehold(opened, per.label)}>Tải danh sách của hộ này (Excel)</Button>}
      >
        {opened && <HouseholdInvoices h={opened} periodLabel={per.label} showOfficer={showOfficer} />}
      </Overlay>
    </div>
  );
}
