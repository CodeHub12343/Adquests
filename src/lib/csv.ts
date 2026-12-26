export type Table = string[][];

/** Spreadsheets run text that starts like a formula, so those cells get a leading apostrophe. Plain negative amounts are left alone. */
const safe = (text: string) => (/^[=+@\t\r]|^-(?!\$?\d)/.test(text) ? `'${text}` : text);
const cell = (text: string) => (/[",\n\r]/.test(text) ? `"${safe(text).replace(/"/g, '""')}"` : safe(text));

/** The mark at the start tells Excel the file is UTF-8, so curly quotes and accents survive. */
export const toCsv = (table: Table) => `\uFEFF${table.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
