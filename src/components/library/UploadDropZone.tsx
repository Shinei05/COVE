import { useRef, useState } from 'react';
import { useAsyncTask } from '../../utils/useAsyncTask';
import { UploadCloudIcon } from 'lucide-react';
import { Button } from '../ui/Button';
import { ACCEPTED_FILE_TYPES } from '../../utils/files';
import { cn } from '../../utils/cn';

export interface UploadDropZoneProps {
  shelfName: string;
  onUpload: (files: FileList) => Promise<unknown>;
}

export function UploadDropZone({ shelfName, onUpload }: UploadDropZoneProps) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const task = useAsyncTask();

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
        const files = e.dataTransfer.files;
        if (files.length > 0) void task.run(() => onUpload(files));
      }}
      className={cn(
        'flex flex-wrap items-center gap-4 rounded-xl border border-dashed bg-surface-alt px-5 py-4 transition-colors duration-150 ease-out',
        over ? 'border-accent bg-accent-soft' : 'border-line-strong'
      )}>
      
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink-subtle shadow-soft">
        <UploadCloudIcon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        {task.error && <p role="alert" className="text-danger">{task.error}</p>}
        <p className="text-[13.5px] font-medium text-ink">Add documents to {shelfName}</p>
        <p className="text-[12px] text-ink-muted">
          Drop files here, or browse. PDF, DOCX, XLSX, PPTX, CSV, images and archives.
          {' '}File previews are temporary until storage is configured.
        </p>
      </div>
      <Button variant="secondary" size="sm" disabled={task.busy} onClick={() => input.current?.click()}>
        Browse files
      </Button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPTED_FILE_TYPES}
        className="hidden"
        onChange={(e) => {
          const files = e.target.files;
          if (files && files.length > 0) void task.run(() => onUpload(files));
          e.target.value = '';
        }} />
      
    </div>);

}
