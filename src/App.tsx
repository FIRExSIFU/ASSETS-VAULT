import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Film,
  Image,
  ImageOff,
  LayoutGrid,
  Menu,
  Play,
  Search,
  Type,
  X,
} from 'lucide-react';
import {
  buildFontFaceSnippet,
  buildImageSnippet,
  buildVideoSnippet,
  filterAndSortAssets,
  formatBytes,
  formatCategoryLabel,
  formatDimensions,
  getCategoryEntries,
  getFormatBreakdown,
  getSafeFontFamily,
  getUniqueFormats,
  type AnyAsset,
  type AssetManifest,
  type FontAsset,
  type ImageAsset,
  type SortOption,
  type VideoAsset,
  type ViewSection,
} from './assets';

type BackdropMode = 'light' | 'checker' | 'dark';

const loadedFonts = new Map<string, Promise<boolean>>();

function loadFontAsset(font: FontAsset): Promise<boolean> {
  const family = getSafeFontFamily(font);
  const existing = loadedFonts.get(family);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const face = new FontFace(family, `url("${font.path}")`);
      const loaded = await face.load();
      document.fonts.add(loaded);
      return true;
    } catch {
      return false;
    }
  })();

  loadedFonts.set(family, promise);
  return promise;
}

function getScriptSample(font: FontAsset, customText: string): string {
  const lower = font.filename.toLowerCase();
  if (lower.includes('bengali')) return 'সুন্দর বাংলা টাইপোগ্রাফি';
  if (lower.includes('arabic')) return 'خط عربي واضح وجميل';
  if (lower.includes('devanagari')) return 'सुंदर देवनागरी लिपि';
  if (lower.includes('math')) return '∑ ∫ √π ≈ ∞ ≠ Δx';
  if (lower.includes('twemoji')) return '🎨 🚀 ✨ 📁 🔤 🖼️';
  if (lower.includes('symbols')) return '★ ◆ → ← ↑ ↓ § ¶ ✓';
  if (lower.includes('taile')) return 'ᥖᥭᥰ ᥘᥫᥴ';
  if (lower.includes('taitham')) return 'ᨲ᩠ᩅᩫᩮᨾᩨ᩠ᨦ';
  if (lower.includes('taiviet')) return 'ꪼꪕꪒꪾ';
  if (font.isSymbolSubset) return 'Aa Bb 0123 ★ ◆ → §';
  return customText.trim() || 'The quick brown fox jumps over the lazy dog.';
}

const FEATURED_FONTS = [
  'Poppins-Bold.ttf',
  'Poppins-SemiBold.ttf',
  'Montserrat.ttf',
  'NotoSans-Regular.ttf',
  'NotoSansBengali-Regular.ttf',
  'NotoSansArabic-Regular.ttf',
];

const FEATURED_IMAGES = [
  'grt_preset1.jpg',
  'grt_preset2.jpg',
  'greetings_welcome.png',
  'greetings_goodbye.png',
  'drake.jpg',
  'hackerbg.jpg',
];

function FontCard({
  font,
  previewText,
  previewSize,
  onSelect,
}: {
  font: FontAsset;
  previewText: string;
  previewSize: number;
  onSelect: (asset: FontAsset) => void;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [status, setStatus] = useState<'idle' | 'loaded' | 'error'>('idle');
  const family = getSafeFontFamily(font);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          loadFontAsset(font).then((ok) => active && setStatus(ok ? 'loaded' : 'error'));
        }
      },
      { rootMargin: '120px' },
    );
    observer.observe(node);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [font]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onSelect(font)}
      className="group text-left w-full flex flex-col justify-between bg-white border border-slate-200 rounded-lg p-5 hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors truncate">
            {font.name}
          </h3>
          <span className="text-xs font-mono uppercase text-slate-500 shrink-0 tabular-nums">
            {font.format}
          </span>
        </div>
        <p className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
          <span>{formatCategoryLabel(font.category)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">W{font.weight}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatBytes(font.sizeBytes)}</span>
        </p>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 min-h-[76px] flex items-center overflow-hidden">
        {status === 'error' ? (
          <p className="text-xs text-slate-500">Preview unavailable for this subset file.</p>
        ) : (
          <p
            className={`text-slate-900 leading-snug break-words line-clamp-2 transition-opacity duration-200 ${
              status === 'loaded' ? 'opacity-100' : 'opacity-45'
            }`}
            style={{
              fontFamily: status === 'loaded' ? `"${family}", var(--font-sans)` : undefined,
              fontSize: `${Math.min(Math.max(previewSize, 16), 44)}px`,
            }}
          >
            {getScriptSample(font, previewText)}
          </p>
        )}
      </div>
    </button>
  );
}

function ImageCard({
  image,
  backdrop,
  onSelect,
}: {
  image: ImageAsset;
  backdrop: BackdropMode;
  onSelect: (asset: ImageAsset) => void;
}) {
  const [failed, setFailed] = useState(false);
  const isTinyPixel = image.width === 1 && image.height === 1;
  const effectiveBackdrop = isTinyPixel ? 'checker' : backdrop;
  const backdropClass =
    effectiveBackdrop === 'checker'
      ? 'checkerboard-bg'
      : effectiveBackdrop === 'dark'
        ? 'dark-preview-bg'
        : 'bg-slate-100';

  return (
    <button
      type="button"
      onClick={() => onSelect(image)}
      className="group text-left w-full flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
    >
      <div className={`relative h-44 w-full flex items-center justify-center p-3 ${backdropClass}`}>
        {failed ? (
          <div className="flex flex-col items-center gap-2 text-slate-500 text-xs">
            <ImageOff className="h-6 w-6" />
            <span className="truncate max-w-[180px]">{image.filename}</span>
          </div>
        ) : isTinyPixel ? (
          <div className="flex flex-col items-center gap-2">
            <img
              src={image.path}
              alt={image.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className="h-4 w-4 border border-slate-400/50 bg-transparent"
            />
            <span className="text-xs font-mono text-slate-600 bg-white/85 px-2 py-0.5 rounded">
              1 × 1 transparent pixel
            </span>
          </div>
        ) : (
          <img
            src={image.path}
            alt={image.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
          />
        )}
      </div>

      <div className="p-4 flex flex-col gap-1 border-t border-slate-200">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors truncate">
            {image.name}
          </h3>
          <span className="text-xs font-mono uppercase text-slate-500 shrink-0">
            {image.format}
          </span>
        </div>
        <p className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
          <span>{formatCategoryLabel(image.category)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatDimensions(image)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatBytes(image.sizeBytes)}</span>
        </p>
      </div>
    </button>
  );
}

function VideoCard({
  video,
  onSelect,
}: {
  video: VideoAsset;
  onSelect: (asset: VideoAsset) => void;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onSelect(video)}
      className="group text-left w-full flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
    >
      <div className="relative h-44 w-full flex items-center justify-center bg-slate-900 overflow-hidden">
        {failed ? (
          <div className="flex flex-col items-center gap-2 text-slate-400 text-xs">
            <Film className="h-6 w-6" />
            <span className="truncate max-w-[180px]">{video.filename}</span>
          </div>
        ) : (
          <>
            <video
              src={video.path}
              preload="metadata"
              muted
              playsInline
              onError={() => setFailed(true)}
              className="h-full w-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
            />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/20 group-hover:bg-slate-950/10 transition-colors">
              <span className="h-10 w-10 rounded-full bg-white/90 text-slate-900 flex items-center justify-center">
                <Play className="h-4 w-4 ml-0.5" />
              </span>
            </span>
          </>
        )}
      </div>

      <div className="p-4 flex flex-col gap-1 border-t border-slate-200">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors truncate">
            {video.name}
          </h3>
          <span className="text-xs font-mono uppercase text-slate-500 shrink-0">
            {video.format}
          </span>
        </div>
        <p className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
          <span>{formatCategoryLabel(video.category)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatBytes(video.sizeBytes)}</span>
        </p>
      </div>
    </button>
  );
}

function InspectorDrawer({
  asset,
  previewText,
  onClose,
}: {
  asset: AnyAsset | null;
  previewText: string;
  onClose: () => void;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [imgBackdrop, setImgBackdrop] = useState<BackdropMode>('checker');
  const [imgFailed, setImgFailed] = useState(false);
  const [fontReady, setFontReady] = useState(false);
  const [sampleSize, setSampleSize] = useState(34);

  useEffect(() => {
    setCopiedKey(null);
    setImgFailed(false);
    setFontReady(false);
    if (!asset) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);

    let active = true;
    if (asset.kind === 'font') {
      loadFontAsset(asset).then((ok) => active && setFontReady(ok));
    }
    return () => {
      active = false;
      window.removeEventListener('keydown', onKey);
    };
  }, [asset, onClose]);

  if (!asset) return null;

  const snippet =
    asset.kind === 'font'
      ? buildFontFaceSnippet(asset)
      : asset.kind === 'image'
        ? buildImageSnippet(asset)
        : buildVideoSnippet(asset);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const backdropClass =
    imgBackdrop === 'checker'
      ? 'checkerboard-bg'
      : imgBackdrop === 'dark'
        ? 'dark-preview-bg'
        : 'bg-slate-100';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
    >
      <div className="fixed inset-0 bg-slate-900/35" aria-hidden="true" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl h-full bg-white border-l border-slate-200 flex flex-col">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              {asset.kind === 'font' ? 'Font' : asset.kind === 'image' ? 'Image' : 'Video'} ·{' '}
              {formatCategoryLabel(asset.category)}
            </p>
            <h2 id="inspector-title" className="mt-1 text-xl font-bold text-slate-900 truncate">
              {asset.name}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close inspector"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {asset.kind === 'font' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <label htmlFor="inspector-font-size" className="text-xs font-medium text-slate-600">
                  Preview size
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="inspector-font-size"
                    type="range"
                    min={18}
                    max={64}
                    value={sampleSize}
                    onChange={(e) => setSampleSize(Number(e.target.value))}
                    className="w-32 accent-blue-700"
                  />
                  <span className="text-xs font-mono text-slate-700 tabular-nums w-10 text-right">
                    {sampleSize}px
                  </span>
                </div>
              </div>
              <div className="border border-slate-200 rounded-lg p-6 bg-slate-50 space-y-4">
                <p
                  className={`text-slate-900 leading-tight break-words ${
                    fontReady ? 'opacity-100' : 'opacity-50'
                  }`}
                  style={{
                    fontFamily: fontReady
                      ? `"${getSafeFontFamily(asset)}", var(--font-sans)`
                      : undefined,
                    fontSize: `${sampleSize}px`,
                  }}
                >
                  {getScriptSample(asset, previewText)}
                </p>
                <p
                  className="text-sm text-slate-600 break-words pt-3 border-t border-slate-200"
                  style={{
                    fontFamily: fontReady
                      ? `"${getSafeFontFamily(asset)}", var(--font-sans)`
                      : undefined,
                  }}
                >
                  ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
                </p>
              </div>
            </div>
          ) : asset.kind === 'image' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">Backdrop</span>
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200">
                  {(['light', 'checker', 'dark'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setImgBackdrop(mode)}
                      className={`px-2.5 py-1 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap ${
                        imgBackdrop === mode
                          ? 'bg-white text-slate-900'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
              <div
                className={`border border-slate-200 rounded-lg p-6 min-h-[260px] flex items-center justify-center ${backdropClass}`}
              >
                {imgFailed ? (
                  <div className="flex flex-col items-center gap-2 text-slate-500 text-sm">
                    <ImageOff className="h-8 w-8" />
                    <span>Unable to render preview</span>
                  </div>
                ) : (
                  <img
                    src={asset.path}
                    alt={asset.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="max-h-72 max-w-full object-contain"
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-950">
              <video
                src={asset.path}
                controls
                playsInline
                preload="metadata"
                className="w-full max-h-80 object-contain"
              />
            </div>
          )}

          <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-sm">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-slate-500 shrink-0">Filename</span>
              <span className="font-mono text-xs text-slate-900 truncate">{asset.filename}</span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-slate-500 shrink-0">Format</span>
              <span className="font-mono text-xs uppercase text-slate-900">{asset.format}</span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-slate-500 shrink-0">File size</span>
              <span className="font-mono text-xs text-slate-900 tabular-nums">
                {formatBytes(asset.sizeBytes)} ({asset.sizeBytes.toLocaleString()} bytes)
              </span>
            </div>
            {asset.kind === 'image' && (
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-slate-500 shrink-0">Dimensions</span>
                <span className="font-mono text-xs text-slate-900 tabular-nums">
                  {formatDimensions(asset)}
                </span>
              </div>
            )}
            {asset.kind === 'font' && (
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-slate-500 shrink-0">Weight</span>
                <span className="font-mono text-xs text-slate-900 tabular-nums">{asset.weight}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-slate-500 shrink-0">Path</span>
              <span className="font-mono text-xs text-slate-900 truncate">{asset.repoPath}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">
                {asset.kind === 'font'
                  ? 'CSS @font-face snippet'
                  : asset.kind === 'image'
                    ? 'HTML image snippet'
                    : 'HTML video snippet'}
              </span>
              <button
                type="button"
                onClick={() => handleCopy('snippet', snippet)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                {copiedKey === 'snippet' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy snippet</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
              <code>{snippet}</code>
            </pre>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleCopy('path', asset.repoPath)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {copiedKey === 'path' ? (
              <>
                <Check className="h-4 w-4 text-emerald-700" />
                <span>Path copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>Copy path</span>
              </>
            )}
          </button>

          <a
            href={asset.path}
            download={asset.filename}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-slate-900 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Download file</span>
          </a>
        </div>
      </div>
    </div>
  );
}

function SidebarGroup({
  label,
  icon,
  count,
  section,
  activeSection,
  activeCategory,
  categories,
  onNavigate,
}: {
  label: string;
  icon: React.ReactNode;
  count: number;
  section: ViewSection;
  activeSection: ViewSection;
  activeCategory: string;
  categories: Array<{ key: string; label: string; count: number }>;
  onNavigate: (section: ViewSection, category?: string) => void;
}) {
  const isAll = activeSection === section && activeCategory === 'all';
  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => onNavigate(section, 'all')}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
          isAll ? 'bg-slate-900 text-white' : 'text-slate-900 hover:bg-slate-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          {icon}
          <span>{label}</span>
        </span>
        <span className={`text-xs tabular-nums ${isAll ? 'text-slate-300' : 'text-slate-500'}`}>
          {count}
        </span>
      </button>
      {categories.length > 0 && (
        <div className="pl-6 space-y-0.5">
          {categories.map((cat) => {
            const active = activeSection === section && activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => onNavigate(section, cat.key)}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="truncate">{cat.label}</span>
                <span className={`tabular-nums ${active ? 'text-blue-600' : 'text-slate-400'}`}>
                  {cat.count}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [manifest, setManifest] = useState<AssetManifest | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<ViewSection>('overview');
  const [fontCategory, setFontCategory] = useState('all');
  const [imageCategory, setImageCategory] = useState('all');
  const [videoCategory, setVideoCategory] = useState('all');
  const [formatFilter, setFormatFilter] = useState('all');
  const [sortOption, setSortOption] = useState<SortOption>('name-asc');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewText, setPreviewText] = useState('The quick brown fox jumps over the lazy dog.');
  const [previewSize, setPreviewSize] = useState(24);
  const [imageBackdrop, setImageBackdrop] = useState<BackdropMode>('light');
  const [selectedAsset, setSelectedAsset] = useState<AnyAsset | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/assets/manifest.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<AssetManifest>;
      })
      .then((data) => {
        if (active) setManifest(data);
      })
      .catch(() => {
        if (active) setLoadError('Could not load /assets/manifest.json');
      });
    return () => {
      active = false;
    };
  }, []);

  const fontCategories = useMemo(() => getCategoryEntries(manifest?.fonts ?? []), [manifest]);
  const imageCategories = useMemo(() => getCategoryEntries(manifest?.images ?? []), [manifest]);
  const videoCategories = useMemo(() => getCategoryEntries(manifest?.videos ?? []), [manifest]);
  const fontFormats = useMemo(() => getUniqueFormats(manifest?.fonts ?? []), [manifest]);
  const imageFormats = useMemo(() => getUniqueFormats(manifest?.images ?? []), [manifest]);
  const videoFormats = useMemo(() => getUniqueFormats(manifest?.videos ?? []), [manifest]);

  const filteredFonts = useMemo(
    () =>
      filterAndSortAssets(manifest?.fonts ?? [], {
        query: searchQuery,
        category: fontCategory,
        format: formatFilter,
        sort: sortOption,
      }),
    [manifest, searchQuery, fontCategory, formatFilter, sortOption],
  );

  const filteredImages = useMemo(
    () =>
      filterAndSortAssets(manifest?.images ?? [], {
        query: searchQuery,
        category: imageCategory,
        format: formatFilter,
        sort: sortOption,
      }),
    [manifest, searchQuery, imageCategory, formatFilter, sortOption],
  );

  const filteredVideos = useMemo(
    () =>
      filterAndSortAssets(manifest?.videos ?? [], {
        query: searchQuery,
        category: videoCategory,
        format: formatFilter,
        sort: sortOption,
      }),
    [manifest, searchQuery, videoCategory, formatFilter, sortOption],
  );

  const handleNavigate = (section: ViewSection, category?: string) => {
    setActiveSection(section);
    setFormatFilter('all');
    setSearchQuery('');
    if (section === 'fonts' && category) setFontCategory(category);
    if (section === 'images' && category) setImageCategory(category);
    if (section === 'videos' && category) setVideoCategory(category);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-2 max-w-sm">
          <p className="text-base font-semibold text-slate-900">Failed to load assets</p>
          <p className="text-sm text-slate-500">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!manifest) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">Loading media library…</p>
      </div>
    );
  }

  const featuredFonts = FEATURED_FONTS.map((n) => manifest.fonts.find((f) => f.filename === n)).filter(
    (f): f is FontAsset => Boolean(f),
  );
  const displayFonts = featuredFonts.length > 0 ? featuredFonts : manifest.fonts.slice(0, 6);

  const featuredImages = FEATURED_IMAGES.map((n) =>
    manifest.images.find((i) => i.filename === n),
  ).filter((i): i is ImageAsset => Boolean(i));
  const displayImages = featuredImages.length > 0 ? featuredImages : manifest.images.slice(0, 6);
  const formats = getFormatBreakdown([...manifest.fonts, ...manifest.images, ...manifest.videos]);

  const breadcrumb =
    activeSection === 'overview'
      ? 'Overview'
      : activeSection === 'fonts'
        ? fontCategory === 'all'
          ? 'Fonts / All'
          : `Fonts / ${formatCategoryLabel(fontCategory)}`
        : activeSection === 'images'
          ? imageCategory === 'all'
            ? 'Images / All'
            : `Images / ${formatCategoryLabel(imageCategory)}`
          : videoCategory === 'all'
            ? 'Videos / All'
            : `Videos / ${formatCategoryLabel(videoCategory)}`;

  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => handleNavigate('overview')}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          Asset Vault
        </button>
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <button
          type="button"
          onClick={() => handleNavigate('overview')}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
            activeSection === 'overview'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <LayoutGrid className="h-4 w-4 shrink-0" />
            <span>Overview</span>
          </span>
          <span
            className={`text-xs tabular-nums ${
              activeSection === 'overview' ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            {manifest.totals.assets}
          </span>
        </button>

        <SidebarGroup
          label="Fonts"
          icon={<Type className="h-4 w-4 shrink-0" />}
          count={manifest.totals.fonts}
          section="fonts"
          activeSection={activeSection}
          activeCategory={fontCategory}
          categories={fontCategories}
          onNavigate={handleNavigate}
        />

        <SidebarGroup
          label="Images"
          icon={<Image className="h-4 w-4 shrink-0" />}
          count={manifest.totals.images}
          section="images"
          activeSection={activeSection}
          activeCategory={imageCategory}
          categories={imageCategories}
          onNavigate={handleNavigate}
        />

        <SidebarGroup
          label="Videos"
          icon={<Film className="h-4 w-4 shrink-0" />}
          count={manifest.totals.videos}
          section="videos"
          activeSection={activeSection}
          activeCategory={videoCategory}
          categories={videoCategories}
          onNavigate={handleNavigate}
        />
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <aside className="hidden lg:block w-62 shrink-0 h-screen sticky top-0">{navContent}</aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-68 max-w-[82vw] h-full">{navContent}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="text-sm font-semibold text-slate-900 truncate whitespace-nowrap">
              {breadcrumb}
            </p>
          </div>
          <a
            href="/assets/manifest.json"
            download="manifest.json"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download manifest</span>
          </a>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {activeSection === 'overview' && (
            <div className="space-y-10">
              <section className="space-y-5">
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                  Media Library
                </h1>
                <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y lg:divide-y-0 sm:divide-x divide-slate-200">
                  {[
                    { label: 'Total assets', count: manifest.totals.assets, bytes: manifest.totals.totalBytes },
                    { label: 'Fonts', count: manifest.totals.fonts, bytes: manifest.totals.fontBytes },
                    { label: 'Images', count: manifest.totals.images, bytes: manifest.totals.imageBytes },
                    { label: 'Videos', count: manifest.totals.videos, bytes: manifest.totals.videoBytes },
                  ].map((stat) => (
                    <div key={stat.label} className="p-5 space-y-1">
                      <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                      <p className="text-2xl font-bold text-slate-900 tabular-nums">{stat.count}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {formatBytes(stat.bytes)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {displayFonts.length > 0 && (
                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="text-lg font-bold text-slate-900">Featured fonts</h2>
                    <button
                      type="button"
                      onClick={() => handleNavigate('fonts', 'all')}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                    >
                      <span>Browse all {manifest.totals.fonts} fonts</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {displayFonts.map((font) => (
                      <FontCard
                        key={font.id}
                        font={font}
                        previewText="Design cleanly"
                        previewSize={28}
                        onSelect={setSelectedAsset}
                      />
                    ))}
                  </div>
                </section>
              )}

              {displayImages.length > 0 && (
                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="text-lg font-bold text-slate-900">Featured images</h2>
                    <button
                      type="button"
                      onClick={() => handleNavigate('images', 'all')}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                    >
                      <span>Browse all {manifest.totals.images} images</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {displayImages.map((image) => (
                      <ImageCard
                        key={image.id}
                        image={image}
                        backdrop="light"
                        onSelect={setSelectedAsset}
                      />
                    ))}
                  </div>
                </section>
              )}

              {manifest.videos.length > 0 && (
                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="text-lg font-bold text-slate-900">Videos</h2>
                    <button
                      type="button"
                      onClick={() => handleNavigate('videos', 'all')}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                    >
                      <span>Browse all {manifest.totals.videos} videos</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {manifest.videos.slice(0, 6).map((video) => (
                      <VideoCard key={video.id} video={video} onSelect={setSelectedAsset} />
                    ))}
                  </div>
                </section>
              )}

              <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="text-base font-bold text-slate-900">Formats</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <th className="text-left px-5 py-2.5">Format</th>
                        <th className="text-right px-5 py-2.5">Files</th>
                        <th className="text-right px-5 py-2.5">Size</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {formats.map((row) => (
                        <tr key={row.format} className="hover:bg-slate-50">
                          <td className="px-5 py-2.5 font-mono text-xs font-medium text-slate-900">
                            {row.format}
                          </td>
                          <td className="px-5 py-2.5 text-right text-slate-700 tabular-nums">
                            {row.count}
                          </td>
                          <td className="px-5 py-2.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                            {formatBytes(row.bytes)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {activeSection === 'fonts' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    Fonts
                  </h1>
                  <p className="text-sm text-slate-500 tabular-nums">
                    {filteredFonts.length} / {manifest.totals.fonts} fonts
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
                  <button
                    type="button"
                    onClick={() => setFontCategory('all')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      fontCategory === 'all'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All
                  </button>
                  {fontCategories.map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setFontCategory(cat.key)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        fontCategory === cat.key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-4 space-y-1.5">
                  <label htmlFor="font-search" className="text-xs font-medium text-slate-600">
                    Search fonts
                  </label>
                  <div className="relative">
                    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="font-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by name or filename"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
                <div className="md:col-span-4 space-y-1.5">
                  <label htmlFor="specimen-input" className="text-xs font-medium text-slate-600">
                    Specimen text
                  </label>
                  <input
                    id="specimen-input"
                    type="text"
                    value={previewText}
                    onChange={(e) => setPreviewText(e.target.value)}
                    placeholder="Type custom preview text"
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <label htmlFor="font-format" className="text-xs font-medium text-slate-600">
                    Format
                  </label>
                  <select
                    id="font-format"
                    value={formatFilter}
                    onChange={(e) => setFormatFilter(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {fontFormats.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt === 'all' ? 'All formats' : fmt.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <label htmlFor="font-sort" className="text-xs font-medium text-slate-600">
                    Sort by
                  </label>
                  <select
                    id="font-sort"
                    value={sortOption}
                    onChange={(e) => setSortOption(e.target.value as SortOption)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="name-asc">Name A–Z</option>
                    <option value="name-desc">Name Z–A</option>
                    <option value="size-desc">Largest first</option>
                    <option value="size-asc">Smallest first</option>
                    <option value="format">Format</option>
                  </select>
                </div>
                <div className="md:col-span-12 pt-2 border-t border-slate-100 flex items-center justify-between gap-4">
                  <label htmlFor="font-size-slider" className="text-xs font-medium text-slate-600">
                    Preview size
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="font-size-slider"
                      type="range"
                      min={16}
                      max={44}
                      value={previewSize}
                      onChange={(e) => setPreviewSize(Number(e.target.value))}
                      className="w-40 accent-blue-700"
                    />
                    <span className="text-xs font-mono text-slate-700 tabular-nums w-10 text-right">
                      {previewSize}px
                    </span>
                  </div>
                </div>
              </div>

              {filteredFonts.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-3">
                  <p className="text-base font-semibold text-slate-900">No matching fonts</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setFontCategory('all');
                      setFormatFilter('all');
                    }}
                    className="px-4 py-2 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredFonts.map((font) => (
                    <FontCard
                      key={font.id}
                      font={font}
                      previewText={previewText}
                      previewSize={previewSize}
                      onSelect={setSelectedAsset}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeSection === 'images' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    Images
                  </h1>
                  <p className="text-sm text-slate-500 tabular-nums">
                    {filteredImages.length} / {manifest.totals.images} images
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
                  <button
                    type="button"
                    onClick={() => setImageCategory('all')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      imageCategory === 'all'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All
                  </button>
                  {imageCategories.map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setImageCategory(cat.key)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        imageCategory === cat.key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-5 space-y-1.5">
                  <label htmlFor="image-search" className="text-xs font-medium text-slate-600">
                    Search images
                  </label>
                  <div className="relative">
                    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="image-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by name or filename"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <label htmlFor="image-format" className="text-xs font-medium text-slate-600">
                    Format
                  </label>
                  <select
                    id="image-format"
                    value={formatFilter}
                    onChange={(e) => setFormatFilter(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {imageFormats.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt === 'all' ? 'All formats' : fmt.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <label htmlFor="image-sort" className="text-xs font-medium text-slate-600">
                    Sort by
                  </label>
                  <select
                    id="image-sort"
                    value={sortOption}
                    onChange={(e) => setSortOption(e.target.value as SortOption)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="name-asc">Name A–Z</option>
                    <option value="name-desc">Name Z–A</option>
                    <option value="size-desc">Largest first</option>
                    <option value="size-asc">Smallest first</option>
                    <option value="format">Format</option>
                  </select>
                </div>
                <div className="md:col-span-3 space-y-1.5">
                  <span className="block text-xs font-medium text-slate-600">Card backdrop</span>
                  <div className="inline-flex w-full p-0.5 bg-slate-100 rounded-md border border-slate-200">
                    {(['light', 'checker', 'dark'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setImageBackdrop(mode)}
                        className={`flex-1 py-1.5 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap ${
                          imageBackdrop === mode
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredImages.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-3">
                  <p className="text-base font-semibold text-slate-900">No matching images</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setImageCategory('all');
                      setFormatFilter('all');
                    }}
                    className="px-4 py-2 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredImages.map((image) => (
                    <ImageCard
                      key={image.id}
                      image={image}
                      backdrop={imageBackdrop}
                      onSelect={setSelectedAsset}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeSection === 'videos' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    Videos
                  </h1>
                  <p className="text-sm text-slate-500 tabular-nums">
                    {filteredVideos.length} / {manifest.totals.videos} videos
                  </p>
                </div>
                {videoCategories.length > 0 && (
                  <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
                    <button
                      type="button"
                      onClick={() => setVideoCategory('all')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        videoCategory === 'all'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      All
                    </button>
                    {videoCategories.map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setVideoCategory(cat.key)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          videoCategory === cat.key
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {manifest.totals.videos === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg p-14 text-center space-y-3">
                  <div className="mx-auto h-10 w-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center">
                    <Film className="h-5 w-5" />
                  </div>
                  <p className="text-base font-semibold text-slate-900">No videos yet</p>
                  <p className="text-sm text-slate-500 max-w-md mx-auto">
                    Add <span className="font-mono text-xs text-slate-700">.mp4</span>,{' '}
                    <span className="font-mono text-xs text-slate-700">.webm</span>, or{' '}
                    <span className="font-mono text-xs text-slate-700">.mov</span> files inside{' '}
                    <span className="font-mono text-xs text-slate-700">public/assets/videos/</span>{' '}
                    and they will appear here automatically on build.
                  </p>
                </div>
              ) : (
                <>
                  <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="md:col-span-6 space-y-1.5">
                      <label htmlFor="video-search" className="text-xs font-medium text-slate-600">
                        Search videos
                      </label>
                      <div className="relative">
                        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="video-search"
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Filter by name or filename"
                          className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>
                    <div className="md:col-span-3 space-y-1.5">
                      <label htmlFor="video-format" className="text-xs font-medium text-slate-600">
                        Format
                      </label>
                      <select
                        id="video-format"
                        value={formatFilter}
                        onChange={(e) => setFormatFilter(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      >
                        {videoFormats.map((fmt) => (
                          <option key={fmt} value={fmt}>
                            {fmt === 'all' ? 'All formats' : fmt.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-3 space-y-1.5">
                      <label htmlFor="video-sort" className="text-xs font-medium text-slate-600">
                        Sort by
                      </label>
                      <select
                        id="video-sort"
                        value={sortOption}
                        onChange={(e) => setSortOption(e.target.value as SortOption)}
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      >
                        <option value="name-asc">Name A–Z</option>
                        <option value="name-desc">Name Z–A</option>
                        <option value="size-desc">Largest first</option>
                        <option value="size-asc">Smallest first</option>
                        <option value="format">Format</option>
                      </select>
                    </div>
                  </div>
                  {filteredVideos.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-3">
                      <p className="text-base font-semibold text-slate-900">No matching videos</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setVideoCategory('all');
                          setFormatFilter('all');
                        }}
                        className="px-4 py-2 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800"
                      >
                        Reset filters
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                      {filteredVideos.map((video) => (
                        <VideoCard key={video.id} video={video} onSelect={setSelectedAsset} />
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </main>
      </div>

      <InspectorDrawer
        asset={selectedAsset}
        previewText={previewText}
        onClose={() => setSelectedAsset(null)}
      />
    </div>
  );
}
