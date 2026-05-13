# MD Viewer

A fast, offline-capable Markdown viewer with persistent text highlights. Open one or many `.md` files, highlight sections, close them — everything stays exactly as you left it the next time you visit. Installable as a Progressive Web App.

## Highlights

- **Multi-file tabs** — open many Markdown files at once; each tab keeps its own highlights.
- **Persistent text highlights** — drag-select any text, click **Highlight**, and the mark is saved into the stored content. Click an existing highlight to remove it.
- **Survives close + re-upload** — files are matched by SHA-256 content hash, so re-uploading the same file (even renamed) restores its highlights. Closed files live in a **Library** you can reopen or permanently delete.
- **Local-only storage** — everything lives in your browser via IndexedDB. Nothing is uploaded anywhere.
- **Installable PWA** — works offline after first load, auto-updates via service worker, prompts for reload on new versions.
- **Light + dark theme** — manual toggle (sun/moon) with system-preference fallback, no flash on load.
- **Themed scrollbars** — consistent look across the whole app, both themes.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | React 19 + TypeScript |
| Build | Vite 8 |
| PWA | `vite-plugin-pwa` (Workbox) with `autoUpdate` strategy |
| Markdown | `marked` (GFM) → sanitized with `DOMPurify` |
| Storage | IndexedDB via `idb` |
| Hosting | AWS Amplify Hosting (committed `amplify.yml`) |

## Getting started

### Prerequisites

- **Node.js 20+** (a `.nvmrc` is included)
- npm 10+

### Local development

```bash
npm install
npm run dev
```

The dev server runs at `http://localhost:5173`. The service worker is enabled in dev (`devOptions.enabled = true`) so install/offline flows can be tested without a production build.

### Production build

```bash
npm run build
npm run preview
```

`npm run build` runs `tsc -b` for type-checking, then `vite build`. Output goes to `dist/`. `vite-plugin-pwa` writes `dist/sw.js` + `dist/manifest.webmanifest` automatically and precaches all hashed assets.

### Available scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start Vite dev server with HMR + dev SW |
| `npm run build` | Type-check and build production bundle |
| `npm run preview` | Serve the built bundle locally |
| `npm run lint` | Run ESLint |

## Project structure

```
MD-VIEWER/
├── amplify.yml                 # AWS Amplify build spec + cache headers
├── .nvmrc                      # Node 20 pin
├── index.html                  # PWA meta tags, theme bootstrap script
├── public/
│   ├── favicon.svg             # "MD" mark, dark navy
│   ├── favicon.ico             # legacy fallback
│   ├── pwa-192x192.png         # PWA icon
│   ├── pwa-512x512.png         # PWA icon
│   ├── apple-touch-icon.png    # iOS home-screen icon
│   └── robots.txt
├── src/
│   ├── main.tsx                # React entry
│   ├── App.tsx                 # Top-level state, tabs, theme toggle, drag/drop
│   ├── App.css                 # Layout, tabs, library panel, dialog
│   ├── index.css               # CSS variables (light/dark), scrollbar theme
│   ├── ReloadPrompt.tsx        # Toast for "new version available"
│   ├── components/
│   │   ├── FileDropzone.tsx    # Empty-state upload UI
│   │   ├── MarkdownViewer.tsx  # Render HTML, manage selection popover
│   │   ├── TabBar.tsx          # Tab list + close + "open another"
│   │   ├── LibraryPanel.tsx    # Closed-files dropdown
│   │   └── ConfirmDialog.tsx   # Custom in-app modal
│   └── lib/
│       ├── db.ts               # IndexedDB schema + queries
│       ├── highlights.ts       # DOM range wrapping + mark removal
│       └── hash.ts             # SHA-256 content hashing
└── vite.config.ts              # Vite + PWA plugin config
```

## How it works

### Persistence model

Markdown source is parsed once per upload (`marked` → `DOMPurify`) and the **rendered HTML** is what gets stored. Highlights are not kept in a side table — they're `<mark data-hid="…">` elements embedded directly in that stored HTML. Closing a tab keeps the file record. Re-opening just sets `innerHTML` from the saved string. No replay logic.

### Highlight pipeline

1. User drags a selection in the viewer
2. Floating popover appears anchored to `range.getBoundingClientRect()`
3. Click **Highlight** → `wrapSelectionInDOM` walks text nodes intersecting the range, wraps each slice with a `<mark>` (skips ranges already inside a mark)
4. Container `innerHTML` is serialized and saved to IndexedDB
5. Click an existing `<mark>` → popover with **Remove** → unwrap, re-save

### Content-hash matching

On every upload, the raw markdown is hashed with **SHA-256** (Web Crypto). The DB has a `by-hash` index on the `files` store. If the hash matches an existing record, that record is activated — same highlights, same name kept from the original record. This is why renaming the .md on disk and re-uploading still restores highlights.

### Schema (`md-viewer` IndexedDB, v4)

```ts
files store
  keyPath: 'id'                // uuid
  index 'by-hash' on contentHash
  value: {
    id, name, originalMd, html,
    contentHash, uploadedAt, updatedAt
  }

state store
  key: 'state'
  value: { activeFileId, fileOrder }
```

## Deployment (AWS Amplify)

The `amplify.yml` at the repo root configures the build and adds cache + security headers. Hosting is auto-deployed from `main`.

### One-time Console setup

1. Push the repo to GitHub (`origin/main`).
2. Open the [AWS Amplify Console](https://console.aws.amazon.com/amplify).
3. **New app** → **Host web app** → connect GitHub → pick this repo + `main` branch.
4. Amplify auto-detects `amplify.yml`. Click **Save and deploy**.
5. After the first build, you'll get a URL like `https://main.<id>.amplifyapp.com`.

### CI/CD behavior

- **Push to `main`** → Amplify webhook → build → deploy. ~1–3 minutes end-to-end.
- Every commit produces a new production deployment. The Console keeps full deploy history with one-click revert.
- Email notifications on build failure by default.

### Recommended extras

- **PR previews** — App settings → Previews → Enable. Each PR gets a unique URL.
- **Custom domain** — App settings → Domain management → add domain. Amplify provisions an ACM certificate automatically.
- **SPA rewrite** (only if you add a client-side router later):
  ```
  Source:  </^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|webmanifest)$)([^.]+$)/>
  Target:  /index.html
  Type:    200 (Rewrite)
  ```

### Cache strategy (set in `amplify.yml`)

| Pattern | Cache-Control |
|---|---|
| `/sw.js`, `/workbox-*.js`, `/registerSW.js` | `max-age=0, must-revalidate` |
| `/manifest.webmanifest` | `max-age=0, must-revalidate` + correct content-type |
| `**/*.html` | `max-age=0, must-revalidate` |
| `/assets/**` | `max-age=31536000, immutable` (hashed filenames) |

This ensures users always get the latest service worker + manifest, while versioned assets are cached aggressively for performance.

## PWA notes

- **Auto-update**: when a new build is deployed, the SW detects the update on the next visit. The `ReloadPrompt` toast surfaces a **Reload** button.
- **Offline**: precached entries include all hashed JS/CSS, the manifest, icons, and the index document. Runtime caching covers HTML (NetworkFirst), JS/CSS (StaleWhileRevalidate), images (CacheFirst), and Google Fonts.
- **Install**: any Chromium-based browser or Safari can install the app from the URL bar / share menu after the SW registers.

## Privacy

- All file content and highlights are stored **only in your browser's IndexedDB**.
- Nothing is sent to a server. There is no analytics, no telemetry, no account.
- Clearing site data in your browser will wipe everything.

## License

MIT.
