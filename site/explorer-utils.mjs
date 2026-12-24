// CSV rules for every download.
export function csvCell(value) {
  let text = String(value ?? '');
  // Spreadsheet applications may execute formula-looking cells.
  const trimmed = text.trimStart();
  if (/^[\t\r\n]/.test(text) || /^[=+@]/.test(trimmed) || (/^-/.test(trimmed) && !/^-\d+(\.\d+)?$/.test(trimmed))) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function toCsv(rows) {
  return '\ufeff' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
