import { useEffect, useState } from 'react';
import { addMinutes, format } from 'date-fns';
import { CheckIcon, LinkIcon, Trash2Icon } from 'lucide-react';
import type { CalendarEvent, RecurrenceFreq, RecurrenceUnit } from '../../types/calendar';
import { useWorkspace, type NewEvent } from '../../contexts/WorkspaceContext';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Textarea';
import { REMINDER_CHOICES, TIME_ZONES, splitDateTime, zoneCity } from '../../utils/date';
import { cn } from '../../utils/cn';
import { useAsyncTask } from '../../utils/useAsyncTask';
import { DEFAULT_EVENT_COLOR, EVENT_COLOR_OPTIONS } from '../../utils/eventColor';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export interface EventDialogProps {
  open: boolean;
  event: CalendarEvent | null;
  defaultStart: Date;
  defaultZone: string;
  onClose: () => void;
}

interface FormState {
  title: string;
  calendarId: string;
  date: string;
  startTime: string;
  endTime: string;
  timeZone: string;
  freq: RecurrenceFreq;
  interval: number;
  unit: RecurrenceUnit;
  weekdays: number[];
  until: string;
  reminderMinutes: number | null;
  color: string;
  location: string;
  notes: string;
  linkedCardId: string;
}

function blankForm(start: Date, calendarId: string, zone: string): FormState {
  return {
    title: '',
    calendarId,
    date: format(start, 'yyyy-MM-dd'),
    startTime: format(start, 'HH:mm'),
    endTime: format(addMinutes(start, 60), 'HH:mm'),
    timeZone: zone,
    freq: 'none',
    interval: 1,
    unit: 'day',
    weekdays: [start.getDay()],
    until: '',
    reminderMinutes: 10,
    color: DEFAULT_EVENT_COLOR,
    location: '',
    notes: '',
    linkedCardId: ''
  };
}

function formFromEvent(event: CalendarEvent): FormState {
  const start = splitDateTime(event.start);
  const end = splitDateTime(event.end);
  return {
    title: event.title,
    calendarId: event.calendarId,
    date: start.date,
    startTime: start.time,
    endTime: end.time,
    timeZone: event.timeZone,
    freq: event.recurrence.freq,
    interval: event.recurrence.interval || 1,
    unit: event.recurrence.unit ?? 'day',
    weekdays: event.recurrence.weekdays?.length ?
    event.recurrence.weekdays :
    [new Date(`${start.date}T${start.time}`).getDay()],
    until: event.recurrence.until ?? '',
    reminderMinutes: event.reminderMinutes,
    color: event.color ?? DEFAULT_EVENT_COLOR,
    location: event.location ?? '',
    notes: event.notes ?? '',
    linkedCardId: event.linkedCardId ?? ''
  };
}

export function EventDialog({ open, event, defaultStart, defaultZone, onClose }: EventDialogProps) {
  const { calendars, cards, boards, createEvent, updateEvent, deleteEvent } = useWorkspace();
  const [form, setForm] = useState<FormState>(() =>
  blankForm(defaultStart, calendars[0]?.id ?? '', defaultZone)
  );
  const [error, setError] = useState('');
  const task = useAsyncTask();

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(event ? formFromEvent(event) : blankForm(defaultStart, calendars[0]?.id ?? '', defaultZone));
  }, [open, event, defaultStart, defaultZone, calendars]);

  const set = <K extends keyof FormState,>(key: K, value: FormState[K]) =>
  setForm((prev) => ({ ...prev, [key]: value }));

  const toggleWeekday = (day: number) =>
  setForm((prev) => ({
    ...prev,
    weekdays: prev.weekdays.includes(day) ?
    prev.weekdays.filter((d) => d !== day) :
    [...prev.weekdays, day].sort()
  }));

  const save = () => {
    if (!form.title.trim()) {
      setError('Give the event a title.');
      return;
    }
    if (form.endTime <= form.startTime) {
      setError('The end time needs to be after the start time.');
      return;
    }

    const draft: NewEvent = {
      title: form.title.trim(),
      notes: form.notes.trim(),
      location: form.location.trim(),
      calendarId: form.calendarId || calendars[0]?.id || '',
      start: `${form.date}T${form.startTime}`,
      end: `${form.date}T${form.endTime}`,
      allDay: false,
      timeZone: form.timeZone,
      recurrence: {
        freq: form.freq,
        interval: Math.max(1, Number(form.interval) || 1),
        unit: form.freq === 'custom' ? form.unit : undefined,
        weekdays: form.freq === 'weekly' ? form.weekdays : undefined,
        until: form.until || null
      },
      reminderMinutes: form.reminderMinutes,
      color: form.color,
      linkedCardId: form.linkedCardId || null
    };

    void task.run(async () => {
      if (event) await updateEvent(event.id, draft);
      else await createEvent(draft);
      onClose();
    });
  };

  const remove = () => {
    if (!event) return;
    void task.run(async () => {
      await deleteEvent(event.id);
      onClose();
    });
  };

  const linkableCards = cards.filter((c) => !c.linkedEventId || c.linkedEventId === event?.id);

  return (
    <Modal
      open={open}
      onClose={() => { if (!task.busy) onClose(); }}
      title={event ? 'Edit event' : 'New event'}
      description={event ? 'Changes apply to every occurrence in the series.' : undefined}
      footer={
      <>
          {event &&
        <Button variant="danger" size="sm" onClick={remove} disabled={task.busy} className="mr-auto">
              <Trash2Icon className="h-3.5 w-3.5" />
              Delete
            </Button>
        }
          <Button variant="ghost" size="sm" onClick={onClose} disabled={task.busy}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={save} disabled={task.busy}>
            {event ? 'Save changes' : 'Create event'}
          </Button>
        </>
      }>
      
      <fieldset disabled={task.busy} className="flex flex-col gap-4">
        {task.error && <p role="alert" className="text-danger">{task.error}</p>}
        <Field label="Title" htmlFor="event-title">
          <Input
            id="event-title"
            autoFocus
            value={form.title}
            placeholder="What is happening?"
            onChange={(e) => set('title', e.target.value)} />
          
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Calendar" htmlFor="event-calendar">
            <Select
              id="event-calendar"
              value={form.calendarId}
              onChange={(e) => set('calendarId', e.target.value)}>
              {calendars.length === 0 ? (
                <option value="" disabled>No calendars available</option>
              ) : (
                calendars.map((calendar) => (
                  <option key={calendar.id} value={calendar.id}>
                    {calendar.name}
                  </option>
                ))
              )}
            </Select>
          </Field>
          <Field label="Date" htmlFor="event-date">
            <Input
              id="event-date"
              type="date"
              value={form.date}
              onChange={(e) => set('date', e.target.value)} />
            
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Starts" htmlFor="event-start">
            <Input
              id="event-start"
              type="time"
              value={form.startTime}
              onChange={(e) => set('startTime', e.target.value)} />
            
          </Field>
          <Field label="Ends" htmlFor="event-end">
            <Input
              id="event-end"
              type="time"
              value={form.endTime}
              onChange={(e) => set('endTime', e.target.value)} />
            
          </Field>
          <Field label="Time zone" htmlFor="event-zone">
            <Select
              id="event-zone"
              value={form.timeZone}
              onChange={(e) => set('timeZone', e.target.value)}>
              
              {(TIME_ZONES.includes(form.timeZone) ? TIME_ZONES : [form.timeZone, ...TIME_ZONES]).map(
                (zone) =>
                <option key={zone} value={zone}>
                    {zoneCity(zone)}
                  </option>

              )}
            </Select>
          </Field>
        </div>

        <div className="rounded-lg border border-line bg-surface-alt p-3.5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Repeats" htmlFor="event-repeat">
              <Select
                id="event-repeat"
                value={form.freq}
                onChange={(e) => set('freq', e.target.value as RecurrenceFreq)}>
                
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="custom">Custom</option>
              </Select>
            </Field>
            <div className="min-w-0">
              <p id="event-color-label" className="mb-1.5 text-[12px] font-medium text-ink-muted">Color</p>
              <div role="group" aria-labelledby="event-color-label" className="flex flex-wrap items-center gap-1.5">
                {EVENT_COLOR_OPTIONS.map((choice) => <button key={choice.value} type="button"
                  aria-label={`${choice.name} event color`} aria-pressed={form.color === choice.value}
                  title={choice.name} onClick={() => set('color', choice.value)}
                  className={cn('grid h-8 w-8 place-items-center rounded-full border-2 border-surface shadow-sm outline-offset-2 transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent',
                    form.color === choice.value && 'ring-2 ring-ink')}
                  style={{ backgroundColor: choice.value }}>
                  {form.color === choice.value && <CheckIcon className="h-4 w-4 text-white" strokeWidth={3} aria-hidden="true" />}
                </button>)}
              </div>
            </div>
          </div>

          {form.freq !== 'none' &&
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label="Ends on" htmlFor="event-until" hint="Leave empty to repeat indefinitely.">
              <Input id="event-until" type="date" value={form.until} onChange={(e) => set('until', e.target.value)} />
            </Field>
          </div>}

          {form.freq === 'weekly' &&
          <div className="mt-3">
              <p className="mb-1.5 text-[12px] font-medium text-ink-muted">On these days</p>
              <div className="flex gap-1">
                {WEEKDAYS.map((label, index) =>
              <button
                key={`${label}-${index}`}
                type="button"
                aria-pressed={form.weekdays.includes(index)}
                onClick={() => toggleWeekday(index)}
                className={cn(
                  'h-8 w-8 rounded-lg border text-[12px] font-medium transition-colors duration-150 ease-out',
                  form.weekdays.includes(index) ?
                  'border-accent bg-accent text-accent-ink' :
                  'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                )}>
                
                    {label}
                  </button>
              )}
              </div>
            </div>
          }

          {(form.freq === 'custom' || form.freq !== 'none' && form.interval > 1) &&
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Every" htmlFor="event-interval">
                <Input
                id="event-interval"
                type="number"
                min={1}
                max={30}
                value={form.interval}
                onChange={(e) => set('interval', Number(e.target.value))} />
              
              </Field>
              {form.freq === 'custom' &&
            <Field label="Unit" htmlFor="event-unit">
                  <Select
                id="event-unit"
                value={form.unit}
                onChange={(e) => set('unit', e.target.value as RecurrenceUnit)}>
                
                    <option value="day">Days</option>
                    <option value="week">Weeks</option>
                    <option value="month">Months</option>
                  </Select>
                </Field>
            }
            </div>
          }

          {form.freq !== 'none' && form.interval === 1 && form.freq !== 'custom' &&
          <button
            type="button"
            onClick={() => set('interval', 2)}
            className="mt-2 text-[12px] font-medium text-accent transition-colors duration-150 ease-out hover:text-accent-hover">
            
              Repeat every few {form.freq === 'weekly' ? 'weeks' : form.freq === 'monthly' ? 'months' : 'days'} instead
            </button>
          }
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Reminder" htmlFor="event-reminder">
            <Select
              id="event-reminder"
              value={form.reminderMinutes === null ? 'none' : String(form.reminderMinutes)}
              onChange={(e) =>
              set('reminderMinutes', e.target.value === 'none' ? null : Number(e.target.value))
              }>
              
              {REMINDER_CHOICES.map((choice) =>
              <option key={choice.label} value={choice.value === null ? 'none' : String(choice.value)}>
                  {choice.label}
                </option>
              )}
            </Select>
          </Field>
          <Field label="Location" htmlFor="event-location">
            <Input
              id="event-location"
              value={form.location}
              placeholder="Optional"
              onChange={(e) => set('location', e.target.value)} />
            
          </Field>
        </div>

        <Field
          label="Linked board card"
          htmlFor="event-card"
          hint="Optional — keeps a card's due date in step with this event.">
          
          <Select
            id="event-card"
            value={form.linkedCardId}
            onChange={(e) => set('linkedCardId', e.target.value)}>
            
            <option value="">Not linked</option>
            {linkableCards.map((card) =>
            <option key={card.id} value={card.id}>
                {boards.find((b) => b.id === card.boardId)?.name} · {card.title}
              </option>
            )}
          </Select>
        </Field>

        <Field label="Notes" htmlFor="event-notes">
          <Textarea
            id="event-notes"
            value={form.notes}
            placeholder="Anything worth remembering"
            onChange={(e) => set('notes', e.target.value)} />
          
        </Field>

        {event?.linkedCardId &&
        <p className="flex items-center gap-1.5 rounded-lg border border-accent/25 bg-accent-soft px-3 py-2 text-[12.5px] text-accent">
            <LinkIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Linked to a board card — rescheduling this event moves the card's due date too.
          </p>
        }

        {error &&
        <p role="alert" className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] text-danger">
            {error}
          </p>
        }
      </fieldset>
    </Modal>);

}
