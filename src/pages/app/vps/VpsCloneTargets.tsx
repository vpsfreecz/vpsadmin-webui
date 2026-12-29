import { useState } from 'react';

import { useI18n } from '../../../app/i18n';
import { UserLookupInput } from '../../../components/ui/UserLookupInput';
import { Select } from '../../../components/ui/Select';
import type { Location } from '../../../lib/api/infra';
import type { Node } from '../../../lib/api/nodes';
import type { Vps } from '../../../lib/api/vps';
import { ownerLabel } from './VpsLifecycleModel';
import type { CloneForm } from './VpsCloneModel';

/** Keep the visible login separate from the selected API identifier. */
function CloneOwnerInput(props: { sourceVps: Vps; disabled: boolean; onChange: (patch: Partial<CloneForm>) => void }) {
  const { t } = useI18n();
  const [query, setQuery] = useState(() => ownerLabel(props.sourceVps));
  return (
    <UserLookupInput
      value={query}
      onChange={(value) => {
        setQuery(value);
        props.onChange({ user: '', confirm: false });
      }}
      onPick={(user) => {
        setQuery(user.login || `#${user.id}`);
        props.onChange({ user: String(user.id), confirm: false });
      }}
      label={t('vps.lifecycle.field.owner')}
      ariaLabel={t('vps.lifecycle.field.owner')}
      placeholder={t('vps.lifecycle.clone.owner_help')}
      disabled={props.disabled}
      testId="vps.lifecycle.clone.user"
    />
  );
}

export function VpsCloneTargets(props: {
  sourceVps: Vps;
  form: CloneForm;
  isAdminMode: boolean;
  disabled: boolean;
  locations: Location[];
  locationsLoading: boolean;
  nodes: Node[];
  nodesLoading: boolean;
  onChange: (patch: Partial<CloneForm>) => void;
}) {
  const { t } = useI18n();
  return (
    <div className={`grid gap-4 ${props.isAdminMode ? 'md:grid-cols-3' : ''}`}>
      {props.isAdminMode ? (
        <CloneOwnerInput
          key={props.sourceVps.id}
          sourceVps={props.sourceVps}
          disabled={props.disabled}
          onChange={props.onChange}
        />
      ) : null}
      <Select
        label={t('vps.lifecycle.field.location')}
        ariaLabel={t('vps.lifecycle.field.location')}
        value={props.form.location}
        onChange={(event) => props.onChange({ location: event.target.value, node: '', confirm: false })}
        disabled={props.disabled || props.locationsLoading}
        testId="vps.lifecycle.clone.location"
      >
        <option value="">{t('vps.lifecycle.placeholder.location')}</option>
        {props.locations.map((location) => (
          <option key={location.id} value={location.id}>
            {String(location.label ?? location.description ?? location.domain ?? `#${location.id}`)}
          </option>
        ))}
      </Select>
      {props.isAdminMode ? (
        <Select
          label={t('vps.lifecycle.field.node')}
          ariaLabel={t('vps.lifecycle.field.node')}
          value={props.nodes.some((node) => String(node.id) === props.form.node) ? props.form.node : ''}
          onChange={(event) => props.onChange({ node: event.target.value, confirm: false })}
          disabled={props.disabled || props.nodesLoading || !props.form.location}
          testId="vps.lifecycle.clone.node"
        >
          <option value="">{t(props.nodesLoading ? 'common.loading' : 'vps.lifecycle.clone.select_node')}</option>
          {props.nodes.map((node) => (
            <option key={node.id} value={node.id}>
              {String(node.domain_name ?? node.name ?? node.fqdn ?? `#${node.id}`)}
            </option>
          ))}
        </Select>
      ) : null}
    </div>
  );
}
