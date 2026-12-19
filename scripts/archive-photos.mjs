// Converte fotos JA anonimizadas (JPEG, rostos borrados; ver finalization/scripts/06-anonymize-photos.py) para AVIF publico.
// Uso: node scripts/archive-photos.mjs <dir-com-p1.jpg..pN.jpg>. sharp remove EXIF/GPS por padrao (nao chamamos withMetadata).
import sharp from 'sharp';
import { readdir, mkdir } from 'node:fs/promises';
const [src] = process.argv.slice(2);
if (!src) { console.error('uso: archive-photos.mjs <dir>'); process.exit(2); }
const out = new URL('../public/archive/ccxp26/photos/', import.meta.url);
await mkdir(out, { recursive: true });
for (const f of (await readdir(src)).filter(f => /^p\d+\.jpg$/.test(f)).sort()) {
  const info = await sharp(`${src}/${f}`).rotate().resize({ width: 960, height: 960, fit: 'inside' }).avif({ quality: 55 }).toFile(new URL(f.replace('.jpg', '.avif'), out).pathname);
  console.log(f, '->', info.width + 'x' + info.height, info.size, 'B');
}
