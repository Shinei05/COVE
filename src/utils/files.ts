export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** i;
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function extensionOf(fileName: string): string {
  const parts = fileName.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : 'file';
}

export interface FileKind {
  label: string;
  /** Solid hex so the badge reads consistently across all six themes. */
  color: string;
}

const KINDS: Record<string, FileKind> = {
  pdf: { label: 'PDF', color: '#c0392f' },
  doc: { label: 'DOC', color: '#2563c9' },
  docx: { label: 'DOCX', color: '#2563c9' },
  xls: { label: 'XLS', color: '#1c7a52' },
  xlsx: { label: 'XLSX', color: '#1c7a52' },
  csv: { label: 'CSV', color: '#1c7a52' },
  ppt: { label: 'PPT', color: '#c2601f' },
  pptx: { label: 'PPTX', color: '#c2601f' },
  txt: { label: 'TXT', color: '#5a6675' },
  md: { label: 'MD', color: '#5a6675' },
  zip: { label: 'ZIP', color: '#7a5cc4' },
  png: { label: 'PNG', color: '#0f8f9e' },
  jpg: { label: 'JPG', color: '#0f8f9e' },
  jpeg: { label: 'JPG', color: '#0f8f9e' },
  key: { label: 'KEY', color: '#a5661a' }
};

export function fileKind(ext: string): FileKind {
  return KINDS[ext.toLowerCase()] ?? { label: ext.slice(0, 4).toUpperCase() || 'FILE', color: '#5a6675' };
}

export const ACCEPTED_FILE_TYPES =
'.pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.md,.zip,.png,.jpg,.jpeg,.key';