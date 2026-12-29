![MD Viewer: read Markdown files and keep your highlights](docs/images/banner.png)

# MD Viewer

A Markdown reader that remembers what you highlighted. Open several `.md` files in tabs, mark the parts that matter, and
find them again the next time, even if the file was closed or renamed. Everything stays in your browser.

## Screens

| Light | Dark |
| --- | --- |
| <img src="docs/images/light.png" width="420" alt="A Markdown file with highlighted text in the light theme"> | <img src="docs/images/dark.png" width="420" alt="The same file in the dark theme"> |

## Features

- **Tabs:** open many files at once, each with its own highlights.
- **Highlights that last:** select text and click **Highlight**. Click a highlight to remove it.
- **Library:** closed files wait here until you reopen or delete them.
- **Knows the file by its content:** upload a renamed copy and the highlights come back.
- **Installs like an app** and works offline after the first visit.
- **Private:** no server, no account and no tracking. Clearing the site's data in your browser deletes everything.
- Light and dark themes.

## Run it

You need Node.js 20 or newer.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type check, then a production build in dist/
npm run preview  # serve the build
npm run lint
```

## Built with

| Part | Choice |
| --- | --- |
| App | React 19, TypeScript, Vite |
| Markdown | marked, cleaned with DOMPurify |
| Storage | IndexedDB through idb |
| Offline | vite-plugin-pwa (Workbox) |

## Folders

```
src/
  App.tsx        open files, tabs and theme
  components/    file drop area, tabs, viewer, library, dialog
  lib/           storage, highlights and the file fingerprint
```

## Documentation

| Page | What it covers |
| --- | --- |
| [How it works](docs/how-it-works.md) | How files and highlights are stored, offline updates |
| [Deployment](docs/deployment.md) | AWS Amplify setup and caching |
