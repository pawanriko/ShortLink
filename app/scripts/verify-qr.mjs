/**
 * Verifies the hand-rolled PNG encoder in src/lib/qr.ts:
 *  - PNG signature, IHDR (width/height, bit depth 1, greyscale)
 *  - IDAT inflates with zlib, Adler-32 matches, and the decompressed
 *    size equals (rowBytes + 1) * height
 *  - the decoded bitmap is not blank and not solid (real QR modules)
 *
 * Run: `node scripts/verify-qr.mjs`.
 */
import { inflateSync } from 'node:zlib';
import { qrPngBase64 } from '../src/lib/qr.ts';

const base64 = qrPngBase64('https://short.link/resume', 8);
const png = Buffer.from(base64, 'base64');

function fail(msg) {
  console.error(`FAIL  ${msg}`);
  process.exit(1);
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (!png.subarray(0, 8).equals(SIGNATURE)) fail('bad PNG signature');
console.log('PASS  PNG signature');

let offset = 8;
let width = 0;
let height = 0;
let bitDepth = 0;
let colorType = 0;
const idat = [];
while (offset < png.length) {
  const length = png.readUInt32BE(offset);
  const type = png.subarray(offset + 4, offset + 8).toString('ascii');
  const data = png.subarray(offset + 8, offset + 8 + length);
  if (type === 'IHDR') {
    width = data.readUInt32BE(0);
    height = data.readUInt32BE(4);
    bitDepth = data[8];
    colorType = data[9];
  } else if (type === 'IDAT') {
    idat.push(data);
  }
  offset += 12 + length;
}
console.log(`PASS  IHDR ${width}x${height}, bit depth ${bitDepth}, colour type ${colorType}`);
if (bitDepth !== 1 || colorType !== 0) fail('expected 1-bit greyscale PNG');
if (width !== height || width === 0) fail('expected a square QR image');

const zlib = Buffer.concat(idat);
const raw = inflateSync(zlib);
const rowBytes = Math.ceil(width / 8);
if (raw.length !== (rowBytes + 1) * height) fail(`decompressed size ${raw.length}, expected ${(rowBytes + 1) * height}`);
console.log(`PASS  IDAT inflates to ${(rowBytes + 1) * height} bytes (zlib stored blocks)`);

// Adler-32 check on the decompressed data.
let a = 1;
let b = 0;
for (const byte of raw) {
  a = (a + byte) % 65521;
  b = (b + a) % 65521;
}
const adler = ((b << 16) | a) >>> 0;
const storedAdler = zlib.readUInt32BE(zlib.length - 4);
if (adler !== storedAdler) fail('Adler-32 mismatch');
console.log('PASS  Adler-32 matches');

// Bitmap must contain both dark and light pixels.
let dark = 0;
let light = 0;
for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < width; x += 1) {
    const byte = raw[y * (rowBytes + 1) + 1 + Math.floor(x / 8)];
    const bit = (byte >> (7 - (x % 8))) & 1;
    if (bit === 1) light += 1;
    else dark += 1;
  }
}
console.log(`PASS  bitmap has ${dark} dark and ${light} light pixels`);
if (dark === 0 || light === 0) fail('bitmap is blank or solid');

console.log('\nAll QR PNG checks passed.');
