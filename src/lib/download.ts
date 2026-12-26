/** Saves text as a file on the person's device. */
export function download(name: string, type: string, content: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  // Some browsers start reading a moment after the click.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** "Light as air" becomes light-as-air. */
export const fileName = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'file';
