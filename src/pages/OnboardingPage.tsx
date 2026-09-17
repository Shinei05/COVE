import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, ShellIcon } from 'lucide-react';
import { onboardingSteps } from '../data/onboarding';
import { useSession } from '../contexts/SessionContext';
import { Button } from '../components/ui/Button';
import { cn } from '../utils/cn';

export function OnboardingPage() {
  const { user, completeOnboarding } = useSession();
  const [index, setIndex] = useState(0);
  const step = onboardingSteps[index];
  const isLast = index === onboardingSteps.length - 1;
  const firstName = (user?.name ?? '').split(' ')[0];

  return (
    <main className="flex min-h-full w-full items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-[600px]">
        <div className="mb-5 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/25 bg-accent-soft text-accent">
              <ShellIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-[14px] font-semibold text-ink">Cove</span>
          </span>
          <Button variant="ghost" size="sm" onClick={completeOnboarding}>
            Skip tour
          </Button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          <div className="px-7 pb-7 pt-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={step.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
                
                <span className="grid h-11 w-11 place-items-center rounded-xl border border-accent/25 bg-accent-soft text-accent">
                  <step.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-4 text-[11.5px] font-semibold uppercase tracking-wide text-accent">
                  {step.eyebrow}
                </p>
                <h1 className="mt-1 text-[21px] font-semibold leading-tight tracking-tight text-ink">
                  {index === 0 && firstName ? `Welcome, ${firstName}. ` : ''}
                  {step.title}
                </h1>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">{step.body}</p>
                <ul className="mt-4 flex flex-col gap-2">
                  {step.highlights.map((highlight) =>
                  <li key={highlight} className="flex items-start gap-2 text-[13px] text-ink">
                      <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" aria-hidden="true" />
                      {highlight}
                    </li>
                  )}
                </ul>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line bg-surface-alt px-7 py-4">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {onboardingSteps.map((item, i) =>
              <span
                key={item.id}
                className={cn(
                  'h-1.5 rounded-full transition-colors duration-150 ease-out',
                  i === index ? 'w-5 bg-accent' : 'w-1.5 bg-line-strong'
                )} />

              )}
            </div>
            <p className="sr-only" aria-live="polite">
              Step {index + 1} of {onboardingSteps.length}
            </p>
            <div className="flex items-center gap-2">
              {index > 0 &&
              <Button variant="secondary" size="sm" onClick={() => setIndex((v) => v - 1)}>
                  <ArrowLeftIcon className="h-3.5 w-3.5" />
                  Back
                </Button>
              }
              <Button
                variant="primary"
                size="sm"
                onClick={() => isLast ? completeOnboarding() : setIndex((v) => v + 1)}>
                
                {isLast ? 'Start using Cove' : 'Next'}
                {!isLast && <ArrowRightIcon className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>);

}