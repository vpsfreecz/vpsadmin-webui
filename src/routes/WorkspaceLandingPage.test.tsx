import React from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { WorkspaceLandingPage } from './WorkspaceLandingPage';
import { savePreferredWorkspace, rememberWorkspaceChoice } from '../lib/workspacePreference';

const state = vi.hoisted(() => ({ userId: 10, canUseAdminUi: true, impersonating: false }));
vi.mock('../app/auth', () => ({ useAuth: () => ({ user: { id: state.userId }, canUseAdminUi: state.canUseAdminUi }) }));
vi.mock('../app/config', () => ({ getRuntimeConfig: () => ({ apiUrl: 'https://api.example.test' }) }));
vi.mock('../lib/auth/impersonation', () => ({
  browserSessionStorage: () => window.sessionStorage,
  isImpersonating: () => state.impersonating,
}));
vi.mock('./coreRouteComponents', () => ({ DashboardPage: () => <div data-testid="mine">My dashboard</div> }));
function All() {
  const location = useLocation();
  return <div data-testid="all">{location.search + location.hash}</div>;
}
function open() {
  return render(
    <MemoryRouter initialEntries={['/app?view=compact#widgets']}>
      <Routes>
        <Route path="/app" element={<WorkspaceLandingPage />} />
        <Route path="/admin" element={<All />} />
      </Routes>
    </MemoryRouter>
  );
}
beforeEach(() => {
  localStorage.clear();
  state.userId = 10;
  state.canUseAdminUi = true;
  state.impersonating = false;
  savePreferredWorkspace(localStorage, 'https://api.example.test', 10, 'admin');
});
afterEach(cleanup);
it('returns an authorized administrator to the remembered All landing', async () => {
  open();
  expect(await screen.findByTestId('all')).toHaveTextContent('?view=compact#widgets');
});
it('does not apply an administrator preference to another user or a member', () => {
  state.userId = 11;
  open();
  expect(screen.getByTestId('mine')).toBeVisible();
  cleanup();
  state.userId = 10;
  state.canUseAdminUi = false;
  open();
  expect(screen.getByTestId('mine')).toBeVisible();
});
it('defaults impersonation to My and does not overwrite the original account choice', () => {
  state.impersonating = true;
  rememberWorkspaceChoice(10, 'user');
  open();
  expect(screen.getByTestId('mine')).toBeVisible();
  cleanup();
  state.impersonating = false;
  open();
  expect(screen.getByTestId('all')).toBeVisible();
});
