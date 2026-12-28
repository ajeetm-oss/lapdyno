import { createContext, useContext } from 'react';
import type { AppTheme, UnitSystem, WorkspaceMode } from './unitSystem';

export interface AppPreferencesContextValue {
  unitSystem: UnitSystem;
  setUnitSystem: (next: UnitSystem) => void;
  theme: AppTheme;
  setTheme: (next: AppTheme) => void;
  workspaceMode: WorkspaceMode;
  setWorkspaceMode: (next: WorkspaceMode) => void;
  archiveLogsConsent: boolean;
  setArchiveLogsConsent: (next: boolean) => void;
  archivePhotosConsent: boolean;
  setArchivePhotosConsent: (next: boolean) => void;
  uxTelemetryOptOut: boolean;
  setUxTelemetryOptOut: (next: boolean) => void;
}

export const AppPreferencesContext = createContext<AppPreferencesContextValue>({
  unitSystem: 'imperial',
  setUnitSystem: () => {},
  theme: 'dark',
  setTheme: () => {},
  workspaceMode: 'garage',
  setWorkspaceMode: () => {},
  archiveLogsConsent: true,
  setArchiveLogsConsent: () => {},
  archivePhotosConsent: true,
  setArchivePhotosConsent: () => {},
  uxTelemetryOptOut: false,
  setUxTelemetryOptOut: () => {},
});

export function useAppPreferences(): AppPreferencesContextValue {
  return useContext(AppPreferencesContext);
}
