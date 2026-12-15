import React from 'react';
import { Monitor, Moon, Sun, UserRound, type LucideIcon } from 'lucide-react';

import type { UiThemePreference } from '../../app/uiSettings';
import { clsx } from '../ui/clsx';

const themes = [
  { value: 'system', icon: Monitor },
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
] as const;

type ThemeChoice = {
  id: UiThemePreference | 'account';
  icon: LucideIcon;
  label: string;
  pressed: boolean;
  onSelect: () => void;
};

type ThemeSwitcherProps = {
  onSetTheme: (theme: UiThemePreference) => void;
  t: (key: string) => string;
  testId: string;
} & (
  | { preference: UiThemePreference; mobile?: boolean; account?: never }
  | {
      preference: UiThemePreference | null;
      mobile?: never;
      account: { available: boolean; onSelect: () => void };
    }
);

export function ThemeSwitcher({ preference, onSetTheme, t, testId, mobile, account }: ThemeSwitcherProps) {
  const accountChoice = account && (account.available || preference !== null) ? account : undefined;
  const targetSize = mobile
    ? 'min-h-11 min-w-11'
    : 'min-h-8 min-w-8 [@media(any-pointer:coarse)]:min-h-11 [@media(any-pointer:coarse)]:min-w-11';

  const choices = themes.map<ThemeChoice>(({ value, icon }) => ({
    id: value,
    icon,
    label: t(`settings.theme.${value}`),
    pressed: preference === value,
    onSelect: () => onSetTheme(value),
  }));
  if (accountChoice) {
    choices.push({
      id: 'account',
      icon: UserRound,
      label: t('settings.theme.use_account'),
      pressed: preference === null,
      onSelect: accountChoice.onSelect,
    });
  }

  return (
    <div
      role="group"
      aria-label={t(account ? 'settings.theme.browser' : 'settings.theme.label')}
      className={clsx(
        'grid',
        accountChoice ? 'grid-cols-4' : 'grid-cols-3',
        account
          ? 'mt-1 gap-0.5'
          : clsx('rounded-lg border border-border bg-overlay-surface shadow-card', mobile ? 'p-0.5' : 'gap-1 p-1')
      )}
      data-testid={testId}
    >
      {choices.map(({ id, icon: Icon, label, pressed, onSelect }) => (
        <button
          key={id}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={pressed}
          data-testid={`${testId}.${id}`}
          onClick={onSelect}
          className={clsx(
            'inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors',
            'focus:outline-none focus:ring-2 focus:ring-focus/35 focus:ring-offset-2 focus:ring-offset-bg',
            targetSize,
            pressed ? 'bg-accent text-accent-fg hover:bg-accent-hover' : 'text-muted hover:bg-surface-2 hover:text-fg'
          )}
        >
          <Icon size={16} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
