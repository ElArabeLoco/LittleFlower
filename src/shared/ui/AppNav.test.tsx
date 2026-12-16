import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider,
} from '@tanstack/react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/shared/i18n/I18nContext';
import { AppNav } from './AppNav';
import { SPENDING_VIEW_STORAGE_KEY } from './navTabs';

vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ session: { email: 'a@b.c' } }) }));

const PATHS = ['/home', '/dashboard', '/month', '/anual', '/transactions', '/finances', '/settings'];

/** The app's paths, each page rendering its own bar as the real ones do. */
async function openAt(path: string) {
  const root = createRootRoute({ component: Outlet });
  const routes = PATHS.map(p => createRoute({ getParentRoute: () => root, path: p, component: AppNav }));
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(<I18nProvider><RouterProvider router={router as never} /></I18nProvider>);
  await screen.findByRole('navigation');
  return router;
}

const tab = (name: string) => screen.getByRole('link', { name });

async function tap(name: string, path: string) {
  fireEvent.click(tab(name));
  await waitFor(() => expect(tab(name)).toHaveAttribute('aria-current', 'page'));
  await waitFor(() => expect(tab(name)).toHaveAttribute('href', path));
}

describe('AppNav: Gastos opens the view used last', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('lf:language', 'es');
    window.scrollTo = vi.fn() as never;
  });
  afterEach(cleanup);

  it('opens the month when no view has been used yet', async () => {
    await openAt('/home');
    expect(tab('Gastos')).toHaveAttribute('href', '/month');
  });

  it('returns to the year in one tap from another tab', async () => {
    const router = await openAt('/anual');
    await tap('Finanzas', '/finances');
    expect(tab('Gastos')).toHaveAttribute('href', '/anual');
    await tap('Gastos', '/anual');
    expect(router.state.location.pathname).toBe('/anual');
  });

  it('goes back to the month once the month is the view used last', async () => {
    localStorage.setItem(SPENDING_VIEW_STORAGE_KEY, '/anual');
    await openAt('/month');
    await tap('Inicio', '/home');
    expect(tab('Gastos')).toHaveAttribute('href', '/month');
  });

  it('remembers the year after the app is closed and opened again', async () => {
    await openAt('/anual');
    cleanup();
    await openAt('/home');
    expect(tab('Gastos')).toHaveAttribute('href', '/anual');
  });

  it('keeps the year while visiting the list of expenses', async () => {
    localStorage.setItem(SPENDING_VIEW_STORAGE_KEY, '/anual');
    await openAt('/transactions');
    expect(tab('Gastos')).toHaveAttribute('href', '/anual');
    expect(localStorage.getItem(SPENDING_VIEW_STORAGE_KEY)).toBe('/anual');
  });

  it('falls back to the month when the stored value is unknown', async () => {
    localStorage.setItem(SPENDING_VIEW_STORAGE_KEY, '/login');
    await openAt('/home');
    expect(tab('Gastos')).toHaveAttribute('href', '/month');
  });

  it('leaves the other tabs where they were', async () => {
    await openAt('/anual');
    expect(tab('Inicio')).toHaveAttribute('href', '/home');
    expect(tab('Gráficas')).toHaveAttribute('href', '/dashboard');
    expect(tab('Finanzas')).toHaveAttribute('href', '/finances');
    expect(tab('Perfil')).toHaveAttribute('href', '/settings');
  });
});
