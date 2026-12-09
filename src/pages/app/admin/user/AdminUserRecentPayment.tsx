import React from 'react';
import { Link } from 'react-router-dom';

import { useAccountTimeZone } from '../../../../app/accountTimeZone';
import { useAppMode } from '../../../../app/appMode';
import { useI18n } from '../../../../app/i18n';
import type { UserPayment } from '../../../../lib/api/payments';
import { formatDateInTimeZone, formatDateTimeInTimeZone } from '../../../../lib/format';
import { formatMoneyLike } from '../../../../lib/paymentsFormat';
import { AdminUserPaymentPeriodCopy } from './AdminUserPaymentPeriodCopy';

export function AdminUserRecentPayment({ payment }: { payment: UserPayment }) {
  const accountTimeZone = useAccountTimeZone();
  const { basePath } = useAppMode();
  const { t } = useI18n();
  return (
    <div className="grid gap-2 px-3 py-2 text-sm sm:grid-cols-[auto_1fr]">
      <div className="font-semibold text-fg">{formatMoneyLike(payment.amount ?? undefined)}</div>
      <div className="min-w-0 text-muted">
        <div className="flex items-center gap-2">
          <div className="truncate">
            {payment.from_date && payment.to_date
              ? `${formatDateInTimeZone(payment.from_date, accountTimeZone)} → ${formatDateInTimeZone(
                  payment.to_date,
                  accountTimeZone
                )}`
              : t('common.na')}
          </div>
          <AdminUserPaymentPeriodCopy
            from={payment.from_date}
            to={payment.to_date}
            testId={`admin.user.overview.payments.row.${payment.id}.copy_period`}
          />
        </div>
        <div className="text-xs text-faint" data-testid={`admin.user.overview.payments.row.${payment.id}.accepted_at`}>
          {payment.created_at ? formatDateTimeInTimeZone(payment.created_at, accountTimeZone) : t('common.na')}
          {payment.incoming_payment?.id ? (
            <>
              {' · '}
              <Link
                to={`${basePath}/payments/incoming/${payment.incoming_payment.id}`}
                className="inline-flex min-h-11 items-center px-2 text-accent hover:underline sm:min-h-0 sm:px-0"
              >
                #{payment.incoming_payment.id}
              </Link>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
