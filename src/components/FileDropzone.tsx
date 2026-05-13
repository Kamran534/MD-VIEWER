import { useCallback, useRef, useState } from 'react'

type Props = {
  onFile: (name: string, content: string) => void
}

export function FileDropzone({ onFile }: Props) {
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const accept = useCallback(
    async (file: File) => {
      setError(null)
      if (!/\.(md|markdown|txt)$/i.test(file.name)) {
        setError('Please upload a .md, .markdown, or .txt file.')
        return
      }
      const content = await file.text()
      onFile(file.name, content)
    },
    [onFile],
  )

  return (
    <div
      className={`dropzone ${dragOver ? 'is-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        const f = e.dataTransfer.files?.[0]
        if (f) void accept(f)
      }}
      onClick={() => inputRef.current?.click()}
    >
      <div className="dropzone-inner">
        <div className="dropzone-icon" aria-hidden="true">
          {/* simple upload glyph */}
          <svg viewBox="0 0 24 24" width="42" height="42" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M12 15V4M12 4l-4 4M12 4l4 4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <p className="dropzone-title">Drop a Markdown file here</p>
        <p className="dropzone-sub">or click to choose · .md, .markdown, .txt</p>
        {error && <p className="dropzone-error">{error}</p>}
        <input
          ref={inputRef}
          type="file"
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void accept(f)
            e.currentTarget.value = ''
          }}
        />
      </div>
    </div>
  )
}
