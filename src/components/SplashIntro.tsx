import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  Droplets,
  FileCheck2,
  Flame,
  GraduationCap,
  HardHat,
  HeartPulse,
  Leaf,
  Recycle,
  ShieldCheck,
  Stethoscope,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { BRAND_LOGO_PATH } from './ModuleLogos';
import {
  SPLASH_SCENES,
  SPLASH_TOTAL_DURATION_MS,
  getSplashProgress,
  getSplashSceneIndex,
  isSplashExiting,
} from '../utils/splashTimeline';

interface SplashIntroProps {
  onComplete: () => void;
}

interface SplashChipItem {
  label: string;
  icon: LucideIcon;
  staggerClass: string;
}

const SCENE_1_CHIPS: readonly SplashChipItem[] = [
  { label: 'EPI', icon: HardHat, staggerClass: 'splash-stagger-0' },
  { label: 'NR-23 / Incêndio', icon: Flame, staggerClass: 'splash-stagger-1' },
  { label: 'CIPA (NR-5)', icon: Users, staggerClass: 'splash-stagger-2' },
  { label: 'Treinamentos NR', icon: GraduationCap, staggerClass: 'splash-stagger-3' },
  { label: 'Manutenção', icon: Wrench, staggerClass: 'splash-stagger-4' },
  { label: 'Acidentes (CAT)', icon: AlertTriangle, staggerClass: 'splash-stagger-5' },
];

const SCENE_2_CHIPS: readonly SplashChipItem[] = [
  { label: 'Atestados Médicos', icon: ClipboardCheck, staggerClass: 'splash-stagger-0' },
  { label: 'PCMSO / ASO', icon: HeartPulse, staggerClass: 'splash-stagger-1' },
  { label: 'Bem-estar & Ergonomia', icon: Activity, staggerClass: 'splash-stagger-2' },
];

const SCENE_3_CHIPS: readonly SplashChipItem[] = [
  { label: 'Gestão de Resíduos', icon: Recycle, staggerClass: 'splash-stagger-0' },
  { label: 'Água & Energia', icon: Droplets, staggerClass: 'splash-stagger-1' },
  { label: 'Licenças Ambientais', icon: FileCheck2, staggerClass: 'splash-stagger-2' },
];

function getSceneLayerStateClass(
  layerIndex: 0 | 1 | 2 | 3,
  activeIndex: 0 | 1 | 2 | 3,
  mounted: boolean
): string {
  if (!mounted) return 'splash-scene-upcoming';
  if (layerIndex === activeIndex) return 'splash-scene-active';
  if (layerIndex < activeIndex) return 'splash-scene-exited';
  return 'splash-scene-upcoming';
}

export function SplashIntro({ onComplete }: SplashIntroProps) {
  const [mounted, setMounted] = useState(false);
  const [sceneIndex, setSceneIndex] = useState<0 | 1 | 2 | 3>(0);
  const [exiting, setExiting] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const elapsedRef = useRef(0);
  const finishedRef = useRef(false);
  const sceneIndexRef = useRef<0 | 1 | 2 | 3>(0);
  const exitingRef = useRef(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const finishImmediately = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCompleteRef.current();
  }, []);

  useEffect(() => {
    let enterFrameId1 = 0;
    let enterFrameId2 = 0;
    let rafId = 0;
    let lastTimestamp = performance.now();

    // Double-rAF guarantees the initial blurred/scaled-down frame paints before transitioning in
    enterFrameId1 = window.requestAnimationFrame(() => {
      enterFrameId2 = window.requestAnimationFrame(() => {
        setMounted(true);
      });
    });

    const tick = (now: number) => {
      if (finishedRef.current) return;

      const delta = Math.min(100, Math.max(0, now - lastTimestamp));
      lastTimestamp = now;

      elapsedRef.current = Math.min(SPLASH_TOTAL_DURATION_MS, elapsedRef.current + delta);

      const nextScene = getSplashSceneIndex(elapsedRef.current);
      if (nextScene !== sceneIndexRef.current) {
        sceneIndexRef.current = nextScene;
        setSceneIndex(nextScene);
      }

      const nextExiting = isSplashExiting(elapsedRef.current);
      if (nextExiting !== exitingRef.current) {
        exitingRef.current = nextExiting;
        setExiting(nextExiting);
      }

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${getSplashProgress(elapsedRef.current)})`;
      }

      if (elapsedRef.current >= SPLASH_TOTAL_DURATION_MS) {
        finishImmediately();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(enterFrameId1);
      window.cancelAnimationFrame(enterFrameId2);
      window.cancelAnimationFrame(rafId);
    };
  }, [finishImmediately]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finishImmediately();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [finishImmediately]);

  const activeScene = SPLASH_SCENES[sceneIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Abertura SMS DOM"
      data-testid="splash-intro"
      data-scene={activeScene.id}
      className={`no-print fixed inset-0 z-[100] bg-[#0B1120] text-slate-100 flex flex-col overflow-hidden select-none transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle architectural grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 splash-grid-overlay opacity-75"
      />

      {/* Smoothly cross-fading radial ambient glows (teal -> cyan -> emerald -> teal) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 splash-glow-teal transition-all duration-1000 ease-in-out ${
          sceneIndex === 0 ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 splash-glow-cyan transition-all duration-1000 ease-in-out ${
          sceneIndex === 1 ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 splash-glow-emerald transition-all duration-1000 ease-in-out ${
          sceneIndex === 2 ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 splash-glow-brand transition-all duration-1000 ease-in-out ${
          sceneIndex === 3 ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      />

      {/* Discreet top-right skip button only */}
      <div className="absolute top-5 right-5 sm:top-6 sm:right-6 z-20">
        <button
          type="button"
          onClick={finishImmediately}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-[#111827]/75 hover:bg-slate-800/90 border border-slate-700/75 rounded-lg backdrop-blur-xs transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
        >
          <span>Pular</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Stacked Cinematic Stage — All 4 Scenes Mounted Simultaneously */}
      <main className="relative z-10 flex-1 w-full">
        {/* Scene 0: Segurança do Trabalho (teal, 0s - 2.2s) */}
        <section
          aria-hidden={sceneIndex !== 0}
          className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none"
        >
          <div
            className={`splash-scene-content w-full max-w-3xl mx-auto flex flex-col items-center text-center ${getSceneLayerStateClass(
              0,
              sceneIndex,
              mounted
            )}`}
          >
            <div className="mb-6 w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-teal-500/12 border border-teal-400/40 flex items-center justify-center shadow-[0_0_44px_rgba(20,184,166,0.18)]">
              <ShieldCheck className="w-10 h-10 sm:w-12 sm:h-12 text-teal-400" aria-hidden="true" />
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
              Segurança do Trabalho
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed [text-wrap:balance]">
              Prevenção, conformidade legal e proteção em todas as unidades
            </p>

            <ul
              aria-label="Módulos de Segurança do Trabalho"
              className="mt-8 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 max-w-2xl"
            >
              {SCENE_1_CHIPS.map((chip) => {
                const Icon = chip.icon;
                const revealed = mounted && sceneIndex >= 0;
                return (
                  <li
                    key={chip.label}
                    className={`splash-chip ${chip.staggerClass} ${
                      revealed ? 'splash-chip-visible' : 'splash-chip-hidden'
                    } inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111827]/90 border border-teal-500/30 text-xs sm:text-sm font-medium text-slate-100 whitespace-nowrap`}
                  >
                    <Icon className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
                    <span>{chip.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Scene 1: Saúde Ocupacional (cyan, 2.2s - 4.2s) */}
        <section
          aria-hidden={sceneIndex !== 1}
          className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none"
        >
          <div
            className={`splash-scene-content w-full max-w-3xl mx-auto flex flex-col items-center text-center ${getSceneLayerStateClass(
              1,
              sceneIndex,
              mounted
            )}`}
          >
            <div className="mb-6 w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-cyan-500/12 border border-cyan-400/40 flex items-center justify-center shadow-[0_0_44px_rgba(6,182,212,0.18)]">
              <Stethoscope className="w-10 h-10 sm:w-12 sm:h-12 text-cyan-400" aria-hidden="true" />
            </div>

            <span className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-400/30 text-amber-300 text-xs font-medium whitespace-nowrap">
              <Wrench className="w-3 h-3 shrink-0" aria-hidden="true" />
              Em construção
            </span>

            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
              Saúde Ocupacional
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed [text-wrap:balance]">
              Cuidado preventivo, acompanhamento clínico e qualidade de vida
            </p>

            <ul
              aria-label="Frentes de Saúde Ocupacional"
              className="mt-8 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 max-w-xl"
            >
              {SCENE_2_CHIPS.map((chip) => {
                const Icon = chip.icon;
                const revealed = mounted && sceneIndex >= 1;
                return (
                  <li
                    key={chip.label}
                    className={`splash-chip ${chip.staggerClass} ${
                      revealed ? 'splash-chip-visible' : 'splash-chip-hidden'
                    } inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111827]/90 border border-cyan-500/30 text-xs sm:text-sm font-medium text-slate-100 whitespace-nowrap`}
                  >
                    <Icon className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                    <span>{chip.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Scene 2: Meio Ambiente (emerald, 4.2s - 6.2s) */}
        <section
          aria-hidden={sceneIndex !== 2}
          className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none"
        >
          <div
            className={`splash-scene-content w-full max-w-3xl mx-auto flex flex-col items-center text-center ${getSceneLayerStateClass(
              2,
              sceneIndex,
              mounted
            )}`}
          >
            <div className="mb-6 w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-emerald-500/12 border border-emerald-400/40 flex items-center justify-center shadow-[0_0_44px_rgba(16,185,129,0.18)]">
              <Leaf className="w-10 h-10 sm:w-12 sm:h-12 text-emerald-400" aria-hidden="true" />
            </div>

            <span className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-400/30 text-amber-300 text-xs font-medium whitespace-nowrap">
              <Wrench className="w-3 h-3 shrink-0" aria-hidden="true" />
              Em construção
            </span>

            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
              Meio Ambiente
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed [text-wrap:balance]">
              Operação responsável, eficiência de recursos e conformidade ambiental
            </p>

            <ul
              aria-label="Frentes de Meio Ambiente"
              className="mt-8 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 max-w-xl"
            >
              {SCENE_3_CHIPS.map((chip) => {
                const Icon = chip.icon;
                const revealed = mounted && sceneIndex >= 2;
                return (
                  <li
                    key={chip.label}
                    className={`splash-chip ${chip.staggerClass} ${
                      revealed ? 'splash-chip-visible' : 'splash-chip-hidden'
                    } inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111827]/90 border border-emerald-500/30 text-xs sm:text-sm font-medium text-slate-100 whitespace-nowrap`}
                  >
                    <Icon className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>{chip.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Scene 3: Brand Reveal (SMS DOM — DOM Atacadista, 6.2s - 8.2s) */}
        <section
          aria-hidden={sceneIndex !== 3}
          className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none"
        >
          <div
            className={`splash-scene-content w-full max-w-2xl mx-auto flex flex-col items-center text-center ${getSceneLayerStateClass(
              3,
              sceneIndex,
              mounted
            )}`}
          >
            <div className="bg-white rounded-2xl px-7 py-4 sm:px-9 sm:py-5 shadow-[0_20px_60px_rgba(20,184,166,0.22)] ring-1 ring-teal-400/30 mb-7">
              {!logoFailed ? (
                <img
                  src={BRAND_LOGO_PATH}
                  alt="DOM Atacadista"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-12 sm:h-16 w-auto object-contain select-none"
                />
              ) : (
                <span className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
                  DOM ATACADISTA
                </span>
              )}
            </div>

            <h2 className="text-4xl sm:text-6xl font-bold tracking-tight text-white">
              SMS DOM
            </h2>
            <p className="mt-3 text-base sm:text-lg font-medium text-slate-300">
              Saúde, Meio Ambiente e Segurança
            </p>

            <div aria-hidden="true" className="mt-6 flex items-center justify-center gap-2">
              <span className="w-10 h-1 rounded-full bg-teal-400" />
              <span className="w-10 h-1 rounded-full bg-cyan-400" />
              <span className="w-10 h-1 rounded-full bg-emerald-400" />
            </div>
          </div>
        </section>
      </main>

      {/* Thin bottom progress bar only — no text, no numbers, no dots */}
      <div className="relative z-10 w-full h-1 bg-slate-800/80 overflow-hidden shrink-0">
        <div
          ref={progressBarRef}
          data-testid="splash-progress-fill"
          className={`splash-progress-fill h-full w-full transition-colors duration-700 ease-in-out ${activeScene.progressBarClass}`}
        />
      </div>
    </div>
  );
}
