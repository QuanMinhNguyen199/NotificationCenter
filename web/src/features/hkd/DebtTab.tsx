import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchDebt } from './hkdApi';
import { BlockEmpty, BlockError, Panel, Skel } from '@/shared/components/Blocks';
import { ChoiceSelect } from '@/shared/components/Controls';
import ReactECharts from '@/shared/components/Chart';
import { num } from '@/shared/lib/format';
import { C } from '@/shared/theme';
import { downloadXlsx } from '@/shared/lib/xlsx';
import { ExcelButton } from '@/shared/components/ExcelButton';
import { axisLabel, money, useChartBase } from './hkdChart';
import { SrTable } from './HkdParts';
import { Kpi, KpiStrip } from '@/shared/components/Kpi';
import { ProtoBadge } from '@/shared/components/Proto';
import './debt.css';

type Period = 'month' | 'quarter' | 'year';
const periodLabel = (month: string, period: Period) => {
  const [m, y] = month.split('/');
  return period === 'month' ? month : period === 'quarter' ? `Quý ${Math.ceil(Number(m) / 3)}/${y}` : y;
};

export function DebtTab({ scope, scopeName }: { scope: string; scopeName: string }) {
  const base = useChartBase();
  const [period, setPeriod] = useState<Period>('month');
  const [selected, setSelected] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const q = useQuery({ queryKey: ['hkd-debt', scope], queryFn: () => fetchDebt(scope), placeholderData: keepPreviousData });
  const d = q.data;
  // Mỗi kỳ giữ số dư của tháng cuối có dữ liệu; không cộng dồn số dư nợ.
  const periods = new Map<string, NonNullable<typeof d>['trend'][number]>();
  d?.trend.forEach((t) => periods.set(periodLabel(t.month, period), t));
  if (period === 'quarter') {
    const available = new Set(d?.trend.map((t) => t.month));
    for (const [label, t] of periods) {
      const [month, year] = t.month.split('/');
      const end = Math.ceil(Number(month) / 3) * 3;
      const complete = [end - 2, end - 1, end].every((m) => available.has(`${String(m).padStart(2, '0')}/${year}`));
      if (!complete) periods.delete(label);
    }
  }
  const options = [...periods].map(([label, t]) => ({ label, value: t.month }));
  const years = [...new Set(d?.trend.map((t) => t.month.split('/')[1]))].sort().reverse();
  const year = years.includes(selectedYear) ? selectedYear : years[0];
  const yearOptions = options.filter((o) => o.value.split('/')[1] === year);
  const cutoff = yearOptions.some((o) => o.value === selected) ? selected : yearOptions.at(-1)?.value;
  const current = d?.trend.find((t) => t.month === cutoff);
  const breakdown = current?.breakdown ?? [];
  const rows = [...periods].filter(([, t]) => t.month.split('/')[1] === year && Number(t.month.slice(0, 2)) <= Number(cutoff?.slice(0, 2)))
    .map(([label, t]) => ({ ...t, label }));
  const title = 'Nợ thuế lũy kế';
  const breakdownTitle = 'Nợ thuế theo chương / tiểu mục';
  const range = rows.length ? `${d?.trend.find((t) => t.month.split('/')[1] === year)?.month} – ${cutoff} · Số dư cuối kỳ` : undefined;
  const report = () => {
    if (!current || !d) return;
    downloadXlsx(`no-thue-luy-ke-${period}-${cutoff?.replace('/', '-')}`, [
      [title, scopeName, 'Dữ liệu minh họa'],
      [range],
      ['Kỳ', 'Tháng chốt số liệu', 'Tổng nợ thuế (đồng)', 'Số HKD nợ', 'Nợ quá hạn (đồng)'],
      ...rows.map((t) => [t.label, t.month, t.amount, t.hkd, t.overdue]),
      [],
      [`${breakdownTitle} tại ${current.month} (dữ liệu minh họa)`],
      ['Chương', 'Tiểu mục', 'Tổng nợ thuế (đồng)', 'Nợ quá hạn (đồng)'],
      ...breakdown.flatMap(({ chapter, items }) => items.map((item) => [chapter, item.code, item.amount, item.overdue])),
    ]);
  };
  if (q.isError) return <BlockError message="Không tải được số liệu nợ thuế." onRetry={() => q.refetch()} />;
  return (
    <div className={`hkd-tab debt-tab${q.isPlaceholderData ? ' is-stale' : ''}`} aria-busy={q.isPending || q.isPlaceholderData}>
      <KpiStrip label="Chỉ số nợ thuế tại kỳ được chọn">
        <Kpi label="Tổng nợ thuế" value={current ? money(current.amount) : d ? '—' : <Skel w={80} h={28} />} />
        <Kpi label="Số HKD nợ thuế" value={current ? num(current.hkd) : d ? '—' : <Skel w={80} h={28} />} />
        <Kpi label="Nợ quá hạn" value={current ? money(current.overdue) : d ? '—' : <Skel w={80} h={28} />} tone="danger" />
        <Kpi proposal label="Nợ bình quân mỗi HKD" info="tổng nợ chia cho số HKD đang nợ thuế tại kỳ được chọn." value={current ? money(current.hkd ? current.amount / current.hkd : 0) : d ? '—' : <Skel w={80} h={28} />} />
      </KpiStrip>
      <Panel
        title={<span className="title-with-tip">{title}<ProtoBadge note="Lũy kế hiển thị số dư nợ tại cuối từng kỳ trong năm được chọn; không cộng số dư giữa các kỳ. Một quý gồm 3 tháng; chỉ hiển thị quý đủ dữ liệu và lấy số dư tháng cuối quý. Số liệu lịch sử và nợ quá hạn được nội suy để minh họa." /></span>}
        sub={<span role="status">{range}</span>}
        extra={<div className="debt-filters" role="group" aria-label="Lọc kỳ nợ thuế">
          <ChoiceSelect aria-label="Kiểu lũy kế" value={period} onValueChange={(v) => { setPeriod(v); setSelected(''); }} options={[
            { value: 'month', label: 'Tháng' }, { value: 'quarter', label: 'Quý' }, { value: 'year', label: 'Năm' },
          ]} />
          <ChoiceSelect aria-label="Năm dữ liệu" prefix="Năm:" value={year ?? ''} onValueChange={(v) => { setSelectedYear(v); setSelected(''); }}
            options={years.map((y) => ({ value: y, label: y }))} disabled={!years.length} />
          {period !== 'year' && <ChoiceSelect aria-label="Kỳ kết thúc lũy kế" prefix="Đến:" value={cutoff ?? ''} onValueChange={setSelected}
            options={yearOptions.map((o) => ({ value: o.value, label: period === 'month' ? `Tháng ${Number(o.value.slice(0, 2))}` : `Quý ${Math.ceil(Number(o.value.slice(0, 2)) / 3)}` }))}
            disabled={!yearOptions.length} />}
          <ExcelButton label="Xuất Excel nợ thuế theo bộ lọc đang chọn" disabled={!rows.length || q.isPlaceholderData} onExport={report} />
        </div>}
        className="debt-chart"
      >
        {!d ? <Skel w="100%" h={360} /> : !rows.length ? <BlockEmpty>Chưa có số liệu nợ thuế trong kỳ được chọn.</BlockEmpty> : <>
          <ReactECharts aria-hidden="true" style={{ height: 360 }} opts={{ renderer: 'svg' }} option={{
            ...base,
            grid: { left: 48, right: 48, top: 32, bottom: 32 },
            xAxis: { type: 'category', data: rows.map((t) => t.label), axisLabel: { ...axisLabel, hideOverlap: true }, axisTick: { show: false }, axisLine: { lineStyle: { color: C.grid } } },
            yAxis: [
              { type: 'value', name: 'tỷ đồng', nameTextStyle: { color: C.faint, fontSize: 11 }, axisLabel, splitLine: { lineStyle: { color: C.grid } } },
              { type: 'value', name: 'HKD', nameTextStyle: { color: C.faint, fontSize: 11 }, axisLabel, splitLine: { show: false } },
            ],
            series: [
              { name: 'Tổng nợ thuế (tỷ đồng)', type: 'bar', data: rows.map((t) => +(t.amount / 1e9).toFixed(2)), itemStyle: { color: C.bar }, barMaxWidth: 40 },
              { name: 'Số HKD nợ', type: 'line', yAxisIndex: 1, data: rows.map((t) => t.hkd), itemStyle: { color: C.sent }, lineStyle: { width: 2 }, symbol: 'circle', symbolSize: 6 },
            ],
          }} />
          <SrTable caption={title} head={['Kỳ', 'Tháng chốt số liệu', 'Tổng nợ thuế', 'Số HKD nợ', 'Nợ quá hạn']} rows={rows.map((t) => [t.label, t.month, money(t.amount), num(t.hkd), money(t.overdue)])} />
          <div className="chart-legend" aria-hidden="true">
            <span><i className="swatch" style={{ background: C.bar }} /> Tổng nợ thuế</span>
            <span><i className="swatch" style={{ background: C.sent }} /> Số HKD nợ</span>
          </div>
        </>}
      </Panel>
      <Panel
        id="debt-breakdown-heading"
        title={breakdownTitle}
        sub={current ? `Số dư cuối kỳ ${current.month}` : undefined}
        className="debt-breakdown"
      >
        {!d ? <Skel w="100%" h={128} /> : !breakdown.length ? (
          <BlockEmpty>Chưa có chi tiết nợ thuế trong kỳ được chọn.</BlockEmpty>
        ) : (
          <table aria-labelledby="debt-breakdown-heading">
            <thead><tr><th scope="col">Tiểu mục</th><th scope="col">Tổng nợ thuế</th><th scope="col">Nợ quá hạn</th></tr></thead>
            {breakdown.map(({ chapter, items }) => (
              <tbody key={chapter}>
                <tr className="debt-chapter"><th scope="rowgroup" colSpan={3}>Chương {chapter}</th></tr>
                {items.map((item) => (
                  <tr key={item.code}>
                    <th scope="row">{item.code}</th><td>{money(item.amount)}</td><td>{money(item.overdue)}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        )}
      </Panel>
    </div>
  );
}
