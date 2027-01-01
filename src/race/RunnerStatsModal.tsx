import { useMemo } from 'react';
import type { BotArchetype, RaceResultRow, RaceSetup } from '../types';
import { ModalShell } from '../ui/Modal';
import { Flag } from '../ui/Flag';
import { Icon } from '../ui/Icon';
import { ARCHETYPE_META } from '../simulation/aiBots';
import { RUNNER_SEASON_COUNT, runnerSeasonStats } from '../simulation/runnerSeasons';
import { countryName } from '../data/countries';
import { formatTime, ordinal } from '../utils/format';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';

interface RunnerStatsModalProps {
  setup: RaceSetup;
  result: RaceResultRow;
  /** Player's finishing place in this race, used to start the rivalry series. */
  playerPlacement: number;
  onClose: () => void;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Popup with an opponent's season-by-season record, opened from the results list. */
export function RunnerStatsModal({ setup, result, playerPlacement, onClose }: RunnerStatsModalProps) {
  const career = useGameStore((s) => s.career);
  const makeRival = useGameStore((s) => s.makeRival);
  const teamUp = useGameStore((s) => s.teamUp);
  const showToast = useUiStore((s) => s.showToast);

  const bot = setup.bots.find((b) => b.id === result.id);
  const archetype = bot?.archetype ?? (result.isRival ? setup.rival?.archetype : undefined);
  const meta = archetype ? ARCHETYPE_META[archetype] : null;
  const fieldSize = setup.bots.length + 1;

  // Read the live career so the buttons update after a rival or teammate switch.
  const alreadyRival = (career?.rivals ?? []).some((r) => sameName(r.name, result.name));
  const alreadyTeammate = (career?.teammates ?? []).some((t) => sameName(t.name, result.name));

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

  const linkInput = () => {
    const botArchetype = bot?.archetype;
    // Rival bots carry the generic RIVAL tag; use the rival's real racing style instead.
    const rawArchetype: BotArchetype | undefined =
      botArchetype && botArchetype !== 'RIVAL' ? botArchetype : (setup.rival?.archetype ?? botArchetype);
    const racingArchetype: BotArchetype = rawArchetype && rawArchetype !== 'RIVAL' ? rawArchetype : 'GRINDER';
    return {
      result,
      archetype: racingArchetype,
      sinceRank: career!.rank,
      year: setup.year,
      week: setup.week,
      venueId: setup.venue.id,
      eventId: setup.event.id,
      playerBeat: result.placement > playerPlacement,
    };
  };

  const handleMakeRival = () => {
    if (!career) return;
    const res = makeRival(linkInput());
    if (res.error) {
      showToast(res.error, 'warn');
      audioEngine.playUI('warning');
      return;
    }
    audioEngine.playUI('confirm');
    showToast(res.message ?? `${result.name} is now your rival.`, 'good');
  };

  const handleTeamUp = () => {
    if (!career) return;
    const res = teamUp(linkInput());
    if (res.error) {
      showToast(res.error, 'warn');
      audioEngine.playUI('warning');
      return;
    }
    audioEngine.playUI('confirm');
    showToast(res.message ?? `${result.name} is now your teammate.`, 'good');
  };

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
          {alreadyRival && (
            <span className="hud-chip bg-gold text-ink-950">
              <Icon name="target" className="h-3.5 w-3.5" /> RIVAL
            </span>
          )}
          {alreadyTeammate && (
            <span className="hud-chip bg-cyan text-ink-950">
              <Icon name="users" className="h-3.5 w-3.5" /> TEAMMATE
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="hud-chip bg-ink-800 text-chalk/85">
            This race: <span className="font-bold num">{ordinal(result.placement)}</span> ·{' '}
            <span className="font-bold num">{formatTime(result.time)}</span>
          </span>
          <span className="hud-chip bg-cyan/20 text-cyan">
            Career wins <span className="font-bold num">{totalWins}</span>
          </span>
          <span className="hud-chip bg-gold/20 text-gold">
            Best {setup.event.shortName} <span className="font-bold num">{formatTime(bestEver)}</span>
          </span>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border-2 border-ink-700">
          <table className="w-full text-left text-sm">
            <thead className="border-b-2 border-ink-700 bg-ink-950 text-[10px] font-black uppercase tracking-wider text-chalk/60">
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

        <div className="mt-4 flex flex-col gap-2.5 border-t-2 border-ink-700 pt-4 sm:flex-row">
          <button
            type="button"
            className="btn-primary flex-1 !py-3 !text-sm"
            onClick={handleMakeRival}
            disabled={alreadyRival || !career}
            data-testid="make-rival-button"
          >
            <Icon name={alreadyRival ? 'check' : 'target'} className="h-4 w-4" />{' '}
            {alreadyRival ? 'Your rival' : 'Become a rival'}
          </button>
          <button
            type="button"
            className="btn-lime flex-1 !py-3 !text-sm"
            onClick={handleTeamUp}
            disabled={alreadyTeammate || !career}
            data-testid="team-up-button"
          >
            <Icon name={alreadyTeammate ? 'check' : 'users'} className="h-4 w-4" />{' '}
            {alreadyTeammate ? 'On your team' : 'Team up'}
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-chalk/50">
          A rival can be challenged to a rematch from Team &gt; Rivals. A teammate joins your list in Team &gt; Teammates.
        </p>
      </div>
    </ModalShell>
  );
}
