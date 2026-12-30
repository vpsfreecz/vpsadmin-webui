import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

import { VpsConfigActionBar } from './VpsConfigurationPrimitives';

vi.mock('../../../app/i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params?.['n'] === undefined ? key : `${key}:${String(params['n'])}`,
  }),
}));

describe('VpsConfigActionBar', () => {
  it('keeps the clean form disabled without claiming unsaved changes', () => {
    render(<VpsConfigActionBar changeCount={0} pending={false} saveDisabled onReset={vi.fn()} onSave={vi.fn()} />);

    expect(screen.getByTestId('vps.config.header.save')).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('vps.config.actions.clean');
    expect(screen.queryByText('vps.config.unsaved:0')).not.toBeInTheDocument();
  });

  it('keeps the shared reset and save actions reachable for every viewport', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    const onSave = vi.fn();

    render(
      <VpsConfigActionBar changeCount={2} pending={false} saveDisabled={false} onReset={onReset} onSave={onSave} />
    );

    const bar = screen.getByTestId('vps.config.actions');
    expect(bar).toContainElement(screen.getByTestId('vps.config.header.save'));
    expect(screen.getByRole('status')).toHaveTextContent('vps.config.actions.scope');
    expect(screen.getByText('vps.config.unsaved:2')).toBeVisible();

    await user.click(screen.getByTestId('vps.config.header.reset'));
    await user.click(screen.getByTestId('vps.config.header.save'));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('shows invalid draft feedback without claiming the form is clean', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    const onSave = vi.fn();
    render(
      <VpsConfigActionBar
        changeCount={0}
        validationError="CPU must be a positive number."
        pending={false}
        saveDisabled
        onReset={onReset}
        onSave={onSave}
      />
    );
    expect(screen.getByRole('status')).toHaveTextContent('CPU must be a positive number.');
    expect(screen.queryByText('vps.config.actions.clean')).not.toBeInTheDocument();
    expect(screen.getByTestId('vps.config.header.save')).toBeDisabled();
    await user.click(screen.getByTestId('vps.config.header.save'));
    await user.click(screen.getByTestId('vps.config.header.reset'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('preserves the shared disabled-reason behavior', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    render(
      <VpsConfigActionBar
        changeCount={1}
        pending={false}
        saveDisabled
        disabledReason={{ titleKey: 'gate.blocked.title', descriptionKey: 'gate.blocked.body' }}
        onReset={vi.fn()}
        onSave={onSave}
      />
    );

    const save = screen.getByTestId('vps.config.header.save');
    expect(save).toHaveAttribute('aria-disabled', 'true');
    await user.click(save);
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText('gate.blocked.title')).toBeVisible();
  });
});
