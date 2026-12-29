# How it works

## Persistence model

Markdown source is parsed once per upload (`marked` → `DOMPurify`) and the **rendered HTML** is what gets stored. Highlights are not kept in a side table — they're `<mark data-hid="…">` elements embedded directly in that stored HTML. Closing a tab keeps the file record. Re-opening just sets `innerHTML` from the saved string. No replay logic.

## Highlight pipeline

1. User drags a selection in the viewer
2. Floating popover appears anchored to `range.getBoundingClientRect()`
3. Click **Highlight** → `wrapSelectionInDOM` walks text nodes intersecting the range, wraps each slice with a `<mark>` (skips ranges already inside a mark)
4. Container `innerHTML` is serialized and saved to IndexedDB
5. Click an existing `<mark>` → popover with **Remove** → unwrap, re-save

## Content-hash matching

On every upload, the raw markdown is hashed with **SHA-256** (Web Crypto). The DB has a `by-hash` index on the `files` store. If the hash matches an existing record, that record is activated — same highlights, same name kept from the original record. This is why renaming the .md on disk and re-uploading still restores highlights.

## Schema (`md-viewer` IndexedDB, v4)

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

## Offline and updates

- **Auto-update**: when a new build is deployed, the SW detects the update on the next visit. The `ReloadPrompt` toast surfaces a **Reload** button.
- **Offline**: precached entries include all hashed JS/CSS, the manifest, icons, and the index document. Runtime caching covers HTML (NetworkFirst), JS/CSS (StaleWhileRevalidate), images (CacheFirst), and Google Fonts.
- **Install**: any Chromium-based browser or Safari can install the app from the URL bar / share menu after the SW registers.
