import React from 'react';
import { useI18n } from '../../../app/i18n';
import { TableCard } from '../../../components/ui/TableCard';
import type { SnapshotRemovalPreview } from '../../../lib/api/datasetSnapshotRemovalManifest';
import { formatDateTime } from '../../../lib/format';

export function SnapshotRemovalTotals({ preview, compact = false }: { preview: SnapshotRemovalPreview; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <dl className={`grid grid-cols-2 gap-2 text-sm ${compact ? '' : 'max-w-xl'}`} data-testid="dataset.snapshot_removal.totals">
      {(['snapshots', 'plans_to_disable'] as const).map(key => (
        <div key={key} className="min-w-0 break-words">
          <dt className="text-muted">{t(`dataset.snapshot_removal.count.${key}`)}</dt>
          <dd className="font-semibold tabular-nums">{key === 'snapshots' ? preview.snapshots.length : preview.plans_to_disable}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Display the complete typed snapshot list without inventing scope from its rows. */
export function DatasetSnapshotRemovalReview({ preview }: { preview: SnapshotRemovalPreview }) {
  const { t } = useI18n();
  return (
    <div className="min-w-0 space-y-4" data-testid="dataset.snapshot_removal.inventory">
      <SnapshotRemovalTotals preview={preview} />
      <p className="text-sm">{t(preview.options.recursive ? 'dataset.snapshot_removal.scope_recursive' : 'dataset.snapshot_removal.scope_root')}</p>
      <p className="text-sm">{t(preview.options.disable_plans ? 'dataset.snapshot_removal.plans_disabled' : 'dataset.snapshot_removal.plans_retained')}</p>
      <TableCard minWidth="md" tableTestId="dataset.snapshot_removal.snapshots">
        <thead><tr>{['dataset', 'snapshot', 'label'].map(key => (
          <th key={key} scope="col" className="px-3 py-2 text-left text-xs text-muted">{t(`dataset.snapshot_removal.${key}`)}</th>
        ))}</tr></thead>
        <tbody>{preview.snapshots.length === 0 ? <tr><td colSpan={3} className="px-3 py-2 text-muted">{t('dataset.snapshot_removal.no_snapshots')}</td></tr>
          : preview.snapshots.map(snapshot => (
            <tr key={snapshot.id}>
              <td className="break-all px-3 py-2"><span title={`ID: ${snapshot.dataset_id}`}>{snapshot.dataset_name}</span></td>
              <td className="px-3 py-2"><span title={`ID: ${snapshot.id}`}>{formatDateTime(snapshot.created_at)}</span></td>
              <td className="break-words px-3 py-2">{snapshot.label ?? t('common.na')}</td>
            </tr>
          ))}</tbody>
      </TableCard>
    </div>
  );
}
