import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppMode } from '../../../app/appMode';
import { useAuth } from '../../../app/auth';
import { useI18n } from '../../../app/i18n';
import { useChrome } from '../../../components/layout/ChromeContext';
import { ListShell } from '../../../components/layout/ListShell';
import { PageHeader } from '../../../components/layout/PageHeader';
import { SyncStaleBanner } from '../../../components/layout/SyncStaleBanner';
import { Button } from '../../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../../components/ui/Card';
import { ErrorState } from '../../../components/ui/ErrorState';
import { LoadingState } from '../../../components/ui/LoadingState';
import { fetchDefaultObjectClusterResources } from '../../../lib/api/clusterResources';
import { isAmbiguousMutationError, isMissingActionStateError } from '../../../lib/api/apiErrors';
import { fetchLocations } from '../../../lib/api/infra';
import { fetchNodes } from '../../../lib/api/nodes';
import { fetchOsTemplates, isOsTemplateAvailable, fetchOsTemplate } from '../../../lib/api/osTemplates';
import { fetchUser } from '../../../lib/api/users';
import { createVps } from '../../../lib/api/vps';
import { vpsCreatePageSessionId } from '../../../lib/vpsCreatePageSession';
import {
  beginVpsCreateOutcomeGuard,
  clearVpsCreateOutcomeMarker,
  markVpsCreateOutcomeUncertain,
  readLatestVpsCreateOutcomeMarker,
} from '../../../lib/vpsCreateOutcomeGuard';
import { reconcileVpsCreateOutcome } from '../../../lib/vpsCreateOutcomeReconcile';
import {
  buildVpsCreatePayload,
  defaultForm,
  resolveCreateHostname,
  groupOsTemplatesByFamily,
  isVpsHypervisorNode,
  locationEnvironmentId,
  optionalResource,
  RESOURCE_PRESETS,
  validateForm,
  type FormState,
  type HiddenAdminTarget,
  type ResourcePresetId,
} from './VpsCreateModel';
import { acceptVpsCreation, type CreateMutationVariables, type CreateMutationContext } from './acceptVpsCreation';
import {
  CreateAccessHintCard,
  CreateAdvancedHintCard,
  CreateIdentityCard,
  CreateNetworkCard,
  CreatePageIntroCard,
  CreateResourcesCard,
  CreateReviewCard,
  CreateStepRail,
  CreateSystemCard,
  CreateTargetCard,
} from './VpsCreateWizardPrimitives';
import { VpsInitializationFields } from './VpsInitializationFields';
import { focusFirstInvalidField } from './VpsCreateValidation';
import { useVpsCreateOutcomeState } from './useVpsCreateOutcomeState';
import { useVpsCreateResourceDefaults } from './useVpsCreateResourceDefaults';
import { useVpsResourceAvailability } from './useVpsResourceAvailability';
import { omitUnavailableResources, VPS_RESOURCE_FIELDS } from './VpsResourceAvailability';
export { buildVpsCreatePayload, defaultForm, validateForm, type FormState } from './VpsCreateModel';

export function VpsCreatePage() {
  const { basePath, mode } = useAppMode();
  const isAdminMode = mode === 'admin';
  const effectiveBasePath = isAdminMode ? '/admin' : basePath;
  const [searchParams] = useSearchParams();
  const contextualUserId = isAdminMode ? optionalResource(searchParams.get('user') ?? '') : undefined;
  const contextualUserValue = contextualUserId === undefined ? '' : String(contextualUserId);
  const vpsListPath = contextualUserId === undefined
    ? `${effectiveBasePath}/vps`
    : `${effectiveBasePath}/vps?user=${contextualUserId}`;
  const auth = useAuth();
  const location = useLocation();
  const pageSessionId = useMemo(() => vpsCreatePageSessionId(location.key), [location.key]);
  const activeUserIdRef = useRef<number | null | undefined>(auth.user?.id); activeUserIdRef.current = auth.user?.id;
  useEffect(() => { activeUserIdRef.current = auth.user?.id; return () => { activeUserIdRef.current = null; }; }, [auth.user?.id]);
  const scopeIsActive = (userId?: number) => activeUserIdRef.current === userId;
  const isAdminAccount = auth.role === 'admin';
  const needsAdminPayload = isAdminMode || isAdminAccount;
  const { t } = useI18n();
  const navigate = useNavigate();
  const chrome = useChrome();
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() => ({ ...defaultForm(), userId: contextualUserValue }));
  const contextualUserValueRef = useRef(contextualUserValue);
  const [submitted, setSubmitted] = useState(false);
  const {
    marker: scopedCreateOutcomeMarker, setMarker: setCreateOutcomeMarker,
    reviewedOutcomeId, setReviewedOutcomeId, outcomeReviewPending, setOutcomeReviewPending,
    outcomeReviewError, setOutcomeReviewError, outcomeCandidateVpsId, setOutcomeCandidateVpsId,
  } = useVpsCreateOutcomeState(auth.user?.id, pageSessionId);
  useEffect(() => {
    if (contextualUserValueRef.current === contextualUserValue) return;
    contextualUserValueRef.current = contextualUserValue;
    setForm((current) => ({ ...current, userId: contextualUserValue, userDataTemplateId: '', userDataOwnerId: undefined }));
  }, [contextualUserValue]);

  const locationQ = useQuery({
    queryKey: ['locations', { limit: 500, hasHypervisor: true, includes: 'environment' }],
    queryFn: async () =>
      (
        await fetchLocations({
          limit: 500,
          hasHypervisor: true,
          includes: 'environment',
        })
      ).data,
  });
  const locations = locationQ.data ?? [];
  const selectedLocationId = optionalResource(form.locationId);
  const selectedOwnerId = isAdminMode ? optionalResource(form.userId) : undefined;
  const selectedLocation = useMemo(
    () => locations.find((loc) => Number(loc.id) === selectedLocationId),
    [locations, selectedLocationId]
  );
  const selectedEnvironmentId = locationEnvironmentId(selectedLocation);
  const resources = useVpsResourceAvailability(isAdminMode ? selectedOwnerId : auth.user?.id, selectedEnvironmentId);

  const ownerQ = useQuery({
    queryKey: ['user', selectedOwnerId ?? null],
    queryFn: async () => (await fetchUser(selectedOwnerId as number)).data,
    enabled: isAdminMode && selectedOwnerId !== undefined,
  });
  const selectedOwner = ownerQ.data && Number(ownerQ.data.id) === selectedOwnerId ? ownerQ.data : undefined;
  const ownerLookupPending = isAdminMode && selectedOwnerId !== undefined && (ownerQ.isPending || ownerQ.isFetching);
  const ownerLookupFailed = isAdminMode && selectedOwnerId !== undefined && !ownerLookupPending && !selectedOwner;

  const nodesQ = useQuery({
    queryKey: ['nodes', { limit: 500, location: selectedLocationId ?? null, type: 'node', hypervisorType: 'vpsadminos' }],
    queryFn: async () =>
      (
        await fetchNodes({
          limit: 500,
          location: selectedLocationId,
          type: 'node',
          hypervisorType: 'vpsadminos',
        })
      ).data,
    enabled: needsAdminPayload && selectedLocationId !== undefined,
  });
  const templatesQ = useQuery({
    queryKey: ['os_templates', auth.user?.id, auth.role, { limit: 500, hypervisorType: 'vpsadminos' }],
    queryFn: async () => (await fetchOsTemplates({ limit: 500, hypervisorType: 'vpsadminos' })).data.filter(template => isOsTemplateAvailable(template, auth.role)),
  });
  const defaultResourcesQ = useQuery({
    queryKey: ['default_object_cluster_resources', { environment: selectedEnvironmentId ?? null, className: 'Vps' }],
    queryFn: async () =>
      (await fetchDefaultObjectClusterResources({ limit: 50, environmentId: selectedEnvironmentId, className: 'Vps' })).data,
    enabled: selectedEnvironmentId !== undefined,
  });

  const nodes = useMemo(
    () => (needsAdminPayload ? (nodesQ.data ?? []).filter(isVpsHypervisorNode) : []),
    [needsAdminPayload, nodesQ.data]
  );
  const hiddenAdminTarget = useMemo<HiddenAdminTarget | undefined>(
    () => (!isAdminMode && isAdminAccount ? { userId: auth.user?.id, nodeId: nodes[0]?.id } : undefined),
    [auth.user?.id, isAdminAccount, isAdminMode, nodes]
  );
  const templates = templatesQ.data ?? [];
  const selectedTemplateId = optionalResource(form.osTemplateId);
  const selectedTemplate = useMemo(
    () => templates.find((tpl) => Number(tpl.id) === selectedTemplateId),
    [selectedTemplateId, templates]
  );
  const selectedNodeId = optionalResource(form.nodeId);
  const selectedNode = useMemo(
    () => nodes.find((node) => Number(node.id) === selectedNodeId),
    [nodes, selectedNodeId]
  );
  const templatesByFamily = useMemo(
    () => groupOsTemplatesByFamily(templates, t('vps.create.option.other_templates')),
    [t, templates]
  );

  const markResourceEdited = useVpsCreateResourceDefaults(defaultResourcesQ.data, setForm);

  const validationKeys = useMemo(() => {
    const keys = validateForm(form, isAdminMode, hiddenAdminTarget, auth.user?.id)
      .filter(key => !VPS_RESOURCE_FIELDS.some(name => !resources.available(name) && key === `vps.create.validation.${name}`));
    if (!isAdminMode || selectedOwnerId === undefined) return keys;
    if (ownerLookupPending) return [...keys, 'vps.create.validation.user_verifying'];
    if (!selectedOwner) return [...keys, 'vps.create.validation.user_not_found'];
    return keys;
  }, [form, hiddenAdminTarget, isAdminMode, ownerLookupPending, selectedOwner, selectedOwnerId, auth.user?.id, resources.available]);
  const canSubmit = validationKeys.length === 0 && resources.ready;
  // audit:ignore missing-local-lock missing-local-lock-release -- create uses its own durable receipt before a VPS id exists.
  const createM = useMutation({
    mutationFn: async (variables: CreateMutationVariables) => {
      const templateId = variables.payload.os_template;
      if (templateId === undefined || !isOsTemplateAvailable((await fetchOsTemplate(templateId)).data, auth.role)) throw new Error(t('gate.blocked.permission.body'));
      return createVps(variables.payload);
    },
    onMutate: async (variables): Promise<CreateMutationContext> => {
      try {
        const marker = await beginVpsCreateOutcomeGuard({
          userId: variables.userId,
          identity: variables.identity,
          pageSessionId: variables.pageSessionId,
          persistenceErrorMessage: variables.persistenceErrorMessage,
          outcomeUncertainMessage: variables.outcomeUncertainMessage,
        });
        if (scopeIsActive(variables.userId)) {
          setCreateOutcomeMarker(marker);
          setReviewedOutcomeId(null);
        }
        return { active: { userId: variables.userId, marker }, responseReceived: false };
      } catch (error) {
        if (scopeIsActive(variables.userId)) setCreateOutcomeMarker(readLatestVpsCreateOutcomeMarker(variables.userId));
        throw error;
      }
    },
    onSuccess: (res, variables, context) => acceptVpsCreation(res, variables, context, {
      scopeIsActive, setCreateOutcomeMarker, chrome, qc, navigate,
    }),
    onError: async (error, variables, context) => {
      const active = context?.active;
      if (context?.responseReceived) {
        if (active && scopeIsActive(active.userId)) {
          setCreateOutcomeMarker(readLatestVpsCreateOutcomeMarker(active.userId) ?? active.marker);
        }
        return;
      }
      if (active?.marker.phase === 'accepted') {
        if (scopeIsActive(active.userId)) setCreateOutcomeMarker(active.marker);
        return;
      }
      if (isAmbiguousMutationError(error)) {
        if (active) {
          try {
            const marker = await markVpsCreateOutcomeUncertain({
              userId: active.userId,
              marker: active.marker,
              candidateVpsId: isMissingActionStateError(error)
                ? Number((error.result as { data?: { id?: unknown } } | undefined)?.data?.id)
                : undefined,
              persistenceErrorMessage: variables.persistenceErrorMessage,
            });
            if (context) context.active = { ...active, marker };
            if (scopeIsActive(active.userId)) setCreateOutcomeMarker(marker);
          } catch {
            // The durable pending marker remains fail-closed and deliberately
            // cannot be acknowledged when the phase transition was not saved.
            if (scopeIsActive(active.userId)) {
              setCreateOutcomeMarker(readLatestVpsCreateOutcomeMarker(active.userId));
            }
          }
        }
        return;
      }
      if (active) {
        await clearVpsCreateOutcomeMarker({
          userId: active.userId,
          marker: active.marker,
          persistenceErrorMessage: variables.persistenceErrorMessage,
        });
        if (scopeIsActive(variables.userId)) setCreateOutcomeMarker(readLatestVpsCreateOutcomeMarker(variables.userId));
      }
    },
    onSettled: (_data, _error, _variables, context) => {
      const binding = context?.acceptedBinding;
      if (!binding) return;
      if (!scopeIsActive(binding.userId)) return void chrome.acquireLocalLock(binding.object, { actionStateId: binding.actionStateId, generation: binding.mutationGeneration });
      chrome.trackActionState(binding.actionStateId, { actionLabelKey: 'action.vps.create.label',
        objectLabel: binding.objectLabel, object: binding.object, mutationGeneration: binding.mutationGeneration });
    },
  });
  const loading = locationQ.isLoading || (needsAdminPayload && nodesQ.isLoading) || templatesQ.isLoading;
  const loadError = locationQ.error || (needsAdminPayload ? nodesQ.error : null) || templatesQ.error;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    markResourceEdited(key);
    setForm((prev) => ({ ...prev, [key]: value,
      ...(key === 'userId' && value !== prev.userId ? { userDataTemplateId: '', userDataOwnerId: undefined } : {}),
    }));
  }

  function applyResourcePreset(presetId: string) {
    const preset = RESOURCE_PRESETS.find((item) => item.id === (presetId as ResourcePresetId));
    if (!preset) return;
    for (const field of ['cpu', 'memory', 'diskspace', 'swap'] as const) markResourceEdited(field);
    setForm((prev) => ({
      ...prev,
      cpu: preset.cpu,
      memory: preset.memory,
      diskspace: preset.diskspace,
      swap: preset.swap,
    }));
  }

  function submit() {
    if (scopedCreateOutcomeMarker) return;
    setSubmitted(true);
    if (!canSubmit) {
      focusFirstInvalidField(validationKeys);
      return;
    }
    const formSnapshot = Object.freeze({ ...form });
    const payload = Object.freeze(omitUnavailableResources(buildVpsCreatePayload(formSnapshot, { isAdminMode, needsAdminPayload, hiddenAdminTarget, memberId: auth.user?.id }), resources.available));
    const hostname = payload.hostname;
    createM.mutate(Object.freeze({
      payload,
      identity: Object.freeze({
        hostname,
        ownerId: isAdminMode ? optionalResource(formSnapshot.userId) : hiddenAdminTarget?.userId ?? auth.user?.id,
        locationId: optionalResource(formSnapshot.locationId),
      }),
      userId: auth.user?.id,
      ownerContextUserId: isAdminMode && contextualUserId !== undefined
        ? optionalResource(formSnapshot.userId)
        : undefined,
      pageSessionId,
      effectiveBasePath,
      objectLabel: hostname,
      persistenceErrorMessage: t('vps.mutation.error.guard_storage'),
      outcomeUncertainMessage: t('vps.mutation.error.outcome_uncertain'),
    }));
  }

  async function reviewUncertainCreateOutcome() {
    const reviewUserId = auth.user?.id;
    const marker = scopedCreateOutcomeMarker;
    if (!marker || marker.phase === 'pending' || !marker.identity?.hostname || outcomeReviewPending) return;
    setReviewedOutcomeId(null);
    setOutcomeCandidateVpsId(null);
    setOutcomeReviewError(null);
    setOutcomeReviewPending(true);
    chrome.openTasks();
    try {
      const result = await reconcileVpsCreateOutcome(marker);
      if (!scopeIsActive(reviewUserId)) return;
      if (result.status !== 'matched') {
        const key = result.status === 'multiple'
          ? 'vps.create.error.reconcile_multiple'
          : result.status === 'none'
            ? 'vps.create.error.reconcile_none'
            : 'vps.create.error.reconcile_mismatch';
        throw new Error(t(key));
      }
      setOutcomeCandidateVpsId(result.vps.id);
      setReviewedOutcomeId(marker.id);
    } catch (error) {
      if (scopeIsActive(reviewUserId)) setOutcomeReviewError(error instanceof Error ? error.message : t('vps.create.error.reconcile_failed'));
    } finally {
      if (scopeIsActive(reviewUserId)) setOutcomeReviewPending(false);
    }
  }

  return (
    <ListShell
      variant="wide"
      testId="vps.create"
      banner={<SyncStaleBanner />}
      header={
        <PageHeader
          testId="vps.create.header"
          title={t('vps.create.title')}
          description={t('vps.create.description')}
          actions={
            <Button variant="secondary" to={vpsListPath} testId="vps.create.back">
              <ArrowLeft className="h-4 w-4" />
              {t('common.back')}
            </Button>
          }
        />
      }
    >
      {loading ? (
        <LoadingState testId="vps.create.loading" />
      ) : loadError ? (
        <ErrorState
          testId="vps.create.load_error"
          title={t('vps.create.load_error.title')}
          error={loadError}
          onRetry={() => {
            void locationQ.refetch();
            void nodesQ.refetch();
            void templatesQ.refetch();
            void defaultResourcesQ.refetch();
          }}
          showBack={false}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-4">
            <CreatePageIntroCard />
            <CreateTargetCard
              form={form}
              isAdminMode={isAdminMode}
              isAdminAccount={isAdminAccount}
              selectedOwner={selectedOwner}
              ownerLookupPending={ownerLookupPending}
              ownerLookupFailed={ownerLookupFailed}
              locations={locations}
              nodes={nodes}
              selectedLocation={selectedLocation}
              selectedLocationId={selectedLocationId}
              hiddenAdminTarget={hiddenAdminTarget}
              onUpdate={update}
              onLocationChange={(value) => setForm((prev) => ({ ...prev, locationId: value, nodeId: '' }))}
            />
            <CreateSystemCard form={form} templatesByFamily={templatesByFamily} selectedTemplate={selectedTemplate} onUpdate={update} />
            <Card>
              <CardHeader title={t('vps.initialization.title')} />
              <CardBody>
                <VpsInitializationFields form={form}
                  onChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
                  ownerId={isAdminMode ? selectedOwner?.id : auth.user?.id}
                  disabled={createM.isPending || Boolean(scopedCreateOutcomeMarker)} testId="vps.create.user_data" />
              </CardBody>
            </Card>
            <CreateIdentityCard form={form} isAdminMode={isAdminMode} onUpdate={update} />
            {resources.loading ? <p>{t('common.loading')}</p> : null}
            {resources.error ? <ErrorState error={new Error(t('vps.config.resources_unavailable'))} onRetry={resources.retry} showBack={false} showStatusLink={false} /> : null}
            <CreateResourcesCard form={form} available={resources.available} onApplyPreset={applyResourcePreset} onUpdate={update} />
            <CreateNetworkCard form={form} onUpdate={update} />
            <CreateAccessHintCard />
            <CreateAdvancedHintCard />
          </div>

          <div className="space-y-4">
            <CreateStepRail
              form={form}
              isAdminMode={isAdminMode}
              hiddenAdminTarget={hiddenAdminTarget}
              ownerVerified={!isAdminMode || Boolean(selectedOwner)}
              selectedTemplate={selectedTemplate}
              validationKeys={validationKeys}
            />
            <CreateReviewCard
              available={resources.available}
              form={{ ...form, hostname: resolveCreateHostname(form.hostname) }}
              isAdminMode={isAdminMode}
              selectedLocation={selectedLocation}
              selectedOwner={selectedOwner}
              ownerLookupPending={ownerLookupPending}
              ownerLookupFailed={ownerLookupFailed}
              selectedTemplate={selectedTemplate}
              selectedNode={selectedNode}
              validationKeys={validationKeys}
              submitted={submitted}
              createError={createM.error}
              outcomePending={scopedCreateOutcomeMarker?.phase === 'pending' && !createM.isPending}
              outcomePhase={scopedCreateOutcomeMarker?.phase === 'pending' || createM.isPending
                ? undefined
                : scopedCreateOutcomeMarker?.phase}
              outcomeActionStateId={scopedCreateOutcomeMarker?.actionStateId}
              outcomeReviewed={Boolean(scopedCreateOutcomeMarker && reviewedOutcomeId === scopedCreateOutcomeMarker.id)}
              outcomeReviewPending={outcomeReviewPending}
              outcomeReviewError={outcomeReviewError}
              outcomeCandidateVpsId={outcomeCandidateVpsId}
              isPending={createM.isPending}
              submitDisabled={Boolean(scopedCreateOutcomeMarker) || (selectedEnvironmentId !== undefined && !resources.ready)}
              onReviewUncertain={() => void reviewUncertainCreateOutcome()}
              onAcknowledgeUncertain={async () => {
                if (!scopedCreateOutcomeMarker || reviewedOutcomeId !== scopedCreateOutcomeMarker.id || !outcomeCandidateVpsId) return;
                const acknowledgeUserId = auth.user?.id;
                const cleared = await clearVpsCreateOutcomeMarker({
                  userId: acknowledgeUserId,
                  marker: scopedCreateOutcomeMarker,
                  persistenceErrorMessage: t('vps.mutation.error.guard_storage'),
                });
                if (!scopeIsActive(acknowledgeUserId)) return;
                if (!cleared) {
                  setOutcomeReviewError(t('vps.create.error.reconcile_failed'));
                  return;
                }
                setCreateOutcomeMarker(readLatestVpsCreateOutcomeMarker(acknowledgeUserId));
                setReviewedOutcomeId(null);
                const markerOwnerId = Number(scopedCreateOutcomeMarker.identity?.ownerId);
                const recoveredOwnerId = isAdminMode && Number.isInteger(markerOwnerId) && markerOwnerId > 0
                  ? markerOwnerId
                  : undefined;
                const recoveredDetailContextSearch = recoveredOwnerId === undefined
                  ? ''
                  : `?user=${encodeURIComponent(String(recoveredOwnerId))}`;
                navigate(`${effectiveBasePath}/vps/${outcomeCandidateVpsId}${recoveredDetailContextSearch}`);
              }}
              onSubmit={submit}
            />
          </div>
        </div>
      )}
    </ListShell>
  );
}

export default VpsCreatePage;
