import { Button } from '@/shared/ui/button';
import ReactECharts from '@/shared/components/Chart';
import { SkelChart } from '@/shared/components/Skeletons';
import { useMemo } from 'react';
import type { Summary } from '@/shared/api/mockApi';
import { Panel } from '@/shared/components/Blocks';
import { dm, dmy, num } from '@/shared/lib/format';
import { useBreakpoint, useReducedMotion } from '@/shared/lib/useMedia';
import { chartMotion } from '@/shared/lib/motion';
import { C } from '@/shared/theme';
import { axisLabel } from '@/shared/lib/chart';
import { useChartColorVersion } from '@/dev/chartPalette';


/** Cột tổng phát sinh theo ngày + đường Đã gửi Noti của cùng tập ngày đó. */
export function TrendChart({ s, day, onPickDay, onShowList, emptyText }: { s?: Summary; day: string | null; onPickDay: (d: string | null) => void; onShowList: (d: string) => void; emptyText?: string }) {
  const bp = useBreakpoint();
  const reduced = useReducedMotion();
  const mobile = bp === 'mobile';
  const colors = useChartColorVersion();

  const option = useMemo(() => {
    if (!s) return null;
    const max = Math.max(...s.byDay.map((d) => d.total), 1);
    // Bước chia "đẹp" (1, 2, 2,5, 5 × 10ⁿ) cho khoảng 4 vạch: một cơ sở ra bước 500 như trước, toàn thành phố
    // (khoảng 46.000 thông báo/ngày) ra bước 10.000–20.000 thay vì hàng trăm nhãn chồng lên nhau.
    const raw = max / 4;
    const pow = 10 ** Math.floor(Math.log10(raw));
    const f = raw / pow;
    const step = Math.max(50, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow);
    return {
      // Lần đầu vẽ ngắn; đổi bộ lọc thì chuyển từ số cũ sang số mới, trục và nhãn giữ chỗ. Giảm chuyển động: tắt hẳn.
      ...chartMotion(reduced),
      textStyle: { fontFamily: 'Inter Variable, Inter, sans-serif' },
      grid: { left: 48, right: 12, top: 16, bottom: 28 },
      tooltip: {
        trigger: 'axis',
        triggerOn: mobile ? 'click' : 'mousemove|click',
        axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(225,29,72,0.05)' } },
        backgroundColor: C.surface,
        borderColor: C.border,
        textStyle: { color: C.text, fontSize: 12, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (items: { dataIndex: number }[]) => {
          const d = s.byDay[items[0].dataIndex];
          return `<b>${dmy(d.date)}</b><br/>Tổng phát sinh: <b>${num(d.total)}</b><br/>Đã gửi của tập này: <b>${num(d.sent)}</b>`;
        },
      },
      xAxis: {
        type: 'category',
        data: s.byDay.map((d) => dm(d.date)),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: C.control } },
        axisLabel,
      },
      yAxis: {
        type: 'value',
        interval: step,
        max: Math.ceil((max + 1) / step) * step,
        axisLabel: { ...axisLabel, formatter: (v: number) => num(v) },
        splitLine: { lineStyle: { color: C.grid } },
      },
      series: [
        {
          name: 'Tổng phát sinh',
          type: 'bar',
          barMaxWidth: 44,
          data: s.byDay.map((d) => ({
            value: d.total,
            itemStyle: { color: !day || day === d.date ? C.bar : C.barDim, borderRadius: [3, 3, 0, 0] },
          })),
          emphasis: { itemStyle: { color: C.barHover } },
        },
        {
          name: 'Đã gửi',
          type: 'line',
          data: s.byDay.map((d) => d.sent),
          symbol: 'circle',
          symbolSize: 6,
          showSymbol: false,
          lineStyle: { color: C.sent, width: 2.5 },
          itemStyle: { color: C.sent },
        },
      ],
    };
  }, [s, day, mobile, colors, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  const picked = s?.byDay.find((d) => d.date === day);

  return (
    <Panel
      title="Thông báo phát sinh theo ngày"
      id="h-trend"
      extra={
        <div className="chart-legend" aria-hidden="true">
          <span><i className="swatch" style={{ background: C.bar }} /> Tổng phát sinh</span>
          <span><i className="swatch swatch--line" style={{ background: C.sent }} /> Đã gửi của cùng tập</span>
        </div>
      }
    >
      {!option ? (
        <SkelChart h={mobile ? 200 : 260} bars={7} legend={0} />
      ) : s!.total === 0 ? (
        <div className={mobile ? 'trend-empty trend-empty--compact' : 'trend-empty'}>{emptyText ?? 'Không có thông báo phát sinh trong kỳ đã chọn.'}</div>
      ) : (
        <ReactECharts
          option={option}
          aria-hidden="true"
          style={{ height: mobile ? 200 : 220 }}
          onEvents={{
            click: (e: { dataIndex: number }) => {
              const d = s!.byDay[e.dataIndex].date;
              onPickDay(day === d ? null : d);
            },
          }}
          opts={{ renderer: 'svg' }}
        />
      )}
      {s && (
        <div className="sr-only">
        <table>
          <caption>Thông báo phát sinh và đã gửi theo ngày</caption>
          <thead><tr><th>Ngày</th><th>Tổng phát sinh</th><th>Đã gửi</th></tr></thead>
          <tbody>{s.byDay.map((d) => <tr key={d.date}><td>{dmy(d.date)}</td><td>{num(d.total)}</td><td>{num(d.sent)}</td></tr>)}</tbody>
        </table>
        </div>
      )}
      {picked ? (
        <div className="day-pick" role="status">
          <span>
            Đang lọc ngày <b>{dmy(picked.date)}</b>: {num(picked.total)} phát sinh, {num(picked.sent)} đã gửi.
          </span>
          <span className="day-pick__actions">
            {mobile && (
              <Button size="sm" onClick={() => onShowList(picked.date)}>
                Xem danh sách
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => onPickDay(null)}>
              Bỏ chọn ngày
            </Button>
          </span>
        </div>
      ) : null}
    </Panel>
  );
}
