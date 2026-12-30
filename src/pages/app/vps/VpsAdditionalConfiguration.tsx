import React, { useEffect, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useI18n } from '../../../app/i18n';
import { ActionButton } from '../../../components/ui/ActionButton';
import { Alert } from '../../../components/ui/Alert';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Select, type SelectOption } from '../../../components/ui/Select';
import { Spinner } from '../../../components/ui/Spinner';
import { UserLookupInput } from '../../../components/ui/UserLookupInput';
import type { Vps } from '../../../lib/api/vps';
import type { GateReason } from '../../../lib/gates/types';
import { VpsAdminModificationChoice } from './VpsAdminModificationChoice';
import { Field, VpsConfigSectionCard, VpsConfigRiskBadges } from './VpsConfigurationPrimitives';
import {
  START_MENU_TIMEOUT_MAX,
  VPS_MAP_MODES,
  type CgroupVersion,
  type VpsMapMode,
  type VpsConfigDraft,
  type VpsConfigReviewKey,
} from './VpsConfigurationModel';

type LoadState = { isLoading: boolean; isError: boolean; error: unknown };

function ConfigurationGroup({
  title,
  risks,
  children,
}: {
  title: string;
  risks: React.ComponentProps<typeof VpsConfigRiskBadges>['risks'];
  children: React.ReactNode;
}) {
  return (
    <VpsConfigSectionCard title={title} risks={risks} bodyClassName="grid gap-4 md:grid-cols-2">
      {children}
    </VpsConfigSectionCard>
  );
}

export function VpsAdditionalConfiguration({
  canEditAdminConfig,
  effective,
  pending,
  vps,
  dnsResolversQ,
  dnsOptions,
  userNamespaceMapsQ,
  userNamespaceMapOptions,
  patchDraft,
  fieldMessages,
  onSave,
  onReset,
  saveDisabled,
  disabledReason,
  changeCount,
  changedKeys,
}: {
  canEditAdminConfig: boolean;
  effective: VpsConfigDraft;
  pending: boolean;
  vps: Vps;
  dnsResolversQ: LoadState;
  dnsOptions: SelectOption[];
  userNamespaceMapsQ: LoadState;
  userNamespaceMapOptions: SelectOption[];
  patchDraft: (patch: Partial<VpsConfigDraft>) => void;
  fieldMessages: (key: VpsConfigReviewKey) => string[];
  onSave: () => void;
  onReset: () => void;
  saveDisabled: boolean;
  disabledReason?: GateReason;
  changeCount: number;
  changedKeys: readonly VpsConfigReviewKey[];
}) {
  const { t } = useI18n();
  const [search] = useSearchParams();
  const { key } = useLocation();
  const focusedDns = search.get('section') === 'dns';
  const advancedKeys: readonly VpsConfigReviewKey[] = [
    'user_namespace_map',
    'map_mode',
    'start_menu_timeout',
    'cgroup_version',
    'allow_admin_modifications',
    'user',
    'autostart_priority',
    'change_reason',
  ];
  const advancedChangeCount = changedKeys.filter((key) => advancedKeys.includes(key)).length;
  const dnsRef = useRef<HTMLElement>(null);
  const dnsScrollSpaceRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusedDns) return;
    const frame = window.requestAnimationFrame(() => {
      const target = dnsRef.current;
      const space = dnsScrollSpaceRef.current;
      if (!target || !space) return;
      space.style.height = '0px';
      let scrollPort = target.parentElement;
      while (scrollPort && !/auto|scroll/.test(getComputedStyle(scrollPort).overflowY)) {
        scrollPort = scrollPort.parentElement;
      }
      const scroller = scrollPort ?? document.scrollingElement;
      if (!scroller) return;
      const viewportTop = scrollPort?.getBoundingClientRect().top ?? 0;
      const margin = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      const remainingScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop);
      // A short form needs trailing room to expose the deep-link target near
      // the top. Add only the missing distance, before the shared actions.
      const missingScroll = target.getBoundingClientRect().top - viewportTop - margin - remainingScroll;
      space.style.height = `${Math.max(0, Math.ceil(missingScroll))}px`;
      target.scrollIntoView({ block: 'start' });
      target.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusedDns, key]);
  return (
    <div className="space-y-4" data-testid="vps.config.additional">
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <ConfigurationGroup title={t('vps.config.field.hostname')} risks={[]}>
          <Field
            label={t('vps.config.field.hostname_mode')}
            help={t('vps.config.help.hostname_mode')}
            errors={fieldMessages('manage_hostname')}
          >
            <Select
              value={effective.hostnameMode}
              onChange={(e) => patchDraft({ hostnameMode: e.target.value as 'managed' | 'manual' })}
              disabled={pending}
              options={[
                { value: 'managed', label: t('vps.config.option.hostname_managed') },
                { value: 'manual', label: t('vps.config.option.hostname_manual') },
              ]}
            />
          </Field>
          <Field
            label={t('vps.config.field.hostname')}
            help={t('vps.config.help.hostname')}
            errors={fieldMessages('hostname')}
          >
            <Input
              value={effective.hostname}
              onChange={(e) => patchDraft({ hostname: e.target.value })}
              disabled={pending || effective.hostnameMode === 'manual'}
              autoComplete="off"
            />
          </Field>
        </ConfigurationGroup>

        <section
          ref={dnsRef}
          tabIndex={-1}
          aria-label={t('vps.config.section.resolvers')}
          data-testid="vps.config.dns"
          className="min-w-0 space-y-2 scroll-mt-20 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <VpsConfigSectionCard
            title={t('vps.config.field.dns_resolver')}
            risks={['network']}
            bodyClassName="space-y-4"
          >
            <Field
              label={t('vps.config.field.dns_resolver')}
              help={t('vps.config.help.dns_resolver_nullable')}
              errors={fieldMessages('dns_resolver')}
            >
              {dnsResolversQ.isLoading ? (
                <Spinner />
              ) : dnsResolversQ.isError ? (
                <Alert variant="danger">{String((dnsResolversQ.error as Error)?.message ?? dnsResolversQ.error)}</Alert>
              ) : (
                <Select
                  testId="vps.config.dns.resolver"
                  value={effective.dnsResolver}
                  onChange={(e) => patchDraft({ dnsResolver: e.target.value })}
                  disabled={pending}
                  options={dnsOptions}
                />
              )}
            </Field>
            {focusedDns ? (
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" disabled={pending} onClick={onReset} testId="vps.config.dns.reset">
                  {t('common.reset')}
                </Button>
                <ActionButton
                  disabled={saveDisabled}
                  disabledReason={disabledReason}
                  loading={pending}
                  onClick={onSave}
                  testId="vps.config.dns.save"
                >
                  {changeCount ? t('vps.config.save_changes', { n: changeCount }) : t('vps.config.save_changes_empty')}
                </ActionButton>
              </div>
            ) : null}
          </VpsConfigSectionCard>
        </section>
      </div>

      <details className="group/advanced rounded-lg border border-border bg-surface" data-testid="vps.config.advanced">
        <summary className="cursor-pointer px-4 py-3 font-semibold">
          <span className="inline-flex flex-wrap items-center gap-2">
            {t('vps.config.section.advanced')}
            {advancedChangeCount > 0 ? (
              <Badge variant="info">{t('vps.config.unsaved', { n: advancedChangeCount })}</Badge>
            ) : null}
          </span>
        </summary>
        <div className="grid items-start gap-4 px-4 pb-4 xl:grid-cols-2">
          <ConfigurationGroup title={t('vps.config.section.namespace')} risks={['requires_restart']}>
            <Field
              label={t('vps.config.field.user_namespace_map')}
              help={t('vps.config.help.user_namespace_map')}
              errors={fieldMessages('user_namespace_map')}
            >
              {userNamespaceMapsQ.isLoading ? (
                <Spinner />
              ) : userNamespaceMapsQ.isError ? (
                <Alert variant="danger">
                  {String((userNamespaceMapsQ.error as Error)?.message ?? userNamespaceMapsQ.error)}
                </Alert>
              ) : (
                <Select
                  value={effective.userNamespaceMap}
                  onChange={(e) => patchDraft({ userNamespaceMap: e.target.value })}
                  disabled={pending || userNamespaceMapOptions.length === 0}
                  options={userNamespaceMapOptions}
                />
              )}
            </Field>
            {canEditAdminConfig ? (
              <Field
                label={t('vps.config.field.map_mode')}
                help={t('vps.config.help.map_mode')}
                errors={fieldMessages('map_mode')}
              >
                <Select
                  value={effective.mapMode}
                  onChange={(e) => patchDraft({ mapMode: e.target.value as VpsMapMode })}
                  disabled={pending}
                  options={VPS_MAP_MODES.map((mode) => ({
                    value: mode,
                    label: t(`vps.config.option.map_mode.${mode}`),
                  }))}
                  testId="vps.config.map_mode"
                />
              </Field>
            ) : null}
          </ConfigurationGroup>

          <ConfigurationGroup title={t('vps.config.section.boot')} risks={['boot', 'requires_restart']}>
            {canEditAdminConfig ? (
              <Field
                label={t('vps.config.field.start_menu_timeout')}
                help={t('vps.config.help.start_menu_timeout')}
                errors={fieldMessages('start_menu_timeout')}
              >
                <Input
                  value={effective.startMenuTimeout}
                  type="number"
                  min={0}
                  max={START_MENU_TIMEOUT_MAX}
                  step={1}
                  onChange={(e) => patchDraft({ startMenuTimeout: e.target.value })}
                  disabled={pending}
                />
              </Field>
            ) : null}
            <Field label={t('vps.config.field.cgroup_version')} errors={fieldMessages('cgroup_version')}>
              <Select
                value={effective.cgroupVersion}
                onChange={(e) => patchDraft({ cgroupVersion: e.target.value as CgroupVersion })}
                disabled={pending}
                options={[
                  { value: 'cgroup_any', label: t('vps.config.option.cgroup_any') },
                  { value: 'cgroup_v1', label: 'cgroup v1' },
                  { value: 'cgroup_v2', label: 'cgroup v2' },
                ]}
              />
            </Field>
          </ConfigurationGroup>

          <VpsConfigSectionCard className="xl:col-span-2" title={t('vps.admin_modifications.title')}>
            <VpsAdminModificationChoice
              selected={typeof vps.allow_admin_modifications === 'boolean' ? effective.allowAdminModifications : null}
              disabled={pending}
              onChange={(allowAdminModifications) => patchDraft({ allowAdminModifications })}
            />
          </VpsConfigSectionCard>

          {canEditAdminConfig ? (
            <ConfigurationGroup title={t('vps.config.section.admin')} risks={['admin_only']}>
              <Field
                label={t('vps.config.field.owner')}
                help={t('vps.config.help.owner')}
                errors={fieldMessages('user')}
              >
                <UserLookupInput
                  value={effective.user}
                  onChange={(value) => patchDraft({ user: value })}
                  placeholder={t('vps.create.placeholder.user')}
                  disabled={pending}
                  allowRawId
                />
              </Field>

              <Field
                label={
                  <span className="flex flex-wrap items-center gap-2">
                    <span>{t('vps.config.field.autostart_priority')}</span>
                    <Badge
                      variant={vps.autostart_enable === true ? 'ok' : 'neutral'}
                      testId="vps.config.autostart_status"
                    >
                      {t(
                        vps.autostart_enable === true ? 'vps.config.autostart.enabled' : 'vps.config.autostart.disabled'
                      )}
                    </Badge>
                  </span>
                }
                help={t('vps.config.help.autostart_priority')}
                errors={fieldMessages('autostart_priority')}
              >
                <Input
                  value={effective.autostartPriority}
                  type="number"
                  min={0}
                  step={1}
                  onChange={(e) => patchDraft({ autostartPriority: e.target.value })}
                  disabled={pending}
                />
              </Field>
              <Field
                label={t('vps.config.field.change_reason')}
                help={t('vps.config.help.change_reason')}
                errors={fieldMessages('change_reason')}
              >
                <Input
                  value={effective.changeReason}
                  onChange={(e) => patchDraft({ changeReason: e.target.value })}
                  disabled={pending}
                  autoComplete="off"
                />
              </Field>
            </ConfigurationGroup>
          ) : null}
        </div>
      </details>
      {focusedDns ? <div ref={dnsScrollSpaceRef} aria-hidden="true" /> : null}
    </div>
  );
}
