export type SplashSceneId = 'seguranca' | 'saude' | 'meio_ambiente' | 'brand';

export interface SplashSceneDefinition {
  index: 0 | 1 | 2 | 3;
  id: SplashSceneId;
  label: string;
  startMs: number;
  endMs: number;
  accentHex: string;
  accentRgb: string;
  progressBarClass: string;
}

export const SPLASH_TOTAL_DURATION_MS = 8200;
export const SPLASH_FADE_OUT_MS = 700;
export const SPLASH_SESSION_KEY = 'sms_dom_splash_intro_seen';

export const SPLASH_SCENES: readonly SplashSceneDefinition[] = [
  {
    index: 0,
    id: 'seguranca',
    label: 'Segurança do Trabalho',
    startMs: 0,
    endMs: 2200,
    accentHex: '#14B8A6',
    accentRgb: '20, 184, 166',
    progressBarClass: 'bg-teal-400',
  },
  {
    index: 1,
    id: 'saude',
    label: 'Saúde Ocupacional',
    startMs: 2200,
    endMs: 4200,
    accentHex: '#06B6D4',
    accentRgb: '6, 182, 212',
    progressBarClass: 'bg-cyan-400',
  },
  {
    index: 2,
    id: 'meio_ambiente',
    label: 'Meio Ambiente',
    startMs: 4200,
    endMs: 6200,
    accentHex: '#10B981',
    accentRgb: '16, 185, 129',
    progressBarClass: 'bg-emerald-400',
  },
  {
    index: 3,
    id: 'brand',
    label: 'SMS DOM',
    startMs: 6200,
    endMs: SPLASH_TOTAL_DURATION_MS,
    accentHex: '#14B8A6',
    accentRgb: '20, 184, 166',
    progressBarClass: 'bg-teal-400',
  },
] as const;

export function getSplashSceneIndex(elapsedMs: number): 0 | 1 | 2 | 3 {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  if (elapsedMs < SPLASH_SCENES[0].endMs) return 0;
  if (elapsedMs < SPLASH_SCENES[1].endMs) return 1;
  if (elapsedMs < SPLASH_SCENES[2].endMs) return 2;
  return 3;
}

export function getSplashScene(elapsedMs: number): SplashSceneDefinition {
  return SPLASH_SCENES[getSplashSceneIndex(elapsedMs)];
}

export function getSplashProgress(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  if (elapsedMs >= SPLASH_TOTAL_DURATION_MS) return 1;
  return elapsedMs / SPLASH_TOTAL_DURATION_MS;
}

export function isSplashExiting(elapsedMs: number): boolean {
  return elapsedMs >= SPLASH_TOTAL_DURATION_MS - SPLASH_FADE_OUT_MS;
}

export function shouldAutoShowSplash(params: {
  isDiretoriaMode: boolean;
  search: string;
  hasSeenInSession: boolean;
}): boolean {
  if (params.isDiretoriaMode) return false;
  if (params.hasSeenInSession) return false;

  const query = new URLSearchParams(params.search || '');
  if (query.get('autostart') === '1') return false;
  if ((query.get('modo') || '').trim().toLowerCase() === 'diretoria') return false;

  return true;
}

export function readSplashSeenFlag(): boolean {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    return window.sessionStorage.getItem(SPLASH_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSplashSeenFlag(): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
  } catch {
    // Ignore storage restrictions in private browsing / sandboxed contexts
  }
}
