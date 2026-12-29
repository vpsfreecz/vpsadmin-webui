import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminUserLifecyclePrediction } from './AdminUserLifecyclePrediction';

vi.mock('../../../../app/accountTimeZone', () => ({ useServerTimeZone: () => 'Europe/Prague' }));
vi.mock('../../../../app/i18n', async () => {
  const { enAdmin_user } = await import('../../../../i18n/locales/en/admin/user');
  return {
    useI18n: () => ({
      lang: 'en',
      t: (key: string, vars?: Record<string, unknown>) => {
        const text = enAdmin_user[key as keyof typeof enAdmin_user] ?? key;
        return text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars?.[name] ?? name));
      },
    }),
  };
});

afterEach(() => vi.useRealTimers());
const props = {
  state: 'active',
  expiration: '2026-11-30T00:00:00Z',
  createdAt: '2020-01-01T00:00:00Z',
  valid: true,
  unsaved: false,
};

describe('administrator lifecycle prediction', () => {
  it('distinguishes an estimate from actual state and marks unsaved preview without mutations', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));
    const view = render(<AdminUserLifecyclePrediction {...props} />);
    expect(screen.getByTestId('admin.user.lifecycle.forecast')).toHaveTextContent('Expected account suspension');
    expect(screen.getByTestId('admin.user.lifecycle.forecast').children).toHaveLength(2);
    expect(screen.getByTestId('admin.user.lifecycle.forecast.date')).toHaveTextContent('Europe/Prague');
    expect(screen.queryByText('Unsaved preview')).not.toBeInTheDocument();
    view.rerender(<AdminUserLifecyclePrediction {...props} unsaved state="suspended" />);
    expect(screen.getByText('Unsaved preview')).toBeInTheDocument();
    expect(screen.getByText('Expected deactivation (soft_delete)')).toBeInTheDocument();
    expect(screen.getByText(/eligibility deadline has passed/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('never describes hard deletion as an automatically scheduled appointment', () => {
    render(<AdminUserLifecyclePrediction {...props} state="soft_delete" />);
    expect(
      screen.getByText(/default backend schedule does not enable automatic permanent removal/)
    ).toBeInTheDocument();
    expect(screen.getByText('Eligible for permanent removal (hard_delete)')).toBeInTheDocument();
  });
  it('removes stale dates when expiration becomes invalid or empty', () => {
    const view = render(<AdminUserLifecyclePrediction {...props} />);
    expect(screen.getByTestId('admin.user.lifecycle.forecast.date')).toBeInTheDocument();
    view.rerender(<AdminUserLifecyclePrediction {...props} valid={false} expiration={null} unsaved />);
    expect(screen.queryByTestId('admin.user.lifecycle.forecast.date')).not.toBeInTheDocument();
    expect(screen.getByText('Enter a valid expiration to show the next transition.')).toBeInTheDocument();
    view.rerender(<AdminUserLifecyclePrediction {...props} expiration={null} unsaved />);
    expect(screen.getByText('No automatic transition without an expiration.')).toBeInTheDocument();
  });
});
