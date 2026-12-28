// VPS locale barrel
import { csVps_incidentEscalation } from './vps/incidentEscalation';
import { csVps_core } from './vps/core';
import { csVps_create } from './vps/create';
import { csVps_overview } from './vps/overview';
import { csVps_config } from './vps/config';
import { csVps_access } from './vps/access';
import { csVps_console } from './vps/console';
import { csVps_lifecycle } from './vps/lifecycle';
import { csVps_network } from './vps/network';
import { csVps_storage } from './vps/storage';
import { csVps_features } from './vps/features';
import { csVps_maintenance } from './vps/maintenance';

export const csVps = {
  ...csVps_incidentEscalation,
  ...csVps_core,
  ...csVps_create,
  ...csVps_overview,
  ...csVps_config,
  ...csVps_access,
  ...csVps_console,
  ...csVps_lifecycle,
  ...csVps_network,
  ...csVps_storage,
  ...csVps_features,
  ...csVps_maintenance,
  'vps.storage.subdatasets.title': 'Subdatasety',
  'vps.storage.subdatasets.subtitle': 'Datasety pod kořenem VPS, jejich vlastní využití a limity.',
  'vps.storage.subdatasets.error': 'Subdatasety se nepodařilo načíst',
  'vps.storage.subdatasets.empty': 'Na této stránce nejsou žádné subdatasety.',
} as const;
