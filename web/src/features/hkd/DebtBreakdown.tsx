import { useId, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { ProtoBadge } from '@/shared/components/Proto';
import { fold } from '@/shared/lib/search';
import { BlockEmpty, Panel } from '@/shared/components/Blocks';
import { OptionGroup } from '@/shared/components/Controls';
import { ExcelButton } from '@/shared/components/ExcelButton';
import { SkelTable } from '@/shared/components/Skeletons';
import { TOP_N } from '@/shared/components/TopRows';
import { Search } from '@/features/records/ListParts';
import { num } from '@/shared/lib/format';
import { downloadXlsxBook, type Cell } from '@/shared/lib/xlsx';
import { money } from './hkdChart';
import type { DebtSnapshot } from './hkdApi';
import catalog from './debtCatalog.json';

// Danh mục đầy đủ trích từ web/doc/Info/Danh_muc_Chuong_Tieu_muc_MLNS.xlsx: 104 chương (sheet Chuong, có cấp quản lý)
// và 180 tiểu mục (sheet Tieu muc, có mục cha và phân loại). Chương và tiểu mục là hai danh mục độc lập.
const chapterNames: Record<string, string> = catalog.chapters;
const chapterLevels: Record<string, string> = catalog.chapterLevels;
const itemNames: Record<string, string> = catalog.items;
const itemMuc: Record<string, string> = catalog.itemMuc;
const itemKinds: Record<string, string> = catalog.itemKinds;
const mucNames: Record<string, string> = catalog.mucs;
const CHAPTERS = Object.keys(chapterNames).sort();
const ITEMS = Object.keys(itemNames).sort();
const MUCS = Object.keys(mucNames).sort();

// Cấp quản lý theo sheet Chuong. Cấp huyện bị bãi bỏ từ 01/7/2025 (TT 41/2025), chỉ còn nợ phát sinh trước mốc này.
const LEVELS = [
  { key: 'Cấp xã (800-989)', label: 'Cấp xã', range: '800–989', note: '' },
  { key: 'Cấp tỉnh (400-599)', label: 'Cấp tỉnh', range: '400–599', note: '' },
  { key: 'Cấp huyện (600-799)', label: 'Cấp huyện', range: '600–799', note: 'bãi bỏ từ 01/7/2025, còn nợ cũ' },
  { key: 'Trung ương (001-399)', label: 'Trung ương', range: '001–399', note: '' },
];
const shortLevel = (code: string) => LEVELS.find((l) => l.key === chapterLevels[code])?.label.toLowerCase() ?? '';

const title = 'Nợ thuế theo chương và tiểu mục';
const demoNote = 'Số dư và cách ghép mã trong bảng dùng để minh họa.';
const normalize = fold;
const pct = (part: number, total: number) => (total && part ? `${(Math.round((part / total) * 1000) / 10).toLocaleString('vi-VN')}%` : '—');
const chapterText = (c: string) => `Chương ${c} ${chapterNames[c]} ${shortLevel(c)}`;
const itemText = (t: string) => `Tiểu mục ${t} ${itemNames[t]} ${mucNames[itemMuc[t]]}`;

type Sum = { amount: number; overdue: number };
type View = 'chapter' | 'item';
const sumOf = (list: Sum[]) => list.reduce((a, x) => ({ amount: a.amount + x.amount, overdue: a.overdue + x.overdue }), { amount: 0, overdue: 0 });

/** Số dư theo chương và theo tiểu mục (cộng mọi chương) của kỳ đang xem. */
function balances(snapshot?: DebtSnapshot) {
  const byChapter = new Map<string, Sum & { items: (Sum & { code: string })[] }>();
  const byItem = new Map<string, Sum & { chapters: string[] }>();
  (snapshot?.breakdown ?? []).forEach(({ chapter, items }) => {
    const sorted = [...items].sort((a, b) => b.amount - a.amount || a.code.localeCompare(b.code));
    byChapter.set(chapter, { ...sumOf(sorted), items: sorted });
    sorted.forEach((x) => {
      const cur = byItem.get(x.code) ?? { amount: 0, overdue: 0, chapters: [] };
      byItem.set(x.code, { amount: cur.amount + x.amount, overdue: cur.overdue + x.overdue, chapters: [...cur.chapters, chapter] });
    });
  });
  return { byChapter, byItem };
}

/**
 * Bảng nợ theo danh mục MLNS đầy đủ, hai cách xem: theo chương (nhóm theo cấp quản lý) và theo tiểu mục (nhóm theo mục).
 * Mặc định hiện mã có số dư, mỗi nhóm ghi số mã chưa có số dư; "Hiện cả mã chưa có số dư" mở đủ 104 chương hoặc 180 tiểu mục.
 */
export function DebtBreakdown({ current, scopeName, loading, stale }: {
  current?: DebtSnapshot; scopeName: string; loading: boolean; stale: boolean;
}) {
  const [view, setView] = useState<View>('chapter');
  const [query, setQuery] = useState('');
  const [showEmpty, setShowEmpty] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const headingId = useId();
  const { byChapter, byItem } = useMemo(() => balances(current), [current]);
  const total = sumOf([...byChapter.values()]).amount;

  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const searching = terms.length > 0;
  const matches = (text: string) => terms.every((t) => normalize(text).includes(t));
  const full = showEmpty || searching;
  const toggleOpen = (key: string) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });

  /* ---------- Theo chương: nhóm theo cấp quản lý ---------- */
  const levelGroups = LEVELS.map((level) => {
    const codes = CHAPTERS.filter((c) => chapterLevels[c] === level.key);
    const rows = codes.map((c) => {
      const b = byChapter.get(c);
      // Khi tìm: chương khớp thì giữ đủ tiểu mục; chỉ tiểu mục khớp thì giữ các tiểu mục đó.
      const items = b?.items.filter((x) => !searching || matches(chapterText(c)) || matches(itemText(x.code))) ?? [];
      return { code: c, sum: b, items, hit: !searching || matches(chapterText(c)) || items.length > 0 };
    }).filter((r) => r.hit);
    const withBalance = rows.filter((r) => r.sum).sort((a, b) => b.sum!.amount - a.sum!.amount);
    const empty = rows.filter((r) => !r.sum);
    return { ...level, codes, withBalance, empty, sum: sumOf(withBalance.map((r) => r.sum!)) };
  }).filter((g) => g.withBalance.length || g.empty.length)
    .sort((a, b) => b.sum.amount - a.sum.amount);

  /* ---------- Theo tiểu mục: nhóm theo mục ---------- */
  const mucGroups = MUCS.map((muc) => {
    const rows = ITEMS.filter((t) => itemMuc[t] === muc)
      .filter((t) => !searching || matches(itemText(t)))
      .map((t) => ({ code: t, sum: byItem.get(t) }));
    const withBalance = rows.filter((r) => r.sum).sort((a, b) => b.sum!.amount - a.sum!.amount);
    const empty = rows.filter((r) => !r.sum);
    return { muc, withBalance, empty, sum: sumOf(withBalance.map((r) => r.sum!)) };
  }).filter((g) => g.withBalance.length || g.empty.length)
    .sort((a, b) => b.sum.amount - a.sum.amount || a.muc.localeCompare(b.muc));

  const groups = view === 'chapter' ? levelGroups : mucGroups;
  const hit = groups.reduce((n, g) => n + g.withBalance.length + g.empty.length, 0);
  const emptyCount = groups.reduce((n, g) => n + g.empty.length, 0);
  const noun = view === 'chapter' ? 'chương' : 'tiểu mục';

  const exportBreakdown = () => {
    if (!current) return;
    const keep = (text: string) => !searching || matches(text);
    // Ba bảng, ba trang tính: mỗi trang chỉ các cột của bảng đó nên vừa một màn hình, không cuộn ngang.
    const head = (sheet: string): Cell[][] => [
      [`${title} · ${sheet}`],
      [`${scopeName} · Số dư cuối ${current.month}${searching ? ` · Từ khóa: ${query}` : ''}`],
      [demoNote],
      [],
    ];
    const level = (c: string) => LEVELS.find((l) => l.key === chapterLevels[c])?.label ?? chapterLevels[c];
    const share = (amount?: number) => (amount && total ? Math.round((amount / total) * 1000) / 10 : 0);
    downloadXlsxBook(`no-thue-chuong-tieu-muc-${current.month.replace('/', '-')}`, [
      {
        name: 'Theo chương',
        rows: [
          ...head('Theo chương'),
          ['Cấp', 'Mã chương', 'Tên chương', 'Số dư nợ (đồng)', 'Nợ quá hạn (đồng)', 'Tỷ trọng (%)'],
          ...CHAPTERS.filter((c) => keep(chapterText(c)) || byChapter.get(c)?.items.some((x) => keep(itemText(x.code)))).map((c) => {
            const b = byChapter.get(c);
            return [level(c), c, chapterNames[c], b?.amount ?? 0, b?.overdue ?? 0, share(b?.amount)];
          }),
        ],
      },
      {
        name: 'Chương và tiểu mục',
        rows: [
          ...head('Chi tiết chương và tiểu mục có số dư'),
          ['Mã chương', 'Cấp', 'Mã tiểu mục', 'Tên tiểu mục', 'Số dư nợ (đồng)', 'Nợ quá hạn (đồng)'],
          ...[...byChapter].flatMap(([c, b]) => b.items.filter((x) => keep(chapterText(c)) || keep(itemText(x.code)))
            .map((x) => [c, level(c), x.code, itemNames[x.code], x.amount, x.overdue])),
        ],
      },
      {
        name: 'Theo tiểu mục',
        rows: [
          ...head('Theo tiểu mục, cộng mọi chương'),
          ['Mục', 'Mã tiểu mục', 'Tên tiểu mục', 'Số dư nợ (đồng)', 'Nợ quá hạn (đồng)', 'Chương có số dư'],
          ...ITEMS.filter((t) => keep(itemText(t))).map((t) => {
            const b = byItem.get(t);
            return [`${itemMuc[t]} · ${mucNames[itemMuc[t]]}`, t, itemNames[t], b?.amount ?? 0, b?.overdue ?? 0, b?.chapters.join(', ') ?? ''];
          }),
        ],
      },
    ]);
  };

  const cells = (s?: Sum) => <>
    <td><span className="debt-cell-label" aria-hidden="true">Số dư nợ</span>{s?.amount ? money(s.amount) : '—'}</td>
    <td><span className="debt-cell-label" aria-hidden="true">Nợ quá hạn</span>{s?.overdue ? money(s.overdue) : '—'}</td>
    <td><span className="debt-cell-label" aria-hidden="true">Tỷ trọng</span>{pct(s?.amount ?? 0, total)}</td>
  </>;
  // Gọn: một dòng cho biết nhóm còn bao nhiêu mã chưa có số dư (thay vì liệt kê từng dòng "—").
  const emptyNote = (key: string, n: number) => (
    <tr className="debt-empty-note" key={`${key}-empty`}><td colSpan={4}>Còn {num(n)} {noun} chưa có số dư trong kỳ</td></tr>
  );

  const chapterBody = levelGroups.map((g) => (
    <tbody key={g.key}>
      <tr className="debt-group">
        <th scope="rowgroup">
          {g.label}<span className="debt-group__meta"> · mã {g.range} · {num(g.codes.length)} chương{g.note ? ` · ${g.note}` : ''}</span>
        </th>
        {cells(g.withBalance.length ? g.sum : undefined)}
      </tr>
      {g.withBalance.flatMap(({ code, sum, items }) => {
        const key = `c${code}`;
        const expanded = searching || open.has(key);
        const shown = expanded ? items : items.slice(0, TOP_N);
        return [
          <tr className="debt-chapter" key={key}>
            <th scope="row"><span className="debt-code">Chương {code}</span> · {chapterNames[code]} ({shortLevel(code)})</th>
            {cells(sum)}
          </tr>,
          ...shown.map((x) => (
            <tr className="debt-item debt-item--deep" key={`${key}-${x.code}`}>
              <th scope="row"><span className="debt-code">Tiểu mục {x.code}</span> · {itemNames[x.code]}</th>
              {cells(x)}
            </tr>
          )),
          ...(!searching && items.length > TOP_N ? [
            <tr className="debt-more" key={`${key}-more`}>
              <td colSpan={4}>
                <button type="button" className="top-rows__toggle" aria-expanded={expanded} onClick={() => toggleOpen(key)}>
                  {expanded ? <>Thu gọn chương {code} <ChevronUp aria-hidden="true" /></> : <>Xem thêm {num(items.length - TOP_N)} tiểu mục của chương {code} <ChevronDown aria-hidden="true" /></>}
                </button>
              </td>
            </tr>,
          ] : []),
        ];
      })}
      {full
        ? g.empty.map(({ code }) => (
          <tr className="debt-chapter debt-row--empty" key={`c${code}`}>
            <th scope="row"><span className="debt-code">Chương {code}</span> · {chapterNames[code]}</th>
            {cells()}
          </tr>
        ))
        : g.empty.length > 0 && emptyNote(g.key, g.empty.length)}
    </tbody>
  ));

  // Mục chưa có tiểu mục nào có số dư: gộp thành một dòng cuối bảng (mở đủ khi bấm "Hiện cả").
  const emptyMucs = mucGroups.filter((g) => !g.withBalance.length);
  const itemBody = [...mucGroups.filter((g) => full || g.withBalance.length).map((g) => (
    <tbody key={g.muc}>
      <tr className="debt-group">
        <th scope="rowgroup">
          Mục {g.muc} · {mucNames[g.muc]}<span className="debt-group__meta"> · {itemKinds[(g.withBalance[0] ?? g.empty[0]).code]}</span>
        </th>
        {cells(g.withBalance.length ? g.sum : undefined)}
      </tr>
      {(searching || open.has(`m${g.muc}`) ? g.withBalance : g.withBalance.slice(0, TOP_N)).map(({ code, sum }) => (
        <tr className="debt-item" key={code}>
          <th scope="row">
            <span className="debt-code">Tiểu mục {code}</span> · {itemNames[code]}
            <span className="debt-item__chapters">Chương {sum!.chapters.join(', ')}</span>
          </th>
          {cells(sum)}
        </tr>
      ))}
      {!searching && g.withBalance.length > TOP_N && (
        <tr className="debt-more debt-more--item">
          <td colSpan={4}>
            <button type="button" className="top-rows__toggle" aria-expanded={open.has(`m${g.muc}`)} onClick={() => toggleOpen(`m${g.muc}`)}>
              {open.has(`m${g.muc}`) ? <>Thu gọn mục {g.muc} <ChevronUp aria-hidden="true" /></> : <>Xem thêm {num(g.withBalance.length - TOP_N)} tiểu mục của mục {g.muc} <ChevronDown aria-hidden="true" /></>}
            </button>
          </td>
        </tr>
      )}
      {full
        ? g.empty.map(({ code }) => (
          <tr className="debt-item debt-row--empty" key={code}>
            <th scope="row"><span className="debt-code">Tiểu mục {code}</span> · {itemNames[code]}</th>
            {cells()}
          </tr>
        ))
        : g.empty.length > 0 && emptyNote(g.muc, g.empty.length)}
    </tbody>
  )), !full && emptyMucs.length > 0 && (
    <tbody key="empty-mucs">
      <tr className="debt-empty-note debt-empty-note--end">
        <td colSpan={4}>Còn {num(emptyMucs.length)} mục chưa có số dư trong kỳ: {emptyMucs.slice(0, 6).map((g) => mucNames[g.muc].toLowerCase()).join('; ')}{emptyMucs.length > 6 ? '…' : ''}</td>
      </tr>
    </tbody>
  )];

  // Số mã có/chưa có số dư đã nói ở nút "Hiện cả …"; ghi chú minh họa đặt trong nhãn Đề xuất cạnh tiêu đề.
  const sub = current && `Số dư cuối ${current.month}`;

  return (
    <Panel id={headingId} title={<span className="title-with-tip">{title}<ProtoBadge note={`${demoNote} Danh mục chương, tiểu mục lấy từ Danh_muc_Chuong_Tieu_muc_MLNS.xlsx.`} /></span>} sub={sub} className="debt-breakdown">
      {loading ? <SkelTable rows={6} cols={4} /> : <>
        <div className="debt-breakdown__toolbar">
          <Search label="Tìm chương hoặc tiểu mục" placeholder="Tìm theo mã hoặc tên" value={query} onSearch={setQuery} />
          <OptionGroup<View> aria-label="Cách xem" value={view} onValueChange={setView}
            options={[{ value: 'chapter', label: 'Theo chương' }, { value: 'item', label: 'Theo tiểu mục' }]} />
          <ExcelButton label="Xuất Excel nợ thuế theo chương và tiểu mục, đủ danh mục" disabled={stale || !current} onExport={exportBreakdown} />
        </div>
        <div className="debt-breakdown__status">
          {searching
            ? <p className="chart-note" role="status">{num(hit)} {noun} khớp từ khóa, {num(hit - emptyCount)} có số dư</p>
            : <button type="button" className="top-rows__toggle" aria-pressed={showEmpty} onClick={() => setShowEmpty((v) => !v)}>
              {showEmpty
                ? <>Ẩn {num(emptyCount)} {noun} chưa có số dư <ChevronUp aria-hidden="true" /></>
                : <>Hiện cả {num(emptyCount)} {noun} chưa có số dư <ChevronDown aria-hidden="true" /></>}
            </button>}
        </div>
        {!groups.length ? <BlockEmpty>{searching ? 'Không tìm thấy chương hoặc tiểu mục phù hợp.' : 'Chưa có số dư nợ theo chương và tiểu mục trong kỳ này.'}</BlockEmpty> : (
          <table aria-labelledby={headingId}>
            <thead><tr><th scope="col">{view === 'chapter' ? 'Cấp, chương và tiểu mục' : 'Mục và tiểu mục'}</th><th scope="col">Số dư nợ</th><th scope="col">Nợ quá hạn</th><th scope="col">Tỷ trọng</th></tr></thead>
            {view === 'chapter' ? chapterBody : itemBody}
          </table>
        )}
      </>}
    </Panel>
  );
}
