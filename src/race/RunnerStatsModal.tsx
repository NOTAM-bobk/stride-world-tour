import { useMemo } from 'react';
import type { RaceResultRow, RaceSetup } from '../types';
import { ModalShell } from '../ui/Modal';
import { Flag } from '../ui/Flag';
import { Icon } from '../ui/Icon';
import { ARCHETYPE_META } from '../simulation/aiBots';
import { RUNNER_SEASON_COUNT, runnerSeasonStats } from '../simulation/runnerSeasons';
import { countryName } from '../data/countries';
import { formatTime, ordinal } from '../utils/format';

interface RunnerStatsModalProps {
  setup: RaceSetup;
  result: RaceResultRow;
  onClose: () => void;
}

/** Popup with an opponent's season-by-season record, opened from the results list. */
export function RunnerStatsModal({ setup, result, onClose }: RunnerStatsModalProps) {
  const bot = setup.bots.find((b) => b.id === result.id);
  const archetype = bot?.archetype ?? (result.isRival ? setup.rival?.archetype : undefined);
  const meta = archetype ? ARCHETYPE_META[archetype] : null;
  const fieldSize = setup.bots.length + 1;

  const seasons = useMemo(
    () =>
      runnerSeasonStats({
        name: result.name,
        countryCode: result.countryCode,
        currentYear: setup.year,
        time: result.time,
        placement: result.placement,
        fieldSize,
      }),
    [result, setup.year, fieldSize],
  );

  const bestEver = useMemo(() => Math.min(...seasons.map((s) => s.best)), [seasons]);
  const totalWins = useMemo(() => seasons.reduce((sum, s) => sum + s.wins, 0), [seasons]);

  return (
    <ModalShell
      eyebrow={`${setup.event.shortName} · Season stats`}
      title={result.name}
      onClose={onClose}
      headerAccent={result.colorPrimary}
    >
      <div data-testid="runner-stats-modal">
        <div className="flex flex-wrap items-center gap-3">
          <Flag code={result.countryCode} className="h-6 w-9 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="font-bold text-chalk">{countryName(result.countryCode)}</div>
            <div className="text-xs text-chalk/60">
              {meta ? `${meta.label} · ${meta.blurb}` : 'Runner'}
            </div>
          </div>
          {result.isRival && (
            <span className="chip bg-gold text-ink-900">
              <Icon name="target" className="h-3.5 w-3.5" /> RIVAL
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="chip bg-white/10 text-chalk/80">
            This race: <span className="font-bold num">{ordinal(result.placement)}</span> ·{' '}
            <span className="font-bold num">{formatTime(result.time)}</span>
          </span>
          <span className="chip bg-cyan/15 text-cyan">
            Career wins <span className="font-bold num">{totalWins}</span>
          </span>
          <span className="chip bg-gold/20 text-gold">
            Best {setup.event.shortName} <span className="font-bold num">{formatTime(bestEver)}</span>
          </span>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border-2 border-ink-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-ink-900 text-[10px] font-black uppercase tracking-wider text-chalk/60">
              <tr>
                <th scope="col" className="px-2 py-2.5 sm:px-3">Season</th>
                <th scope="col" className="px-2 py-2.5 text-right sm:px-3">Races</th>
                <th scope="col" className="px-2 py-2.5 text-right sm:px-3">Wins</th>
                <th scope="col" className="px-2 py-2.5 text-right sm:px-3">Podiums</th>
                <th scope="col" className="px-2 py-2.5 text-right sm:px-3" title={`Best ${setup.event.shortName}`}>
                  Best
                </th>
              </tr>
            </thead>
            <tbody>
              {seasons.map((s, i) => (
                <tr
                  key={s.year}
                  className={`border-t border-ink-700 ${s.current ? 'bg-cyan/[0.08]' : 'bg-ink-850/60'}`}
                  data-testid="runner-season-row"
                >
                  <th scope="row" className="whitespace-nowrap px-2 py-2.5 font-bold text-chalk sm:px-3">
                    {i === 0 ? 'This season' : i === 1 ? 'Last season' : `${i} seasons ago`}
                  </th>
                  <td className="num whitespace-nowrap px-2 py-2.5 text-right text-chalk/80 sm:px-3">{s.races}</td>
                  <td className={`num whitespace-nowrap px-2 py-2.5 text-right font-bold sm:px-3 ${s.wins > 0 ? 'text-gold' : 'text-chalk/45'}`}>{s.wins}</td>
                  <td className="num whitespace-nowrap px-2 py-2.5 text-right text-chalk/80 sm:px-3">{s.podiums}</td>
                  <td className="num whitespace-nowrap px-2 py-2.5 text-right font-bold text-chalk sm:px-3">{formatTime(s.best)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-chalk/55">
          Last {RUNNER_SEASON_COUNT} seasons. Best times are for the {setup.event.name} ({setup.event.shortName}); the current season includes this race.
        </p>
      </div>
    </ModalShell>
  );
}
