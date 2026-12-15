import React from 'react';

import { useI18n } from '../../../app/i18n';
import { useToasts } from '../../../app/toasts';
import { useUiSettings, type UiThemePreference } from '../../../app/uiSettings';
import { Button } from '../../../components/ui/Button';
import { Select } from '../../../components/ui/Select';
import { isUiThemePreference } from './ProfilePageHelpers';
import { ProfilePreferenceRow } from './ProfilePreferenceRow';

export function ProfileThemePreference() {
  const ui = useUiSettings();
  const { t } = useI18n();
  const toasts = useToasts();
  const selectId = React.useId();
  const descriptionId = React.useId();
  const errorId = React.useId();
  const rowRef = React.useRef<HTMLDivElement>(null);
  const mounted = React.useRef(false);
  const [attempt, setAttempt] = React.useState<{
    value: UiThemePreference;
    status: 'saving' | 'failed';
  } | null>(null);

  // The profile keys this row by principal. Discard feedback from an old row.
  React.useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const { accountTheme, savingAccountTheme, themeOverride } = ui;
  const saving = savingAccountTheme || attempt?.status === 'saving';
  const failed = attempt?.status === 'failed';
  const options = [
    { value: 'system', label: t('settings.theme.system') },
    { value: 'light', label: t('settings.theme.light') },
    { value: 'dark', label: t('settings.theme.dark') },
  ];

  const save = async (value: UiThemePreference) => {
    if (accountTheme === null || saving) return;
    if (value === accountTheme) {
      setAttempt(null);
      return;
    }
    setAttempt({ value, status: 'saving' });
    try {
      await ui.saveAccountTheme(value);
      if (!mounted.current) return;
      setAttempt(null);
      toasts.pushToast({ variant: 'ok', title: t('profile.prefs.theme.save_success') });
    } catch {
      if (mounted.current) setAttempt({ value, status: 'failed' });
    }
  };

  const resetTheme = themeOverride !== null ? (
    <Button
      className="mt-2"
      variant="secondary"
      size="sm"
      onClick={() => {
        const select = document.getElementById(selectId);
        select?.focus();
        if (!select || document.activeElement !== select) rowRef.current?.focus();
        ui.clearThemeOverride();
      }}
      testId="prefs.theme.account"
    >
      {t('settings.theme.use_account')}
    </Button>
  ) : null;

  if (accountTheme === null) {
    const label = t('settings.theme.browser');
    const loading = ui.sync.mode === 'server' && ui.sync.status === 'loading';
    return (
      <ProfilePreferenceRow
        label={label}
        description={loading ? t('common.loading') : t('profile.prefs.theme.unavailable')}
        descriptionId={descriptionId}
        afterDescription={resetTheme}
        focusRef={rowRef}
      >
        <Select
          selectId={selectId}
          value={ui.settings.theme}
          options={options}
          ariaLabel={label}
          ariaDescribedBy={descriptionId}
          onChange={(event) => {
            const value = event.target.value;
            if (isUiThemePreference(value)) ui.setTheme(value);
          }}
          testId="prefs.theme"
        />
      </ProfilePreferenceRow>
    );
  }

  const label = t('profile.prefs.theme.account');
  return (
    <ProfilePreferenceRow
      label={label}
      description={themeOverride === null ? t('profile.prefs.theme.account_desc') : (
        <span data-testid="prefs.theme.override">{t('profile.prefs.theme.override')}</span>
      )}
      descriptionId={descriptionId}
      afterDescription={resetTheme}
      focusRef={rowRef}
    >
      <Select
        selectId={selectId}
        value={attempt?.value ?? accountTheme}
        options={options}
        ariaLabel={label}
        ariaDescribedBy={failed ? `${descriptionId} ${errorId}` : descriptionId}
        ariaInvalid={failed || undefined}
        disabled={saving}
        onChange={(event) => {
          const value = event.target.value;
          if (isUiThemePreference(value)) void save(value);
        }}
        testId="prefs.theme"
      />
      {saving ? <div className="mt-1 text-xs text-muted" role="status">{t('common.saving')}</div> : null}
      {failed ? (
        <div className="mt-2 space-y-2">
          <div id={errorId} role="alert" className="border-l-2 border-danger pl-2 text-xs font-medium text-fg">
            <div>{t('profile.prefs.theme.save_failed')}</div>
            <div>{t('profile.prefs.theme.saved', { theme: t(`settings.theme.${accountTheme}`) })}</div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void save(attempt.value)}
            testId="prefs.theme.retry"
          >
            {t('common.retry')}
          </Button>
        </div>
      ) : null}
    </ProfilePreferenceRow>
  );
}
