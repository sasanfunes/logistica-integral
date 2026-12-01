import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HomeContent } from './home-content';

describe('HomeContent', () => {
  it('renders the Spanish landing content', () => {
    render(<HomeContent />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Logística Integral' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Planeación y ejecución de fletes')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeDisabled();
  });
});
