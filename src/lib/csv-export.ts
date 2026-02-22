import Papa from 'papaparse';

export function downloadCSV(
  data: Record<string, any>[],
  filename: string,
  excludeFields: string[] = ['image_url']
) {
  if (data.length === 0) return;
  const filtered = data.map(row => {
    const clean = { ...row };
    excludeFields.forEach(f => delete clean[f]);
    return clean;
  });
  const csv = Papa.unparse(filtered);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
