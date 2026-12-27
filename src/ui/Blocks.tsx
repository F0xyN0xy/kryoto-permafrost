import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/**
 * The freeze itself: one square is one block of the repack. A block that is
 * done keeps as many white cells as the compressor kept of the data so far (the
 * average, since the blocks are not reported one by one); what it got rid of
 * stays as a trace. Blocks still to come are all trace.
 *
 * How many blocks there are is known once the folder has been read. Until then
 * the area is one even field of cells, and the page says why.
 */

/** Cells to a side of a block by the cells' pitch: a small block has few, so each cell stays a clear square. */
const SHAPES: [side: number, pitch: number][] = [
  [7, 8], [7, 7], [7, 6], [7, 5], [5, 6], [5, 5], [5, 4], [4, 4], [3, 4], [3, 3], [1, 6], [1, 4], [1, 3], [1, 2], [1, 1],
]

/** The biggest blocks that fit `n` of them in the box, in as many columns as it is wide. */
function layout(n: number, width: number, height: number) {
  for (const [side, pitch] of SHAPES) {
    const step = side * pitch + (side > 1 ? pitch : 0)
    const cols = Math.min(n, Math.max(1, Math.floor(width / step)))
    if (Math.ceil(n / cols) * step <= height) return { side, pitch, step, cols }
  }
  return { side: 1, pitch: 1, step: 1, cols: Math.max(1, width) }
}

function useBox() {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const watch = new ResizeObserver(([entry]) => setBox({ width: Math.floor(entry!.contentRect.width), height: Math.floor(entry!.contentRect.height) }))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return [ref, box] as const
}

export function Blocks({ done, total, kept, className }: { done: number; total: number; kept: number; className?: string }) {
  const [ref, box] = useBox()
  // The blocks that came in since the last look stand whole for a moment, then give up what was squeezed out.
  const before = useRef(done)
  const from = before.current
  useEffect(() => {
    before.current = done
  }, [done])

  let trace = ''
  let ink = ''
  let fresh = ''
  let width = 0
  let height = 0
  if (box && box.width > 0 && box.height > 0) {
    if (total === 0) {
      width = Math.floor(box.width / 8) * 8
      height = Math.floor(box.height / 8) * 8
      for (let y = 0; y < height; y += 8) for (let x = 0; x < width; x += 8) trace += `M${x} ${y}h7v7h-7z`
    } else {
      const { side, pitch, step, cols } = layout(total, box.width, box.height)
      const cell = pitch > 2 ? pitch - 1 : pitch
      const white = Math.min(side * side, Math.max(1, Math.round(kept * side * side)))
      width = cols * step
      height = Math.ceil(total / cols) * step
      for (let b = 0; b < total; b++) {
        const left = (b % cols) * step
        const top = Math.floor(b / cols) * step
        for (let i = 0; i < side * side; i++) {
          // Filled from the bottom row up, as something settles in a box.
          const d = `M${left + (i % side) * pitch} ${top + (side - 1 - Math.floor(i / side)) * pitch}h${cell}v${cell}h-${cell}z`
          if (b < done && i < white) ink += d
          else {
            trace += d
            if (b < done && b >= from) fresh += d
          }
        }
      }
    }
  }
  return (
    <div ref={ref} className={className} role="img" aria-label={total > 0 ? `${done} of ${total} blocks compressed` : 'The blocks are not planned yet'}>
      {width ? (
        <svg width={width} height={height} shapeRendering="crispEdges" aria-hidden="true" className="block text-foreground" fill="currentColor">
          <path d={trace} className="pf-trace" />
          <path d={ink} />
          {fresh ? <path key={done} d={fresh} className="pf-squeezed" /> : null}
        </svg>
      ) : null}
    </div>
  )
}
