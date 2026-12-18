import { useIsFetching } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

/**
 * Báo một lần cho trình đọc màn hình khi các khối đang ở skeleton (lần tải đầu, chưa có số).
 * Skeleton ẩn với công nghệ hỗ trợ nên cần dòng trạng thái này. Vùng luôn có trên trang và để trống,
 * chữ đặt sau 100ms để vùng live đọc được; đổi bộ lọc (đã có số cũ) không báo lại.
 */
export function LoadingStatus() {
  const loading = useIsFetching({ predicate: (q) => q.state.data === undefined }) > 0;
  const [text, setText] = useState('');
  const last = useRef('');
  useEffect(() => {
    if (!loading) {
      setText('');
      return;
    }
    const t = setTimeout(() => {
      // VoiceOver bỏ qua câu trùng câu trước: thêm khoảng trắng không ngắt để vẫn được đọc.
      const msg = last.current === 'Đang tải dữ liệu' ? 'Đang tải dữ liệu ' : 'Đang tải dữ liệu';
      last.current = msg;
      setText(msg);
    }, 100);
    return () => clearTimeout(t);
  }, [loading]);
  return <p className="sr-only" role="status">{text}</p>;
}
