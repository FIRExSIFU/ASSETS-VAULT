# Media Library

Organized collection of **fonts**, **images**, and **videos**.

## Adding New Assets

Drop files anywhere inside:

- `public/assets/fonts/` (`.woff2`, `.ttf`, `.otf`, `.woff`)
- `public/assets/images/` (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`)
- `public/assets/videos/` (`.mp4`, `.webm`, `.mov`)

Any subfolder you create automatically becomes a category. Running `npm run dev` or `npm run build` (including on Vercel) scans the folders and updates the site automatically.

## Deploy

Push to GitHub and import into **Vercel** — it builds directly as a static Vite site (`dist/`).

```bash
npm install
npm run dev
```
