import type { StoredFile } from '../lib/db'

type Props = {
  files: StoredFile[]
  activeId: string | null
  onSelect: (id: string) => void
  onClose: (id: string) => void
  onAdd: () => void
}

export function TabBar({ files, activeId, onSelect, onClose, onAdd }: Props) {
  return (
    <div className="tabbar" role="tablist">
      <div className="tabbar-scroll">
        {files.map((f) => {
          const isActive = activeId === f.id
          return (
            <div
              key={f.id}
              role="tab"
              tabIndex={0}
              aria-selected={isActive}
              className={`tab ${isActive ? 'is-active' : ''}`}
              title={f.name}
              onMouseDown={(e) => {
                if (e.button === 1) {
                  e.preventDefault()
                  onClose(f.id)
                }
              }}
              onClick={() => onSelect(f.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(f.id)
                }
              }}
            >
              <span className="tab-dot" aria-hidden="true" />
              <span className="tab-name">{f.name}</span>
              <button
                type="button"
                className="tab-close"
                aria-label={`Close ${f.name}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onClose(f.id)
                }}
              >
                ×
              </button>
            </div>
          )
        })}
      </div>
      <button
        type="button"
        className="tab-add"
        aria-label="Open another file"
        title="Open another file"
        onClick={onAdd}
      >
        +
      </button>
    </div>
  )
}
