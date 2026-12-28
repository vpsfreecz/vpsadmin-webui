import React from 'react';
import type { ClusterResource } from '../../../../lib/api/clusterResources';
import type { Environment } from '../../../../lib/api/infra';

export function envLabel(env: Environment | null | undefined): string {
  const label = typeof env?.label === 'string' ? env.label.trim() : '';
  return label || (typeof env?.id === 'number' ? `#${env.id}` : '—');
}

export function userLabel(value: unknown): string {
  const user = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const login = typeof user['login'] === 'string' ? user['login'].trim() : '';
  return login || (typeof user['id'] === 'number' ? `#${user['id']}` : '—');
}

export function crLabel(resource: ClusterResource | null | undefined): string {
  const label = typeof resource?.label === 'string' ? resource.label.trim() : '';
  const name = typeof resource?.name === 'string' ? resource.name.trim() : '';
  if (label && name) return `${label} (${name})`;
  return label || name || (typeof resource?.id === 'number' ? `#${resource.id}` : '—');
}

export function MobileCellLabel(props: { children: React.ReactNode }) {
  return <div className="mb-1 text-xs font-semibold text-muted md:hidden">{props.children}</div>;
}
