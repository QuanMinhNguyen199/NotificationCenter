/**
 * Xuất tệp Excel (.xlsx) không cần thư viện: dựng các phần XML tối thiểu của SpreadsheetML
 * rồi đóng gói ZIP kiểu "store" (không nén). Một trang tính.
 *
 * Định dạng (18/12/2026) suy ra từ chính các dòng truyền vào, nên mọi nơi gọi đều dùng chung:
 * - Các dòng phía trên dòng tên cột đầu tiên là khối tiêu đề: mỗi dòng gộp vào một ô (nối bằng " · "),
 *   dòng đầu là tên báo cáo (đậm, cỡ 14), các dòng sau là phạm vi, kỳ, ghi chú (xám, cỡ 10).
 * - Dòng tên cột: đậm, nền xám nhạt, viền dưới, xuống dòng; cột số căn phải; cố định khi cuộn; có bộ lọc nếu trang chỉ có một bảng.
 * - Dòng một ô nằm giữa các bảng là tên phần (đậm, đỏ đậm); dòng toàn chữ ngay sau dòng trống hoặc tên phần là tên cột của phần đó.
 * - Số nguyên có phân cách hàng nghìn, số lẻ một chữ số thập phân; cột mã, MST, số hóa đơn, năm, hạng giữ số trơn.
 * - Dòng bắt đầu bằng "Cộng" hoặc "Tổng cộng" là dòng tổng (đậm, viền trên).
 * - In: A4 nằm ngang, vừa một trang theo chiều ngang.
 */

export type Cell = string | number | null | undefined;

const enc = new TextEncoder();
const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
    // Ký tự điều khiển không hợp lệ trong XML.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

function colName(i: number) {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

const filled = (c: Cell) => c != null && c !== '';
const isText = (c: Cell) => typeof c === 'string' && c !== '';
const allText = (r: Cell[]) => r.length > 0 && r.every(isText);
const blank = (r: Cell[] | undefined) => !r || !r.some(filled);

/** Dòng tên cột đầu tiên: dòng đầu có từ 4 ô, toàn là chữ (bỏ qua dòng tên báo cáo phía trên). */
function headerRow(rows: Cell[][]) {
  const i = rows.findIndex((r) => r.length > 3 && allText(r));
  return i >= 0 ? i : 0;
}

// Chỉ số kiểu ô trong STYLES (cellXfs).
const S = { title: 1, sub: 2, head: 3, headNum: 4, text: 5, int: 6, dec: 7, plain: 8, section: 9, totText: 10, totInt: 11, totDec: 12, wrap: 13 } as const;
type Kind = 'title' | 'sub' | 'head' | 'section' | 'total' | 'data' | 'blank';

/** Cột giữ số trơn (không phân cách hàng nghìn): mã, MST, số hóa đơn, năm, hạng, thứ tự. */
const PLAIN = /^(mã|mst|số hóa đơn|số hiệu|năm|hạng|stt|tháng)/i;

function classify(rows: Cell[][]) {
  const head = headerRow(rows);
  return rows.map((r, i): Kind => {
    if (blank(r)) return 'blank';
    if (i < head) {
      if (i === 0) return 'title';
      // Dòng một ô ngay trước dòng tên cột và sau một dòng trống là tên phần, không phải dòng phụ.
      return r.filter(filled).length === 1 && i === head - 1 && blank(rows[i - 1]) ? 'section' : 'sub';
    }
    if (i === head) return 'head';
    const prev = rows[i - 1];
    const singleText = r.filter(filled).length === 1 && isText(r[0]);
    if (allText(r) && r.length >= 3 && (blank(prev) || (prev.filter(filled).length === 1 && isText(prev[0])))) return 'head';
    if (singleText && r.length === 1) return 'section';
    if (typeof r[0] === 'string' && /^(cộng|tổng cộng)\b/i.test(r[0])) return 'total';
    return 'data';
  });
}

/** Độ dài hiển thị gần đúng của một ô (số có dấu phân cách). */
function shown(c: Cell) {
  if (typeof c === 'number') {
    const [int, dec] = String(Math.abs(c)).split('.');
    return int.length + Math.floor((int.length - 1) / 3) + (dec ? 2 : 0) + (c < 0 ? 1 : 0);
  }
  return String(c ?? '').length;
}

function sheetXml(rows: Cell[][]): { xml: string; filter: string | null; head: number } {
  const kinds = classify(rows);
  const head = kinds.indexOf('head');
  const cols = Math.max(1, ...rows.map((r, i) => (kinds[i] === 'title' || kinds[i] === 'sub' || kinds[i] === 'section' ? 1 : r.length)));
  // Tên cột theo từng phần (mỗi dòng dữ liệu dùng dòng tên cột gần nhất phía trên).
  const headOf: (Cell[] | null)[] = [];
  let cur: Cell[] | null = null;
  rows.forEach((r, i) => { if (kinds[i] === 'head') cur = r; headOf[i] = cur; });
  // Cột số: có ít nhất một ô số trong dữ liệu dưới tên cột đó; cột có số lẻ thì cả cột một chữ số thập phân.
  const colInfo = (c: number, from: number) => {
    let num = false;
    let dec = false;
    for (let i = from + 1; i < rows.length && kinds[i] !== 'head'; i++) {
      const v = rows[i][c];
      if (typeof v === 'number') { num = true; if (!Number.isInteger(v)) dec = true; }
    }
    return { num, dec };
  };
  const headAt: number[] = [];
  let hi = -1;
  kinds.forEach((k, i) => { if (k === 'head') hi = i; headAt[i] = hi; });
  const decCache = new Map<string, boolean>();
  const isDecCol = (c: number, h: number) => {
    const key = `${h}:${c}`;
    if (!decCache.has(key)) decCache.set(key, colInfo(c, h).dec);
    return decCache.get(key)!;
  };
  // Độ rộng: theo dữ liệu; tên cột góp tối đa 14 ký tự, dài hơn thì xuống dòng.
  const isNum = Array.from({ length: cols }, (_, c) => rows.some((r, i) => kinds[i] === 'data' && typeof r[c] === 'number'));
  const widths = Array.from({ length: cols }, (_, c) => {
    let w = 8;
    rows.forEach((r, i) => {
      if (kinds[i] === 'data' || kinds[i] === 'total') w = Math.max(w, shown(r[c]) + 2);
      if (kinds[i] === 'head') w = Math.max(w, Math.min(14, String(r[c] ?? '').length) + 2);
    });
    return Math.min(40, w);
  });
  // Vừa một màn hình (khoảng 130 ký tự, không cuộn ngang): thu hẹp dần cột chữ rộng nhất, tối thiểu 18, chữ xuống dòng.
  // Cột số giữ nguyên để số không bị cắt thành ####.
  const BUDGET = 130;
  for (let total = widths.reduce((a, b) => a + b, 0); total > BUDGET;) {
    let widest = -1;
    widths.forEach((w, c) => { if (!isNum[c] && w > 18 && (widest < 0 || w > widths[widest])) widest = c; });
    if (widest < 0) break;
    widths[widest]--;
    total--;
  }
  const lines = (text: string, w: number) => Math.max(1, Math.ceil(text.length / Math.max(1, w - 2)));

  const body = rows.map((r, ri) => {
    const kind = kinds[ri];
    if (kind === 'blank') return `<row r="${ri + 1}"/>`;
    const ref = (ci: number) => `${colName(ci)}${ri + 1}`;
    const str = (ci: number, v: string, st: number) => `<c r="${ref(ci)}" t="inlineStr" s="${st}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    if (kind === 'title' || kind === 'sub' || kind === 'section') {
      const text = r.filter(filled).map(String).join(' · ');
      const st = kind === 'title' ? S.title : kind === 'sub' ? S.sub : S.section;
      const ht = kind === 'title' ? ' ht="24" customHeight="1"' : kind === 'section' ? ' ht="22" customHeight="1"' : '';
      return `<row r="${ri + 1}"${ht}>${str(0, text, st)}</row>`;
    }
    if (kind === 'head') {
      const ht = 15 * Math.max(...r.map((c, ci) => lines(String(c ?? ''), widths[ci]))) + 6;
      const cells = r.map((c, ci) => (filled(c) ? str(ci, String(c), colInfo(ci, ri).num && !PLAIN.test(String(c)) ? S.headNum : S.head) : '')).join('');
      return `<row r="${ri + 1}" ht="${ht}" customHeight="1">${cells}</row>`;
    }
    const h = headOf[ri];
    const total = kind === 'total';
    const cells = r.map((v, ci) => {
      if (!filled(v)) return total || ci < (h?.length ?? 0) ? `<c r="${ref(ci)}" s="${total ? S.totText : S.text}"/>` : '';
      if (typeof v === 'number' && Number.isFinite(v)) {
        const plain = PLAIN.test(String(h?.[ci] ?? ''));
        const dec = headAt[ri] >= 0 ? isDecCol(ci, headAt[ri]) : !Number.isInteger(v);
        const st = plain ? S.plain : dec ? (total ? S.totDec : S.dec) : total ? S.totInt : S.int;
        return `<c r="${ref(ci)}" s="${st}"><v>${v}</v></c>`;
      }
      // Chữ dài hơn bề rộng cột thì xuống dòng.
      return str(ci, String(v), total ? S.totText : String(v).length > widths[ci] - 2 ? S.wrap : S.text);
    }).join('');
    // Đặt sẵn chiều cao cho dòng có chữ xuống dòng: Excel không phải lúc nào cũng tự giãn dòng của tệp tạo bên ngoài.
    const wrapLines = total ? 1 : Math.max(1, ...r.map((v, ci) => (typeof v === 'string' && v.length > widths[ci] - 2 ? lines(v, widths[ci]) : 1)));
    return wrapLines > 1 ? `<row r="${ri + 1}" ht="${15 * wrapLines + 3}" customHeight="1">${cells}</row>` : `<row r="${ri + 1}">${cells}</row>`;
  }).join('');

  // Bộ lọc khi trang chỉ có một bảng: từ dòng tên cột tới dòng dữ liệu cuối liền mạch.
  const heads = kinds.filter((k) => k === 'head').length;
  let last = head;
  while (last + 1 < rows.length && kinds[last + 1] === 'data') last++;
  const filterRef = head >= 0 && heads === 1 && last > head ? `A${head + 1}:${colName(rows[head].length - 1)}${last + 1}` : null;
  const filter = filterRef ? `<autoFilter ref="${filterRef}"/>` : '';
  const pane = head >= 0 ? `<pane ySplit="${head + 1}" topLeftCell="A${head + 2}" activePane="bottomLeft" state="frozen"/>` : '';
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
    + `<sheetViews><sheetView workbookViewId="0" showGridLines="0">${pane}</sheetView></sheetViews>`
    + '<sheetFormatPr defaultRowHeight="18"/>'
    + `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData>${body}</sheetData>${filter}`
    + '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>'
    + '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>'
    + '</worksheet>';
  // Lặp dòng tên cột khi in chỉ khi trang có một bảng (trang nhiều phần có tên cột khác nhau).
  return { xml, filter: filterRef, head: heads === 1 ? head : -1 };
}

/** Tham chiếu tuyệt đối: A4:H29 thành $A$4:$H$29. */
const absRef = (ref: string) => ref.split(':').map((x) => {
  const m = /^([A-Z]+)(\d+)$/.exec(x);
  return m ? `$${m[1]}$${m[2]}` : x;
}).join(':');

/** Tên vùng của trang: vùng bộ lọc (Excel cần để lọc) và dòng tên cột lặp lại ở mỗi trang in. */
function definedNames(sheet: string, ws: { filter: string | null; head: number }, index: number) {
  const q = `'${sheet.replace(/'/g, "''")}'`;
  return [
    ws.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${index}" hidden="1">${esc(`${q}!${absRef(ws.filter)}`)}</definedName>` : '',
    ws.head >= 0 ? `<definedName name="_xlnm.Print_Titles" localSheetId="${index}">${esc(`${q}!$${ws.head + 1}:$${ws.head + 1}`)}</definedName>` : '',
  ].join('');
}

// Màu theo token của giao diện: chữ #0F172A, chữ phụ #475569, đỏ đậm #950023, nền tên cột #F1F5F9, viền #94A3B8 / #E2E8F0.
const font = (o: { b?: boolean; sz?: number; color?: string }) =>
  `<font>${o.b ? '<b/>' : ''}<sz val="${o.sz ?? 11}"/>${o.color ? `<color rgb="FF${o.color}"/>` : ''}<name val="Calibri"/><family val="2"/></font>`;
const side = (name: string, color?: string) => (color ? `<${name} style="thin"><color rgb="FF${color}"/></${name}>` : `<${name}/>`);
const border = (o: { top?: string; bottom?: string }) => `<border>${side('left')}${side('right')}${side('top', o.top)}${side('bottom', o.bottom)}<diagonal/></border>`;
const xf = (numFmt: number, fontId: number, fillId: number, borderId: number, align = '') =>
  `<xf numFmtId="${numFmt}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${align}/></xf>`;
const V = 'vertical="center"';

const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.0"/></numFmts>'
  + `<fonts count="5">${font({})}${font({ b: true, color: '0F172A' })}${font({ b: true, sz: 14, color: '0F172A' })}${font({ sz: 10, color: '475569' })}${font({ b: true, sz: 12, color: '950023' })}</fonts>`
  + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + `<borders count="4">${border({})}${border({ bottom: '94A3B8' })}${border({ bottom: 'E2E8F0' })}${border({ top: '94A3B8' })}</borders>`
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="14">'
  + xf(0, 0, 0, 0) // 0 mặc định
  + xf(0, 2, 0, 0, V) // 1 tên báo cáo
  + xf(0, 3, 0, 0, V) // 2 phạm vi, kỳ, ghi chú
  + xf(0, 1, 2, 1, `${V} wrapText="1"`) // 3 tên cột chữ
  + xf(0, 1, 2, 1, `horizontal="right" ${V} wrapText="1"`) // 4 tên cột số
  + xf(0, 0, 0, 2, V) // 5 ô chữ
  + xf(3, 0, 0, 2, V) // 6 số nguyên #,##0
  + xf(164, 0, 0, 2, V) // 7 số lẻ #,##0.0
  + xf(1, 0, 0, 2, `horizontal="left" ${V}`) // 8 số trơn (mã, số hóa đơn), căn trái như mã
  + xf(0, 4, 0, 0, V) // 9 tên phần
  + xf(0, 1, 0, 3, V) // 10 dòng tổng: chữ
  + xf(3, 1, 0, 3, V) // 11 dòng tổng: số nguyên
  + xf(164, 1, 0, 3, V) // 12 dòng tổng: số lẻ
  + xf(0, 0, 0, 2, `${V} wrapText="1"`) // 13 ô chữ dài, xuống dòng
  + '</cellXfs>'
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
  + '</styleSheet>';

export interface XlsxSheet {
  /** Tên trang tính (tối đa 31 ký tự, Excel cắt phần thừa). */
  name: string;
  rows: Cell[][];
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const sheetName = (n: string) => n.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);

function parts(sheets: XlsxSheet[]): [string, string][] {
  const built = sheets.map((sh) => ({ name: sheetName(sh.name), ws: sheetXml(splitTitle(sh.rows)) }));
  const names = built.map((b, i) => definedNames(b.name, b.ws, i)).join('');
  return [
    ['[Content_Types].xml', `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${built.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ['_rels/.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${XML}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${built.map((b, i) => `<sheet name="${esc(b.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${names ? `<definedNames>${names}</definedNames>` : ''}</workbook>`],
    ['xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${built.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${built.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ...built.map((b, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, b.ws.xml]),
  ];
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Uint8Array) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/** ZIP không nén; tên tệp UTF-8 (cờ bit 11). */
function zip(files: [string, string][]) {
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name);
    const data = enc.encode(text);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034B50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
    local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
    local.setUint16(26, n.length, true);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014B50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
    cen.setUint16(28, n.length, true); cen.setUint32(42, offset, true);
    chunks.push(new Uint8Array(local.buffer), n, data);
    central.push(new Uint8Array(cen.buffer), n);
    offset += 30 + n.length + data.length;
  }
  const size = central.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054B50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)] as BlobPart[], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/** Dòng đầu của khối tiêu đề chỉ giữ tên báo cáo; phạm vi, ghi chú cùng dòng chuyển xuống thành dòng phụ. */
function splitTitle(rows: Cell[][]) {
  const head = headerRow(rows);
  if (head === 0 || !rows[0]) return rows;
  const [title, ...rest] = rows[0].filter(filled);
  return rest.length ? [[title], [rest.map(String).join(' · ')], ...rows.slice(1)] : rows;
}

/** Tải tệp Excel một trang tính. `name` không cần đuôi; tự thêm .xlsx. */
export function downloadXlsx(name: string, rows: Cell[][], sheet = 'Dữ liệu') {
  downloadXlsxBook(name, [{ name: sheet, rows }]);
}

/** Tải tệp Excel nhiều trang tính: mỗi bảng một trang để độ rộng cột hợp với bảng đó, không phải cuộn ngang. */
export function downloadXlsxBook(name: string, sheets: XlsxSheet[]) {
  const file = name.replace(/\.(csv|xlsx)$/i, '') + '.xlsx';
  const url = URL.createObjectURL(zip(parts(sheets)));
  const a = Object.assign(document.createElement('a'), { href: url, download: file });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
