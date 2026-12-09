import React from 'react';

import { useAccountTimeZone } from '../../../../app/accountTimeZone';
import { useI18n } from '../../../../app/i18n';
import { CopyButton } from '../../../../components/ui/CopyButton';
import { paymentPeriodCopyDates } from '../../../../lib/paymentsFormat';

export function AdminUserPaymentPeriodCopy(props: {
  from: string | null | undefined;
  to: string | null | undefined;
  testId: string;
}) {
  const { t } = useI18n();
  const timeZone = useAccountTimeZone();
  const dates = paymentPeriodCopyDates(props.from, props.to, timeZone);
  if (!dates) return null;
  const text = t('admin.user.payments.period.copy_value', dates);
  return (
    <CopyButton
      text={text}
      label={t('admin.user.payments.period.copy_label', { period: text })}
      iconOnly
      variant="ghost"
      className="shrink-0 px-2"
      testId={props.testId}
    />
  );
}
