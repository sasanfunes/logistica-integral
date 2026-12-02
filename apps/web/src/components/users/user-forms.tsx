'use client';

import { useActionState } from 'react';
import type * as React from 'react';
import {
  inviteUser,
  updateUserProfile,
  updateUserRoles,
} from '@/app/(app)/administracion/usuarios/actions';
import { Alert } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import { SubmitButton } from '@/components/ui/submit-button';
import { INITIAL_FORM_STATE, type FormState } from '@/lib/forms';

export interface RoleChoice {
  value: string;
  label: string;
  hint: string;
}

function valueOf(state: FormState, name: string, fallback: string): string {
  if (!state.values) return fallback;
  const v = state.values[name];
  return typeof v === 'string' ? v : '';
}

function RoleCheckboxes({
  choices,
  selected,
  error,
}: {
  choices: readonly RoleChoice[];
  selected: readonly string[];
  error?: string | undefined;
}): React.JSX.Element {
  return (
    <fieldset
      className="grid gap-1 md:col-span-2"
      aria-describedby={error ? 'roles-error' : undefined}
    >
      <legend className="mb-1 text-[13px] font-bold text-li-deep">Roles</legend>
      <div className="grid gap-x-6 sm:grid-cols-2">
        {choices.map((c) => (
          <Checkbox
            key={c.value}
            name="roles"
            value={c.value}
            label={c.label}
            hint={c.hint}
            defaultChecked={selected.includes(c.value)}
          />
        ))}
      </div>
      {error && (
        <p id="roles-error" className="text-xs text-li-danger-fg">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function InviteUserForm({
  organizations,
  roleChoices,
}: {
  organizations: readonly SelectOption[];
  roleChoices: readonly RoleChoice[];
}): React.JSX.Element {
  const [state, action] = useActionState(inviteUser, INITIAL_FORM_STATE);
  const roles = state.values?.roles;
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.error && <Alert tone="danger" title={state.error} />}
      <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
        <Field label="Correo" error={state.fieldErrors?.email}>
          <Input
            name="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            defaultValue={valueOf(state, 'email', '')}
          />
        </Field>
        <Field label="Nombre completo" error={state.fieldErrors?.full_name}>
          <Input name="full_name" defaultValue={valueOf(state, 'full_name', '')} maxLength={120} />
        </Field>
        <Field
          label="Empresa"
          optional
          hint="Obligatoria para «Consulta de empresa»: solo verá la información de esa empresa."
          error={state.fieldErrors?.organization_id}
        >
          <Select
            name="organization_id"
            options={organizations}
            placeholder="Sin empresa"
            defaultValue={valueOf(state, 'organization_id', '')}
          />
        </Field>
        <RoleCheckboxes
          choices={roleChoices}
          selected={Array.isArray(roles) ? roles : []}
          error={state.fieldErrors?.roles}
        />
      </div>
      <div>
        <SubmitButton pendingLabel="Enviando invitación…">Enviar invitación</SubmitButton>
      </div>
    </form>
  );
}

export function UserProfileForm({
  id,
  defaults,
  organizations,
}: {
  id: string;
  defaults: { full_name: string; phone: string; organization_id: string };
  organizations: readonly SelectOption[];
}): React.JSX.Element {
  const [state, action] = useActionState(updateUserProfile, INITIAL_FORM_STATE);
  return (
    <form action={action} className="grid gap-5" noValidate>
      <input type="hidden" name="id" value={id} />
      {state.error && <Alert tone="danger" title={state.error} />}
      <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
        <Field label="Nombre completo" error={state.fieldErrors?.full_name}>
          <Input
            name="full_name"
            defaultValue={valueOf(state, 'full_name', defaults.full_name)}
            maxLength={120}
          />
        </Field>
        <Field label="Teléfono" optional error={state.fieldErrors?.phone}>
          <Input
            name="phone"
            inputMode="tel"
            defaultValue={valueOf(state, 'phone', defaults.phone)}
          />
        </Field>
        <Field label="Empresa" optional error={state.fieldErrors?.organization_id}>
          <Select
            name="organization_id"
            options={organizations}
            placeholder="Sin empresa"
            defaultValue={valueOf(state, 'organization_id', defaults.organization_id)}
          />
        </Field>
      </div>
      <div>
        <SubmitButton pendingLabel="Guardando…">Guardar datos</SubmitButton>
      </div>
    </form>
  );
}

export function UserRolesForm({
  id,
  roles,
  roleChoices,
}: {
  id: string;
  roles: readonly string[];
  roleChoices: readonly RoleChoice[];
}): React.JSX.Element {
  const [state, action] = useActionState(updateUserRoles, INITIAL_FORM_STATE);
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="id" value={id} />
      {state.error && <Alert tone="danger" title={state.error} />}
      <RoleCheckboxes choices={roleChoices} selected={roles} />
      <div>
        <SubmitButton pendingLabel="Guardando…">Guardar roles</SubmitButton>
      </div>
    </form>
  );
}
