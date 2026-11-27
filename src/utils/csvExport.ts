export interface CsvColumn<T> {
  header: string;
  value: (row: T) => unknown;
}

function formatCsvValue(raw: unknown): string {
  if (raw === null || raw === undefined) {
    return '';
  }

  let text: string;
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'toDate' in raw &&
    typeof (raw as { toDate: () => Date }).toDate === 'function'
  ) {
    text = (raw as { toDate: () => Date }).toDate().toISOString();
  } else if (raw instanceof Date) {
    text = raw.toISOString();
  } else {
    text = String(raw);
  }

  // Mitigate spreadsheet formula injection (CSV injection)
  const neutralized = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildCsvContent<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const headerLine = columns.map((col) => formatCsvValue(col.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((col) => formatCsvValue(col.value(row))).join(',')
  );
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

export function downloadCsv<T>(
  filename: string,
  rows: T[],
  columns: CsvColumn<T>[]
): void {
  const csv = buildCsvContent(rows, columns);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}
