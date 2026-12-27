/** Returns the column with the most text, which is where the comments are. */
export function fromCsv(src: string): string[] {
  const rows: string[][] = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === ',') { rows.at(-1)!.push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1)!.push(cell); rows.push([]); cell = ''; }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1)!.push(cell);
  const width = Math.max(...rows.map(r => r.length));
  const length = (k: number) => rows.reduce((a, r) => a + (r[k]?.length ?? 0), 0);
  const col = [...Array(width).keys()].sort((a, b) => length(b) - length(a))[0];
  const out = rows.map(r => (r[col] ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  return width > 1 ? out.slice(1) : out; // several columns means there is a header row
}
