import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../app/auth';
import { preferredLandingWorkspace } from '../lib/workspacePreference';
import { DashboardPage } from './coreRouteComponents';

/** Only the neutral sign-in landing uses the remembered workspace; deep links retain their intent. */
export function WorkspaceLandingPage() {
  const auth = useAuth();
  const location = useLocation();
  return preferredLandingWorkspace(auth.user?.id, auth.canUseAdminUi) === 'admin' ? (
    <Navigate to={'/admin' + location.search + location.hash} replace />
  ) : (
    <DashboardPage />
  );
}
