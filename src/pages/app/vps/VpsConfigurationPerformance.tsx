import React from 'react';
import { useI18n } from '../../../app/i18n';
import { Checkbox } from '../../../components/ui/Checkbox';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Textarea } from '../../../components/ui/Textarea';
import { Field, VpsConfigSectionCard } from './VpsConfigurationPrimitives';
import { ADMIN_LOCK_TYPES, type VpsConfigDraft, type VpsConfigReviewKey } from './VpsConfigurationModel';

type Props = {
  canEditAdminConfig: boolean;
  effective: VpsConfigDraft;
  pending: boolean;
  patchDraft: (patch: Partial<VpsConfigDraft>) => void;
  fieldMessages: (key: VpsConfigReviewKey) => string[];
};

export function VpsConfigurationPerformance({
  canEditAdminConfig,
  effective,
  pending,
  patchDraft,
  fieldMessages,
}: Props) {
  const { t } = useI18n();
  const reasonHelpId = React.useId();
  return (
    <VpsConfigSectionCard
      title={t('vps.resources.performance')}
      subtitle={t(canEditAdminConfig ? 'vps.config.section.resources_help_admin' : 'vps.config.section.resources_help')}
      bodyClassName={canEditAdminConfig ? 'grid gap-4 sm:grid-cols-2' : 'grid gap-4 sm:grid-cols-3'}
    >
      <Field label={t('vps.config.field.cpu')} errors={fieldMessages('cpu')}>
        <Input
          value={effective.cpu}
          type="number"
          min={1}
          step={1}
          onChange={(e) => patchDraft({ cpu: e.target.value })}
          disabled={pending}
        />
      </Field>
      <Field label={t('vps.config.field.memory')} help={t('vps.config.help.mib')} errors={fieldMessages('memory')}>
        <Input
          value={effective.memory}
          type="number"
          min={1}
          step={1}
          onChange={(e) => patchDraft({ memory: e.target.value })}
          disabled={pending}
        />
      </Field>
      <Field label={t('vps.config.field.swap')} help={t('vps.config.help.mib')} errors={fieldMessages('swap')}>
        <Input
          value={effective.swap}
          type="number"
          min={0}
          step={1}
          onChange={(e) => patchDraft({ swap: e.target.value })}
          disabled={pending}
        />
      </Field>
      {canEditAdminConfig ? (
        <Field
          label={t('vps.config.field.cpu_limit')}
          help={t('vps.config.help.cpu_limit_nullable')}
          errors={fieldMessages('cpu_limit')}
        >
          <Input
            value={effective.cpuLimit}
            type="number"
            min={0}
            step={1}
            onChange={(e) => patchDraft({ cpuLimit: e.target.value })}
            disabled={pending}
          />
        </Field>
      ) : null}
      {canEditAdminConfig ? (
        <div className="sm:col-span-2 grid gap-4 rounded-md border border-border bg-surface-2 p-3 sm:grid-cols-1">
          <Field
            label={t('vps.config.field.change_reason')}
            help={<span id={reasonHelpId}>{t('vps.config.help.change_reason')}</span>}
            errors={fieldMessages('change_reason')}
          >
            <Textarea
              ariaLabel={t('vps.config.field.change_reason')}
              ariaDescribedBy={reasonHelpId}
              value={effective.changeReason}
              rows={3}
              onChange={(e) => patchDraft({ changeReason: e.target.value })}
              disabled={pending}
              ariaInvalid={fieldMessages('change_reason').length > 0}
            />
          </Field>
          <Field
            label={t('vps.config.field.admin_lock_type')}
            help={t('vps.config.help.admin_lock_type')}
            errors={fieldMessages('admin_lock_type')}
          >
            <Select
              value={effective.adminLockType}
              onChange={(e) => patchDraft({ adminLockType: e.target.value })}
              disabled={pending}
              options={[
                { value: '', label: t('vps.config.option.admin_lock_type_none') },
                ...ADMIN_LOCK_TYPES.map((lockType) => ({
                  value: lockType,
                  label: t(`vps.config.option.admin_lock_type.${lockType}`),
                })),
              ]}
            />
          </Field>
          <div className="flex items-end">
            <Checkbox
              checked={effective.adminOverride}
              onChange={(checked) => patchDraft({ adminOverride: checked })}
              label={t('vps.config.field.admin_override')}
              description={t('vps.config.help.admin_override')}
              disabled={pending}
              testId="vps.config.admin_override"
            />
          </div>
        </div>
      ) : null}
    </VpsConfigSectionCard>
  );
}
