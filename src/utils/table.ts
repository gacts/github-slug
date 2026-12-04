import Table from 'cli-table3'
import { stripVTControlCharacters } from 'node:util'

/**
 * Compute per-column widths (including cell padding) so the table fits within `maxWidth`.
 */
const fitColWidths = (head: Array<string>, rows: Array<Array<string>>, maxWidth: number): Array<number> => {
  const minWidth = 10 // 8 chars of content + 2 chars of padding
  const widths = head.map(() => 0)

  for (const row of [head, ...rows]) {
    row.forEach((cell, i) => {
      if (i < widths.length) {
        widths[i] = Math.max(
          widths[i],
          ...stripVTControlCharacters(cell)
            .split('\n')
            .map((l) => l.length + 2)
        )
      }
    })
  }

  // rendered line width = sum(colWidths) + (cols + 1) border characters
  let excess = widths.reduce((sum, w) => sum + w, 0) + widths.length + 1 - maxWidth

  // shrink the widest column(s) first so narrow columns stay unbroken
  while (excess > 0) {
    const max = Math.max(...widths)
    if (max <= minWidth) {
      break
    }

    widths[widths.indexOf(max)]--
    excess--
  }

  return widths
}

/**
 * Render a CLI table with automatic column-width clamping and wrapping inside `maxWidth`.
 */
export const renderTable = ({
  head,
  rows,
  maxWidth = process.stdout.columns || 120,
}: {
  head: Array<string>
  rows: Array<Array<string>>
  maxWidth?: number
}): string => {
  const table = new Table({
    head,
    colWidths: fitColWidths(head, rows, maxWidth),
    wordWrap: true,
    wrapOnWordBoundary: false,
    style: { head: ['green'] },
  })

  table.push(...rows)

  return table.toString()
}
