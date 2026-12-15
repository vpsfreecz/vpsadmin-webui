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
  const errorId = React.useId();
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

  const { accountTheme, savingAccountTheme } = ui;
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

  const label = t('profile.prefs.theme.account');
  return (
    <ProfilePreferenceRow label={label}>
      {accountTheme === null ? (
        <div role="status" className="text-sm text-muted" data-testid="prefs.theme.status">
          {t(ui.sync.status === 'loading' ? 'common.loading' : 'profile.prefs.theme.unavailable')}
        </div>
      ) : (
        <>
          <Select
            value={attempt?.value ?? accountTheme}
            options={options}
            ariaLabel={label}
            ariaDescribedBy={failed ? errorId : undefined}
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
        </>
      )}
    </ProfilePreferenceRow>
  );
}
