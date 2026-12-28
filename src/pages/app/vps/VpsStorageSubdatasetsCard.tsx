import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useI18n } from '../../../app/i18n';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { Card, CardHeader, CardBody } from '../../../components/ui/Card';
import { KeysetPagination } from '../../../components/ui/KeysetPagination';
import { Spinner } from '../../../components/ui/Spinner';
import { fetchDatasets } from '../../../lib/api/datasets';
import { formatMiB } from '../../../lib/format';
import { useKeysetPagination } from '../../../lib/hooks/useKeysetPagination';
import { datasetLabel, errorMessage } from './VpsStorageModel';

// Hypervisor subtree matches the legacy VPS storage inventory. Descendants can
// have vps:null, so a VPS-id filter would incorrectly remove them.
export function VpsStorageSubdatasetsCard(props: { rootId: number; basePath: string }) {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const pagination = useKeysetPagination({
    id: 'vps.storage.subdatasets',
    filterKey: String(props.rootId),
    searchParams,
    setSearchParams,
    paramPrefix: 'ds_',
    defaultLimit: 50,
  });
  const query = useQuery({
    queryKey: ['datasets', 'vps-subtree', props.rootId, pagination.limit, pagination.fromId],
    enabled: Number.isSafeInteger(props.rootId) && props.rootId > 0,
    queryFn: async () =>
      (
        await fetchDatasets({
          subtree: props.rootId,
          role: 'hypervisor',
          limit: pagination.limit,
          fromId: pagination.fromId,
        })
      ).data,
    refetchOnWindowFocus: false,
  });
  const rows = query.data ?? [];
  const children = rows.filter((row) => row.id !== props.rootId);
  const cursor = rows.at(-1)?.id;
  const next =
    !query.isError &&
    !query.isFetching &&
    rows.length === pagination.limit &&
    cursor !== undefined &&
    cursor !== pagination.fromId;
  const quota = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value)
      ? value === 0
        ? '∞'
        : value > 0
          ? formatMiB(value)
          : t('common.na')
      : t('common.na');
  return (
    <Card testId="vps.storage.subdatasets">
      <CardHeader title={t('vps.storage.subdatasets.title')} subtitle={t('vps.storage.subdatasets.subtitle')} />
      <CardBody>
        {query.isFetching ? (
          <div role="status" className="flex items-center gap-2 text-sm text-muted">
            <Spinner />
            {t('common.loading')}
          </div>
        ) : null}
        {query.isError ? (
          <Alert variant="danger" title={t('vps.storage.subdatasets.error')}>
            {errorMessage(query.error)}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void query.refetch()}
              testId="vps.storage.subdatasets.retry"
            >
              {t('common.retry')}
            </Button>
          </Alert>
        ) : null}
        {!query.isError && !query.isLoading && children.length === 0 ? (
          <p className="text-sm text-muted" data-testid="vps.storage.subdatasets.empty">
            {t('vps.storage.subdatasets.empty')}
          </p>
        ) : null}
        <div className="space-y-3">
          {children.map((row) => (
            <div
              key={row.id}
              className="min-w-0 rounded-md border border-border p-3"
              data-testid={`vps.storage.subdatasets.row.${row.id}`}
            >
              <Link to={`${props.basePath}/datasets/${row.id}`} className="break-all font-semibold text-link underline">
                {datasetLabel(row)} <span className="text-xs">#{row.id}</span>
              </Link>
              <dl className="mt-2 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted">{t('dataset.field.referenced')}</dt>
                  <dd>{formatMiB(row.referenced)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">{t('dataset.field.available')}</dt>
                  <dd>{formatMiB(row.avail)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">{t('dataset.field.reference_quota')}</dt>
                  <dd>{quota(row.refquota)}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <KeysetPagination
            testId="vps.storage.subdatasets.pagination"
            page={pagination.page}
            pageCount={pagination.stack.length}
            canPrev={pagination.canPrev && !query.isFetching}
            canNext={next}
            onPrev={pagination.goPrev}
            onNext={() => pagination.goNext(cursor)}
            onGoToPage={pagination.goToPage}
            limit={pagination.limit}
            allowedLimits={pagination.allowedLimits}
            onLimitChange={pagination.setLimit}
          />
        </div>
      </CardBody>
    </Card>
  );
}
