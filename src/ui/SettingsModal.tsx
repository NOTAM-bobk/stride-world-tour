import { useRef, useState } from 'react';
import { ModalShell, Toggle } from './Modal';
import { Icon } from './Icon';
import { useSettingsStore } from '../store/useSettingsStore';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import { DIFFICULTY_META } from '../simulation/racePhysics';
import type { Difficulty, SettingsState } from '../types';
import { buildSaveFile, downloadTextFile, parseSaveFile, serializeSave } from '../utils/storage';

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const settings = useSettingsStore();
  const fileRef = useRef<HTMLInputElement>(null);
  // Phones: one settings group at a time instead of one long scroll.
  const [pane, setPane] = useState<'audio' | 'camera' | 'race' | 'saves'>('audio');
  const hideUnless = (p: typeof pane) => (pane === p ? '' : 'short:hidden');
  const toast = useUiStore((s) => s.showToast);

  const testSound = () => {
    audioEngine.unlock();
    audioEngine.playUI('confirm');
  };

  const exportSave = () => {
    const career = useGameStore.getState().career;
    if (!career) {
      toast('Start a career before exporting a save.', 'warn');
      return;
    }
    const snapshot: SettingsState = {
      masterVolume: settings.masterVolume,
      sfxVolume: settings.sfxVolume,
      voiceVolume: settings.voiceVolume,
      cameraMode: settings.cameraMode,
      headBob: settings.headBob,
      screenShake: settings.screenShake,
      colorblindLines: settings.colorblindLines,
      subtitlesOnly: settings.subtitlesOnly,
      announcerEnabled: settings.announcerEnabled,
      difficulty: settings.difficulty,
      ghosts: { ...settings.ghosts },
    };
    const file = buildSaveFile(career, useGameStore.getState().trophyRoom, snapshot);
    const safeName = (career.profile.name || 'runner').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(`stride-save-${safeName}-y${career.year}w${career.week}.json`, serializeSave(file));
    audioEngine.playUI('confirm');
    toast('Save exported as JSON.', 'good');
  };

  const importSave = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseSaveFile(text);
      const existing = useGameStore.getState().career;
      if (existing && !window.confirm('Importing replaces your current career. Continue?')) return;
      useGameStore.getState().replaceCareer(parsed.career);
      if (parsed.trophyRoom.length) {
        const room = useGameStore.getState().trophyRoom;
        const merged = [...parsed.trophyRoom, ...room.filter((p) => !parsed.trophyRoom.some((q) => q.id === p.id))];
        // replace the room with the imported plaques (plus any unique existing ones)
        useGameStore.setState({ trophyRoom: merged });
      }
      if (parsed.settings) useSettingsStore.getState().replaceSettings(parsed.settings);
      audioEngine.playUI('xp');
      toast(`Save loaded: ${parsed.career.profile.name} · Year ${parsed.career.year}, Week ${parsed.career.week}`, 'good');
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not import that save file.', 'warn');
    }
  };

  const volumeRow = (label: string, key: 'masterVolume' | 'sfxVolume' | 'voiceVolume', hint: string) => (
    <div className="border border-white/10 bg-white/[0.03] px-3 py-2.5 clip-corner short:px-2 short:py-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold short:text-xs">{label}</span>
        <span className="font-display text-lg font-extrabold num text-lime short:text-sm">{Math.round(settings[key] * 100)}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={settings[key]}
        onChange={(e) => settings.setSetting(key, Number(e.target.value))}
        className="mt-2 w-full short:mt-1"
        aria-label={label}
      />
      <div className="mt-0.5 text-xs text-chalk/60 short:hidden">{hint}</div>
    </div>
  );

  return (
    <ModalShell title="Settings" eyebrow="Audio · Accessibility · Saves" onClose={onClose} wide dense={false} headerAccent="#45D6C4">
      <div className="mb-2 hidden gap-1 short:flex" role="tablist" aria-label="Settings groups">
        {(
          [
            { id: 'audio', label: 'Audio' },
            { id: 'camera', label: 'Camera' },
            { id: 'race', label: 'Race' },
            { id: 'saves', label: 'Saves' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={pane === t.id}
            onClick={() => setPane(t.id)}
            className={`flex-1 border-2 px-2 py-1 font-pixel text-[10px] font-bold uppercase tracking-wide ${
              pane === t.id ? 'border-ink-950 bg-lime text-ink-950' : 'border-ink-600 bg-ink-800 text-chalk/80'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2 short:block">
        {/* Audio */}
        <section className={hideUnless('audio')}>
          <div className="mb-2.5 flex items-center justify-between short:mb-1.5">
            <h3 className="h-display text-xl text-lime short:text-sm">Audio</h3>
            <button type="button" className="btn-ghost !px-3 !py-1.5 !text-[11px]" onClick={testSound}>
              <Icon name="volume" className="h-3.5 w-3.5" /> Test sound
            </button>
          </div>
          <div className="flex flex-col gap-2 short:grid short:grid-cols-2 short:gap-1.5">
            {volumeRow('Master volume', 'masterVolume', 'Overall game loudness.')}
            {volumeRow('Sound effects', 'sfxVolume', 'Crowd, footsteps, starter pistol, UI.')}
            {volumeRow('Announcer voice', 'voiceVolume', 'Commentary & crowd announcer.')}
            <Toggle
              label="Announcer"
              hint="Plays voice lines during races. Captions still show when off."
              checked={settings.announcerEnabled}
              onChange={(v) => settings.setSetting('announcerEnabled', v)}
            />
            <Toggle
              label="Captions only"
              hint="Silence the announcer voice but keep the caption banner."
              checked={settings.subtitlesOnly}
              onChange={(v) => settings.setSetting('subtitlesOnly', v)}
            />
          </div>
        </section>

        {/* Camera & accessibility */}
        <section>
          <div className={hideUnless('camera')}>
          <h3 className="h-display mb-2.5 text-xl text-lime short:mb-1.5 short:text-sm">Camera &amp; Accessibility</h3>
          <div className="flex flex-col gap-2 short:grid short:grid-cols-2 short:gap-1.5">
            <div className="flex items-center justify-between gap-3 border border-white/10 bg-white/[0.03] px-3 py-2.5 clip-corner short:gap-2 short:px-2 short:py-1.5">
              <span>
                <span className="block text-sm font-semibold short:text-xs">Default camera</span>
                <span className="block text-xs text-chalk/65 short:hidden">Toggle any time in a race with C.</span>
              </span>
              <div className="flex gap-1.5">
                {(['THIRD_PERSON', 'FIRST_PERSON'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => settings.setSetting('cameraMode', m)}
                    className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider clip-btn border short:px-1.5 short:py-1 short:text-[9px] ${
                      settings.cameraMode === m ? 'bg-cyan text-ink-900 border-cyan' : 'bg-white/5 border-white/15 text-chalk/70 hover:bg-white/10'
                    }`}
                  >
                    {m === 'THIRD_PERSON' ? 'Chase' : 'First person'}
                  </button>
                ))}
              </div>
            </div>
            <Toggle
              label="Camera head-bob"
              hint="Adds a running bob to the first-person camera."
              checked={settings.headBob}
              onChange={(v) => settings.setSetting('headBob', v)}
            />
            <Toggle
              label="Screen shake"
              hint="Shakes the camera when you stumble over a barrier."
              checked={settings.screenShake}
              onChange={(v) => settings.setSetting('screenShake', v)}
            />
            <Toggle
              label="High-contrast guide lines"
              hint="Switches the best-line chevrons from lime to cyan."
              checked={settings.colorblindLines}
              onChange={(v) => settings.setSetting('colorblindLines', v)}
            />
          </div>
          </div>

          <div className={hideUnless('race')}>
          <h3 className="h-display mb-2.5 mt-5 text-xl text-lime short:mb-1.5 short:mt-0 short:text-sm">Difficulty</h3>
          <div className="grid grid-cols-3 gap-2 short:gap-1.5">
            {(Object.keys(DIFFICULTY_META) as Difficulty[]).map((d) => {
              const meta = DIFFICULTY_META[d];
              const active = settings.difficulty === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => settings.setSetting('difficulty', d)}
                  className={`border p-2.5 text-left clip-corner transition-colors short:p-1.5 ${
                    active ? 'border-lime bg-lime/15' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                  }`}
                >
                  <div className={`font-display text-lg font-extrabold uppercase leading-none ${active ? 'text-lime' : ''}`}>
                    {meta.label}
                  </div>
                  <div className="mt-1 text-[11px] leading-snug text-chalk/55 short:text-[9px]">{meta.blurb}</div>
                </button>
              );
            })}
          </div>

          <h3 className="h-display mb-2.5 mt-5 text-xl text-lime short:mb-1.5 short:mt-2 short:text-sm">Ghost runners</h3>
          <div className="grid grid-cols-3 gap-2 short:gap-1.5">
            {(
              [
                { key: 'pr', label: 'PR ghost', hint: 'Your best ever' },
                { key: 'sb', label: 'SB ghost', hint: 'Season best' },
                { key: 'wr', label: 'WR ghost', hint: 'World record' },
              ] as const
            ).map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => settings.setGhost(g.key, !settings.ghosts[g.key])}
                className={`border px-2.5 py-2 text-left clip-corner transition-colors short:px-1.5 short:py-1 ${
                  settings.ghosts[g.key] ? 'border-cyan bg-cyan/15' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                }`}
                aria-pressed={settings.ghosts[g.key]}
              >
                <div className={`font-display text-base font-extrabold uppercase leading-none ${settings.ghosts[g.key] ? 'text-cyan' : 'text-chalk/70'}`}>
                  {g.label}
                </div>
                <div className="mt-0.5 text-[11px] text-chalk/60">{g.hint}</div>
              </button>
            ))}
          </div>
          </div>
        </section>
      </div>

      {/* Save management */}
      <section className={`mt-6 border-t border-white/10 pt-5 short:mt-0 short:border-t-0 short:pt-0 ${hideUnless('saves')}`}>
        <h3 className="h-display mb-2.5 text-xl text-lime short:mb-1.5 short:text-sm">Save Data</h3>
        <div className="flex flex-wrap items-center gap-2.5 short:grid short:grid-cols-2 short:gap-1.5">
          <button type="button" className="btn-cyan !py-2.5 !text-xs short:!py-1.5 short:!text-[10px]" onClick={exportSave}>
            <Icon name="download" className="h-4 w-4" /> Export save
          </button>
          <button type="button" className="btn-ghost !py-2.5 !text-xs short:!py-1.5 short:!text-[10px]" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" className="h-4 w-4" /> Import save
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importSave(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn-ghost !py-2.5 !text-xs short:!py-1.5 short:!text-[10px]"
            onClick={() => {
              settings.resetSettings();
              toast('Settings reset to defaults.', 'info');
            }}
          >
            <Icon name="refresh" className="h-4 w-4" /> Reset settings
          </button>
          <button
            type="button"
            className="btn-cyan !py-2.5 !text-xs short:!py-1.5 short:!text-[10px]"
            data-testid="replay-tutorial"
            onClick={() => {
              onClose();
              useUiStore.getState().openModal('tutorial');
            }}
          >
            <Icon name="book" className="h-4 w-4" /> Replay tutorial
          </button>
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-chalk/60 short:mt-1.5 short:text-[10px]">
          Saves automatically in this browser. Export a backup to move to another device.
        </p>
      </section>
    </ModalShell>
  );
}
