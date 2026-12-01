import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Alert } from './alert';
import { Field } from './field';
import { Input } from './input';
import { StatusBadge } from './status-badge';

describe('design system components', () => {
  it('wires label, hint and error for screen readers', () => {
    render(
      <Field label="RTN" error="Ingresa un RTN de 14 dígitos.">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText('RTN');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Ingresa un RTN de 14 dígitos.');
  });

  it('announces warnings and errors as alerts, info as status', () => {
    render(
      <>
        <Alert tone="danger" title="No se pudo publicar" />
        <Alert tone="info" title="Plan listo" />
      </>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo publicar');
    expect(screen.getByRole('status')).toHaveTextContent('Plan listo');
  });

  it('renders status with text, not color alone', () => {
    render(<StatusBadge tone="warning">Demora</StatusBadge>);
    expect(screen.getByText('Demora')).toHaveAttribute('data-tone', 'warning');
  });
});
