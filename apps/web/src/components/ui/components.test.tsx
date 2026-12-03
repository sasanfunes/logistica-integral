import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Alert } from './alert';
import { Field } from './field';
import { Input } from './input';
import { Select } from './select';
import { StatusBadge } from './status-badge';
import { CellStack, Code } from './table';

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

  it('lists grouped options under their heading', () => {
    render(
      <Select
        aria-label="Municipio"
        options={[
          { value: 'a', label: 'Choloma', group: 'Cortés' },
          { value: 'b', label: 'San Pedro Sula', group: 'Cortés' },
          { value: 'c', label: 'El Progreso', group: 'Yoro' },
        ]}
      />,
    );
    const groups = screen.getAllByRole('group');
    expect(groups.map((g) => g.getAttribute('label'))).toEqual(['Cortés', 'Yoro']);
    expect(groups[0]).toHaveTextContent('CholomaSan Pedro Sula');
  });

  it('shows a two-line cell only when it has details', () => {
    const { container } = render(
      <>
        <CellStack
          primary="Fábrica Odessa"
          secondary={
            <>
              <Code>ODS-CHO</Code> · Fábrica
            </>
          }
        />
        <CellStack primary="Sin detalles" secondary="" />
      </>,
    );
    expect(screen.getByText('ODS-CHO')).toHaveClass('font-mono');
    expect(screen.getByText('Fábrica Odessa').parentElement).toHaveTextContent(
      'Fábrica OdessaODS-CHO · Fábrica',
    );
    expect(container.querySelectorAll('.text-li-muted')).toHaveLength(1);
  });
});
