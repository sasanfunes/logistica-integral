import { render, screen } from '@testing-library/react-native';
import { App } from './App';

describe('App', () => {
  it('renders the Spanish empty state', async () => {
    await render(<App />);
    expect(screen.getByRole('header', { name: 'Logística Integral' })).toBeTruthy();
    expect(screen.getByText('Hoy no tienes viajes asignados.')).toBeTruthy();
  });
});
