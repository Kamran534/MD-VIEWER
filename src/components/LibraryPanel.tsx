import { useState } from 'react'
import type { StoredFile } from '../lib/db'
import { ConfirmDialog } from './ConfirmDialog'

type Props = {
  files: StoredFile[]
  onOpen: (id: string) => void
  onPurge: (id: string) => void
}

function formatWhen(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function LibraryPanel({ files, onOpen, onPurge }: Props) {
  const [pendingPurge, setPendingPurge] = useState<StoredFile | null>(null)

  return (
    <>
      <div className="library-panel" role="dialog" aria-label="File library">
        <div className="library-header">
          <span className="library-title">Library</span>
          <span className="library-count">
            {files.length} file{files.length === 1 ? '' : 's'}
          </span>
        </div>
        {files.length === 0 ? (
          <p className="library-empty">
            Closed files appear here so you can reopen them with their highlights intact.
          </p>
        ) : (
          <ul className="library-list">
            {files.map((f) => (
              <li key={f.id} className="library-item">
                <button
                  type="button"
                  className="library-open"
                  onClick={() => onOpen(f.id)}
                  title={`Open ${f.name}`}
                >
                  <span className="library-name">{f.name}</span>
                  <span className="library-meta">Updated {formatWhen(f.updatedAt)}</span>
                </button>
                <button
                  type="button"
                  className="library-purge"
                  aria-label={`Delete ${f.name} permanently`}
                  title="Delete permanently"
                  onClick={() => setPendingPurge(f)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="14"
                    height="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {pendingPurge && (
        <ConfirmDialog
          title="Delete file?"
          message={`“${pendingPurge.name}” will be permanently removed from your library along with all of its highlights. This cannot be undone.`}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          destructive
          onConfirm={() => {
            const id = pendingPurge.id
            setPendingPurge(null)
            onPurge(id)
          }}
          onCancel={() => setPendingPurge(null)}
        />
      )}
    </>
  )
}
