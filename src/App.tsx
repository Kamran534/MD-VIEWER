import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { ReloadPrompt } from './ReloadPrompt'
import { FileDropzone } from './components/FileDropzone'
import { LibraryPanel } from './components/LibraryPanel'
import { MarkdownViewer } from './components/MarkdownViewer'
import { TabBar } from './components/TabBar'
import { sha256 } from './lib/hash'
import { countMarks } from './lib/highlights'
import {
  addFile,
  backfillHashes,
  findFileByHash,
  getState,
  purgeFile,
  saveState,
  updateFileHtml,
  type StoredFile,
} from './lib/db'
import './App.css'

marked.setOptions({ gfm: true, breaks: false })

function countMarksInHtml(html: string): number {
  const tmp = document.createElement('div')
  tmp.innerHTML = html
  return countMarks(tmp)
}

const ACCEPT_RE = /\.(md|markdown|txt)$/i
const THEME_KEY = 'md-viewer-theme'
type Theme = 'light' | 'dark'

function readInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'light'
  const stored = window.localStorage.getItem(THEME_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function App() {
  const [files, setFiles] = useState<StoredFile[]>([])
  const [fileOrder, setFileOrder] = useState<string[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [libOpen, setLibOpen] = useState(false)
  const [theme, setTheme] = useState<Theme>(readInitialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      window.localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* ignore */
    }
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
  }, [])

  const fileInputRef = useRef<HTMLInputElement>(null)
  const libToggleRef = useRef<HTMLButtonElement>(null)
  const stateInitRef = useRef(false)

  const filesById = useMemo(() => {
    const m = new Map<string, StoredFile>()
    files.forEach((f) => m.set(f.id, f))
    return m
  }, [files])

  const orderedFiles = useMemo(
    () => fileOrder.map((id) => filesById.get(id)).filter(Boolean) as StoredFile[],
    [fileOrder, filesById],
  )

  const libraryFiles = useMemo(() => {
    const open = new Set(fileOrder)
    return files
      .filter((f) => !open.has(f.id))
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }, [files, fileOrder])

  const activeFile = activeId ? filesById.get(activeId) ?? null : null
  const activeHighlightCount = activeFile ? countMarksInHtml(activeFile.html) : 0

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const list = await backfillHashes()
      const state = await getState()
      if (cancelled) return
      setFiles(list)
      const validOrder = state.fileOrder.filter((id) => list.some((f) => f.id === id))
      const active =
        state.activeFileId && validOrder.includes(state.activeFileId)
          ? state.activeFileId
          : validOrder[0] ?? null
      setFileOrder(validOrder)
      setActiveId(active)
      setLoaded(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!loaded) return
    if (!stateInitRef.current) {
      stateInitRef.current = true
      return
    }
    void saveState({ activeFileId: activeId, fileOrder })
  }, [loaded, activeId, fileOrder])

  const handleAddFile = useCallback(async (name: string, originalMd: string) => {
    const contentHash = await sha256(originalMd)
    const existing = await findFileByHash(contentHash)
    if (existing) {
      setFiles((prev) =>
        prev.some((f) => f.id === existing.id) ? prev : [...prev, existing],
      )
      setFileOrder((prev) =>
        prev.includes(existing.id) ? prev : [...prev, existing.id],
      )
      setActiveId(existing.id)
      return
    }
    const rawHtml = marked.parse(originalMd, { async: false }) as string
    const html = DOMPurify.sanitize(rawHtml)
    const now = Date.now()
    const created = await addFile({
      name,
      originalMd,
      html,
      contentHash,
      uploadedAt: now,
      updatedAt: now,
    })
    setFiles((prev) => [...prev, created])
    setFileOrder((prev) => [...prev, created.id])
    setActiveId(created.id)
  }, [])

  const handleCloseFile = useCallback((id: string) => {
    setFileOrder((prev) => {
      const idx = prev.indexOf(id)
      const next = prev.filter((x) => x !== id)
      setActiveId((cur) =>
        cur === id ? next[idx] ?? next[idx - 1] ?? next[0] ?? null : cur,
      )
      return next
    })
  }, [])

  const handlePurgeFile = useCallback(async (id: string) => {
    await purgeFile(id)
    setFiles((prev) => prev.filter((f) => f.id !== id))
    setFileOrder((prev) => {
      const idx = prev.indexOf(id)
      const next = prev.filter((x) => x !== id)
      setActiveId((cur) =>
        cur === id ? next[idx] ?? next[idx - 1] ?? next[0] ?? null : cur,
      )
      return next
    })
  }, [])

  const handleOpenFromLibrary = useCallback((id: string) => {
    setFileOrder((prev) => (prev.includes(id) ? prev : [...prev, id]))
    setActiveId(id)
    setLibOpen(false)
  }, [])

  const handleSelectFile = useCallback((id: string) => {
    setActiveId(id)
  }, [])

  const handleHtmlChange = useCallback(
    async (html: string) => {
      if (!activeId) return
      await updateFileHtml(activeId, html)
      setFiles((prev) =>
        prev.map((f) =>
          f.id === activeId ? { ...f, html, updatedAt: Date.now() } : f,
        ),
      )
    },
    [activeId],
  )

  useEffect(() => {
    function onDragOver(e: DragEvent) {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault()
      }
    }
    function onDrop(e: DragEvent) {
      const dropped = e.dataTransfer?.files
      if (!dropped || dropped.length === 0) return
      e.preventDefault()
      const list = Array.from(dropped).filter((f) => ACCEPT_RE.test(f.name))
      void (async () => {
        for (const f of list) {
          const content = await f.text()
          await handleAddFile(f.name, content)
        }
      })()
    }
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [handleAddFile])

  useEffect(() => {
    if (!libOpen) return
    function onDown(e: MouseEvent) {
      const t = e.target as HTMLElement
      if (t.closest('.library-panel')) return
      if (libToggleRef.current?.contains(t)) return
      setLibOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [libOpen])

  const handleAddClick = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleAddInput = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const input = e.target
      const picked = input.files ? Array.from(input.files) : []
      input.value = ''
      if (picked.length === 0) return
      const list = picked.filter((f) => ACCEPT_RE.test(f.name))
      for (const f of list) {
        const content = await f.text()
        await handleAddFile(f.name, content)
      }
    },
    [handleAddFile],
  )

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-brand">
          <span className="app-logo">MD</span>
          <span>Viewer</span>
        </div>
        <div className="app-toolbar">
          {activeFile && (
            <span className="app-meta">
              {activeHighlightCount} highlight
              {activeHighlightCount === 1 ? '' : 's'}
            </span>
          )}
          <button
            type="button"
            className="app-btn theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? (
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            ref={libToggleRef}
            className={`app-btn library-toggle ${libOpen ? 'is-open' : ''}`}
            onClick={() => setLibOpen((v) => !v)}
            aria-expanded={libOpen}
            aria-haspopup="dialog"
          >
            Library
            <span className="library-badge">{libraryFiles.length}</span>
          </button>
        </div>
      </header>

      {libOpen && (
        <LibraryPanel
          files={libraryFiles}
          onOpen={handleOpenFromLibrary}
          onPurge={handlePurgeFile}
        />
      )}

      {orderedFiles.length > 0 && (
        <TabBar
          files={orderedFiles}
          activeId={activeId}
          onSelect={handleSelectFile}
          onClose={handleCloseFile}
          onAdd={handleAddClick}
        />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.markdown,.txt,text/markdown,text/plain"
        multiple
        hidden
        onChange={handleAddInput}
      />

      <main className="app-main">
        {!loaded ? null : activeFile ? (
          <MarkdownViewer
            key={activeFile.id}
            html={activeFile.html}
            onHtmlChange={handleHtmlChange}
          />
        ) : (
          <FileDropzone onFile={handleAddFile} />
        )}
      </main>

      <ReloadPrompt />
    </div>
  )
}

export default App
