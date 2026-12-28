import React from 'react';
import { ArrowRight, Car, Trash2 } from 'lucide-react';
import {
  buildCombinedAnalysisResponse,
  getAccuracyTier,
  type SavedCarProfile,
  type StoredGarageSession,
} from '../localGarageStore';
import { useAppPreferences } from '../preferencesContext';
import { computeTeamTorqueSummary } from '../torquePhysics';
import {
  formatTorque,
  formatVehicleDisplayName,
  formatWeight,
} from '../unitSystem';

interface MyCarsBarProps {
  cars: SavedCarProfile[];
  sessions: StoredGarageSession[];
  onOpenCar: (carId: string) => void;
  onDeleteCar: (carId: string) => void;
}

export const MyCarsBar: React.FC<MyCarsBarProps> = ({
  cars,
  sessions,
  onOpenCar,
  onDeleteCar,
}) => {
  const { unitSystem, workspaceMode } = useAppPreferences();
  if (cars.length === 0) return null;

  return (
    <div
      id="my-cars-bar"
      className="mt-5 w-full max-w-2xl impound-panel p-4 sm:p-5 text-left space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Car className="w-4 h-4 text-amber-400" />
          <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#E2E8F0]">
            My Cars ({cars.length})
          </span>
        </div>
        <span className="text-xs text-[#94A3B8]">
          Saved in this browser &bull; Drop new logs above to sharpen accuracy
        </span>
      </div>

      <div className="divide-y divide-[#1A2434]">
        {cars.map((car) => {
          const carSessions = sessions.filter((s) => s.carId === car.id);
          const activeSetupSessions = carSessions.filter(
            (s) => s.setupId === car.activeSetupId && s.included
          );
          const pool = activeSetupSessions.length > 0 ? activeSetupSessions : carSessions;
          if (pool.length === 0) return null;

          const combined = buildCombinedAnalysisResponse(pool, pool[pool.length - 1]);
          const peakWhp = combined?.compliance.peak_whp ?? pool[0].peakWhpSae;
          const isGpsOnly = Boolean(combined?.gps_only_mode);
          const peakWtq =
            combined && !isGpsOnly
              ? computeTeamTorqueSummary(
                  combined,
                  Math.round(combined.compliance.peak_whp),
                  1.0
                ).peakWtqLbFt
              : 0;
          const acc = getAccuracyTier(pool.length);
          const activeSetup = car.setups.find((st) => st.id === car.activeSetupId);
          const cleanName = formatVehicleDisplayName(car.displayName, workspaceMode);

          return (
            <div
              key={car.id}
              className="py-2.5 first:pt-1 last:pb-0 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm sm:text-base font-bold text-[#F8FAFC] truncate">
                    {cleanName}
                  </span>
                  {car.carTag && (
                    <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-200">
                      {car.carTag}
                    </span>
                  )}
                  {car.setups.length > 1 && activeSetup && (
                    <span className="text-xs font-medium px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300">
                      {activeSetup.name}
                    </span>
                  )}
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${acc.toneClass}`}
                  >
                    {pool.length} {pool.length === 1 ? 'session' : 'sessions'} &bull;{' '}
                    {acc.shortBadge}
                  </span>
                </div>
                <div className="text-xs font-mono text-[#94A3B8] mt-0.5">
                  <strong className="text-amber-300">{peakWhp.toFixed(1)} WHP</strong>
                  {!isGpsOnly && peakWtq > 0 && (
                    <>
                      {' '}
                      /{' '}
                      <strong className="text-sky-300">
                        {formatTorque(peakWtq, unitSystem)}
                      </strong>
                    </>
                  )}{' '}
                  (SAE) &bull; {formatWeight(car.scaleWeightLbs, unitSystem)}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenCar(car.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-[#131C2A] hover:bg-[#1B273A] border border-sky-500/40 text-sky-200 cursor-pointer transition-colors"
                >
                  View Dyno
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title={`Remove ${cleanName} from this browser`}
                  aria-label={`Remove ${cleanName} from saved cars`}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Remove "${cleanName}" and its ${carSessions.length} saved session(s) from this browser?`
                      )
                    ) {
                      onDeleteCar(car.id);
                    }
                  }}
                  className="icon-action-btn p-2 rounded-lg text-[#94A3B8] hover:text-rose-400 hover:bg-rose-950/30 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
