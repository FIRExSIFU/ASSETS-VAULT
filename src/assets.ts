export interface FontAsset {
  id: string;
  kind: 'font';
  name: string;
  filename: string;
  category: string;
  format: string;
  weight: number;
  isSymbolSubset: boolean;
  path: string;
  repoPath: string;
  sizeBytes: number;
}

export interface ImageAsset {
  id: string;
  kind: 'image';
  name: string;
  filename: string;
  category: string;
  format: string;
  width: number | null;
  height: number | null;
  path: string;
  repoPath: string;
  sizeBytes: number;
}

export interface VideoAsset {
  id: string;
  kind: 'video';
  name: string;
  filename: string;
  category: string;
  format: string;
  path: string;
  repoPath: string;
  sizeBytes: number;
}

export type AnyAsset = FontAsset | ImageAsset | VideoAsset;

export interface AssetManifest {
  totals: {
    fonts: number;
    images: number;
    videos: number;
    assets: number;
    fontBytes: number;
    imageBytes: number;
    videoBytes: number;
    totalBytes: number;
  };
  fonts: FontAsset[];
  images: ImageAsset[];
  videos: VideoAsset[];
}

export type ViewSection = 'overview' | 'fonts' | 'images' | 'videos';
export type SortOption = 'name-asc' | 'name-desc' | 'size-desc' | 'size-asc' | 'format';

const KNOWN_CATEGORY_LABELS: Record<string, string> = {
  'display-and-ui': 'Display & UI',
  'scripts-and-noto': 'Scripts & Noto',
  symbols: 'Symbol Subsets',
  backgrounds: 'Backgrounds',
  greetings: 'Greetings',
  'frames-and-overlays': 'Frames & Overlays',
  'avatars-and-icons': 'Avatars & Icons',
  samples: 'Samples',
  general: 'General',
};

export function formatCategoryLabel(category: string): string {
  if (KNOWN_CATEGORY_LABELS[category]) return KNOWN_CATEGORY_LABELS[category];
  return category
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function getFontCssFormat(format: string): string {
  switch (format.toLowerCase()) {
    case 'woff2':
      return 'woff2';
    case 'woff':
      return 'woff';
    case 'ttf':
      return 'truetype';
    case 'otf':
      return 'opentype';
    default:
      return format.toLowerCase();
  }
}

export function getSafeFontFamily(font: Pick<FontAsset, 'id' | 'filename'>): string {
  const base = font.filename.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `Vault-${font.id}-${base}`;
}

export function buildFontFaceSnippet(font: FontAsset): string {
  return `@font-face {
  font-family: "${font.name}";
  src: url("${font.path}") format("${getFontCssFormat(font.format)}");
  font-weight: ${font.weight};
  font-style: normal;
  font-display: swap;
}`;
}

export function buildImageSnippet(image: ImageAsset): string {
  const dims =
    image.width && image.height ? ` width="${image.width}" height="${image.height}"` : '';
  return `<img src="${image.path}" alt="${image.name}"${dims} />`;
}

export function buildVideoSnippet(video: VideoAsset): string {
  const mime =
    video.format.toLowerCase() === 'mov' ? 'video/quicktime' : `video/${video.format.toLowerCase()}`;
  return `<video controls preload="metadata">
  <source src="${video.path}" type="${mime}" />
</video>`;
}

export function filterAndSortAssets<T extends AnyAsset>(
  assets: T[],
  options: {
    query?: string;
    category?: string;
    format?: string;
    sort?: SortOption;
  },
): T[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const category = options.category && options.category !== 'all' ? options.category : null;
  const format = options.format && options.format !== 'all' ? options.format.toLowerCase() : null;
  const sort = options.sort ?? 'name-asc';

  const filtered = assets.filter((asset) => {
    if (category && asset.category !== category) return false;
    if (format && asset.format.toLowerCase() !== format) return false;
    if (q) {
      const hay = `${asset.name} ${asset.filename} ${asset.category} ${asset.format}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case 'name-desc':
        return b.filename.localeCompare(a.filename);
      case 'size-desc':
        return b.sizeBytes - a.sizeBytes;
      case 'size-asc':
        return a.sizeBytes - b.sizeBytes;
      case 'format':
        return a.format.localeCompare(b.format) || a.filename.localeCompare(b.filename);
      case 'name-asc':
      default:
        return a.filename.localeCompare(b.filename);
    }
  });
}

export function getCategoryEntries(
  assets: AnyAsset[],
): Array<{ key: string; label: string; count: number }> {
  const map = new Map<string, number>();
  for (const asset of assets) {
    map.set(asset.category, (map.get(asset.category) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, count]) => ({
      key,
      label: formatCategoryLabel(key),
      count,
    }));
}

export function getUniqueFormats(assets: AnyAsset[]): string[] {
  const set = new Set<string>();
  for (const asset of assets) set.add(asset.format.toLowerCase());
  return ['all', ...Array.from(set).sort()];
}

export function getFormatBreakdown(
  assets: AnyAsset[],
): Array<{ format: string; count: number; bytes: number }> {
  const map = new Map<string, { format: string; count: number; bytes: number }>();
  for (const asset of assets) {
    const key = asset.format.toUpperCase();
    const existing = map.get(key) ?? { format: key, count: 0, bytes: 0 };
    existing.count += 1;
    existing.bytes += asset.sizeBytes;
    map.set(key, existing);
  }
  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || a.format.localeCompare(b.format),
  );
}

export function formatDimensions(image: Pick<ImageAsset, 'width' | 'height'>): string {
  if (image.width && image.height) return `${image.width} × ${image.height}`;
  return 'Unknown size';
}
