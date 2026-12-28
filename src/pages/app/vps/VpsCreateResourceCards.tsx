import React from 'react';
import { useI18n } from '../../../app/i18n';
import { Card, CardBody, CardHeader } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Input } from '../../../components/ui/Input';
import { CapacityInput } from '../../../components/ui/CapacityInput';
import { formatMib, matchingResourcePreset, RESOURCE_PRESETS, type FormState } from './VpsCreateModel';
type UpdateForm = <K extends keyof FormState>(key: K, value: FormState[K]) => void;
function fieldLabel(text: string) {
  return <label className="mb-1 block text-sm font-medium text-fg">{text}</label>;
}

function NumberField(props: {
  label: string;
  value: string;
  min: string;
  max: string;
  testId: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      {fieldLabel(props.label)}
      <Input
        type="number"
        min={props.min}
        max={props.max}
        step="1"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        testId={props.testId}
      />
    </div>
  );
}

export function CreateResourcesCard(props: {
  form: FormState;
  onApplyPreset: (presetId: string) => void;
  onUpdate: UpdateForm;
}) {
  const { t } = useI18n();
  const activePreset = matchingResourcePreset(props.form);

  return (
    <Card testId="vps.create.resources">
      <CardHeader title={t('vps.create.section.resources')} subtitle={t('vps.create.section.resources_help')} />
      <CardBody className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3" data-testid="vps.create.resource_presets">
          {RESOURCE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => props.onApplyPreset(preset.id)}
              className="rounded-lg border border-border bg-surface-2 p-3 text-left transition hover:border-accent/60 focus:outline-none focus:ring-2 focus:ring-focus/35"
              data-testid={`vps.create.preset.${preset.id}`}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-fg">{t(`vps.create.preset.${preset.id}`)}</span>
                {activePreset === preset.id ? <Badge variant="ok">{t('vps.create.preset.selected')}</Badge> : null}
              </div>
              <div className="text-xs text-muted">{t(`vps.create.preset.${preset.id}_help`)}</div>
              <div className="mt-2 text-xs text-muted">
                {t('vps.create.preset.resources', {
                  cpu: preset.cpu,
                  memory: formatMib(preset.memory),
                  disk: formatMib(preset.diskspace),
                })}
              </div>
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <NumberField
            label={t('vps.create.field.cpu')}
            value={props.form.cpu}
            min="1"
            max="32"
            testId="vps.create.cpu"
            onChange={(v) => props.onUpdate('cpu', v)}
          />
          <div>
            <div className="mb-1 text-sm font-medium text-fg">{t('common.capacity.memory')}</div>
            <CapacityInput
              label={t('common.capacity.memory')}
              value={props.form.memory}
              minMiB={1024}
              maxMiB={131072}
              testId="vps.create.memory"
              onChange={(v) => props.onUpdate('memory', v)}
            />
          </div>
          <div>
            <div className="mb-1 text-sm font-medium text-fg">{t('common.capacity.disk')}</div>
            <CapacityInput
              label={t('common.capacity.disk')}
              value={props.form.diskspace}
              minMiB={1024}
              maxMiB={10485760}
              testId="vps.create.diskspace"
              onChange={(v) => props.onUpdate('diskspace', v)}
            />
          </div>
          <div>
            <div className="mb-1 text-sm font-medium text-fg">{t('common.capacity.swap')}</div>
            <CapacityInput
              label={t('common.capacity.swap')}
              value={props.form.swap}
              minMiB={0}
              maxMiB={12288}
              testId="vps.create.swap"
              onChange={(v) => props.onUpdate('swap', v)}
            />
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

export function CreateNetworkCard(props: { form: FormState; onUpdate: UpdateForm }) {
  const { t } = useI18n();

  return (
    <Card testId="vps.create.network">
      <CardHeader title={t('vps.create.section.network')} subtitle={t('vps.create.section.network_help')} />
      <CardBody className="grid gap-4 sm:grid-cols-3">
        <NumberField
          label={t('vps.create.field.ipv4')}
          value={props.form.ipv4}
          min="0"
          max="64"
          testId="vps.create.ipv4"
          onChange={(v) => props.onUpdate('ipv4', v)}
        />
        <NumberField
          label={t('vps.create.field.ipv6')}
          value={props.form.ipv6}
          min="0"
          max="64"
          testId="vps.create.ipv6"
          onChange={(v) => props.onUpdate('ipv6', v)}
        />
        <NumberField
          label={t('vps.create.field.ipv4_private')}
          value={props.form.ipv4Private}
          min="0"
          max="64"
          testId="vps.create.ipv4_private"
          onChange={(v) => props.onUpdate('ipv4Private', v)}
        />
      </CardBody>
    </Card>
  );
}
