import { useState } from 'react';
import type { ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';
import { Label } from '@/components/ui/label';

interface FieldShellProps {
  id: string;
  label: string;
  expression?: boolean;
  hint?: ReactNode;
  children: ReactNode;
}

// Label, optional "?" tooltip for field explanation, optional "fx" marker, and control.
export function FieldShell({ id, label, expression, hint, children }: FieldShellProps) {
  const [tooltipOpen, setTooltipOpen] = useState(false);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Label htmlFor={id} className="capitalize">
            {label}
          </Label>
          {hint && (
            <div
              className="relative inline-flex items-center"
              onMouseEnter={() => setTooltipOpen(true)}
              onMouseLeave={() => setTooltipOpen(false)}
            >
              <button
                type="button"
                aria-label={`Giải thích ${label}`}
                aria-expanded={tooltipOpen}
                onClick={() => setTooltipOpen((prev) => !prev)}
                onFocus={() => setTooltipOpen(true)}
                onBlur={() => setTooltipOpen(false)}
                className="inline-flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </button>
              {tooltipOpen && (
                <div
                  role="tooltip"
                  className="absolute left-0 bottom-full z-50 mb-1.5 w-56 rounded-md border border-gray-200 bg-gray-900 px-2.5 py-1.5 text-[11px] leading-relaxed text-gray-50 shadow-md"
                >
                  {hint}
                </div>
              )}
            </div>
          )}
        </div>
        {expression && (
          <span className="rounded border border-purple-200 bg-purple-100 px-1.5 py-0.5 font-mono text-[10px] text-purple-700 shrink-0">
            fx
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
