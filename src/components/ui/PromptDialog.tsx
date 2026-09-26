import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Field } from './Field';
import { Input } from './Input';
import { Textarea } from './Textarea';
import { useAsyncTask } from '../../utils/useAsyncTask';

export interface PromptDialogProps {
  open: boolean;
  title: string;
  label: string;
  description?: string;
  /** Optional second field, e.g. a description. */
  secondaryLabel?: string;
  initialValue?: string;
  initialSecondary?: string;
  submitLabel?: string;
  placeholder?: string;
  onClose: () => void;
  onSubmit: (value: string, secondary: string) => unknown | Promise<unknown>;
}

export function PromptDialog({
  open,
  title,
  label,
  description,
  secondaryLabel,
  initialValue = '',
  initialSecondary = '',
  submitLabel = 'Save',
  placeholder,
  onClose,
  onSubmit
}: PromptDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [secondary, setSecondary] = useState(initialSecondary);
  const task = useAsyncTask();

  useEffect(() => {
    if (open) {
      setValue(initialValue);
      setSecondary(initialSecondary);
    }
  }, [open, initialValue, initialSecondary]);

  const submit = () => {
    if (!value.trim()) return;
    void task.run(async () => { await onSubmit(value.trim(), secondary.trim()); onClose(); });
  };

  return (
    <Modal
      open={open}
      onClose={() => { if (!task.busy) onClose(); }}
      title={title}
      description={description}
      width="sm"
      footer={
      <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={task.busy}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={submit} disabled={task.busy}>
            {task.busy ? 'Saving…' : submitLabel}
          </Button>
        </>
      }>
      
      <div className="flex flex-col gap-4">
        {task.error && <p role="alert" className="text-sm text-danger">{task.error}</p>}
        <Field label={label} htmlFor="prompt-value">
          <Input
            id="prompt-value"
            disabled={task.busy}
            autoFocus
            value={value}
            placeholder={placeholder}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !secondaryLabel) submit();
            }} />
          
        </Field>
        {secondaryLabel &&
        <Field label={secondaryLabel} htmlFor="prompt-secondary">
            <Textarea
            id="prompt-secondary"
            disabled={task.busy}
            rows={2}
            value={secondary}
            onChange={(e) => setSecondary(e.target.value)} />
          
          </Field>
        }
      </div>
    </Modal>);

}
