import { useState, type MouseEvent } from 'react';
import { ChevronRight } from 'lucide-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Button } from '@/shared/ui/button';
import Overlay from '@/shared/components/Overlay';
import { BlockEmpty, BlockError, Skel } from '@/shared/components/Blocks';
import { ChoiceSelect } from '@/shared/components/Controls';
import { DataTable, type DataColumns } from '@/shared/components/DataTable';
import { ExcelButton } from '@/shared/components/ExcelButton';
import { Kpi, KpiStrip } from '@/shared/components/Kpi';
import { ListToolbar } from '@/shared/components/ListToolbar';
import { usePermissions } from '@/shared/demo/useDemo';
import { num } from '@/shared/lib/format';
import { useBreakpoint } from '@/shared/lib/useMedia';
import { Pager, Search, SkeletonRows } from '@/features/records/ListParts';
import {
  DEFAULT_INVOICE_PERIOD,
  INVOICE_PERIODS,
  UNRECORDED_GROUPS,
  fetchInvoiceCheck,
  groupLabel,
  periodInfo,
  type InvoiceCheck,
  type InvoiceFilter,
  type InvoicePeriod,
  type UnrecordedGroup,
  type UnrecordedHousehold,
} from './invoiceApi';
import { exportHousehold, exportInvoiceList } from './invoiceExport';
import { Household, HouseholdInvoices, InvoicePreview, InvoiceTotal } from './InvoiceParts';
import { money } from './hkdChart';
import './invoice.css';

/* ---------- Tab: Đối chiếu hóa đơn với sổ doanh thu ---------- */

const PERIOD_OPTIONS = INVOICE_PERIODS.map((p) => ({ value: p.key, label: p.optionLabel ?? p.label }));
const GROUP_OPTIONS = [{ value: 'all' as const, label: 'Mọi nhóm hộ' }, ...UNRECORDED_GROUPS.map((g) => ({ value: g.key, label: g.label }))];

/** Bấm vào dòng hoặc thẻ để mở panel, trừ khi bấm vào nút hay liên kết bên trong. */
const fromControl = (e: MouseEvent) => !!(e.target as HTMLElement).closest('button,a');

/** Danh sách rỗng: nói rõ vì sao rỗng và cho cách thoát nếu do bộ lọc. */
function EmptyList({ data, filter, onClearGroup, onClearSearch }: { data: InvoiceCheck; filter: InvoiceFilter; onClearGroup: () => void; onClearSearch: () => void }) {
  const { group, q } = filter;
  const period = periodInfo(filter.period).label.toLowerCase();
  if (group && data.groups[group] === 0 && !q) {
    return <BlockEmpty action={<button type="button" className="link-btn" onClick={onClearGroup}>Xem tất cả hộ</button>}>Không có hộ nào thuộc nhóm “{groupLabel(group)}” trong {period}.</BlockEmpty>;
  }
  if (q) {
    return <BlockEmpty action={<button type="button" className="link-btn" onClick={onClearSearch}>Xóa tìm kiếm</button>}>Không có hộ nào khớp “{q}” trong danh sách hóa đơn chưa ghi sổ.</BlockEmpty>;
  }
  if (data.summary.checked === 0) {
    return <BlockEmpty>Trong {period} không có hộ nào trong phạm vi xuất hóa đơn, nên không có gì để đối chiếu.</BlockEmpty>;
  }
  return <BlockEmpty>Mọi hóa đơn bán ra trong {period} đều đã có dòng sổ doanh thu tương ứng.</BlockEmpty>;
}

export function InvoiceTab({ scope, scopeName }: { scope: string; scopeName: string }) {
  const bp = useBreakpoint();
  const { role } = usePermissions();
  const showOfficer = role !== 'officer';
  const [period, setPeriod] = useState<InvoicePeriod>(DEFAULT_INVOICE_PERIOD);
  const [group, setGroup] = useState<UnrecordedGroup | null>(null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [openId, setOpenId] = useState<number | null>(null);

  const filter: InvoiceFilter = { scope, period, q, group };
  const periodLabel = periodInfo(period).label;
  // Đổi bộ lọc nào cũng quay về trang 1.
  const refilter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const pickPeriod = refilter(setPeriod);
  const pickGroup = refilter(setGroup);
  const search = refilter(setQ);
  // Lọc riêng nhóm chưa có dòng sổ thì mọi dòng đều như nhau: không gắn nhãn lặp lại từng dòng.
  const flag = group !== 'noLedger';

  const query = useQuery({
    queryKey: ['hkd-invoices', filter, page, size],
    queryFn: () => fetchInvoiceCheck({ ...filter, page, size }),
    placeholderData: keepPreviousData,
  });
  const d = query.data;
  const s = d?.summary;
  const opened = d?.rows.find((h) => h.id === openId) ?? null;

  const cols: DataColumns<UnrecordedHousehold> = [
    // Máy tính bảng (768–1199px): địa bàn và cán bộ vào dòng phụ dưới tên hộ (như thẻ mobile) để cột hóa đơn đủ rộng.
    ...(bp === 'tablet' ? [
      { title: 'Hộ kinh doanh', key: 'h', render: (_: unknown, h: UnrecordedHousehold) => <Household h={h} place={`${h.ward}${showOfficer ? ` · ${h.officerName}` : ''}`} /> },
    ] : [
      { title: 'Hộ kinh doanh', key: 'h', width: 240, render: (_: unknown, h: UnrecordedHousehold) => <Household h={h} /> },
      { title: 'Địa bàn', dataIndex: 'ward' as const, width: 150 },
      ...(showOfficer ? [{ title: 'Cán bộ phụ trách', dataIndex: 'officerName' as const, width: 160 }] : []),
    ]),
    { title: 'Hóa đơn chưa ghi sổ', key: 'i', render: (_, h) => <InvoicePreview h={h} flag={flag} /> },
    { title: 'Tiền chưa ghi sổ', key: 't', width: 150, align: 'right', render: (_, h) => <InvoiceTotal h={h} /> },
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

  const list = !d ? (
    <SkeletonRows />
  ) : d.total === 0 ? (
    <div className="pane-results__state">
      <EmptyList data={d} filter={filter} onClearGroup={() => pickGroup(null)} onClearSearch={() => search('')} />
    </div>
  ) : bp === 'mobile' ? (
    <>
      <div className="m-list">
        {d.rows.map((h) => (
          <article key={h.id} className="m-card m-card--link" onClick={(e) => !fromControl(e) && setOpenId(h.id)}>
            <div className="m-card__top">
              <Household h={h} />
              <InvoiceTotal h={h} />
            </div>
            <span className="cell-faint">{h.ward}{showOfficer && ` · ${h.officerName}`}</span>
            <InvoicePreview h={h} flag={flag} />
            <button type="button" className="link-btn inv-open" onClick={() => setOpenId(h.id)} aria-label={`Xem ${h.invoices.length} hóa đơn chưa ghi sổ của ${h.name}`}>Xem hóa đơn</button>
          </article>
        ))}
      </div>
      <Pager mobile page={page} size={size} total={d.total} onChange={setPage} />
    </>
  ) : (
    <div className="inv-table">
      <DataTable<UnrecordedHousehold>
        fixed
        rowClassName="row-open"
        onRow={(h) => ({ onClick: (e) => !fromControl(e) && setOpenId(h.id) })}
        rowKey="id"
        columns={cols}
        dataSource={d.rows}
        pagination={{ current: page, pageSize: size, total: d.total, onChange: (p, sz) => { setPage(sz !== size ? 1 : p); setSize(sz); } }}
      />
    </div>
  );

  if (query.isError) return <div className="hkd-tab"><BlockError message="Không tải được kết quả đối chiếu hóa đơn." onRetry={() => query.refetch()} /></div>;

  const skel = <Skel w={80} h={28} />;
  return (
    <div className="hkd-tab">
      <KpiStrip label="Kết quả đối chiếu hóa đơn với sổ doanh thu" busy={query.isPlaceholderData}>
        <Kpi label="Hộ sót hóa đơn" tone="danger" value={s ? num(s.flaggedHouseholds) : skel} note={s && `trên ${num(s.checked)} hộ có xuất hóa đơn`} />
        <Kpi label="Hóa đơn chưa ghi sổ" info="Hóa đơn bán ra trong kỳ chưa có dòng sổ doanh thu nào ghi số của nó. Dòng sổ không ghi hóa đơn (bán lẻ) không tính là sai." value={s ? num(s.unrecorded) : skel} note={s && `trên ${num(s.checkedInvoices)} hóa đơn bán ra`} />
        <Kpi label="Tiền chưa ghi sổ" info="Tổng tiền thanh toán ghi trên các hóa đơn chưa ghi sổ." value={s ? money(s.unrecordedAmount) : skel} />
        <Kpi label="Hộ không xuất hóa đơn" info="Hộ không xuất hóa đơn trong kỳ nên không có gì để đối chiếu; không có nghĩa là đã ghi sổ đủ." value={s ? num(s.notIssuing) : skel} note={s && `trên ${num(s.households)} hộ`} />
      </KpiStrip>
      <section aria-label="Danh sách hóa đơn chưa ghi sổ">
        <ListToolbar
          search={<Search value={q} onSearch={search} placeholder="Tìm theo tên hoặc MST" label="Tìm hộ theo tên hoặc MST" />}
          filters={<>
            <ChoiceSelect aria-label="Kỳ đối chiếu" value={period} onValueChange={pickPeriod} options={PERIOD_OPTIONS} className="choice-select--w230" />
            <ChoiceSelect aria-label="Nhóm hộ" value={group ?? 'all'} onValueChange={(v) => pickGroup(v === 'all' ? null : v)} options={GROUP_OPTIONS} className="choice-select--w210" />
          </>}
          count={<span className="detail__count">{d ? `${num(d.total)} hộ` : ''}</span>}
          activeCount={Number(period !== DEFAULT_INVOICE_PERIOD) + Number(group !== null)}
          actions={<ExcelButton className="export-btn" disabled={!d?.total} label="Xuất danh sách hóa đơn chưa ghi sổ ra Excel, mỗi hóa đơn một dòng" onExport={() => exportInvoiceList(filter, scopeName, showOfficer)} />}
        />
        <div className={query.isPlaceholderData ? 'pane-results is-stale' : 'pane-results'} aria-busy={query.isPlaceholderData}>
          {list}
        </div>
      </section>
      <Overlay
        open={!!opened}
        onClose={() => setOpenId(null)}
        title={opened?.name ?? ''}
        footer={opened && <Button variant="outline" onClick={() => exportHousehold(opened, periodLabel)}>Tải danh sách của hộ này (Excel)</Button>}
      >
        {opened && <HouseholdInvoices h={opened} periodLabel={periodLabel} showOfficer={showOfficer} />}
      </Overlay>
    </div>
  );
}
