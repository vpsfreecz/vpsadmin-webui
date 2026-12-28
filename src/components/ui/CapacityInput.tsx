import React, { useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '../../app/i18n';
import { capacityForDisplay, capacityInMiB, isWholeMiB, type CapacityUnit } from '../../lib/capacityUnits';
import { Input } from './Input';
import { Select } from './Select';

/** Values and changes use API MiB; changing the display unit never edits the draft. */
export function CapacityInput(props: {
  value: string;
  onChange: (valueMiB: string) => void;
  label: string;
  testId: string;
  minMiB?: number;
  maxMiB?: number;
  disabled?: boolean;
  ariaInvalid?: boolean;
  defaultUnit?: CapacityUnit;
}) {
  const { t } = useI18n();
  const [unit, setUnit] = useState<CapacityUnit>(props.defaultUnit ?? 'MiB');
  const [draft, setDraft] = useState<{ raw: string; mib: string; unit: CapacityUnit } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const errorId = useId();
  const precisionInvalid = Boolean(props.value.trim()) && !isWholeMiB(props.value);
  const invalid = precisionInvalid || props.ariaInvalid === true;
  const error = precisionInvalid ? t('common.capacity.invalid') : '';
  const factor = unit === 'GiB' ? 1024 : 1;
  const value =
    draft?.mib === props.value && (draft.unit === unit || !Number.isFinite(Number(props.value)))
      ? draft.raw
      : capacityForDisplay(props.value, unit);
  useEffect(() => {
    inputRef.current?.setCustomValidity(error);
  }, [error]);

  return (
    <div className="min-w-0 space-y-1">
      <div className="flex min-w-0 items-center gap-2">
        <div className="min-w-0 flex-1">
          <Input
            ref={inputRef}
            type="number"
            inputMode="decimal"
            value={value}
            ariaLabel={t('common.capacity.value_label', { field: props.label, unit })}
            ariaDescribedBy={precisionInvalid ? `${hintId} ${errorId}` : hintId}
            ariaInvalid={invalid}
            min={props.minMiB === undefined ? undefined : props.minMiB / factor}
            max={props.maxMiB === undefined ? undefined : props.maxMiB / factor}
            step={unit === 'GiB' ? 'any' : 1}
            disabled={props.disabled}
            testId={props.testId}
            onChange={(event) => {
              const raw = event.target.value;
              const mib = capacityInMiB(raw, unit);
              setDraft({ raw, mib, unit });
              props.onChange(mib);
            }}
          />
        </div>
        <div className="w-24 shrink-0">
          <Select
            value={unit}
            onChange={(event) => setUnit(event.target.value === 'GiB' ? 'GiB' : 'MiB')}
            disabled={props.disabled}
            ariaLabel={t('common.capacity.unit_label', { field: props.label })}
            options={[
              { value: 'MiB', label: 'MiB' },
              { value: 'GiB', label: 'GiB' },
            ]}
            testId={`${props.testId}.unit`}
          />
        </div>
      </div>
      <div id={hintId} className="text-xs text-muted">
        {t('common.capacity.conversion')}
      </div>
      {precisionInvalid ? (
        <div id={errorId} className="text-xs text-danger" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}
