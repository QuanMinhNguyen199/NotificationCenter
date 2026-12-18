import { Button } from '@/shared/ui/button';
import { useQuery } from '@tanstack/react-query';
import { SkelCards } from '@/shared/components/Skeletons';
import { ChevronRight, Plus } from 'lucide-react';
import { DataTable, type DataColumns } from '@/shared/components/DataTable';
import { audienceHasCount, channelName, fetchSends, type SendView } from './notifyApi';
import { BlockEmpty, BlockError } from '@/shared/components/Blocks';
import { StatusPill } from '@/shared/components/Status';
import { usePermissions } from '@/shared/demo/useDemo';
import { dmyhm, num } from '@/shared/lib/format';
import { useRoute } from '@/shared/lib/router';
import { useBreakpoint, useMediaQuery } from '@/shared/lib/useMedia';
import { SEND_STATUS } from './sendShared';
import { SendDetail } from './SendDetail';
import { Composer } from './SendComposer';

/* ---------- Danh sách lần gửi ---------- */

// Tên kênh ngắn trong bảng (tên đầy đủ ở chi tiết lần gửi).
const CHANNEL_SHORT: Record<string, string> = { IN_APP: 'Hộp thư', IHANOI: 'iHanoi', EMAIL: 'Email', ZALO: 'Zalo' };

export default function SendPage() {
  const { params, navigate } = useRoute();
  const { role, user, canSend } = usePermissions();
  const bp = useBreakpoint();
  // Bảng cần từ 1024px; hẹp hơn thì dùng thẻ như bản điện thoại để cột không bị bẻ chữ.
  const wide = useMediaQuery('(min-width: 1024px)');
  const composing = params.get('tao') === '1' && canSend;
  const detail = params.get('lan');
  const q = useQuery({
    queryKey: ['sends', role, user.id, user.team],
    queryFn: () => fetchSends(role, user.id, user.team),
    refetchInterval: (s) => (s.state.data?.some((x) => x.status === 'SENDING') ? 2000 : false),
    enabled: !composing,
  });

  if (composing) return <Composer onBack={() => navigate('/gui-thong-bao')} onDone={(id) => navigate('/gui-thong-bao', { lan: id })} />;

  const openDetail = (id: string) => navigate('/gui-thong-bao', { lan: id });
  const progress = (s: SendView) => {
    const done = s.perChannel.reduce((a, c) => a + c.done, 0);
    const total = s.perChannel.reduce((a, c) => a + c.total, 0);
    return total ? done / total : 1;
  };

  // Desktop: bảng cùng kiểu Đợt tự động, mỗi thông tin một cột thay cho một dòng dài nối bằng dấu chấm giữa.
  const cols: DataColumns<SendView> = [
    {
      title: 'Lần gửi',
      key: 't',
      render: (_, s) => <span className="cell-tp">
        <span className="cell-tp__name">{s.title}</span>
        <span className="cell-tp__mst id">{s.id}</span>
        {bp === 'tablet' && <span className="cell-tp__mst">{s.createdBy} · {dmyhm(s.createdAt)}</span>}
      </span>,
    },
    {
      title: 'Người nhận',
      key: 'a',
      // "Nhóm: … · Tổ 1": nhóm ở dòng chính, tổ và số NNT ở dòng phụ (không để "· Tổ 1" rơi xuống một mình).
      render: (_, s) => {
        const [main, ...rest] = s.audienceLabel.split(' · ');
        const sub = [...rest, ...(audienceHasCount(s.audienceLabel) ? [] : [`${num(s.total)} NNT`])].join(' · ');
        return <span className="cell-tp"><span>{main}</span>{sub && <span className="cell-tp__mst num">{sub}</span>}</span>;
      },
    },
    { title: 'Kênh', key: 'c', render: (_, s) => s.channels.map((c) => CHANNEL_SHORT[c] ?? channelName(c)).join(', ') },
    ...(bp === 'tablet' ? [] : [{
      title: 'Người tạo',
      key: 'b',
      render: (_: unknown, s: SendView) => <span className="cell-tp"><span>{s.createdBy}</span><span className="cell-tp__mst num">{dmyhm(s.createdAt)}</span></span>,
    }]),
    {
      title: 'Trạng thái',
      key: 's',
      width: 150,
      render: (_, s) => <span className="send-status">
        {s.status === 'SENDING' && <span className="mini-prog" aria-hidden="true"><span style={{ transform: `scaleX(${progress(s)})` }} /></span>}
        <StatusPill tone={SEND_STATUS[s.status].tone}>{SEND_STATUS[s.status].label}</StatusPill>
      </span>,
    },
    {
      title: <span className="sr-only">Thao tác</span>,
      key: 'o',
      width: 64,
      align: 'right',
      render: (_, s) => <Button variant="ghost" size="icon" className="row-open" onClick={() => openDetail(s.id)} aria-label={`Xem lần gửi ${s.title}`}><ChevronRight aria-hidden="true" /></Button>,
    },
  ];

  return (
    <div className="acct-page">
      <h2 className="sr-only">Gửi chủ động</h2>
      <div className="page-toolbar">
        {canSend && <Button onClick={() => navigate('/gui-thong-bao', { tao: '1' })}><Plus aria-hidden="true" /> Tạo lần gửi</Button>}
      </div>
      {q.isError ? (
        <BlockError message="Không tải được các lần gửi." onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <SkelCards n={3} />
      ) : q.data.length === 0 ? (
        <BlockEmpty action={canSend ? <Button variant="outline" onClick={() => navigate('/gui-thong-bao', { tao: '1' })}>Tạo lần gửi</Button> : undefined}>Chưa có lần gửi chủ động nào.</BlockEmpty>
      ) : wide ? (
        <DataTable<SendView> rowKey="id" columns={cols} dataSource={q.data} rowClassName="row-open"
          onRow={(s) => ({ onClick: (e) => !(e.target as HTMLElement).closest('button,a') && openDetail(s.id) })} />
      ) : (
        <ul className="tpl-list">
          {q.data.map((s) => (
            <li key={s.id}>
              <button type="button" className="tpl-row send-row" onClick={() => openDetail(s.id)}>
                <span className="tpl-row__main">
                  <span className="tpl-row__name">{s.title}</span>
                  {/* Điện thoại: chỉ giữ thời điểm và quy mô; người tạo, nhóm nhận, kênh xem trong chi tiết. */}
                  <span className="tpl-row__purpose num">{dmyhm(s.createdAt)} · {num(s.total)} NNT</span>
                </span>
                <span className="tpl-row__meta">
                  <StatusPill tone={SEND_STATUS[s.status].tone}>{SEND_STATUS[s.status].label}</StatusPill>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {detail && <SendDetail id={detail} onClose={() => navigate('/gui-thong-bao')} />}
    </div>
  );
}
