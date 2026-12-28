import React from 'react';
import { useI18n } from '../../../../app/i18n';
import { Button } from '../../../../components/ui/Button';
import { CapacityInput } from '../../../../components/ui/CapacityInput';
import { Input } from '../../../../components/ui/Input';
import { Modal } from '../../../../components/ui/Modal';
import { Select, type SelectOption } from '../../../../components/ui/Select';
import { parsePositiveInt } from '../../../../lib/parse';

import type { ClusterResourcePackageItem } from '../../../../lib/api/clusterResourcePackages';

export type ItemEditorState = null | {
  mode: 'create' | 'edit';
  item?: ClusterResourcePackageItem;
};

export function ResourcePackageItemEditor(props: {
  editor: ItemEditorState;
  resourceId: string;
  value: string;
  resourceOptions: SelectOption[];
  capacityResource?: { label?: unknown; name?: unknown } | null;
  capacityItem: boolean;
  invalidCapacityItem: boolean;
  pending: boolean;
  onClose: () => void;
  onResourceChange: (value: string) => void;
  onValueChange: (value: string) => void;
  onSave: () => void;
}) {
  const { t } = useI18n();
  return (
    <Modal
      open={Boolean(props.editor)}
      title={
        props.editor?.mode === 'edit'
          ? t('admin.cluster.resource_packages.items.edit.title')
          : t('admin.cluster.resource_packages.items.create.title')
      }
      onClose={() => {
        if (!props.pending) props.onClose();
      }}
      testId="admin.cluster.resource_package_detail.item_editor"
      size="md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={props.onClose} disabled={props.pending}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            onClick={props.onSave}
            loading={props.pending}
            disabled={
              props.invalidCapacityItem ||
              (props.editor?.mode === 'create'
                ? !parsePositiveInt(props.resourceId) || !props.value.trim()
                : !props.value.trim())
            }
            testId="admin.cluster.resource_package_detail.item_editor.save"
          >
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <div className="text-sm font-medium text-fg">{t('admin.cluster.resource_packages.items.field.resource')}</div>
          <div className="mt-1">
            <Select
              value={props.resourceId}
              onChange={(e) => props.onResourceChange(e.target.value)}
              options={props.resourceOptions}
              disabled={props.editor?.mode === 'edit'}
              testId="admin.cluster.resource_package_detail.item_editor.resource"
            />
          </div>
        </div>

        <div>
          <div className="text-sm font-medium text-fg">{t('admin.cluster.resource_packages.items.field.value')}</div>
          <div className="mt-1">
            {props.capacityItem ? (
              <CapacityInput
                key={props.resourceId}
                value={props.value}
                ariaInvalid={props.invalidCapacityItem}
                onChange={props.onValueChange}
                label={String(
                  props.capacityResource?.label ??
                    props.capacityResource?.name ??
                    t('admin.cluster.resource_packages.items.field.value')
                )}
                disabled={props.pending}
                testId="admin.cluster.resource_package_detail.item_editor.value"
              />
            ) : (
              <Input
                value={props.value}
                onChange={(e) => props.onValueChange(e.target.value)}
                placeholder="0"
                autoComplete="off"
                testId="admin.cluster.resource_package_detail.item_editor.value"
              />
            )}
          </div>
          {!props.capacityItem ? (
            <div className="mt-1 text-xs text-muted">{t('admin.cluster.resource_packages.items.field.value_hint')}</div>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
