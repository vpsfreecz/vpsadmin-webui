import { UserImpersonationControl } from './UserImpersonationControl';
import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useI18n } from '../../app/i18n';
import { useToasts } from '../../app/toasts';

import { updateUser, type User } from '../../lib/api/users';
import { formatErrorMessage } from '../../lib/errors';

import { Alert } from '../ui/Alert';
import { Card, CardBody, CardHeader } from '../ui/Card';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { SwitchRow } from '../ui/SwitchRow';

import {
  userBooleanField,
  type UserSecurityVariant,
} from './UserSecurityModel';
import { UserSecurityPasswordCard } from './UserSecurityPasswordCard';
import { UserSecurityPostureCard } from './UserSecurityPostureCard';
import { UserSecuritySettingsCard } from './UserSecuritySettingsCard';

export type { UserSecurityVariant } from './UserSecurityModel';

export function UserSecurityPanel(props: {
  userId: number;
  user?: User;
  variant: UserSecurityVariant;
  /** Test id prefix, e.g. "profile.security" or "admin.user.security" */
  testIdPrefix: string;
}) {
  const { t } = useI18n();
  const toasts = useToasts();
  const qc = useQueryClient();

  const user = props.user;

  const [lockout, setLockout] = useState(false);
  const [passwordReset, setPasswordReset] = useState(false);
  const [lockoutError, setLockoutError] = useState<string | null>(null);

  const storedLockout = userBooleanField(user, 'lockout', false);
  const storedPasswordReset = userBooleanField(user, 'password_reset', false);

  useEffect(() => {
    setLockout(storedLockout);
    setPasswordReset(storedPasswordReset);
  }, [storedLockout, storedPasswordReset]);

  const flagM = useMutation({
    mutationFn: async (change: { field: 'lockout' | 'password_reset'; value: boolean }) => {
      await updateUser(props.userId, { [change.field]: change.value });
    },
    onMutate: (change) => {
      if (change.field === 'lockout' && change.value) setLockoutError(null);
      const previous = change.field === 'lockout' ? lockout : passwordReset;
      if (change.field === 'lockout') setLockout(change.value);
      else setPasswordReset(change.value);
      return { previous };
    },
    onSuccess: async (_data, change) => {
      if (change.field === 'lockout' && change.value) {
        setConfirmLockout(false);
        setLockoutError(null);
      }
      await qc.invalidateQueries({ queryKey: ['users', props.userId] });
      await qc.invalidateQueries({ queryKey: ['user', 'current'] });
      toasts.pushToast({ variant: 'ok', title: t('security.flags.toast.saved.title'), body: t('security.flags.toast.saved.body') });
    },
    onError: (e, change, context) => {
      if (context) {
        if (change.field === 'lockout') setLockout(context.previous);
        else setPasswordReset(context.previous);
      }
      if (change.field === 'lockout' && change.value) setLockoutError(formatErrorMessage(e));
      toasts.pushToast({ variant: 'danger', title: t('security.flags.toast.failed.title'), body: formatErrorMessage(e) });
    },
  });

  const [confirmLockout, setConfirmLockout] = useState(false);

  const prefix = props.testIdPrefix;

  return (
    <div className="space-y-4" data-testid={`${prefix}.panel`}>
      <UserSecurityPostureCard user={user} variant={props.variant} testIdPrefix={prefix} />

      <UserSecurityPasswordCard userId={props.userId} variant={props.variant} testIdPrefix={prefix} />

      <UserSecuritySettingsCard userId={props.userId} user={user} testIdPrefix={prefix} />

      {props.variant === 'admin' ? (
        <Card testId={`${prefix}.flags.card`}>
          <CardHeader title={t('security.flags.title')} subtitle={t('security.flags.subtitle')} />
          <CardBody>
            <div className="space-y-2">
              <SwitchRow
                label={t('security.flags.password_reset.label')}
                description={t('security.flags.password_reset.desc')}
                checked={passwordReset}
                onChange={(v) => {
                  flagM.mutate({ field: 'password_reset', value: v });
                }}
                disabled={flagM.isPending}
                testId={`${prefix}.flags.password_reset`}
              />

              <SwitchRow
                label={t('security.flags.lockout.label')}
                description={t('security.flags.lockout.desc')}
                checked={lockout}
                onChange={(v) => {
                  if (v) {
                    setLockoutError(null);
                    setConfirmLockout(true);
                  } else {
                    flagM.mutate({ field: 'lockout', value: false });
                  }
                }}
                disabled={flagM.isPending}
                testId={`${prefix}.flags.lockout`}
              />

              {lockout ? (
                <Alert variant="warn" title={t('security.flags.lockout.active_title')}>
                  {t('security.flags.lockout.active_body')}
                </Alert>
              ) : null}
            </div>
          </CardBody>
        </Card>
      ) : null}

      {props.variant === 'admin' ? (
        <UserImpersonationControl userId={props.userId} user={user} testIdPrefix={prefix} />
      ) : null}

      <ConfirmDialog
        open={confirmLockout}
        title={t('security.flags.lockout.confirm.title')}
        description={t('security.flags.lockout.confirm.body')}
        confirmLabel={t('security.flags.lockout.confirm.confirm')}
        danger
        confirmLoading={flagM.isPending}
        onCancel={() => {
          setConfirmLockout(false);
          setLockoutError(null);
          setLockout(storedLockout);
        }}
        onConfirm={() => {
          flagM.mutate({ field: 'lockout', value: true });
        }}
        testId={`${prefix}.flags.lockout.confirm`}
      >
        {lockoutError ? (
          <Alert variant="danger" testId={`${prefix}.flags.lockout.confirm.error`}>
            {lockoutError}
          </Alert>
        ) : null}
      </ConfirmDialog>


    </div>
  );
}
