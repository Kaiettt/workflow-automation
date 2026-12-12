import { useState } from 'react';
import { Clock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FieldShell } from './FieldShell';
import {
  buildCronFromPreset,
  describeCron,
  getBrowserTimezone,
  getNextCronRun,
  parseCronToPreset,
  WEEKDAY_OPTIONS,
} from '../../utils/cron.util';
import type { CronPresetKind } from '../../utils/cron.util';

interface CronFieldProps {
  id: string;
  label: string;
  value: string;
  timezone?: string;
  placeholder?: string;
  hint?: string;
  onChange: (value: string) => void;
}

const PRESET_OPTIONS: Array<{ value: CronPresetKind; label: string }> = [
  { value: 'every_minute', label: 'Every minute' },
  { value: 'hourly', label: 'Hourly' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'custom', label: 'Custom cron' },
];

function formatTimeValue(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function parseTimeValue(raw: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

export function CronField({
  id,
  label,
  value,
  timezone,
  placeholder,
  hint,
  onChange,
}: CronFieldProps) {
  const effectiveExpr = value || '0 * * * *';
  const effectiveTimezone = timezone?.trim() || getBrowserTimezone();
  const parsed = parseCronToPreset(effectiveExpr);
  const [forceCustom, setForceCustom] = useState(false);

  const activePreset: CronPresetKind = forceCustom ? 'custom' : parsed.preset;
  const summary = describeCron(effectiveExpr);
  const nextRun = getNextCronRun(effectiveExpr, effectiveTimezone);

  const handlePresetChange = (nextPreset: CronPresetKind) => {
    if (nextPreset === 'custom') {
      setForceCustom(true);
      return;
    }
    setForceCustom(false);
    switch (nextPreset) {
      case 'every_minute':
        onChange(buildCronFromPreset({ preset: 'every_minute' }));
        break;
      case 'hourly':
        onChange(buildCronFromPreset({ preset: 'hourly', minute: 0 }));
        break;
      case 'daily':
        onChange(buildCronFromPreset({ preset: 'daily', hour: 9, minute: 0 }));
        break;
      case 'weekly':
        onChange(
          buildCronFromPreset({
            preset: 'weekly',
            hour: 9,
            minute: 0,
            weekdays: [1, 2, 3, 4, 5],
          }),
        );
        break;
      case 'monthly':
        onChange(
          buildCronFromPreset({
            preset: 'monthly',
            hour: 9,
            minute: 0,
            dayOfMonth: 1,
          }),
        );
        break;
    }
  };

  const handleTimeChange = (rawTime: string) => {
    const time = parseTimeValue(rawTime);
    if (!time) return;
    if (parsed.preset === 'daily') {
      onChange(buildCronFromPreset({ preset: 'daily', ...time }));
    } else if (parsed.preset === 'weekly') {
      onChange(
        buildCronFromPreset({
          preset: 'weekly',
          weekdays: parsed.weekdays,
          ...time,
        }),
      );
    } else if (parsed.preset === 'monthly') {
      onChange(
        buildCronFromPreset({
          preset: 'monthly',
          dayOfMonth: parsed.dayOfMonth,
          ...time,
        }),
      );
    }
  };

  const toggleWeekday = (day: number) => {
    if (parsed.preset !== 'weekly') return;
    const exists = parsed.weekdays.includes(day);
    const nextDays = exists
      ? parsed.weekdays.filter((d) => d !== day)
      : [...parsed.weekdays, day];
    if (nextDays.length === 0) return;
    nextDays.sort((a, b) => a - b);
    onChange(
      buildCronFromPreset({
        preset: 'weekly',
        hour: parsed.hour,
        minute: parsed.minute,
        weekdays: nextDays,
      }),
    );
  };

  return (
    <FieldShell id={id} label={label} hint={hint}>
      <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">Frequency</span>
          <Select
            value={activePreset}
            onValueChange={(next) => next && handlePresetChange(next as CronPresetKind)}
            items={PRESET_OPTIONS}
          >
            <SelectTrigger id={`${id}-preset`} className="w-full bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRESET_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {activePreset === 'hourly' && parsed.preset === 'hourly' && (
          <div className="space-y-1.5">
            <label
              htmlFor={`${id}-minute`}
              className="text-xs font-medium text-muted-foreground"
            >
              At minute (0–59)
            </label>
            <Input
              id={`${id}-minute`}
              type="number"
              min={0}
              max={59}
              className="bg-background"
              value={parsed.minute}
              onChange={(e) => {
                const m = Math.max(0, Math.min(59, Number(e.target.value) || 0));
                onChange(buildCronFromPreset({ preset: 'hourly', minute: m }));
              }}
            />
          </div>
        )}

        {(activePreset === 'daily' ||
          activePreset === 'weekly' ||
          activePreset === 'monthly') &&
          (parsed.preset === 'daily' ||
            parsed.preset === 'weekly' ||
            parsed.preset === 'monthly') && (
            <div className="space-y-1.5">
              <label
                htmlFor={`${id}-time`}
                className="text-xs font-medium text-muted-foreground"
              >
                Time ({effectiveTimezone})
              </label>
              <Input
                id={`${id}-time`}
                type="time"
                className="bg-background"
                value={formatTimeValue(parsed.hour, parsed.minute)}
                onChange={(e) => handleTimeChange(e.target.value)}
              />
            </div>
          )}

        {activePreset === 'weekly' && parsed.preset === 'weekly' && (
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">Days of week</span>
            <div className="flex flex-wrap gap-1">
              {WEEKDAY_OPTIONS.map((day) => {
                const selected = parsed.weekdays.includes(day.value);
                return (
                  <Button
                    key={day.value}
                    type="button"
                    size="xs"
                    variant={selected ? 'default' : 'outline'}
                    onClick={() => toggleWeekday(day.value)}
                    aria-pressed={selected}
                  >
                    {day.label}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        {activePreset === 'monthly' && parsed.preset === 'monthly' && (
          <div className="space-y-1.5">
            <label
              htmlFor={`${id}-dom`}
              className="text-xs font-medium text-muted-foreground"
            >
              Day of month (1–31)
            </label>
            <Input
              id={`${id}-dom`}
              type="number"
              min={1}
              max={31}
              className="bg-background"
              value={parsed.dayOfMonth}
              onChange={(e) => {
                const d = Math.max(1, Math.min(31, Number(e.target.value) || 1));
                onChange(
                  buildCronFromPreset({
                    preset: 'monthly',
                    hour: parsed.hour,
                    minute: parsed.minute,
                    dayOfMonth: d,
                  }),
                );
              }}
            />
          </div>
        )}

        {activePreset === 'custom' && (
          <div className="space-y-1.5">
            <label
              htmlFor={id}
              className="text-xs font-medium text-muted-foreground"
            >
              5-field Cron Expression
            </label>
            <Input
              id={id}
              className="bg-background font-mono text-xs"
              value={value}
              placeholder={placeholder ?? '0 9 * * 1-5'}
              onChange={(e) => onChange(e.target.value)}
            />
          </div>
        )}

        <div className="space-y-1 border-t border-border/60 pt-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-foreground">{summary}</span>
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              {effectiveExpr}
            </code>
          </div>
          {nextRun ? (
            <div className="flex items-start gap-1.5 text-muted-foreground">
              <Clock className="mt-0.5 size-3 shrink-0" />
              <div className="space-y-0.5">
                <div>
                  Next run ({effectiveTimezone}):{' '}
                  <span className="font-medium text-foreground">{nextRun.localFormatted}</span>
                </div>
                {effectiveTimezone !== 'UTC' && (
                  <div className="text-[11px]">UTC: {nextRun.utcFormatted}</div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-destructive">
              Enter a valid 5-field cron expression and IANA timezone.
            </p>
          )}
        </div>
      </div>
    </FieldShell>
  );
}
