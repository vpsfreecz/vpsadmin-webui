import React from 'react';
import { useI18n } from '../../../../app/i18n';
import { useServerTimeZone } from '../../../../app/accountTimeZone';
import { formatDateTimeInTimeZone } from '../../../../lib/format';
import { forecastUserLifecycle } from './AdminUserLifecycleForecast';

export function AdminUserLifecyclePrediction(props: {
  state: string;
  expiration: string | null;
  createdAt: unknown;
  valid: boolean;
  unsaved: boolean;
}) {
  const { t, lang } = useI18n();
  const timeZone = useServerTimeZone();
  const now = Date.now();
  const forecast = props.valid
    ? forecastUserLifecycle(props.state, props.expiration, props.createdAt, timeZone, now)
    : null;
  const terminal = props.state === 'hard_delete' || props.state === 'deleted';
  const title = terminal
    ? 'terminal'
    : !props.valid
      ? 'invalid'
      : !props.expiration
        ? 'none'
        : forecast
          ? forecast.nextState
          : 'unknown';
  return (
    <div
      className="mt-2 space-y-1 rounded-lg border border-border bg-surface p-3 text-xs text-muted"
      id="admin-user-expiration-forecast"
      data-testid="admin.user.lifecycle.forecast"
      aria-live="polite"
    >
      {props.unsaved ? <div className="font-semibold text-fg">{t('admin.user.lifecycle.forecast.unsaved')}</div> : null}
      <div className="font-semibold text-fg">{t(`admin.user.lifecycle.forecast.${title}`)}</div>
      {forecast ? (
        <>
          <div className="font-semibold text-fg" data-testid="admin.user.lifecycle.forecast.date">
            {formatDateTimeInTimeZone(forecast.expectedAt ?? forecast.eligibleAt, timeZone, lang)} ({timeZone})
          </div>
          {forecast.expectedAt ? (
            <div>
              {t('admin.user.lifecycle.forecast.eligible', {
                date: formatDateTimeInTimeZone(forecast.eligibleAt, timeZone, lang),
              })}
            </div>
          ) : null}
          {forecast.graceDays > 0 ? (
            <div>{t('admin.user.lifecycle.forecast.grace', { days: forecast.graceDays })}</div>
          ) : null}
          {forecast.nextState === 'hard_delete' ? (
            <div>{t('admin.user.lifecycle.forecast.no_timer')}</div>
          ) : (
            <div>
              {t('admin.user.lifecycle.forecast.schedule', {
                schedule: t(`admin.user.lifecycle.forecast.schedule.${forecast.nextState}`),
              })}
            </div>
          )}
          {forecast.expectedAt && Date.parse(forecast.eligibleAt) < now ? (
            <div className="font-semibold text-fg">{t('admin.user.lifecycle.forecast.overdue')}</div>
          ) : null}
          <div>{t('admin.user.lifecycle.forecast.reason')}</div>
        </>
      ) : null}
    </div>
  );
}
