import { useInfiniteQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

import { useI18n } from '../../../app/i18n';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { formatDateTime } from '../../../lib/format';
import { requestStateBadgeVariant, requestStateLabelKey } from '../../../lib/requestsBadges';
import { searchRegistrationEmail } from './searchRegistrationEmail';

export function RegistrationEmailSearch(props: {
  email: string;
  detailHref: (id: number) => string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const search = useInfiniteQuery({
    queryKey: ['user_request', 'registrations', 'byEmail', props.email],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) => searchRegistrationEmail(props.email, pageParam, signal),
    getNextPageParam: (last) => last.next,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const pages = search.data?.pages ?? [];
  const matches = pages.flatMap((page) => page.matches);
  const checked = pages.reduce((count, page) => count + page.checked, 0);

  return (
    <Modal
      open
      showCloseButton
      title={t('requests.email.title')}
      onClose={props.onClose}
      testId="admin.requests.email"
      footer={
        search.isError || search.hasNextPage ? (
          <Button
            disabled={search.isFetching}
            testId="admin.requests.email.more"
            onClick={() => void (search.hasNextPage ? search.fetchNextPage() : search.refetch())}
          >
            {search.isError ? t('common.retry') : t('requests.email.older')}
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-3">
        <p className="break-all font-medium">{props.email}</p>
        <div role="status" className="text-sm text-muted">
          {search.isFetching ? t('common.loading') : search.isError ? t('requests.email.error') : (
            <>
              <p>{t('requests.email.checked', { count: String(checked) })}</p>
              {matches.length === 0 && (
                <p>{t(search.hasNextPage ? 'requests.email.partial' : 'requests.email.empty')}</p>
              )}
            </>
          )}
        </div>
        {matches.map((row) => (
          <Link
            key={row.id}
            to={props.detailHref(row.id)}
            data-testid={`admin.requests.email.result.${row.id}`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 hover:bg-surface-2"
          >
            <div className="min-w-0">
              <div className="break-all font-medium">#{row.id} {row.login}</div>
              {row.created_at && <div className="text-xs text-muted">{formatDateTime(row.created_at)}</div>}
            </div>
            <Badge variant={requestStateBadgeVariant(row.state)}>{t(requestStateLabelKey(row.state))}</Badge>
          </Link>
        ))}
      </div>
    </Modal>
  );
}
