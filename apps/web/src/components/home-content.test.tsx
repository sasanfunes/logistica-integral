import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HomeContent } from './home-content';

describe('HomeContent', () => {
  it('renders the brand, the Spanish headline and the milestones', () => {
    render(<HomeContent />);
    expect(screen.getAllByRole('img', { name: 'Logística Integral' }).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('FLETES EN CONTROL.');
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', '/acceso');
    expect(screen.getByText('Completado')).toBeInTheDocument();
    expect(screen.getAllByText('En curso')).toHaveLength(2);
  });
});
