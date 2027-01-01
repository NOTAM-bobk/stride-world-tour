import { useEffect } from 'react';
import { useUiStore } from './store/useUiStore';
import { useGameStore } from './store/useGameStore';
import { useSettingsStore } from './store/useSettingsStore';
import { useRaceStore } from './store/useRaceStore';
import { audioEngine } from './audio/AudioEngine';
import { announcer } from './audio/AnnouncerEngine';
import { TitleScreen } from './ui/TitleScreen';
import { CreationWizard } from './ui/CreationWizard';
import { CareerHub } from './ui/CareerHub';
import { GlobeScreen } from './ui/GlobeScreen';
import { TrainScreen } from './ui/TrainScreen';
import { TeamScreen } from './ui/TeamScreen';
import { HallOfFameView } from './ui/HallOfFameView';
import { RanksScreen } from './ui/RanksScreen';
import { LifeScreen } from './ui/LifeScreen';
import { StatsScreen } from './ui/StatsScreen';
import { SettingsModal } from './ui/SettingsModal';
import { TutorialModal } from './ui/TutorialModal';
import { ScheduleModal } from './ui/ScheduleModal';
import { SessionReportModal } from './ui/SessionReportModal';
import { YearEndModal, RetireModal } from './ui/YearEndModal';
import { OlympicIntroModal } from './ui/OlympicIntroModal';
import { RaceScreen } from './race/RaceScreen';
import { Icon } from './ui/Icon';
import { RotateOverlay } from './ui/RotateOverlay';

function ToastHost() {
  const toast = useUiStore((s) => s.toast);
  const clearToast = useUiStore((s) => s.clearToast);
  const id = toast?.id;

  useEffect(() => {
    if (id === undefined) return;
    const t = window.setTimeout(() => clearToast(), 3800);
    return () => window.clearTimeout(t);
  }, [id, clearToast]);

  if (!toast) return null;
  const tone =
    toast.tone === 'gold'
      ? 'border-l-gold'
      : toast.tone === 'good'
        ? 'border-l-lime'
        : toast.tone === 'warn'
          ? 'border-l-berry'
          : 'border-l-cyan';
  const iconColor =
    toast.tone === 'gold' ? 'text-gold' : toast.tone === 'good' ? 'text-lime' : toast.tone === 'warn' ? 'text-berry' : 'text-cyan';
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4">
      <div
        key={toast.id}
        role="status"
        className={`panel-sm flex max-w-xl animate-pop-in items-start gap-2.5 border-l-4 px-4 py-3 text-sm font-semibold text-chalk ${tone}`}
      >
        <Icon name={toast.tone === 'warn' ? 'info' : toast.tone === 'gold' ? 'trophy' : 'check'} className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
        <span className="leading-snug">{toast.text}</span>
      </div>
    </div>
  );
}

export default function App() {
  const screen = useUiStore((s) => s.screen);
  const modal = useUiStore((s) => s.modal);
  const closeModal = useUiStore((s) => s.closeModal);
  const sessionReport = useUiStore((s) => s.sessionReport);
  const career = useGameStore((s) => s.career);

  const masterVolume = useSettingsStore((s) => s.masterVolume);
  const sfxVolume = useSettingsStore((s) => s.sfxVolume);
  const voiceVolume = useSettingsStore((s) => s.voiceVolume);
  const announcerEnabled = useSettingsStore((s) => s.announcerEnabled);
  const subtitlesOnly = useSettingsStore((s) => s.subtitlesOnly);

  // Unlock WebAudio on the first user gesture.
  useEffect(() => {
    const unlock = () => {
      audioEngine.unlock();
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', unlock, { capture: true });
      window.removeEventListener('keydown', unlock, { capture: true });
    };
  }, []);

  // Keep audio volumes and announcer options in sync with settings.
  useEffect(() => {
    audioEngine.setVolumes(masterVolume, sfxVolume);
  }, [masterVolume, sfxVolume]);

  useEffect(() => {
    announcer.configure({ enabled: announcerEnabled, voiceVolume, subtitlesOnly });
  }, [announcerEnabled, voiceVolume, subtitlesOnly]);

  // Announcer manifest + caption wiring.
  useEffect(() => {
    announcer.preload();
    announcer.onCaption = (caption) => {
      useRaceStore.getState().setCaption(caption);
    };
    return () => {
      announcer.onCaption = null;
      announcer.stop();
    };
  }, []);

  // A career screen without a career falls back to the title screen.
  let view = screen;
  const careerScreens = ['hub', 'globe', 'train', 'team', 'race', 'ranks', 'life', 'stats'];
  if (careerScreens.includes(screen) && !career) {
    view = 'title';
  }
  if (
    (screen === 'hub' || screen === 'globe' || screen === 'train' || screen === 'team' || screen === 'ranks' || screen === 'life') &&
    career?.retired
  ) {
    view = 'hall';
  }

  return (
    <div className="relative min-h-screen bg-ink-950 text-chalk">
      {/* Keyed by view so every screen fades in when it opens. */}
      <div key={view} className="screen-enter">
        {view === 'title' && <TitleScreen />}
        {view === 'create' && <CreationWizard />}
        {view === 'hub' && <CareerHub />}
        {view === 'globe' && <GlobeScreen />}
        {view === 'train' && <TrainScreen />}
        {view === 'team' && <TeamScreen />}
        {view === 'race' && <RaceScreen />}
        {view === 'hall' && <HallOfFameView />}
        {view === 'ranks' && <RanksScreen />}
        {view === 'life' && <LifeScreen />}
        {view === 'stats' && <StatsScreen />}
      </div>

      {modal === 'settings' && <SettingsModal onClose={closeModal} />}
      {modal === 'tutorial' && <TutorialModal />}
      {modal === 'schedule' && <ScheduleModal />}
      {sessionReport && <SessionReportModal />}
      {modal === 'yearEnd' && <YearEndModal onClose={closeModal} />}
      {modal === 'retire' && career && <RetireModal onClose={closeModal} />}
      {modal === 'olympicIntro' && career && <OlympicIntroModal onClose={closeModal} />}

      {/* CRT glass: scanlines and corner vignette over the whole game. */}
      <div className="arcade-crt pointer-events-none fixed inset-0 z-[90]" aria-hidden="true" />

      <ToastHost />
      <RotateOverlay />
    </div>
  );
}
