import { render, screen } from '@testing-library/react';

import App from './app';

describe('App', () => {
  it('renders the product name', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'UpWatch' })).toBeTruthy();
  });
});
