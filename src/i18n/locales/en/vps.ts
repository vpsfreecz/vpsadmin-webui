// VPS locale barrel
import { enVps_incidentEscalation } from './vps/incidentEscalation';
import { enVps_core } from './vps/core';
import { enVps_create } from './vps/create';
import { enVps_overview } from './vps/overview';
import { enVps_config } from './vps/config';
import { enVps_access } from './vps/access';
import { enVps_console } from './vps/console';
import { enVps_lifecycle } from './vps/lifecycle';
import { enVps_network } from './vps/network';
import { enVps_storage } from './vps/storage';
import { enVps_features } from './vps/features';
import { enVps_maintenance } from './vps/maintenance';

export const enVps = {
  ...enVps_incidentEscalation,
  ...enVps_core,
  ...enVps_create,
  ...enVps_overview,
  ...enVps_config,
  ...enVps_access,
  ...enVps_console,
  ...enVps_lifecycle,
  ...enVps_network,
  ...enVps_storage,
  ...enVps_features,
  ...enVps_maintenance,
  'vps.storage.subdatasets.title': 'Subdatasets',
  'vps.storage.subdatasets.subtitle': 'Datasets below the VPS root, including their own usage and limits.',
  'vps.storage.subdatasets.error': 'Unable to load subdatasets',
  'vps.storage.subdatasets.empty': 'No subdatasets on this page.',
} as const;
