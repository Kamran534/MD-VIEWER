export function getCharOffset(root: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange()
  range.setStart(root, 0)
  range.setEnd(node, offset)
  return range.toString().length
}

function collectTextNodes(root: HTMLElement): Text[] {
  const out: Text[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let n = walker.nextNode()
  while (n) {
    out.push(n as Text)
    n = walker.nextNode()
  }
  return out
}

export function wrapSelectionInDOM(root: HTMLElement, range: Range, color: string): boolean {
  if (range.collapsed) return false
  if (!root.contains(range.commonAncestorContainer)) return false

  const startRaw = getCharOffset(root, range.startContainer, range.startOffset)
  const endRaw = getCharOffset(root, range.endContainer, range.endOffset)
  const start = Math.min(startRaw, endRaw)
  const end = Math.max(startRaw, endRaw)
  if (end <= start) return false

  const id = crypto.randomUUID()
  const nodes = collectTextNodes(root)
  let pos = 0
  let didWrap = false
  for (const tn of nodes) {
    if (!tn.parentNode) {
      pos += tn.data.length
      continue
    }
    const len = tn.data.length
    const nodeStart = pos
    const nodeEnd = pos + len
    pos = nodeEnd

    if (nodeEnd <= start) continue
    if (nodeStart >= end) break
    if (tn.parentElement?.tagName === 'MARK') continue

    const sliceStart = Math.max(0, start - nodeStart)
    const sliceEnd = Math.min(len, end - nodeStart)
    if (sliceEnd <= sliceStart) continue

    const before = tn.data.slice(0, sliceStart)
    const middle = tn.data.slice(sliceStart, sliceEnd)
    const after = tn.data.slice(sliceEnd)

    const mark = document.createElement('mark')
    mark.dataset.hid = id
    mark.style.backgroundColor = color
    mark.textContent = middle

    const frag = document.createDocumentFragment()
    if (before) frag.appendChild(document.createTextNode(before))
    frag.appendChild(mark)
    if (after) frag.appendChild(document.createTextNode(after))

    tn.parentNode.replaceChild(frag, tn)
    didWrap = true
  }
  return didWrap
}

export function removeMarkInDOM(root: HTMLElement, id: string): boolean {
  const marks = root.querySelectorAll(`mark[data-hid="${CSS.escape(id)}"]`)
  if (marks.length === 0) return false
  marks.forEach((m) => {
    const parent = m.parentNode
    if (!parent) return
    while (m.firstChild) parent.insertBefore(m.firstChild, m)
    parent.removeChild(m)
    parent.normalize()
  })
  return true
}

export function countMarks(root: HTMLElement): number {
  return root.querySelectorAll('mark[data-hid]').length
}
