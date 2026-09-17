import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarIcon, CheckCircle2Icon, KanbanSquareIcon } from 'lucide-react';
import type { AgendaItem } from '../../utils/agenda';
import { Panel } from '../ui/Panel';
import { Badge } from '../ui/Badge';
import { cn } from '../../utils/cn';

export interface UpNextPanelProps {
  items: AgendaItem[];
}

export function UpNextPanel({ items }: UpNextPanelProps) {
  return (
    <Panel padded={false} className="flex flex-col">
      <div className="flex items-baseline justify-between px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">Up next</h2>
          <p className="text-[12.5px] text-ink-muted">
            Events and card due dates for the week, most pressing first.
          </p>
        </div>
        <Link
          to="/calendar"
          className="text-[12.5px] font-medium text-accent transition-colors duration-150 ease-out hover:text-accent-hover">
          
          Open calendar
        </Link>
      </div>

      {items.length === 0 ?
      <div className="flex flex-col items-center gap-2 border-t border-line px-5 py-12 text-center">
          <CheckCircle2Icon className="h-6 w-6 text-ok" aria-hidden="true" />
          <p className="text-[13.5px] font-medium text-ink">Nothing on the horizon</p>
          <p className="max-w-xs text-[12.5px] text-ink-muted">
            No events or due dates in the next seven days. Enjoy the quiet.
          </p>
        </div> :

      <ul className="divide-y divide-line border-t border-line">
          {items.map((item) =>
        <li key={item.id}>
              <Link
            to={item.href}
            className="flex items-center gap-3 px-5 py-3 transition-colors duration-150 ease-out hover:bg-surface-alt">
            
                <span
              className={cn(
                'grid h-8 w-8 shrink-0 place-items-center rounded-lg border',
                item.overdue ?
                'border-danger/25 bg-danger-soft text-danger' :
                'border-line bg-surface-alt text-ink-muted'
              )}>
              
                  {item.kind === 'event' ?
              <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" /> :

              <KanbanSquareIcon className="h-3.5 w-3.5" aria-hidden="true" />
              }
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 truncate text-[13.5px] font-medium text-ink">{item.title}</p>
                    {item.overdue && <Badge tone="danger">Overdue</Badge>}
                  </div>
                  <p className="flex items-center gap-1.5 truncate text-[11.5px] text-ink-muted">
                    <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true" />
                
                    {item.source}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p
                className={cn(
                  'text-[12.5px] font-medium',
                  item.overdue ? 'text-danger' : item.today ? 'text-warn' : 'text-ink'
                )}>
                
                    {item.dayLabel}
                  </p>
                  <p className="text-[11.5px] tabular-nums text-ink-subtle">
                    {item.kind === 'event' ? item.timeLabel : 'due'}
                  </p>
                </div>
              </Link>
            </li>
        )}
        </ul>
      }
    </Panel>);

}