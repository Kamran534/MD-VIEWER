import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { countMarks, removeMarkInDOM, wrapSelectionInDOM } from '../lib/highlights'

type Props = {
  html: string
  onHtmlChange: (html: string, count: number) => void
}

type PopoverState =
  | { kind: 'select'; x: number; y: number }
  | { kind: 'mark'; x: number; y: number; id: string }
  | null

const HIGHLIGHT_COLOR = 'rgba(250, 204, 21, 0.45)'

export function MarkdownViewer({ html, onHtmlChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const pendingRangeRef = useRef<Range | null>(null)
  const lastInjectedHtmlRef = useRef<string>('')
  const [popover, setPopover] = useState<PopoverState>(null)

  useLayoutEffect(() => {
    const root = containerRef.current
    if (!root) return
    if (lastInjectedHtmlRef.current === html) return
    root.innerHTML = html
    lastInjectedHtmlRef.current = html
  }, [html])

  useEffect(() => {
    function handleMouseUp() {
      const root = containerRef.current
      const sel = window.getSelection()
      if (!root || !sel || sel.isCollapsed || sel.rangeCount === 0) {
        pendingRangeRef.current = null
        setPopover((p) => (p?.kind === 'select' ? null : p))
        return
      }
      const range = sel.getRangeAt(0)
      if (!root.contains(range.commonAncestorContainer)) return
      const text = range.toString()
      if (!text.trim()) {
        pendingRangeRef.current = null
        setPopover((p) => (p?.kind === 'select' ? null : p))
        return
      }
      pendingRangeRef.current = range.cloneRange()
      const rect = range.getBoundingClientRect()
      setPopover({
        kind: 'select',
        x: rect.left + rect.width / 2 + window.scrollX,
        y: rect.top + window.scrollY - 8,
      })
    }

    function handleMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (target.closest('.md-popover')) return
      if (target.tagName === 'MARK' && target.dataset.hid) {
        const rect = target.getBoundingClientRect()
        setPopover({
          kind: 'mark',
          x: rect.left + rect.width / 2 + window.scrollX,
          y: rect.top + window.scrollY - 8,
          id: target.dataset.hid,
        })
        return
      }
      if (!containerRef.current?.contains(target)) {
        setPopover(null)
      }
    }

    document.addEventListener('mouseup', handleMouseUp)
    document.addEventListener('mousedown', handleMouseDown)
    return () => {
      document.removeEventListener('mouseup', handleMouseUp)
      document.removeEventListener('mousedown', handleMouseDown)
    }
  }, [])

  function emitHtml() {
    const root = containerRef.current
    if (!root) return
    const newHtml = root.innerHTML
    lastInjectedHtmlRef.current = newHtml
    onHtmlChange(newHtml, countMarks(root))
  }

  function commitHighlight() {
    const root = containerRef.current
    const range = pendingRangeRef.current
    if (!root || !range) return
    const ok = wrapSelectionInDOM(root, range, HIGHLIGHT_COLOR)
    pendingRangeRef.current = null
    window.getSelection()?.removeAllRanges()
    setPopover(null)
    if (ok) emitHtml()
  }

  function commitRemove() {
    const root = containerRef.current
    if (!root || popover?.kind !== 'mark') return
    const ok = removeMarkInDOM(root, popover.id)
    setPopover(null)
    if (ok) emitHtml()
  }

  return (
    <>
      <div ref={containerRef} className="md-content" />
      {popover && (
        <div
          className="md-popover"
          style={{ left: popover.x, top: popover.y }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {popover.kind === 'select' ? (
            <button type="button" onClick={commitHighlight}>
              <span className="md-popover-swatch" style={{ background: HIGHLIGHT_COLOR }} />
              Highlight
            </button>
          ) : (
            <button type="button" onClick={commitRemove}>
              Remove
            </button>
          )}
        </div>
      )}
    </>
  )
}
