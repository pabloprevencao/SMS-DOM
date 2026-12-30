import type { ModuleKey } from '../types/sst';
import type { SmsPillar } from './overviewHelpers';

export interface ModuleThemeSpec {
  key: ModuleKey;
  colorName:
    | 'teal'
    | 'indigo'
    | 'rose'
    | 'emerald'
    | 'yellow'
    | 'orange'
    | 'red'
    | 'sky'
    | 'cyan'
    | 'green';
  hex: string;
  rgb: string;
  headerBorderClass: string;
  primaryButtonClass: string;
  sidebarActiveClass: string;
  sidebarIndicatorClass: string;
  breadcrumbAccentClass: string;
  breadcrumbPillClass: string;
  sectionLabelClass: string;
  quickActionHoverClass: string;
  quickActionIconClass: string;
}

const TEAL_THEME: ModuleThemeSpec = {
  key: 'overview',
  colorName: 'teal',
  hex: '#14B8A6',
  rgb: '20, 184, 166',
  headerBorderClass: 'border-teal-500/30',
  primaryButtonClass: 'bg-teal-400 hover:bg-teal-300 text-slate-950',
  sidebarActiveClass: 'bg-teal-500/14 text-teal-200 border-teal-500/35',
  sidebarIndicatorClass: 'bg-teal-400',
  breadcrumbAccentClass: 'text-teal-300',
  breadcrumbPillClass: 'bg-teal-400',
  sectionLabelClass: 'text-teal-400/90',
  quickActionHoverClass: 'hover:text-teal-300',
  quickActionIconClass: 'text-teal-400',
};

const INDIGO_THEME: ModuleThemeSpec = {
  key: 'diretoria',
  colorName: 'indigo',
  hex: '#818CF8',
  rgb: '129, 140, 248',
  headerBorderClass: 'border-indigo-400/35',
  primaryButtonClass: 'bg-indigo-400 hover:bg-indigo-300 text-slate-950',
  sidebarActiveClass: 'bg-indigo-500/16 text-indigo-200 border-indigo-400/40',
  sidebarIndicatorClass: 'bg-indigo-400',
  breadcrumbAccentClass: 'text-indigo-300',
  breadcrumbPillClass: 'bg-indigo-400',
  sectionLabelClass: 'text-indigo-300/90',
  quickActionHoverClass: 'hover:text-indigo-300',
  quickActionIconClass: 'text-indigo-400',
};

const ROSE_THEME: ModuleThemeSpec = {
  key: 'acidentes',
  colorName: 'rose',
  hex: '#F43F5E',
  rgb: '244, 63, 94',
  headerBorderClass: 'border-rose-500/35',
  primaryButtonClass: 'bg-rose-500 hover:bg-rose-400 text-white',
  sidebarActiveClass: 'bg-rose-500/15 text-rose-200 border-rose-500/40',
  sidebarIndicatorClass: 'bg-rose-400',
  breadcrumbAccentClass: 'text-rose-300',
  breadcrumbPillClass: 'bg-rose-500',
  sectionLabelClass: 'text-rose-400/90',
  quickActionHoverClass: 'hover:text-rose-300',
  quickActionIconClass: 'text-rose-400',
};

const EMERALD_THEME: ModuleThemeSpec = {
  key: 'cipa',
  colorName: 'emerald',
  hex: '#10B981',
  rgb: '16, 185, 129',
  headerBorderClass: 'border-emerald-500/35',
  primaryButtonClass: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950',
  sidebarActiveClass: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/40',
  sidebarIndicatorClass: 'bg-emerald-400',
  breadcrumbAccentClass: 'text-emerald-300',
  breadcrumbPillClass: 'bg-emerald-400',
  sectionLabelClass: 'text-emerald-400/90',
  quickActionHoverClass: 'hover:text-emerald-300',
  quickActionIconClass: 'text-emerald-400',
};

const YELLOW_THEME: ModuleThemeSpec = {
  key: 'epi',
  colorName: 'yellow',
  hex: '#EAB308',
  rgb: '234, 179, 8',
  headerBorderClass: 'border-yellow-500/35',
  primaryButtonClass: 'bg-yellow-400 hover:bg-yellow-300 text-slate-950',
  sidebarActiveClass: 'bg-yellow-500/15 text-yellow-200 border-yellow-500/40',
  sidebarIndicatorClass: 'bg-yellow-400',
  breadcrumbAccentClass: 'text-yellow-300',
  breadcrumbPillClass: 'bg-yellow-400',
  sectionLabelClass: 'text-yellow-400/90',
  quickActionHoverClass: 'hover:text-yellow-300',
  quickActionIconClass: 'text-yellow-400',
};

const ORANGE_THEME: ModuleThemeSpec = {
  key: 'manutencao',
  colorName: 'orange',
  hex: '#F97316',
  rgb: '249, 115, 22',
  headerBorderClass: 'border-orange-500/35',
  primaryButtonClass: 'bg-orange-400 hover:bg-orange-300 text-slate-950',
  sidebarActiveClass: 'bg-orange-500/15 text-orange-200 border-orange-500/40',
  sidebarIndicatorClass: 'bg-orange-400',
  breadcrumbAccentClass: 'text-orange-300',
  breadcrumbPillClass: 'bg-orange-400',
  sectionLabelClass: 'text-orange-400/90',
  quickActionHoverClass: 'hover:text-orange-300',
  quickActionIconClass: 'text-orange-400',
};

const RED_THEME: ModuleThemeSpec = {
  key: 'nr23',
  colorName: 'red',
  hex: '#EF4444',
  rgb: '239, 68, 68',
  headerBorderClass: 'border-red-500/35',
  primaryButtonClass: 'bg-red-500 hover:bg-red-400 text-white',
  sidebarActiveClass: 'bg-red-500/15 text-red-200 border-red-500/40',
  sidebarIndicatorClass: 'bg-red-500',
  breadcrumbAccentClass: 'text-red-300',
  breadcrumbPillClass: 'bg-red-500',
  sectionLabelClass: 'text-red-400/90',
  quickActionHoverClass: 'hover:text-red-300',
  quickActionIconClass: 'text-red-400',
};

const SKY_THEME: ModuleThemeSpec = {
  key: 'treinamentos',
  colorName: 'sky',
  hex: '#38BDF8',
  rgb: '56, 189, 248',
  headerBorderClass: 'border-sky-400/35',
  primaryButtonClass: 'bg-sky-400 hover:bg-sky-300 text-slate-950',
  sidebarActiveClass: 'bg-sky-500/15 text-sky-200 border-sky-400/40',
  sidebarIndicatorClass: 'bg-sky-400',
  breadcrumbAccentClass: 'text-sky-300',
  breadcrumbPillClass: 'bg-sky-400',
  sectionLabelClass: 'text-sky-400/90',
  quickActionHoverClass: 'hover:text-sky-300',
  quickActionIconClass: 'text-sky-400',
};

const CYAN_THEME: ModuleThemeSpec = {
  key: 'saude',
  colorName: 'cyan',
  hex: '#06B6D4',
  rgb: '6, 182, 212',
  headerBorderClass: 'border-cyan-500/35',
  primaryButtonClass: 'bg-cyan-400 hover:bg-cyan-300 text-slate-950',
  sidebarActiveClass: 'bg-cyan-500/15 text-cyan-200 border-cyan-500/40',
  sidebarIndicatorClass: 'bg-cyan-400',
  breadcrumbAccentClass: 'text-cyan-300',
  breadcrumbPillClass: 'bg-cyan-400',
  sectionLabelClass: 'text-cyan-400/90',
  quickActionHoverClass: 'hover:text-cyan-300',
  quickActionIconClass: 'text-cyan-400',
};

const GREEN_THEME: ModuleThemeSpec = {
  key: 'meio_ambiente',
  colorName: 'green',
  hex: '#22C55E',
  rgb: '34, 197, 94',
  headerBorderClass: 'border-green-500/35',
  primaryButtonClass: 'bg-green-400 hover:bg-green-300 text-slate-950',
  sidebarActiveClass: 'bg-green-500/15 text-green-200 border-green-500/40',
  sidebarIndicatorClass: 'bg-green-400',
  breadcrumbAccentClass: 'text-green-300',
  breadcrumbPillClass: 'bg-green-400',
  sectionLabelClass: 'text-green-400/90',
  quickActionHoverClass: 'hover:text-green-300',
  quickActionIconClass: 'text-green-400',
};

export const MODULE_THEMES: Record<ModuleKey, ModuleThemeSpec> = {
  overview: TEAL_THEME,
  diretoria: INDIGO_THEME,
  acidentes: ROSE_THEME,
  cipa: EMERALD_THEME,
  epi: YELLOW_THEME,
  manutencao: ORANGE_THEME,
  nr23: RED_THEME,
  brigadistas: RED_THEME,
  treinamentos: SKY_THEME,
  saude: CYAN_THEME,
  meio_ambiente: GREEN_THEME,
};

export function resolveActiveThemeKey(
  activePillar: SmsPillar | null,
  activeModule: ModuleKey,
  isDiretoriaStandalone: boolean
): ModuleKey {
  if (isDiretoriaStandalone) return 'diretoria';
  if (activePillar === null) return 'overview';
  if (activePillar === 'saude') return 'saude';
  if (activePillar === 'meio_ambiente') return 'meio_ambiente';
  if (activeModule === 'brigadistas') return 'nr23';
  return activeModule;
}

export function getModuleTheme(key: ModuleKey): ModuleThemeSpec {
  return MODULE_THEMES[key] ?? TEAL_THEME;
}
