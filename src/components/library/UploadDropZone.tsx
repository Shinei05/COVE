import React, { useRef, useState } from 'react';
import { UploadCloudIcon } from 'lucide-react';
import { Button } from '../ui/Button';
import { ACCEPTED_FILE_TYPES } from '../../utils/files';
import { cn } from '../../utils/cn';

export interface UploadDropZoneProps {
  shelfName: string;
  onUpload: (files: FileList) => void;
}

export function UploadDropZone({ shelfName, onUpload }: UploadDropZoneProps) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files.length > 0) onUpload(e.dataTransfer.files);
      }}
      className={cn(
        'flex flex-wrap items-center gap-4 rounded-xl border border-dashed bg-surface-alt px-5 py-4 transition-colors duration-150 ease-out',
        over ? 'border-accent bg-accent-soft' : 'border-line-strong'
      )}>
      
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink-subtle shadow-soft">
        <UploadCloudIcon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-medium text-ink">Add documents to {shelfName}</p>
        <p className="text-[12px] text-ink-muted">
          Drop files here, or browse. PDF, DOCX, XLSX, PPTX, CSV, images and archives.
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={() => input.current?.click()}>
        Browse files
      </Button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPTED_FILE_TYPES}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) onUpload(e.target.files);
          e.target.value = '';
        }} />
      
    </div>);

}