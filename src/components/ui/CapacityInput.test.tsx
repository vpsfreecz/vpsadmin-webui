// i18n-ignore-file
import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CapacityInput } from './CapacityInput';
import { enCommon_base } from '../../i18n/locales/en/common/base';

vi.mock('../../app/i18n', () => ({
  useI18n: () => ({
    t: (key: string, vars?: Record<string, unknown>) => {
      let value = (enCommon_base as Record<string, string>)[key] ?? key;
      for (const [k, v] of Object.entries(vars ?? {})) value = value.replaceAll(`{${k}}`, String(v));
      return value;
    },
  }),
}));

describe('CapacityInput', () => {
  it('changes only the display unit without editing a non-GiB-aligned draft', () => {
    const change = vi.fn();
    render(<CapacityInput value="1537" onChange={change} label="Memory" testId="capacity" />);
    fireEvent.change(screen.getByTestId('capacity.unit'), { target: { value: 'GiB' } });
    expect(screen.getByRole('spinbutton', { name: 'Memory (GiB)' })).toHaveValue(1.5009765625);
    fireEvent.change(screen.getByTestId('capacity.unit'), { target: { value: 'MiB' } });
    expect(screen.getByTestId('capacity')).toHaveValue(1537);
    expect(change).not.toHaveBeenCalled();
  });
  it('keeps canonical MiB, preserves decimal editing, and rejects fractional MiB', () => {
    let canonical = '4096';
    function Harness() {
      const [value, setValue] = useState(canonical);
      return (
        <CapacityInput
          value={value}
          onChange={(next) => {
            canonical = next;
            setValue(next);
          }}
          label="Memory"
          testId="capacity"
        />
      );
    }
    render(<Harness />);
    fireEvent.change(screen.getByTestId('capacity.unit'), { target: { value: 'GiB' } });
    fireEvent.change(screen.getByTestId('capacity'), { target: { value: '1.50' } });
    expect(canonical).toBe('1536');
    fireEvent.change(screen.getByTestId('capacity'), { target: { value: '0.1' } });
    expect(canonical).toBe('102.4');
    expect(screen.getByTestId('capacity')).toBeInvalid();
    expect(screen.getByRole('alert')).toHaveTextContent('whole number of MiB');
    fireEvent.change(screen.getByTestId('capacity'), { target: { value: '' } });
    expect(canonical).toBe('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('renders new presets and reset values in the chosen unit without replaying edits', () => {
    const change = vi.fn();
    const { rerender } = render(<CapacityInput value="4096" onChange={change} label="Memory" testId="capacity" />);
    fireEvent.change(screen.getByTestId('capacity.unit'), { target: { value: 'GiB' } });
    rerender(<CapacityInput value="16384" onChange={change} label="Memory" testId="capacity" />);
    expect(screen.getByTestId('capacity')).toHaveValue(16);
    expect(change).not.toHaveBeenCalled();
  });
  it('converts constraints and disables both controls while pending', () => {
    render(
      <CapacityInput
        value="4096"
        onChange={vi.fn()}
        label="Memory"
        testId="capacity"
        minMiB={1024}
        maxMiB={131072}
        defaultUnit="GiB"
        disabled
      />
    );
    expect(screen.getByTestId('capacity')).toHaveAttribute('min', '1');
    expect(screen.getByTestId('capacity')).toHaveAttribute('max', '128');
    expect(screen.getByTestId('capacity')).toBeDisabled();
    expect(screen.getByTestId('capacity.unit')).toBeDisabled();
  });
  it('preserves a parent validator rejection independently of numeric precision and unit choice', () => {
    const change = vi.fn();
    const view = render(<CapacityInput value="4096" onChange={change} label="Disk" testId="capacity" ariaInvalid />);
    expect(screen.getByTestId('capacity')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.change(screen.getByTestId('capacity.unit'), { target: { value: 'GiB' } });
    expect(screen.getByTestId('capacity')).toHaveValue(4);
    expect(screen.getByTestId('capacity')).toHaveAttribute('aria-invalid', 'true');
    expect(change).not.toHaveBeenCalled();
    view.rerender(<CapacityInput value="4096" onChange={change} label="Disk" testId="capacity" ariaInvalid={false} />);
    expect(screen.getByTestId('capacity')).toHaveAttribute('aria-invalid', 'false');
  });
});
