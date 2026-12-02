'use client';

import { useActionState } from 'react';
import type * as React from 'react';
import { saveSetting } from '@/app/(app)/administracion/parametros/actions';
import { Alert } from '@/components/ui/alert';
import { Field } from '@/components/ui/field';
import { Input, InputWithUnit } from '@/components/ui/input';
import { Select, type SelectGroup, type SelectOption } from '@/components/ui/select';
import { SubmitButton } from '@/components/ui/submit-button';
import { INITIAL_FORM_STATE } from '@/lib/forms';
import { DISTANCE_UNITS, DURATION_UNITS, type SettingValueType } from '@/lib/settings';

export interface SettingFormDefaults {
  value: string;
  amount: string;
  unit: string;
  target: string;
  notes: string;
}

/** Value editor for one parameter: global default or an override for a target. */
export function SettingValueForm({
  settingKey,
  valueType,
  unit,
  options,
  targets,
  defaults,
  submitLabel,
}: {
  settingKey: string;
  valueType: SettingValueType;
  unit: string | null;
  options: readonly SelectOption[];
  /** Empty: the form edits the global value. */
  targets: readonly SelectGroup[];
  defaults: SettingFormDefaults;
  submitLabel: string;
}): React.JSX.Element {
  const [state, action] = useActionState(saveSetting, INITIAL_FORM_STATE);
  const v = (name: keyof SettingFormDefaults): string => {
    const value = state.values?.[name];
    return state.values ? (typeof value === 'string' ? value : '') : defaults[name];
  };
  const units =
    valueType === 'duration_s'
      ? DURATION_UNITS
      : valueType === 'distance_m'
        ? DISTANCE_UNITS
        : null;

  let control: React.ReactNode;
  if (units) {
    control = (
      <div className="grid grid-cols-[1fr_160px] gap-2">
        <Field label="Valor" error={state.fieldErrors?.amount}>
          <Input name="amount" inputMode="decimal" defaultValue={v('amount')} />
        </Field>
        <Field label="Unidad">
          <Select name="unit" options={units} defaultValue={v('unit')} />
        </Field>
      </div>
    );
  } else if (valueType === 'boolean') {
    control = (
      <Field label="Valor" error={state.fieldErrors?.value}>
        <Select
          name="value"
          options={[
            { value: 'true', label: 'Sí' },
            { value: 'false', label: 'No' },
          ]}
          defaultValue={v('value')}
        />
      </Field>
    );
  } else if (valueType === 'enum') {
    control = (
      <Field label="Valor" error={state.fieldErrors?.value}>
        <Select
          name="value"
          options={options}
          placeholder="Selecciona…"
          defaultValue={v('value')}
        />
      </Field>
    );
  } else {
    const suffix = valueType === 'percent' ? '%' : unit;
    control = (
      <Field label="Valor" error={state.fieldErrors?.value}>
        <InputWithUnit
          name="value"
          unit={suffix}
          type={valueType === 'time_of_day' ? 'time' : 'text'}
          inputMode={valueType === 'text' || valueType === 'time_of_day' ? undefined : 'decimal'}
          defaultValue={v('value')}
        />
      </Field>
    );
  }

  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="key" value={settingKey} />
      {targets.length === 0 && <input type="hidden" name="target" value="global" />}
      {state.error && <Alert tone="danger" title={state.error} />}
      <div className="grid gap-4 md:grid-cols-2">
        {targets.length > 0 && (
          <Field label="Aplica a" error={state.fieldErrors?.target}>
            <Select
              name="target"
              groups={targets}
              placeholder="Selecciona…"
              defaultValue={v('target')}
            />
          </Field>
        )}
        {control}
        <Field
          label="Notas"
          optional
          className="md:col-span-2"
          hint="Por qué se cambió (queda en el historial)."
        >
          <Input name="notes" defaultValue={v('notes')} maxLength={300} />
        </Field>
      </div>
      <div>
        <SubmitButton pendingLabel="Guardando…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
