/**
 * Reads rows pasted from a spreadsheet (Excel, Google Sheets, LibreOffice) or typed as a list.
 *
 * Spreadsheets copy cells separated by tabs, one row per line, and wrap a cell in double quotes
 * when it holds a tab, a line break or a quote (a quote inside is doubled). Text without tabs is
 * split on ";" or "," only when every line has the same number of them, so a plain list of names
 * such as "Budi Santoso, S.Kom" stays one cell per line.
 */

type Delimiter = "\t" | ";" | "," | null;

/** Splits one line on a delimiter outside quotes (used only to choose the delimiter). */
function countFields(line: string, delimiter: string): number {
  let count = 1;
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === delimiter && !quoted) count++;
  }
  return count;
}

function chooseDelimiter(text: string): Delimiter {
  if (text.includes("\t")) return "\t";
  const lines = text.split("\n").filter((line) => line.trim());
  for (const delimiter of [";", ","] as const) {
    const counts = lines.map((line) => countFields(line, delimiter));
    if (lines.length >= 2 && counts[0] > 1 && counts.every((n) => n === counts[0])) {
      return delimiter;
    }
  }
  return null;
}

/**
 * The pasted text as rows of cells: cells trimmed, blank rows dropped, every row as wide as the
 * widest one.
 */
export function parsePastedTable(text: string): string[][] {
  const source = text.replace(/\r\n?/g, "\n");
  const delimiter = chooseDelimiter(source);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let atCellStart = true;

  const endCell = () => {
    row.push(cell.trim());
    cell = "";
    atCellStart = true;
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
      continue;
    }
    // Only a quote that opens a cell starts a quoted cell; a quote inside text is kept as is.
    if (ch === '"' && atCellStart && delimiter) {
      quoted = true;
      atCellStart = false;
    } else if (delimiter && ch === delimiter) {
      endCell();
    } else if (ch === "\n") {
      endRow();
    } else {
      cell += ch;
      if (ch !== " ") atCellStart = false;
    }
  }
  endRow();

  const width = Math.max(0, ...rows.map((r) => r.length));
  return rows.map((r) => [...r, ...Array<string>(width - r.length).fill("")]);
}
