import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const assetsRoot = path.join(rootDir, 'public', 'assets');
const manifestOutPath = path.join(assetsRoot, 'manifest.json');

const FONT_EXTS = new Set(['.ttf', '.otf', '.woff', '.woff2', '.eot']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico', '.avif', '.bmp']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.ogv']);

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function getTitleFromFilename(filename) {
  return filename
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function getFontLabel(filename) {
  return filename
    .replace(/\.(woff2|ttf|otf|woff|eot)$/i, '')
    .replace(/-symbol$/i, '')
    .replace(/-Regular$/i, '')
    .replace(/-Bold$/i, ' Bold')
    .replace(/-SemiBold$/i, ' SemiBold')
    .replace(/-(\d{3})$/, ' $1')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .trim();
}

function getFontWeight(filename) {
  if (/-900\./i.test(filename)) return 900;
  if (/-800\./i.test(filename)) return 800;
  if (/-700\.|-Bold\./i.test(filename)) return 700;
  if (/-600\.|-SemiBold\./i.test(filename)) return 600;
  if (/-500\.|-Medium\./i.test(filename)) return 500;
  if (/-300\.|-Light\./i.test(filename)) return 300;
  return 400;
}

function readWebpDimensions(buf) {
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    return null;
  }
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8 ' && buf.length >= 30) {
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === 'VP8L' && buf.length >= 25) {
    const b0 = buf[21];
    const b1 = buf[22];
    const b2 = buf[23];
    const b3 = buf[24];
    return {
      width: 1 + (((b1 & 0x3f) << 8) | b0),
      height: 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6)),
    };
  }
  if (chunk === 'VP8X' && buf.length >= 30) {
    return {
      width: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
      height: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
    };
  }
  return null;
}

function readImageDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  // PNG
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // GIF
  if (buf.length >= 10 && buf.toString('ascii', 0, 3) === 'GIF') {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  // WebP
  const webp = readWebpDimensions(buf);
  if (webp) return webp;
  // JPEG
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length - 8) {
      if (buf[i] !== 0xff) {
        i += 1;
        continue;
      }
      const marker = buf[i + 1];
      if (marker === 0xff) {
        i += 1;
        continue;
      }
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      if (marker === 0xd8 || marker === 0xd9) {
        i += 2;
        continue;
      }
      const len = buf.readUInt16BE(i + 2);
      if (len < 2) break;
      i += 2 + len;
    }
  }
  // SVG
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.svg') {
    const txt = buf.toString('utf8');
    const vb = txt.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
    if (vb) return { width: Math.round(parseFloat(vb[1])), height: Math.round(parseFloat(vb[2])) };
    const w = txt.match(/\bwidth=["']([\d.]+)/i);
    const h = txt.match(/\bheight=["']([\d.]+)/i);
    if (w && h) return { width: Math.round(parseFloat(w[1])), height: Math.round(parseFloat(h[1])) };
  }
  return { width: null, height: null };
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results.sort();
}

function getCategoryFromPath(relFromAssets, kindFolder) {
  const parts = relFromAssets.split(path.sep);
  if (parts[0] === kindFolder && parts.length >= 3) {
    return parts[1];
  }
  if (parts.length >= 2 && parts[0] !== 'fonts' && parts[0] !== 'images' && parts[0] !== 'videos') {
    return parts[0];
  }
  return 'general';
}

function writeIfChanged(filePath, content) {
  ensureDir(path.dirname(filePath));
  if (fs.existsSync(filePath) && fs.readFileSync(filePath, 'utf8') === content) {
    return false;
  }
  fs.writeFileSync(filePath, content, 'utf8');
  return true;
}

ensureDir(path.join(assetsRoot, 'fonts'));
ensureDir(path.join(assetsRoot, 'images'));
ensureDir(path.join(assetsRoot, 'videos'));

const allFiles = walkFiles(assetsRoot);
const fonts = [];
const images = [];
const videos = [];

for (const full of allFiles) {
  const relFromAssets = path.relative(assetsRoot, full);
  if (relFromAssets === 'manifest.json') continue;

  const filename = path.basename(full);
  const extDot = path.extname(filename).toLowerCase();
  const format = extDot.replace('.', '');
  const sizeBytes = fs.statSync(full).size;
  const webPath = `/assets/${relFromAssets.split(path.sep).join('/')}`;
  const repoPath = `public/assets/${relFromAssets.split(path.sep).join('/')}`;

  if (FONT_EXTS.has(extDot)) {
    const category = getCategoryFromPath(relFromAssets, 'fonts');
    fonts.push({
      id: `font-${fonts.length + 1}`,
      kind: 'font',
      name: getFontLabel(filename),
      filename,
      category,
      format,
      weight: getFontWeight(filename),
      isSymbolSubset: category === 'symbols' || filename.includes('-symbol.'),
      path: webPath,
      repoPath,
      sizeBytes,
    });
  } else if (IMAGE_EXTS.has(extDot)) {
    const category = getCategoryFromPath(relFromAssets, 'images');
    const { width, height } = readImageDimensions(full);
    images.push({
      id: `image-${images.length + 1}`,
      kind: 'image',
      name: getTitleFromFilename(filename),
      filename,
      category,
      format,
      width,
      height,
      path: webPath,
      repoPath,
      sizeBytes,
    });
  } else if (VIDEO_EXTS.has(extDot)) {
    const category = getCategoryFromPath(relFromAssets, 'videos');
    videos.push({
      id: `video-${videos.length + 1}`,
      kind: 'video',
      name: getTitleFromFilename(filename),
      filename,
      category,
      format,
      path: webPath,
      repoPath,
      sizeBytes,
    });
  }
}

const fontBytes = fonts.reduce((sum, item) => sum + item.sizeBytes, 0);
const imageBytes = images.reduce((sum, item) => sum + item.sizeBytes, 0);
const videoBytes = videos.reduce((sum, item) => sum + item.sizeBytes, 0);

const manifest = {
  totals: {
    fonts: fonts.length,
    images: images.length,
    videos: videos.length,
    assets: fonts.length + images.length + videos.length,
    fontBytes,
    imageBytes,
    videoBytes,
    totalBytes: fontBytes + imageBytes + videoBytes,
  },
  fonts,
  images,
  videos,
};

const manifestJson = JSON.stringify(manifest, null, 2) + '\n';
const manifestChanged = writeIfChanged(manifestOutPath, manifestJson);

if (manifestChanged) {
  console.log(
    `[sync-assets] Synced ${manifest.totals.assets} assets (${fonts.length} fonts, ${images.length} images, ${videos.length} videos)`,
  );
}
