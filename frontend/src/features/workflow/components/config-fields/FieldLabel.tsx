import { useContext } from 'react';
import { Label } from '@/components/ui/label';
import { RequiredFieldContext } from './field-required';

export function FieldLabel({ id, label }: { id?: string; label: string }) {
  const required = useContext(RequiredFieldContext);
  return (
    <Label htmlFor={id} className="capitalize">
      {required ? <>
        <span aria-hidden="true">{label}</span>
        <span aria-hidden="true" className="text-destructive">*</span>
        <span className="sr-only">{label} bắt buộc</span>
      </> : label}
    </Label>
  );
}
