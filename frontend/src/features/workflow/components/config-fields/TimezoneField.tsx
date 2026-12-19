import { useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FieldShell } from './FieldShell';
import {
  getBrowserTimezone,
  getSupportedTimezones,
  isValidTimezone,
} from '../../utils/cron.util';

interface TimezoneFieldProps {
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  hint?: string;
  onChange: (value: string) => void;
}

export function TimezoneField({
  id,
  label,
  value,
  placeholder,
  hint,
  onChange,
}: TimezoneFieldProps) {
  const browserTimezone = useMemo(() => getBrowserTimezone(), []);
  const timezones = useMemo(() => getSupportedTimezones(), []);

  useEffect(() => {
    if (!value) {
      onChange(browserTimezone);
    }
  }, [value, browserTimezone, onChange]);

  const effectiveValue = value || browserTimezone;
  const valid = isValidTimezone(effectiveValue);

  return (
    <FieldShell id={id} label={label} hint={hint}>
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <Input
            id={id}
            list={`${id}-options`}
            value={effectiveValue}
            placeholder={placeholder ?? browserTimezone}
            onChange={(e) => onChange(e.target.value)}
          />
          {effectiveValue !== browserTimezone && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onChange(browserTimezone)}
            >
              Dùng giờ địa phương
            </Button>
          )}
        </div>
        <datalist id={`${id}-options`}>
          {timezones.map((tz) => (
            <option key={tz} value={tz} />
          ))}
        </datalist>
        {!valid && (
          <p className="text-xs text-destructive">
            Múi giờ IANA không hợp lệ. Ví dụ: {browserTimezone} hoặc UTC.
          </p>
        )}
      </div>
    </FieldShell>
  );
}
