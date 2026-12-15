import React, { useRef, useState } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { searchUserObjects } from '../../lib/search/userGlobalSearch';
import { AppHeader } from './AppHeader';

vi.mock('../../app/auth', () => ({
  useAuth: () => ({
    canUseAdminUi: false,
    user: { id: 53, preferred_session_length: 40 * 60 },
  }),
}));

vi.mock('../../app/appMode', () => ({
  useAppMode: () => ({ basePath: '/app' }),
}));

vi.mock('../../app/objectScope', () => ({
  useObjectScope: () => ({ mineUserId: 53 }),
}));

vi.mock('../../lib/search/userGlobalSearch', () => ({
  searchUserObjects: vi.fn(),
}));

function t(key: any, vars?: Record<string, unknown>): string {
  const translations: Record<string, string> = {
    'auth.session_idle.menu_label': 'Inactivity limit',
    'auth.session_remaining.minutes': `${vars?.['minutes'] ?? ''} min`,
    'common.open_tasks': 'Open tasks',
    'nav.open': 'Open navigation',
    'search.inline.placeholder': 'Search',
    'palette.group.vps': 'VPS',
    'palette.loading': 'Loading…',
    'palette.error_prefix': 'Search failed',
    'palette.empty.no_results': 'No results',
    'palette.empty.type_to_search': 'Type to search',
    'palette.shortcut_title': 'Shortcut',
    'search.inline.aria': 'Search objects',
    'settings.language.cs': 'CS',
    'settings.language.en': 'EN',
    'settings.language.label': 'Language',
    'settings.language.system': 'System',
    'scope.indicator.my_short': 'Mine',
    'scope.indicator.admin_short': 'All',
    'settings.scope.label': 'Scope',
    'settings.scope.mine': 'Mine',
    'settings.scope.all': 'All',
    'settings.theme.dark': 'Dark',
    'settings.theme.browser': 'Browser theme',
    'settings.theme.light': 'Light',
    'settings.theme.system': 'Auto',
    'settings.theme.use_account': 'Use account theme',
    'tasks.title': 'Tasks',
    'user_menu.account': 'Account',
    'user_menu.logout': 'Logout',
    'user_menu.account_for': 'Account: {login}',
  };

  return (translations[String(key)] ?? String(key)).replace('{login}', String(vars?.['login'] ?? ''));
}

function HeaderHarness(props: {
  onGoToProfile?: () => void;
  role?: 'admin' | 'support' | 'user';
  accountThemeAvailable?: boolean;
  mode?: 'user' | 'admin';
} = {}) {
  const syncRef = useRef<HTMLDivElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [themeOverride, setThemeOverride] = useState<'system' | 'light' | 'dark' | null>(null);

  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AppHeader
          t={t}
          mode={props.mode ?? 'user'}
          canSwitchMode={props.role === 'admin' || props.role === 'support'}
          showSyncIndicator={false}
          syncRef={syncRef}
          syncOpen={syncOpen}
          setSyncOpen={setSyncOpen}
          syncStatus="offline"
          syncTitle="Offline"
          syncBody="Offline"
          syncError={null}
          onRetrySync={() => undefined}
          tasksFailedCount={0}
          tasksActiveCount={0}
          onOpenTasks={() => undefined}
          userMenuRef={userMenuRef}
          userMenuOpen={userMenuOpen}
          setUserMenuOpen={setUserMenuOpen}
          authLogin="KerryCZE"
          authRole={props.role ?? 'user'}
          sessionExpiresAt={Date.now() + 40 * 60_000}
          themeOverride={themeOverride}
          accountThemeAvailable={props.accountThemeAvailable ?? true}
          onUseAccountTheme={() => setThemeOverride(null)}
          language="cs"
          onSetTheme={setThemeOverride}
          onSetLanguage={() => undefined}
          onGoToOtherMode={() => undefined}
          onGoToProfile={props.onGoToProfile ?? (() => undefined)}
          loginLogoutHref="/logout"
        />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="shell.location-path">{location.pathname}{location.hash}</output>;
}

describe('AppHeader', () => {
  const originalScrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
  const scrollIntoView = vi.fn();

  afterAll(() => {
    if (originalScrollIntoView) {
      Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScrollIntoView);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });

  beforeEach(() => {
    // JSDOM does not implement the browser scrolling API used by active results.
    scrollIntoView.mockReset();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true, value: scrollIntoView,
    });
    vi.mocked(searchUserObjects).mockReset();
  });



  it('anchors interface preferences inside the navigation', () => {
    render(<HeaderHarness />);

    fireEvent.click(screen.getByTestId('shell.user-menu-button'));

    const menu = screen.getByTestId('shell.interface-preferences');
    expect(menu).toHaveClass('left-0');
    expect(menu).toHaveClass('top-[calc(100%+0.5rem)]');
    expect(menu.className).not.toContain('top-full');
    expect(menu.className).not.toContain('mt-2');
  });

  it('dismisses interface preferences with Escape and restores nickname focus', () => {
    render(<HeaderHarness />);
    const trigger = screen.getByTestId('shell.user-menu-button');
    fireEvent.click(trigger);
    const menu = screen.getByTestId('shell.interface-preferences');
    menu.querySelector('button')?.focus();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('shell.interface-preferences')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('distinguishes browser Auto from following the account', () => {
    render(<HeaderHarness />);
    fireEvent.click(screen.getByTestId('shell.user-menu-button'));

    const auto = screen.getByRole('button', { name: 'Auto' });
    const account = screen.getByRole('button', { name: 'Use account theme' });
    expect(account).toHaveAttribute('aria-pressed', 'true');
    expect(auto).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(auto);
    expect(auto).toHaveAttribute('aria-pressed', 'true');
    expect(account).toHaveAttribute('aria-pressed', 'false');

    account.focus();
    fireEvent.click(account);
    expect(account).toHaveFocus();
    expect(account).toHaveAttribute('aria-pressed', 'true');
    expect(auto).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps the browser override reset available during an account theme load failure', () => {
    render(<HeaderHarness accountThemeAvailable={false} />);
    const trigger = screen.getByTestId('shell.user-menu-button');
    fireEvent.click(trigger);
    const group = screen.getByRole('group', { name: 'Browser theme' });
    const themeChoices = within(group);

    expect(themeChoices.getAllByRole('button')).toHaveLength(3);
    const dark = themeChoices.getByRole('button', { name: 'Dark' });
    fireEvent.click(dark);
    expect(dark).toHaveAttribute('aria-pressed', 'true');
    const reset = themeChoices.getByRole('button', { name: 'Use account theme' });
    expect(reset).toHaveAttribute('title', 'Use account theme');
    expect(reset).toHaveAttribute('aria-pressed', 'false');

    reset.focus();
    fireEvent.click(reset);
    expect(dark).toHaveAttribute('aria-pressed', 'false');
    expect(reset).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('reveals Account and logout through the nickname button', () => {
    const onGoToProfile = vi.fn();
    render(<HeaderHarness onGoToProfile={onGoToProfile} />);
    const account = screen.getByRole('button', { name: 'Account: KerryCZE' });
    expect(account).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Logout' })).not.toBeInTheDocument();
    fireEvent.click(account);
    expect(onGoToProfile).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Logout' })).toHaveAttribute('href', '/logout');
    fireEvent.click(screen.getByTestId('shell.user-menu.account'));
    expect(onGoToProfile).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('shell.interface-preferences')).not.toBeInTheDocument();
  });

  it.each(['user', 'support', 'admin'] as const)('shows the sidebar view controls only for administrators (%s)', (role) => {
    const view = render(<HeaderHarness role={role} />);
    fireEvent.click(screen.getByTestId('shell.user-menu-button'));
    const badge = screen.queryByTestId('scope.indicator');
    const choice = screen.queryByTestId('shell.interface-preferences.scope.all');

    if (role === 'admin') {
      expect(badge).toHaveTextContent(/^Mine$/);
      expect(choice).toHaveAttribute('aria-pressed', 'false');
      view.rerender(<HeaderHarness role={role} mode="admin" />);
      expect(badge).toHaveTextContent(/^All$/);
      expect(choice).toHaveAttribute('aria-pressed', 'true');
    } else {
      expect(badge).not.toBeInTheDocument();
      expect(choice).not.toBeInTheDocument();
    }
  });

  it('does not briefly show 41 minutes when a 40-minute deadline renews between ticks', () => {
    vi.useFakeTimers();
    try {
      const view = render(<HeaderHarness />);
      expect(screen.getByTestId('shell.session-remaining')).toHaveTextContent('40 min');
      act(() => vi.advanceTimersByTime(500));
      view.rerender(<HeaderHarness />);
      expect(screen.getByTestId('shell.session-remaining')).toHaveTextContent('40 min');
      view.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens session length on the current page without opening the account menu', () => {
    render(<HeaderHarness />);

    expect(screen.getByTestId('shell.session-remaining')).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByTestId('shell.session-remaining'));
    expect(screen.getByTestId('shell.location-path')).toHaveTextContent(/^\/$/);
    expect(screen.getByTestId('shell.session-length.popover')).toBeInTheDocument();
    expect(screen.getByTestId('shell.session-length.input')).toHaveValue(40);
    fireEvent.click(screen.getByText('common.cancel'));
    expect(screen.queryByTestId('shell.user-menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('shell.user-menu-button'));
    expect(screen.getByTestId('shell.interface-preferences')).toBeInTheDocument();
    expect(screen.queryByTestId('shell.user-menu.session-remaining')).not.toBeInTheDocument();
  });

  it('exposes inline results as a keyboard-controlled combobox and collapses cleanly on Escape', async () => {
    vi.mocked(searchUserObjects).mockResolvedValue([
      {
        key: 'vps:11',
        group: 'vps',
        primary: 'mail.example',
        secondary: 'VPS #11',
        href: '/app/vps/11',
        id: 11,
        resource: 'Vps',
        raw: {},
      },
      {
        key: 'vps:12',
        group: 'vps',
        primary: 'web.example',
        secondary: 'VPS #12',
        href: '/app/vps/12',
        id: 12,
        resource: 'Vps',
        raw: {},
      },
    ]);
    render(<HeaderHarness />);

    const input = screen.getByRole('combobox', { name: 'Search objects' });
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    expect(input).toHaveAttribute('aria-controls', 'global-search-inline-listbox');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-activedescendant');

    input.focus();
    fireEvent.change(input, { target: { value: 'example' } });

    const pendingStatus = screen.getByTestId('shell.inline-search.status');
    expect(pendingStatus).toHaveTextContent('Loading…');
    expect(pendingStatus).not.toHaveTextContent('No results');
    expect(input).toHaveAttribute('aria-busy', 'true');

    const listbox = await screen.findByRole('listbox', { name: 'Search objects' });
    expect(listbox).toHaveAttribute('id', 'global-search-inline-listbox');

    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveAttribute('id', 'global-search-inline-listbox-option-0');
    expect(options[1]).toHaveAttribute('id', 'global-search-inline-listbox-option-1');
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
      expect(input).toHaveAttribute('aria-activedescendant', options[0]?.id);
      expect(options[0]).toHaveAttribute('aria-selected', 'true');
    });

    scrollIntoView.mockClear();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    expect(scrollIntoView.mock.contexts[0]).toBe(options[1]);
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-activedescendant', options[1]?.id);
    expect(options[0]).toHaveAttribute('aria-selected', 'false');
    expect(options[1]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveFocus();
    expect(input).toHaveValue('example');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-activedescendant');
    expect(screen.queryByRole('listbox', { name: 'Search objects' })).not.toBeInTheDocument();
  });

  it('announces loading, empty, and error states without exposing an empty listbox', async () => {
    let resolveSearch!: (value: Awaited<ReturnType<typeof searchUserObjects>>) => void;
    vi.mocked(searchUserObjects)
      .mockImplementationOnce(() => new Promise((resolve) => {
        resolveSearch = resolve;
      }))
      .mockRejectedValueOnce(new Error('offline'));
    render(<HeaderHarness />);

    const input = screen.getByRole('combobox', { name: 'Search objects' });
    input.focus();
    fireEvent.change(input, { target: { value: 'pending' } });

    const loadingStatus = screen.getByTestId('shell.inline-search.status');
    expect(loadingStatus).toHaveTextContent('Loading…');
    expect(loadingStatus).not.toHaveTextContent('No results');
    expect(searchUserObjects).not.toHaveBeenCalled();
    expect(loadingStatus).toHaveAttribute('id', 'global-search-inline-status');
    expect(loadingStatus).toHaveAttribute('role', 'status');
    expect(loadingStatus).toHaveAttribute('aria-live', 'polite');
    expect(loadingStatus).not.toHaveAttribute('aria-busy');
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'global-search-inline-status');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    await waitFor(() => expect(searchUserObjects).toHaveBeenCalledTimes(1));
    expect(loadingStatus).toHaveTextContent('Loading…');
    expect(input).toHaveAttribute('aria-busy', 'true');

    await act(async () => resolveSearch([]));

    await waitFor(() => expect(loadingStatus).toHaveTextContent('No results'));
    expect(loadingStatus).not.toHaveAttribute('aria-busy');
    expect(input).not.toHaveAttribute('aria-busy');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'failure' } });

    expect(loadingStatus).toHaveTextContent('Loading…');
    expect(loadingStatus).not.toHaveTextContent('No results');
    expect(loadingStatus).not.toHaveTextContent('Search failed');
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(searchUserObjects).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(loadingStatus).toHaveTextContent('Search failed: offline'));
    expect(loadingStatus).toHaveAttribute('role', 'status');
    expect(loadingStatus).toHaveAttribute('aria-live', 'polite');
    expect(input).toHaveAttribute('aria-describedby', 'global-search-inline-status');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('does not submit a stale result while a replacement query is pending', async () => {
    let resolveReplacement!: (value: Awaited<ReturnType<typeof searchUserObjects>>) => void;
    vi.mocked(searchUserObjects)
      .mockResolvedValueOnce([
        {
          key: 'vps:11',
          group: 'vps',
          primary: 'mail.example',
          secondary: 'VPS #11',
          href: '/app/vps/11',
          id: 11,
          resource: 'Vps',
          raw: {},
        },
        {
          key: 'vps:12',
          group: 'vps',
          primary: 'web.example',
          secondary: 'VPS #12',
          href: '/app/vps/12',
          id: 12,
          resource: 'Vps',
          raw: {},
        },
      ])
      .mockImplementationOnce(() => new Promise((resolve) => {
        resolveReplacement = resolve;
      }));
    render(<HeaderHarness />);

    const input = screen.getByRole('combobox', { name: 'Search objects' });
    input.focus();
    fireEvent.change(input, { target: { value: 'mail' } });
    await screen.findByRole('option', { name: /mail\.example/i });
    expect(input).toHaveAttribute('aria-expanded', 'true');

    fireEvent.change(input, { target: { value: 'replacement' } });
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();

    await waitFor(() => expect(searchUserObjects).toHaveBeenCalledTimes(2));
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.submit(screen.getByTestId('shell.inline-search'));

    expect(screen.getByTestId('shell.location-path')).toHaveTextContent('/');
    expect(input).toHaveValue('replacement');
    expect(input).toHaveFocus();

    await act(async () => resolveReplacement([
      {
        key: 'vps:21',
        group: 'vps',
        primary: 'replacement-one.example',
        secondary: 'VPS #21',
        href: '/app/vps/21',
        id: 21,
        resource: 'Vps',
        raw: {},
      },
      {
        key: 'vps:22',
        group: 'vps',
        primary: 'replacement-two.example',
        secondary: 'VPS #22',
        href: '/app/vps/22',
        id: 22,
        resource: 'Vps',
        raw: {},
      },
    ]));

    const replacementOptions = await screen.findAllByRole('option');
    expect(replacementOptions).toHaveLength(2);
    expect(replacementOptions[0]).toHaveAttribute('aria-selected', 'true');
    expect(replacementOptions[1]).toHaveAttribute('aria-selected', 'false');
    expect(input).toHaveAttribute('aria-activedescendant', replacementOptions[0]?.id);
  });
});
