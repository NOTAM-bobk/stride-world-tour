import { useCallback, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { CelebrationId, Division, FocusId, HairStyle, RunnerProfile, RunnerStats } from '../types';
import { COUNTRIES } from '../data/countries';
import { FOCUS_DEFS } from '../data/events';
import { firstNamesFor, LAST_NAMES } from '../data/names';
import { EMPTY_GEAR } from '../data/gear';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { defaultProfile, startingStats } from '../simulation/progress';
import { STAT_KEYS, STAT_META } from '../simulation/racePhysics';
import {
  CELEBRATIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  RunnerModel,
  SKIN_TONES,
  lookForProfile,
  type RunnerAnim,
} from '../scenes/RunnerModel';
import { Flag } from './Flag';
import { Icon } from './Icon';
import { GLBoundary, GLFallback, useGLGuard } from './webgl';
import { audioEngine } from '../audio/AudioEngine';

const KIT_PRESETS: [string, string][] = [
  ['#E8552F', '#1E1712'],
  ['#45D6C4', '#1E1712'],
  ['#C6F135', '#1E1712'],
  ['#FFC53D', '#34291F'],
  ['#F25F6B', '#F7EDD3'],
  ['#4FBF83', '#1E1712'],
  ['#E8B06A', '#4A3A2A'],
  ['#2B955C', '#F7EDD3'],
  ['#F7EDD3', '#E8552F'],
  ['#1E1712', '#C6F135'],
];

const STEPS = ['Identity', 'Style', 'Athlete', 'Review'] as const;

function PreviewRunner({ profile }: { profile: RunnerProfile }) {
  const look = useMemo(() => lookForProfile(profile, EMPTY_GEAR), [profile]);
  const anim = useRef<RunnerAnim>({
    stridePhase: 0,
    speed01: 0,
    celebrate: null,
    celebrateT: -1,
    idleT: 0,
    jumpT: -1,
    jumpDur: 0.36,
  });
  const getAnim = useCallback(() => anim.current, []);
  const rig = useRef<THREE.Group>(null);
  const celRef = useRef<CelebrationId>(profile.celebration);
  celRef.current = profile.celebration;
  const { camera } = useThree();

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    camera.lookAt(0, 1.08, 0);
    const cyc = t % 6.2;
    const celebrating = cyc > 3.4;
    anim.current.idleT = t;
    anim.current.speed01 = 0;
    anim.current.celebrate = celebrating ? celRef.current : null;
    anim.current.celebrateT = celebrating ? cyc - 3.4 : -1;
    if (rig.current) rig.current.rotation.y = Math.sin(t * 0.55) * 0.5;
  });

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[2.2, 3.6, 3.6]} intensity={2.4} color="#FFF4E4" />
      <pointLight position={[-2.8, 2, -2]} intensity={20} color="#E8552F" distance={10} />
      <pointLight position={[2.8, 1.6, -2]} intensity={18} color="#45D6C4" distance={10} />
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.35, 40]} />
        <meshStandardMaterial color="#282019" roughness={0.6} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.0, 1.07, 48]} />
        <meshBasicMaterial color={profile.colorPrimary} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.02, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#080503" transparent opacity={0.45} />
      </mesh>
      <group ref={rig} position={[0, 0, 0]}>
        <group scale={1.06}>
          <RunnerModel key={look.bib + profile.hairStyle + profile.skinTone} look={look} getAnim={getAnim} />
        </group>
      </group>
    </>
  );
}

function StatBars({ stats, color }: { stats: RunnerStats; color?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      {STAT_KEYS.map((k) => (
        <div key={k} className="flex items-center gap-2.5">
          <span className="w-24 shrink-0 text-[11px] font-bold uppercase tracking-wider text-chalk/60">{STAT_META[k].label}</span>
          <div className="meter h-2 flex-1">
            <span style={{ width: `${Math.min(100, stats[k] ?? 0)}%`, background: color ?? STAT_META[k].color }} />
          </div>
          <span className="w-6 text-right font-display text-base font-extrabold leading-none num">{stats[k] ?? 0}</span>
        </div>
      ))}
    </div>
  );
}

export function CreationWizard() {
  const navigate = useUiStore((s) => s.navigate);
  const toast = useUiStore((s) => s.showToast);
  const startCareer = useGameStore((s) => s.startCareer);
  const difficulty = useSettingsStore((s) => s.difficulty);
  const previewGl = useGLGuard();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<RunnerProfile>(() => ({
    ...defaultProfile(),
    name: '',
    school: '',
  }));

  const patch = (p: Partial<RunnerProfile>) => setProfile((prev) => ({ ...prev, ...p }));

  const randomName = () => {
    const firstNames = firstNamesFor(profile.division);
    const first = firstNames[Math.floor(Math.random() * firstNames.length)];
    const last = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
    patch({ name: `${first} ${last}` });
  };

  const nameOk = profile.name.trim().length >= 2;
  const schoolOk = profile.school.trim().length >= 2;
  const step0Ok = nameOk && schoolOk;
  const canNext = step !== 0 || step0Ok;

  const focusDef = FOCUS_DEFS.find((f) => f.id === profile.focus) ?? FOCUS_DEFS[0];
  const stats = useMemo(() => startingStats(profile.focus), [profile.focus]);

  const next = () => {
    if (!canNext) return;
    audioEngine.playUI('click');
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };
  const back = () => {
    audioEngine.playUI('click');
    if (step === 0) navigate('title');
    else setStep((s) => s - 1);
  };

  const finish = () => {
    if (!step0Ok) {
      setStep(0);
      return;
    }
    const finalProfile: RunnerProfile = {
      ...profile,
      name: profile.name.trim(),
      school: profile.school.trim(),
    };
    startCareer(finalProfile);
    audioEngine.playUI('fanfare');
    toast(`Welcome to the tour, ${finalProfile.name}! Fall cross country is underway.`, 'gold');
    navigate('hub');
  };

  return (
    <div className="min-h-screen bg-ink-950">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(1000px_600px_at_85%_10%,rgba(255,61,90,0.18),transparent_60%),radial-gradient(800px_500px_at_0%_100%,rgba(59,232,255,0.12),transparent_60%)]" />
      <div className="relative mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7 short:px-3 short:py-2.5">
        {/* header */}
        <header className="relative mb-5 flex flex-wrap items-center justify-between gap-3 short:mb-2.5 short:gap-2">
          <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs short:!px-2.5 short:!py-1.5 short:!text-[10px]" onClick={back}>
            <Icon name="chevronLeft" className="h-4 w-4 short:h-3.5 short:w-3.5" /> {step === 0 ? 'Title' : 'Back'}
          </button>
          <div className="text-center short:absolute short:left-1/2 short:top-1/2 short:w-max short:-translate-x-1/2 short:-translate-y-1/2">
            <div className="label text-cyan short:hidden">Road to Olympics: World Tour</div>
            <h1 className="h-display text-3xl sm:text-4xl short:text-2xl">Create Your Runner</h1>
          </div>
          <div className="hidden items-center gap-2 sm:flex short:hidden">
            {STEPS.map((s, i) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  if (i <= step || step0Ok) setStep(i);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider clip-btn border transition-colors ${
                  i === step
                    ? 'bg-lime text-ink-900 border-lime'
                    : i < step
                      ? 'bg-lime/15 text-lime border-lime/30'
                      : 'bg-white/5 text-chalk/60 border-white/10'
                }`}
              >
                <span className="num">{i + 1}</span> {s}
              </button>
            ))}
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1fr_360px] short:grid-cols-[minmax(0,1fr)_11rem] short:items-start short:gap-3">
          {/* form */}
          <div className="panel glass p-4 sm:p-6 order-2 lg:order-1 short:order-1 short:p-3">
            {step === 0 && (
              <div className="flex flex-col gap-5 short:gap-3.5">
                <div>
                  <div className="label mb-1.5">Runner name</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={profile.name}
                      maxLength={24}
                      onChange={(e) => patch({ name: e.target.value })}
                      placeholder="e.g. Alex Rivers"
                      className="min-w-0 flex-1 border border-white/15 bg-ink-950/70 px-3.5 py-3 text-lg font-bold outline-none placeholder:text-chalk/25 focus:border-lime"
                      aria-label="Runner name"
                    />
                    <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs shrink-0" onClick={randomName}>
                      <Icon name="refresh" className="h-4 w-4" /> Random
                    </button>
                  </div>
                </div>

                <div>
                  <div className="label mb-1.5">Represent your country</div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-5">
                    {COUNTRIES.map((c) => {
                      const active = profile.countryCode === c.code;
                      return (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => patch({ countryCode: c.code })}
                          className={`flex items-center gap-2 border px-2.5 py-2 text-left clip-corner transition-colors ${
                            active ? 'border-lime bg-lime/15' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.08]'
                          }`}
                          aria-pressed={active}
                        >
                          <Flag code={c.code} className="h-4 w-6 shrink-0" />
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-bold">{c.code}</span>
                            <span className="block truncate text-[10px] text-chalk/60">{c.name}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <div className="label mb-1.5">Division</div>
                    <div className="flex gap-2">
                      {(['MALE', 'FEMALE'] as Division[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => patch({ division: d })}
                          className={`flex-1 border px-3 py-2.5 font-display text-lg font-extrabold uppercase clip-btn transition-colors ${
                            profile.division === d ? 'border-lime bg-lime/15 text-lime' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.08]'
                          }`}
                          aria-pressed={profile.division === d}
                        >
                          {d === 'MALE' ? "Men's Tour" : "Women's Tour"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="label mb-1.5">School / club</div>
                    <input
                      type="text"
                      value={profile.school}
                      maxLength={28}
                      onChange={(e) => patch({ school: e.target.value })}
                      placeholder="e.g. Riverside High"
                      className="w-full border border-white/15 bg-ink-950/70 px-3.5 py-2.5 text-base font-semibold outline-none placeholder:text-chalk/25 focus:border-lime"
                      aria-label="School or club"
                    />
                  </div>
                </div>

                <div>
                  <div className="label mb-1.5">Bib number</div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      className="btn-ghost !px-3 !py-2"
                      onClick={() => patch({ bibNumber: Math.max(1, profile.bibNumber - 1) })}
                      aria-label="Decrease bib number"
                    >
                      −
                    </button>
                    <span className="w-16 text-center font-display text-3xl font-black num">{profile.bibNumber}</span>
                    <button
                      type="button"
                      className="btn-ghost !px-3 !py-2"
                      onClick={() => patch({ bibNumber: Math.min(99, profile.bibNumber + 1) })}
                      aria-label="Increase bib number"
                    >
                      +
                    </button>
                    <button type="button" className="btn-ghost !px-3 !py-2 !text-xs" onClick={() => patch({ bibNumber: 1 + Math.floor(Math.random() * 98) })}>
                      <Icon name="refresh" className="h-3.5 w-3.5" /> Random
                    </button>
                  </div>
                </div>

                {!step0Ok && (
                  <p className="text-xs font-semibold text-gold">
                    Enter a runner name and a school or club to continue.
                  </p>
                )}
              </div>
            )}

            {step === 1 && (
              <div className="flex flex-col gap-5 short:gap-3.5">
                <div>
                  <div className="label mb-1.5">Skin tone</div>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_TONES.map((color, i) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => patch({ skinTone: i })}
                        className={`h-10 w-10 rounded-full border-2 transition-transform ${
                          profile.skinTone === i ? 'border-lime scale-110' : 'border-white/20 hover:scale-105'
                        }`}
                        style={{ background: color }}
                        aria-label={`Skin tone ${i + 1}`}
                        aria-pressed={profile.skinTone === i}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="label mb-1.5">Hair style</div>
                  <div className="flex flex-wrap gap-1.5">
                    {HAIR_STYLES.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => patch({ hairStyle: h.id as HairStyle })}
                        className={`border px-3.5 py-2 text-sm font-bold clip-corner transition-colors ${
                          profile.hairStyle === h.id ? 'border-lime bg-lime/15 text-lime' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.08]'
                        }`}
                        aria-pressed={profile.hairStyle === h.id}
                      >
                        {h.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="label mb-1.5">Hair color</div>
                  <div className="flex flex-wrap gap-2">
                    {HAIR_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => patch({ hairColor: color })}
                        className={`h-9 w-9 rounded-full border-2 transition-transform ${
                          profile.hairColor === color ? 'border-lime scale-110' : 'border-white/20 hover:scale-105'
                        }`}
                        style={{ background: color }}
                        aria-label={`Hair color ${color}`}
                        aria-pressed={profile.hairColor === color}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="label">Build</span>
                      <span className="text-xs font-bold text-chalk/60">{['Lean', 'Athletic', 'Powerful'][Math.round(profile.build)]}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={0.1}
                      value={profile.build}
                      onChange={(e) => patch({ build: Number(e.target.value) })}
                      className="w-full"
                      aria-label="Build"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="label">Height</span>
                      <span className="text-xs font-bold text-chalk/60">{['Compact', 'Average', 'Tall'][Math.round(profile.height)]}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={0.1}
                      value={profile.height}
                      onChange={(e) => patch({ height: Number(e.target.value) })}
                      className="w-full"
                      aria-label="Height"
                    />
                  </div>
                </div>

                <div>
                  <div className="label mb-1.5">Kit colors</div>
                  <div className="grid grid-cols-5 gap-2">
                    {KIT_PRESETS.map(([a, b]) => {
                      const active = profile.colorPrimary === a && profile.colorSecondary === b;
                      return (
                        <button
                          key={`${a}-${b}`}
                          type="button"
                          onClick={() => patch({ colorPrimary: a, colorSecondary: b })}
                          className={`h-12 overflow-hidden border-2 clip-corner transition-transform ${
                            active ? 'border-lime scale-105' : 'border-white/15 hover:scale-105'
                          }`}
                          aria-label={`Kit colors ${a} and ${b}`}
                          aria-pressed={active}
                        >
                          <span className="flex h-full w-full">
                            <span className="h-full flex-1" style={{ background: a }} />
                            <span className="h-full flex-1" style={{ background: b }} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-chalk/60">
                      Primary
                      <input
                        type="color"
                        value={profile.colorPrimary}
                        onChange={(e) => patch({ colorPrimary: e.target.value })}
                        className="h-8 w-10"
                        aria-label="Primary kit color"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-chalk/60">
                      Secondary
                      <input
                        type="color"
                        value={profile.colorSecondary}
                        onChange={(e) => patch({ colorSecondary: e.target.value })}
                        className="h-8 w-10"
                        aria-label="Secondary kit color"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-5 short:gap-3.5">
                <div>
                  <div className="label mb-1.5">Choose your event focus</div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {FOCUS_DEFS.map((f) => {
                      const active = profile.focus === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => patch({ focus: f.id as FocusId })}
                          className={`border p-3.5 text-left clip-corner transition-colors ${
                            active ? 'border-lime bg-lime/10' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                          }`}
                          aria-pressed={active}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-xl font-extrabold uppercase leading-none" style={{ color: f.color }}>
                              {f.name}
                            </span>
                            {active && <Icon name="check" className="h-4 w-4 text-lime" />}
                          </div>
                          <p className="mt-1.5 text-xs leading-snug text-chalk/60">{f.blurb}</p>
                          <p className="mt-1.5 text-[11px] font-bold text-chalk/65">{f.bonus}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="label mb-1.5">Signature celebration</div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {CELEBRATIONS.map((c) => {
                      const active = profile.celebration === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => patch({ celebration: c.id as CelebrationId })}
                          className={`border px-3 py-2.5 text-left clip-corner transition-colors ${
                            active ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                          }`}
                          aria-pressed={active}
                        >
                          <span className={`block font-display text-base font-extrabold uppercase leading-none ${active ? 'text-gold' : ''}`}>
                            {c.name}
                          </span>
                          <span className="mt-1 block text-[11px] leading-snug text-chalk/65">{c.blurb}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="label mb-2">Starting attributes · {focusDef.name}</div>
                  <StatBars stats={stats} />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-col gap-5 short:gap-3.5">
                <div className="border border-white/10 bg-white/[0.03] p-4 clip-corner">
                  <div className="flex items-center gap-3">
                    <Flag code={profile.countryCode} className="h-8 w-12" />
                    <div className="min-w-0">
                      <div className="font-display text-3xl font-extrabold uppercase leading-none truncate">{profile.name || 'Unnamed Runner'}</div>
                      <div className="mt-1 text-sm text-chalk/60">
                        {profile.school || 'No school'} · {COUNTRIES.find((c) => c.code === profile.countryCode)?.name} · Bib #{profile.bibNumber}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <div className="border border-white/10 bg-ink-950/50 p-2.5 clip-corner">
                      <div className="label text-[9px]">Division</div>
                      <div className="font-bold">{profile.division === 'MALE' ? "Men's Tour" : "Women's Tour"}</div>
                    </div>
                    <div className="border border-white/10 bg-ink-950/50 p-2.5 clip-corner">
                      <div className="label text-[9px]">Focus</div>
                      <div className="font-bold" style={{ color: focusDef.color }}>{focusDef.name}</div>
                    </div>
                    <div className="border border-white/10 bg-ink-950/50 p-2.5 clip-corner">
                      <div className="label text-[9px]">Celebration</div>
                      <div className="font-bold">{CELEBRATIONS.find((c) => c.id === profile.celebration)?.name}</div>
                    </div>
                    <div className="border border-white/10 bg-ink-950/50 p-2.5 clip-corner">
                      <div className="label text-[9px]">Difficulty</div>
                      <div className="font-bold capitalize">{difficulty.toLowerCase()}</div>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="label mb-1.5">Your first season</div>
                  <ul className="flex flex-col gap-1.5 text-sm text-chalk/75">
                    <li className="flex items-start gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-lime" /> Start at <span className="font-bold">High School JV</span> in Fall Cross Country.</li>
                    <li className="flex items-start gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-lime" /> Train, study and race through a 52-week calendar.</li>
                    <li className="flex items-start gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-lime" /> Climb 7 ranks. Win titles. Chase Olympic gold.</li>
                    <li className="flex items-start gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-lime" /> Your first <span className="font-bold">rival</span> is already warming up.</li>
                  </ul>
                </div>
              </div>
            )}

            {/* footer nav */}
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-4 sm:justify-end short:mt-4 short:pt-3">
              <div className="flex items-center gap-1.5 sm:hidden short:flex">
                {STEPS.map((_, i) => (
                  <span key={i} className={`h-1.5 w-5 rounded-full ${i === step ? 'bg-lime' : i < step ? 'bg-lime/40' : 'bg-white/15'}`} />
                ))}
              </div>
              {step < STEPS.length - 1 ? (
                <button type="button" className="btn-lime short:!px-4 short:!py-2.5 short:!text-xs" onClick={next} disabled={!canNext}>
                  Next <Icon name="chevronRight" className="h-4 w-4" />
                </button>
              ) : (
                <button type="button" className="btn-primary short:!px-4 short:!py-2.5 short:!text-xs" onClick={finish}>
                  Start Career <Icon name="chevronRight" className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* live preview */}
          <aside className="order-1 lg:order-2 lg:sticky lg:top-6 self-start short:order-2 short:sticky short:top-2">
            <div className="panel glass overflow-hidden">
              <div className="relative h-56 sm:h-72 lg:h-80 short:h-[11rem]">
                <GLBoundary resetKey={previewGl.key} onError={previewGl.onError}>
                  <Canvas
                    key={previewGl.key}
                    dpr={[1, 1.8]}
                    gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                    camera={{ fov: 30, position: [0.6, 1.35, 5.7], near: 0.1, far: 60 }}
                    onCreated={previewGl.onCreated}
                  >
                    <PreviewRunner profile={profile} />
                  </Canvas>
                </GLBoundary>
                {previewGl.lost && (
                  <GLFallback
                    compact
                    zClass="z-20"
                    title="Preview interrupted"
                    message="The browser lost the graphics connection (WebGL context lost). Restore the preview to see your runner again."
                    onRestore={previewGl.restore}
                  />
                )}
                <div className="pointer-events-none absolute left-3 top-3 short:left-2 short:top-2">
                  <div className="label text-[9px]">Live Preview</div>
                  <div className="font-display text-2xl font-black uppercase leading-none short:hidden">{profile.name || 'Your Runner'}</div>
                </div>
                <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1.5 short:right-2 short:top-2">
                  <Flag code={profile.countryCode} className="h-4 w-6" />
                  <span className="chip bg-white/10 text-chalk/80">#{profile.bibNumber}</span>
                </div>
              </div>
              <div className="border-t border-white/10 p-3.5 short:hidden">
                <div className="flex items-center justify-between mb-2">
                  <span className="label text-[9px]">Attributes</span>
                  <span className="text-[11px] font-bold" style={{ color: focusDef.color }}>{focusDef.name}</span>
                </div>
                <StatBars stats={stats} />
                <div className="mt-3 flex items-center gap-2 text-[11px] text-chalk/60">
                  <span className="inline-block h-3 w-3 rounded-full" style={{ background: profile.colorPrimary }} />
                  <span className="inline-block h-3 w-3 rounded-full" style={{ background: profile.colorSecondary }} />
                  Kit colors · {profile.hairStyle.toLowerCase()} hair · {CELEBRATIONS.find((c) => c.id === profile.celebration)?.name}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
