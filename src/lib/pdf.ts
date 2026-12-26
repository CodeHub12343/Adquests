import type { Table } from './csv';

/** Letters outside plain English that the PDF's built-in font can draw, by their code in it. */
const special: Record<string, number> = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '–': 0x96, '—': 0x97, '−': 0x2d };

const encode = (text: string) =>
  [...text]
    .map((letter) => {
      const code = special[letter] ?? letter.codePointAt(0)!;
      if (code > 255 || (code > 126 && code < 160 && !(letter in special))) return '?';
      const char = String.fromCharCode(code);
      return '()\\'.includes(char) ? `\\${char}` : code > 126 ? `\\${code.toString(8).padStart(3, '0')}` : char;
    })
    .join('');

type Options = { title: string; notes: string[]; table: Table; /** Where each column starts, in points across a page 612 wide. */ columns: number[] };

const top = 730;
const bottom = 60;
const step = 20;

/** A small, plain PDF: a title, a few lines, then a table. The last column lines up on the right. */
export function toPdf({ title, notes, table, columns }: Options): string {
  const pages: string[] = [];
  let page = '';
  let y = top;
  const write = (text: string, x: number, size = 11, bold = false) => {
    page += `BT /${bold ? 'B' : 'R'} ${size} Tf ${x} ${y} Td (${encode(text)}) Tj ET\n`;
  };
  const down = (by: number) => {
    y -= by;
    if (y > bottom) return;
    pages.push(page);
    page = '';
    y = top;
  };
  write(title, 56, 22, true);
  down(30);
  for (const n of notes) {
    write(n, 56);
    down(17);
  }
  down(14);
  table.forEach((row, i) => {
    row.forEach((text, c) => {
      const from = columns[c] ?? 56;
      const room = Math.floor(((columns[c + 1] ?? 556) - from) / 5.6);
      write(text.length > room ? `${text.slice(0, room - 1)}…` : text, from, 11, i === 0);
    });
    down(step);
  });
  pages.push(page);

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    ...pages.flatMap((content, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}endstream`,
    ]),
  ];
  let file = '%PDF-1.4\n';
  const starts = objects.map((body, i) => {
    const at = file.length;
    file += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const table2 = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${starts.map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('')}`;
  return `${file}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table2}\n%%EOF\n`;
}
