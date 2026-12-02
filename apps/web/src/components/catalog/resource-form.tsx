'use client';

import Link from 'next/link';
import type * as React from 'react';
import { useActionState } from 'react';
import { saveRecord } from '@/app/(app)/administracion/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, InputWithUnit, Textarea } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import { SubmitButton } from '@/components/ui/submit-button';
import { WEEKDAYS, type FieldDef, type FormDefaults } from '@/lib/catalog/fields';
import { INITIAL_FORM_STATE } from '@/lib/forms';
import { cn } from '@/lib/utils';

function str(value: string | string[] | boolean | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return typeof value === 'string' ? value : '';
}

export function ResourceForm({
  resource,
  id,
  parentId,
  fields,
  defaults,
  options,
  readOnly,
  submitLabel,
  cancelHref,
  compact = false,
}: {
  resource: string;
  id?: string;
  parentId?: string;
  fields: readonly FieldDef[];
  defaults: FormDefaults;
  options: Record<string, SelectOption[]>;
  readOnly: boolean;
  submitLabel: string;
  cancelHref?: string;
  compact?: boolean;
}): React.JSX.Element {
  const [state, action] = useActionState(saveRecord, INITIAL_FORM_STATE);
  const submitted = state.values !== undefined;

  // After a failed save, show what the user typed (React resets the form to these defaults).
  const value = (name: string): string =>
    submitted ? str(state.values?.[name]) : str(defaults[name]);
  const checked = (name: string): boolean =>
    submitted ? state.values?.[name] === 'on' : defaults[name] === true;
  const list = (name: string): string[] => {
    const v = submitted ? state.values?.[name] : defaults[name];
    return Array.isArray(v) ? v : typeof v === 'string' && v ? [v] : [];
  };
  const error = (name: string): string | undefined => state.fieldErrors?.[name];

  return (
    <form action={action} className="grid gap-5 lg:gap-4" noValidate>
      <input type="hidden" name="__resource" value={resource} />
      {id && <input type="hidden" name="__id" value={id} />}
      {parentId && <input type="hidden" name="__parent" value={parentId} />}
      {state.error && <Alert tone="danger" title={state.error} />}

      <div
        className={cn(
          'grid gap-x-6 gap-y-5 lg:gap-y-4',
          !compact && 'md:grid-cols-2',
          compact && 'sm:grid-cols-2 lg:grid-cols-4',
        )}
      >
        {fields.map((f) => {
          const span =
            f.wide && !compact
              ? 'md:col-span-2'
              : f.wide
                ? 'sm:col-span-2 lg:col-span-4'
                : undefined;
          const common = { name: f.name, disabled: readOnly, required: f.required };
          if (f.input.kind === 'boolean') {
            return (
              <Checkbox
                key={f.name}
                label={f.label}
                hint={f.hint}
                name={f.name}
                disabled={readOnly}
                defaultChecked={checked(f.name)}
                className={cn('self-end', span)}
              />
            );
          }
          if (f.input.kind === 'weekdays') {
            const selected = list(f.name);
            return (
              <fieldset
                key={f.name}
                className={cn('grid gap-2', span)}
                aria-describedby={error(f.name) ? `${f.name}-err` : undefined}
              >
                <legend className="mb-2 text-[13px] font-bold text-li-deep">{f.label}</legend>
                <div className="flex flex-wrap gap-x-4">
                  {WEEKDAYS.map((d) => (
                    <Checkbox
                      key={d.value}
                      label={d.label}
                      name={f.name}
                      value={d.value}
                      disabled={readOnly}
                      defaultChecked={selected.includes(d.value)}
                    />
                  ))}
                </div>
                {error(f.name) && (
                  <p id={`${f.name}-err`} className="text-xs text-li-danger-fg">
                    {error(f.name)}
                  </p>
                )}
              </fieldset>
            );
          }
          if (f.input.kind === 'point') {
            return (
              <fieldset key={f.name} className={cn('grid gap-2', span)}>
                <legend className="mb-2 text-[13px] font-bold text-li-deep">{f.label}</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Latitud"
                    error={error('lat')}
                    hint={error('lat') ? undefined : f.hint}
                  >
                    <Input
                      name="lat"
                      inputMode="decimal"
                      disabled={readOnly}
                      defaultValue={value('lat')}
                    />
                  </Field>
                  <Field label="Longitud">
                    <Input
                      name="lng"
                      inputMode="decimal"
                      disabled={readOnly}
                      defaultValue={value('lng')}
                    />
                  </Field>
                </div>
              </fieldset>
            );
          }

          let control: React.ReactElement<{
            id?: string;
            'aria-describedby'?: string;
            'aria-invalid'?: boolean;
          }>;
          switch (f.input.kind) {
            case 'textarea':
              control = <Textarea {...common} defaultValue={value(f.name)} />;
              break;
            case 'enum':
              control = (
                <Select
                  {...common}
                  options={f.input.options}
                  placeholder={f.required ? 'Selecciona…' : 'Sin definir'}
                  defaultValue={value(f.name)}
                />
              );
              break;
            case 'reference':
              control = (
                <Select
                  {...common}
                  options={options[f.name] ?? []}
                  placeholder={f.input.emptyLabel ?? (f.required ? 'Selecciona…' : 'Sin definir')}
                  defaultValue={value(f.name)}
                />
              );
              break;
            case 'decimal':
            case 'integer':
              control = (
                <InputWithUnit
                  {...common}
                  unit={f.input.unit}
                  inputMode={f.input.kind === 'decimal' ? 'decimal' : 'numeric'}
                  defaultValue={value(f.name)}
                />
              );
              break;
            case 'minutes':
              control = (
                <InputWithUnit
                  {...common}
                  unit="min"
                  inputMode="decimal"
                  defaultValue={value(f.name)}
                />
              );
              break;
            case 'date':
              control = <Input {...common} type="date" defaultValue={value(f.name)} />;
              break;
            case 'time':
              control = <Input {...common} type="time" defaultValue={value(f.name)} />;
              break;
            case 'datetime':
              control = <Input {...common} type="datetime-local" defaultValue={value(f.name)} />;
              break;
            case 'text':
              control = (
                <Input
                  {...common}
                  maxLength={f.input.maxLength}
                  placeholder={f.input.placeholder}
                  autoCapitalize={f.input.uppercase ? 'characters' : undefined}
                  defaultValue={value(f.name)}
                />
              );
              break;
          }
          return (
            <Field
              key={f.name}
              label={f.label}
              hint={f.hint}
              error={error(f.name)}
              optional={!f.required && !readOnly}
              className={span}
            >
              {control}
            </Field>
          );
        })}
      </div>

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton pendingLabel="Guardando…">{submitLabel}</SubmitButton>
          {cancelHref && (
            <Button asChild variant="text">
              <Link href={cancelHref}>Cancelar</Link>
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
