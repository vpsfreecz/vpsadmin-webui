import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getRuntimeConfig } from '../../app/config';
import { useI18n } from '../../app/i18n';
import { useAppMode } from '../../app/appMode';
import { useToasts } from '../../app/toasts';
import { selectedRuntimeMode } from '../../app/runtimeMode';
import type { User } from '../../lib/api/users';
import { createUserSessionToken } from '../../lib/api/userDossier';
import {
  browserSessionStorage,
  clearImpersonationState,
  getValidatedBffSessionKey,
  isImpersonating,
  writeImpersonationState,
} from '../../lib/auth/impersonation';
import { formatErrorMessage } from '../../lib/errors';
import { withRouterBasename } from '../../lib/routerPaths';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Card, CardBody, CardHeader } from '../ui/Card';
import { Modal } from '../ui/Modal';
import { Textarea } from '../ui/Textarea';
import { parseCreatedSessionToken, truncateLabel } from './UserSecurityModel';

/** Shared entry point; the API issues the borrowed identity and enforces its permissions. */
export function UserImpersonationControl(props: {
  userId: number;
  user?: User;
  testIdPrefix: string;
  view?: 'button' | 'card';
}) {
  const { t } = useI18n();
  const toasts = useToasts();
  const qc = useQueryClient();
  const location = useLocation();
  const mode = useAppMode();
  const user = props.user;
  const [impOpen, setImpOpen] = useState(false);
  const [impReason, setImpReason] = useState('');

  const storage = browserSessionStorage();
  const alreadyImpersonating = isImpersonating(storage);

  const cfg = getRuntimeConfig();
  const bffSessionKey = selectedRuntimeMode() === 'bff' ? getValidatedBffSessionKey() : null;
  const canImpersonate =
    cfg.auth.kind === 'oauth2' &&
    !alreadyImpersonating &&
    (selectedRuntimeMode() !== 'bff' || Boolean(bffSessionKey && storage));

  const impM = useMutation({
    mutationFn: async () => {
      if (selectedRuntimeMode() === 'bff' && (!bffSessionKey || !storage)) {
        throw new Error('BFF base session is unavailable');
      }
      const reason = impReason.trim();
      if (!reason) throw new Error(t('security.impersonation.validation.reason_required'));

      const label = truncateLabel(`Impersonation: ${reason}`, 180);

      const res = await createUserSessionToken({
        userId: props.userId,
        label,
        token_lifetime: 'renewable_auto',
        token_interval: 20 * 60,
        scope: 'all',
      });

      const parsedSession = parseCreatedSessionToken(res.data);
      if (!parsedSession) {
        throw new Error(t('security.impersonation.validation.bad_token'));
      }

      // Do not attach a slow token-creation result to a different BFF login or
      // to an operator whose base session expired while the API request ran.
      if (
        bffSessionKey &&
        (getValidatedBffSessionKey() !== bffSessionKey || getRuntimeConfig().auth.kind !== 'oauth2')
      ) {
        throw new Error('BFF base session changed during impersonation');
      }

      clearImpersonationState(storage);

      writeImpersonationState(
        {
          kind: 'impersonation',
          ...(bffSessionKey ? { bffSessionKey } : {}),
          sessionId: parsedSession.sessionId,
          sessionToken: parsedSession.tokenFull,
          targetUserId: props.userId,
          targetLogin: user?.login ? String(user.login) : undefined,
          reason,
          startedAt: Date.now(),
          returnPath: `${location.pathname}${location.search}${location.hash}`,
          returnMode: mode.mode,
        },
        storage
      );

      // The new token becomes eligible only after the next bootstrap. Drop
      // operator-scoped cached data before navigating into that identity.
      await qc.cancelQueries();
      qc.clear();

      const next = '/app';

      window.location.assign(withRouterBasename(next, getRuntimeConfig().routerBasename));
    },
    onError: (e) => {
      toasts.pushToast({
        variant: 'danger',
        title: t('security.impersonation.toast.failed.title'),
        body: formatErrorMessage(e),
      });
    },
  });

  const prefix = props.testIdPrefix;

  return (
    <>
      {props.view === 'button' ? (
        <Button
          variant="secondary"
          onClick={() => setImpOpen(true)}
          disabled={!canImpersonate}
          testId={prefix + '.impersonation.open'}
          title={
            !canImpersonate
              ? t(
                  alreadyImpersonating
                    ? 'security.impersonation.blocked.body'
                    : 'security.impersonation.oauth_required.body'
                )
              : undefined
          }
        >
          {t('security.impersonation.open')}
        </Button>
      ) : (
        <Card testId={`${prefix}.impersonation.card`}>
          <CardHeader title={t('security.impersonation.title')} subtitle={t('security.impersonation.subtitle')} />
          <CardBody>
            {alreadyImpersonating ? (
              <Alert variant="warn" title={t('security.impersonation.blocked.title')}>
                {t('security.impersonation.blocked.body')}
              </Alert>
            ) : cfg.auth.kind !== 'oauth2' ? (
              <Alert variant="warn" title={t('security.impersonation.oauth_required.title')}>
                {t('security.impersonation.oauth_required.body')}
              </Alert>
            ) : (
              <>
                <div className="text-sm text-muted">{t('security.impersonation.body')}</div>
                <div className="mt-3">
                  <Button
                    variant="warn"
                    onClick={() => setImpOpen(true)}
                    disabled={!canImpersonate}
                    testId={`${prefix}.impersonation.open`}
                  >
                    {t('security.impersonation.open')}
                  </Button>
                </div>
              </>
            )}
          </CardBody>
        </Card>
      )}
      <Modal
        open={impOpen}
        title={t('security.impersonation.modal.title')}
        onClose={() => {
          if (impM.isPending) return;
          setImpOpen(false);
          setImpReason('');
        }}
        testId={`${prefix}.impersonation.modal`}
      >
        <div className="space-y-3">
          <div className="text-sm font-semibold [overflow-wrap:anywhere]" data-testid={prefix + '.impersonation.modal.target'}>
            {user?.login ?? t('common.na')} <span className="text-muted">#{props.userId}</span>
          </div>
          <Alert variant="warn" title={t('security.impersonation.modal.warning.title')}>
            {t('security.impersonation.modal.warning.body')}
          </Alert>

          <div>
            <div className="text-xs font-medium text-muted">{t('security.impersonation.modal.reason')}</div>
            <div className="mt-1">
              <Textarea
                value={impReason}
                onChange={(e) => setImpReason(e.target.value)}
                rows={4}
                testId={`${prefix}.impersonation.modal.reason_input`}
              />
            </div>
            <div className="mt-1 text-xs text-faint">{t('security.impersonation.modal.reason_hint')}</div>
          </div>

          {impM.isError ? (
            <Alert variant="danger" title={t('security.impersonation.toast.failed.title')}>
              {formatErrorMessage(impM.error)}
            </Alert>
          ) : null}

          <div className="flex items-center gap-2">
            <Button
              variant="warn"
              onClick={() => impM.mutate()}
              loading={impM.isPending}
              disabled={impM.isPending}
              testId={`${prefix}.impersonation.modal.confirm`}
            >
              {t('security.impersonation.modal.confirm')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (impM.isPending) return;
                setImpOpen(false);
                setImpReason('');
              }}
              disabled={impM.isPending}
              testId={`${prefix}.impersonation.modal.cancel`}
            >
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
