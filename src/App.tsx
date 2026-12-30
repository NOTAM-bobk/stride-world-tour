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
import { HallOfFameView } from './ui/HallOfFameView';
import { SettingsModal } from './ui/SettingsModal';
import { UpgradesModal } from './ui/UpgradesModal';
import { TeamModal } from './ui/TeamModal';
import { YearEndModal, RetireModal } from './ui/YearEndModal';
import { OlympicIntroModal } from './ui/OlympicIntroModal';
import { RaceScreen } from './race/RaceScreen';
import { Icon } from './ui/Icon';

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
    <div className="pointer-events-none fixed inset-x-0 top-16 z-[70] flex justify-center px-4 lg:top-auto lg:bottom-5">
      <div
        key={toast.id}
        role="status"
        className={`panel-sm glass flex max-w-xl animate-pop-in items-start gap-2.5 border-l-4 px-4 py-3 text-sm font-semibold text-chalk shadow-2xl ${tone}`}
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
  const openModal = useUiStore((s) => s.openModal);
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

  // Keep the year-end sheet readable if the career disappears.
  useEffect(() => {
    if (!career && (modal === 'upgrades' || modal === 'team' || modal === 'yearEnd' || modal === 'retire' || modal === 'olympicIntro')) {
      closeModal();
    }
  }, [career, modal, closeModal]);

  // Safety: if someone opens the upgrades/team modals without a career, close them.
  void openModal;

  let view = screen;
  if ((screen === 'hub' || screen === 'globe' || screen === 'race') && !career) view = 'title';
  if ((screen === 'hub' || screen === 'globe') && career?.retired) view = 'hall';

  return (
    <div className="relative min-h-screen bg-ink-950 text-chalk">
      {view === 'title' && <TitleScreen />}
      {view === 'create' && <CreationWizard />}
      {view === 'hub' && <CareerHub />}
      {view === 'globe' && <GlobeScreen />}
      {view === 'race' && <RaceScreen />}
      {view === 'hall' && <HallOfFameView />}

      {modal === 'settings' && <SettingsModal onClose={closeModal} />}
      {modal === 'upgrades' && career && <UpgradesModal onClose={closeModal} />}
      {modal === 'team' && career && <TeamModal onClose={closeModal} />}
      {modal === 'yearEnd' && <YearEndModal onClose={closeModal} />}
      {modal === 'retire' && career && <RetireModal onClose={closeModal} />}
      {modal === 'olympicIntro' && career && <OlympicIntroModal onClose={closeModal} />}

      <ToastHost />
    </div>
  );
}
