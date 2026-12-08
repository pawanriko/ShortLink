/**
 * QR codes, dependency-light and cross-platform.
 *
 * Display: the module matrix from the `qrcode` package is rendered as an
 * SVG string and shown with react-native-svg's <SvgXml> — that works on
 * native and on web, where a <canvas> is not guaranteed to exist.
 *
 * PNG download: a minimal hand-rolled PNG encoder. The QR is a 1-bit
 * greyscale image, so the IDAT payload is a set of uncompressed DEFLATE
 * stored blocks (no zlib dependency, which React Native does not ship).
 * The bytes are valid PNG and verified by scripts/verify-qr.mjs.
 */
import QRCode from 'qrcode';

export interface QrMatrix {
  size: number;
  /** Row-major booleans, size * size entries. True = dark module. */
  data: boolean[];
}

export function qrMatrix(text: string): QrMatrix {
  const created = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const size = created.modules.size;
  const raw = created.modules.data as unknown as ArrayLike<number>;
  const data: boolean[] = [];
  for (let i = 0; i < size * size; i += 1) data.push(raw[i] === 1);
  return { size, data };
}

/** SVG string for a QR code with a quiet zone of 4 modules. */
export function qrSvg(text: string, dark = '#0F172A', light = '#FFFFFF'): string {
  const { size, data } = qrMatrix(text);
  const quiet = 4;
  const total = size + quiet * 2;
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">`,
    `<rect width="${total}" height="${total}" fill="${light}"/>`,
    `<g fill="${dark}">`,
  ];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (data[y * size + x]) parts.push(`<rect x="${x + quiet}" y="${y + quiet}" width="1" height="1"/>`);
    }
  }
  parts.push('</g></svg>');
  return parts.join('');
}

// --- Minimal PNG encoder (1-bit greyscale, stored DEFLATE blocks) ---

const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function u32(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function chunk(type: string, data: Uint8Array): number[] {
  const typeBytes = new Uint8Array([type.charCodeAt(0), type.charCodeAt(1), type.charCodeAt(2), type.charCodeAt(3)]);
  const body = new Uint8Array([...typeBytes, ...data]);
  return [...u32(data.length), ...body, ...u32(crc32(body))];
}

function base64Encode(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += alphabet[b0 >> 2];
    out += alphabet[((b0 & 3) << 4) | (b1 >> 4)];
    out += i + 1 < bytes.length ? alphabet[((b1 & 15) << 2) | (b2 >> 6)] : '=';
    out += i + 2 < bytes.length ? alphabet[b2 & 63] : '=';
  }
  return out;
}

/**
 * PNG bytes (base64) for a QR code. `scale` is pixels per module;
 * quiet zone of 4 modules included. Returns a base64 string (no prefix).
 */
export function qrPngBase64(text: string, scale = 8): string {
  const { size, data } = qrMatrix(text);
  const quiet = 4;
  const modules = size + quiet * 2;
  const width = modules * scale;
  const height = width;
  // 1-bit rows: 1 byte filter + ceil(width/8) bytes, bits are 1 = white.
  const rowBytes = Math.ceil(width / 8);
  const raw = new Uint8Array((rowBytes + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (rowBytes + 1);
    raw[rowStart] = 0; // filter: none
    for (let x = 0; x < width; x += 1) {
      const mx = Math.floor(x / scale) - quiet;
      const my = Math.floor(y / scale) - quiet;
      const dark = mx >= 0 && mx < size && my >= 0 && my < size && data[my * size + mx];
      if (!dark) {
        const bitIndex = x;
        raw[rowStart + 1 + Math.floor(bitIndex / 8)] |= 0x80 >> (bitIndex % 8);
      }
    }
  }
  // zlib stream: 0x78 0x01 header + stored blocks (max 65535 bytes each) + adler32.
  const zlib: number[] = [0x78, 0x01];
  let offset = 0;
  while (offset < raw.length) {
    const block = raw.slice(offset, offset + 65535);
    const last = offset + block.length >= raw.length ? 1 : 0;
    zlib.push(last);
    zlib.push(block.length & 0xff, (block.length >> 8) & 0xff);
    zlib.push((~block.length) & 0xff, ((~block.length) >> 8) & 0xff);
    for (let i = 0; i < block.length; i += 1) zlib.push(block[i]);
    offset += block.length;
  }
  zlib.push(...u32(adler32(raw)));
  const ihdr = new Uint8Array([
    ...u32(width), ...u32(height), 1, // bit depth 1
    0, // colour type 0 = greyscale
    0, 0, 0, // compression, filter, interlace
  ]);
  const png: number[] = [
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...chunk('IHDR', ihdr),
    ...chunk('IDAT', new Uint8Array(zlib)),
    ...chunk('IEND', new Uint8Array(0)),
  ];
  return base64Encode(new Uint8Array(png));
}

/** Full `data:image/png;base64,...` URL for the QR code. */
export function qrPngDataUrl(text: string, scale = 8): string {
  return `data:image/png;base64,${qrPngBase64(text, scale)}`;
}
