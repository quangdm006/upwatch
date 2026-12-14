import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './App';
import { AuthProvider } from './auth/AuthContext';

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AntApp>
        <MemoryRouter initialEntries={[path]}>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </MemoryRouter>
      </AntApp>
    </QueryClientProvider>,
  );
}

describe('routing', () => {
  beforeEach(() => localStorage.clear());

  // Ant Design's first render is slow in jsdom, especially on a busy CI machine.
  it(
    'sends visitors without a session to the login page',
    { timeout: 20_000 },
    () => {
      renderAt('/monitors');
      expect(screen.getByRole('button', { name: 'Log in' })).toBeTruthy();
      expect(screen.getByRole('tab', { name: 'Sign up' })).toBeTruthy();
    },
  );
});
