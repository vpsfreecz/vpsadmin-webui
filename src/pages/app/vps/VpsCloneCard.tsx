import { useQuery } from '@tanstack/react-query';
import type { Dispatch, SetStateAction } from 'react';

import { useI18n } from '../../../app/i18n';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { Checkbox } from '../../../components/ui/Checkbox';
import { Input } from '../../../components/ui/Input';
import type { Location } from '../../../lib/api/infra';
import type { Vps } from '../../../lib/api/vps';
import type { GateDecision } from '../../../lib/gates/types';
import { cloneCopiedOptionKeys, type CloneForm } from './VpsCloneModel';
import { fetchCloneNodes } from './VpsCloneNodes';
import { VpsCloneTargets } from './VpsCloneTargets';
import { nodeLabel, ownerLabel, resourceSummary, vpsLabel, vpsLocationLabel } from './VpsLifecycleModel';
import {
  ActionGateAlert,
  AsyncActionResult,
  LifecycleActionShell,
  LifecycleSubmitButton,
} from './VpsLifecyclePrimitives';

export type { CloneForm } from './VpsCloneModel';

export function VpsCloneCard(props: {
  isAdminMode: boolean;
  sourceVps: Vps;
  form: CloneForm;
  onChange: Dispatch<SetStateAction<CloneForm>>;
  locations: Location[];
  selectedLocation?: Location;
  locationsLoading: boolean;
  locationsError?: boolean;
  onRetryLocations?: () => void;
  targetReady: boolean;
  gate: GateDecision;
  pending: boolean;
  errorMessage?: string;
  onOpenTasks: () => void;
  onSubmit: () => void;
}) {
  const { t } = useI18n();
  const locationId = props.selectedLocation?.id;
  const nodesQ = useQuery({
    queryKey: ['nodes', 'vps-clone', { locationId }],
    queryFn: () => fetchCloneNodes(locationId!),
    enabled: props.isAdminMode && locationId !== undefined,
    staleTime: 30_000,
  });
  const nodes = nodesQ.isSuccess ? nodesQ.data : [];
  const ready =
    props.targetReady &&
    Boolean(props.selectedLocation) &&
    !props.locationsError &&
    !props.locationsLoading &&
    (!props.isAdminMode ||
      (nodesQ.isSuccess && !nodesQ.isFetching && nodes.some((node) => String(node.id) === props.form.node)));
  const setForm = (patch: Partial<CloneForm>) => props.onChange((prev) => ({ ...prev, ...patch }));
  const options = [
    ['datasetPlans', 'dataset_plans'],
    ['resources', 'resources'],
    ['features', 'features'],
  ] as const;

  return (
    <LifecycleActionShell
      testId="vps.lifecycle.clone"
      footer={
        <LifecycleSubmitButton
          variant="primary"
          testId="vps.lifecycle.clone.submit"
          disabled={!props.form.confirm || !ready}
          gate={props.gate}
          loading={props.pending}
          onClick={() => {
            if (ready && props.form.confirm) props.onSubmit();
          }}
        >
          {t('vps.lifecycle.clone.submit')}
        </LifecycleSubmitButton>
      }
    >
      <div className="text-sm text-muted [overflow-wrap:anywhere]" data-testid="vps.lifecycle.clone.source">
        <span className="font-medium text-fg">{t('vps.lifecycle.clone.impact.source')}: </span>
        {t('vps.lifecycle.clone.impact.source_body', {
          vps: vpsLabel(props.sourceVps, props.sourceVps.id),
          owner: ownerLabel(props.sourceVps),
          node: nodeLabel(props.sourceVps),
          location: vpsLocationLabel(props.sourceVps),
        })}
      </div>
      <ActionGateAlert gate={props.gate} onOpenTasks={props.onOpenTasks} />
      <VpsCloneTargets
        sourceVps={props.sourceVps}
        form={props.form}
        isAdminMode={props.isAdminMode}
        locations={props.locations}
        locationsLoading={props.locationsLoading}
        nodes={nodes}
        nodesLoading={nodesQ.isFetching}
        disabled={props.pending}
        onChange={setForm}
      />
      {props.locationsError ? (
        <Alert variant="warn">
          {t('vps.lifecycle.clone.locations_error')}
          <Button variant="secondary" onClick={props.onRetryLocations}>
            {t('common.retry')}
          </Button>
        </Alert>
      ) : null}
      {props.isAdminMode && locationId !== undefined && nodesQ.isError ? (
        <Alert variant="warn">
          {t('vps.lifecycle.clone.nodes_error')}
          <Button
            variant="secondary"
            onClick={() => {
              void nodesQ.refetch();
            }}
          >
            {t('common.retry')}
          </Button>
        </Alert>
      ) : null}
      {props.isAdminMode && locationId !== undefined && nodesQ.isSuccess && !nodes.length ? (
        <Alert variant="neutral">{t('vps.lifecycle.clone.no_nodes')}</Alert>
      ) : null}
      <Input
        label={t('vps.lifecycle.clone.impact.hostname')}
        ariaLabel={t('vps.lifecycle.clone.impact.hostname')}
        value={props.form.hostname}
        onChange={(event) => setForm({ hostname: event.target.value, confirm: false })}
        testId="vps.lifecycle.clone.hostname"
        maxLength={255}
        disabled={props.pending}
      />
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium">{t('vps.lifecycle.clone.impact.copied')}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {options.map(([field, key]) => (
            <Checkbox
              key={field}
              checked={props.form[field]}
              onChange={(value) => setForm({ [field]: value, confirm: false })}
              label={t(`vps.lifecycle.clone.option.${key}`)}
              testId={`vps.lifecycle.clone.${key}`}
              disabled={props.pending}
            />
          ))}
        </div>
        <p className="text-xs text-muted">{t('vps.lifecycle.clone.subdatasets_help')}</p>
      </fieldset>
      <Checkbox
        checked={props.form.stop}
        onChange={(stop) => setForm({ stop, confirm: false })}
        label={t('vps.lifecycle.clone.option.stop')}
        description={t('vps.lifecycle.clone.option.stop_help')}
        testId="vps.lifecycle.clone.stop"
        disabled={props.pending}
      />
      {!props.form.stop ? <Alert variant="warn">{t('vps.lifecycle.clone.impact.consistency_live')}</Alert> : null}
      <details className="text-sm text-muted" data-testid="vps.lifecycle.clone.details">
        <summary className="cursor-pointer">{t('vps.lifecycle.clone.details')}</summary>
        <p className="mt-2">
          {t('vps.lifecycle.clone.impact.resources')}: {resourceSummary(props.sourceVps)}
        </p>
        <p className="mt-1">
          {cloneCopiedOptionKeys(props.form)
            .map((key) => t(key))
            .join(', ')}
        </p>
      </details>
      <Checkbox
        checked={props.form.confirm}
        onChange={(confirm) => setForm({ confirm })}
        label={t('vps.lifecycle.confirm.clone')}
        description={t('vps.lifecycle.clone.confirm_help')}
        testId="vps.lifecycle.clone.confirm"
        disabled={props.pending || !ready}
      />
      <AsyncActionResult errorTitle={t('vps.lifecycle.clone.error')} errorMessage={props.errorMessage} />
    </LifecycleActionShell>
  );
}
