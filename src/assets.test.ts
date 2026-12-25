import test from 'node:test';
import assert from 'node:assert/strict';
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
  getUniqueFormats,
  type FontAsset,
  type ImageAsset,
  type VideoAsset,
} from './assets';

const sampleFonts: FontAsset[] = [
  {
    id: 'font-1',
    kind: 'font',
    name: 'Poppins Bold',
    filename: 'Poppins-Bold.ttf',
    category: 'display-and-ui',
    format: 'ttf',
    weight: 700,
    isSymbolSubset: false,
    path: '/assets/fonts/display-and-ui/Poppins-Bold.ttf',
    repoPath: 'public/assets/fonts/display-and-ui/Poppins-Bold.ttf',
    sizeBytes: 155996,
  },
  {
    id: 'font-2',
    kind: 'font',
    name: 'Anton 400',
    filename: 'Anton-400.woff2',
    category: 'display-and-ui',
    format: 'woff2',
    weight: 400,
    isSymbolSubset: false,
    path: '/assets/fonts/display-and-ui/Anton-400.woff2',
    repoPath: 'public/assets/fonts/display-and-ui/Anton-400.woff2',
    sizeBytes: 8680,
  },
];

const sampleImages: ImageAsset[] = [
  {
    id: 'image-1',
    kind: 'image',
    name: 'Drake',
    filename: 'drake.jpg',
    category: 'frames-and-overlays',
    format: 'jpg',
    width: 1200,
    height: 1200,
    path: '/assets/images/frames-and-overlays/drake.jpg',
    repoPath: 'public/assets/images/frames-and-overlays/drake.jpg',
    sizeBytes: 100073,
  },
  {
    id: 'image-2',
    kind: 'image',
    name: 'Placeholder',
    filename: 'placeholder.svg',
    category: 'custom-banners',
    format: 'svg',
    width: null,
    height: null,
    path: '/assets/images/custom-banners/placeholder.svg',
    repoPath: 'public/assets/images/custom-banners/placeholder.svg',
    sizeBytes: 3549,
  },
];

const sampleVideos: VideoAsset[] = [
  {
    id: 'video-1',
    kind: 'video',
    name: 'Intro Clip',
    filename: 'intro_clip.mp4',
    category: 'intros',
    format: 'mp4',
    path: '/assets/videos/intros/intro_clip.mp4',
    repoPath: 'public/assets/videos/intros/intro_clip.mp4',
    sizeBytes: 2500000,
  },
];

test('formatBytes formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(155996), '152 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.00 MB');
});

test('formatCategoryLabel formats known and custom folder names', () => {
  assert.equal(formatCategoryLabel('display-and-ui'), 'Display & UI');
  assert.equal(formatCategoryLabel('custom-banners'), 'Custom Banners');
  assert.equal(formatCategoryLabel('cool_intros'), 'Cool Intros');
});

test('filterAndSortAssets filters by query and format', () => {
  const byQuery = filterAndSortAssets(sampleFonts, { query: 'poppins' });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].filename, 'Poppins-Bold.ttf');

  const byFormat = filterAndSortAssets(sampleFonts, { format: 'woff2', sort: 'size-desc' });
  assert.equal(byFormat.length, 1);
  assert.equal(byFormat[0].filename, 'Anton-400.woff2');
});

test('snippet builders produce valid CSS and HTML for fonts, images, and videos', () => {
  assert.match(buildFontFaceSnippet(sampleFonts[0]), /format\("truetype"\)/);
  assert.equal(
    buildImageSnippet(sampleImages[0]),
    '<img src="/assets/images/frames-and-overlays/drake.jpg" alt="Drake" width="1200" height="1200" />',
  );
  assert.equal(formatDimensions(sampleImages[1]), 'Unknown size');
  assert.match(buildVideoSnippet(sampleVideos[0]), /type="video\/mp4"/);
});

test('dynamic category entries, unique formats, and breakdown work cleanly', () => {
  assert.equal(getCategoryEntries(sampleImages)[0].label, 'Custom Banners');
  assert.deepEqual(getUniqueFormats(sampleFonts), ['all', 'ttf', 'woff2']);
  assert.ok(getFormatBreakdown([...sampleFonts, ...sampleImages, ...sampleVideos]).some((f) => f.format === 'MP4'));
});
