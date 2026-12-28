import type {
  ExtintorInspecaoStatus,
  ExtintorRecord,
  ExtintorValidadeStatus,
  HidranteInspecaoStatus,
  HidranteRecord,
  HidranteValidadeStatus,
} from '../types/sst';
import { parseDateBr } from './sstCalculations';

export const EXTINTOR_TIPOS = [
  'PQS ABC',
  'PQS BC',
  'CO2',
  'Água',
  'Espuma Mecânica',
] as const;

export const EXTINTOR_CAPACIDADES = [
  '4 kg',
  '6 kg',
  '8 kg',
  '10 L',
  '12 kg',
  '20 kg',
  '50 kg',
] as const;

export const EXTINTOR_INSPECAO_OPTIONS: readonly ExtintorInspecaoStatus[] = [
  'OK',
  'Despressurizado',
  'Obstruído',
  'Sem Lacre',
  'Mangueira Danificada',
  'Vencido',
  'Em Recarga',
] as const;

export type ExtintorValidadeFilter = 'Todos' | ExtintorValidadeStatus;
export type ExtintorInspecaoFilter = 'Todos' | 'OK' | 'Com Avaria' | string;

export interface ExtintoresStats {
  total: number;
  validos: number;
  aVencer: number;
  vencidos: number;
  comAvaria: number;
  filiaisCount: number;
}

export interface ExtintoresFilterOptions {
  search: string;
  filial: string;
  tipo: string;
  statusValidade: ExtintorValidadeFilter;
  statusInspecao: ExtintorInspecaoFilter;
}

function normalizeText(value: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeExtintorValidadeStatus(raw: string): ExtintorValidadeStatus {
  const n = normalizeText(raw);
  if (n.includes('vencid') || n.includes('expirad') || n.includes('atras')) {
    return 'Vencido';
  }
  if (n.includes('a vencer') || n.includes('vencer') || n.includes('30d') || n.includes('alerta')) {
    return 'A Vencer (30d)';
  }
  return 'Válido';
}

export function isExtintorAvaria(statusInspecao: string): boolean {
  const n = normalizeText(statusInspecao);
  if (!n) return false;
  return n !== 'ok' && n !== 'conforme' && n !== 'normal';
}

export function computeExtintoresStats(records: ExtintorRecord[]): ExtintoresStats {
  let validos = 0;
  let aVencer = 0;
  let vencidos = 0;
  let comAvaria = 0;
  const filiais = new Set<string>();

  for (const r of records) {
    const valStatus = normalizeExtintorValidadeStatus(r.statusValidade);
    if (valStatus === 'Vencido') vencidos++;
    else if (valStatus === 'A Vencer (30d)') aVencer++;
    else validos++;

    if (isExtintorAvaria(r.statusInspecao)) {
      comAvaria++;
    }

    const f = String(r.filial || '').trim();
    if (f) filiais.add(f);
  }

  return {
    total: records.length,
    validos,
    aVencer,
    vencidos,
    comAvaria,
    filiaisCount: filiais.size,
  };
}

export function extractExtintoresFiliais(records: ExtintorRecord[]): string[] {
  const set = new Set<string>();
  for (const r of records) {
    const f = String(r.filial || '').trim();
    if (f) set.add(f);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function extractExtintoresTipos(records: ExtintorRecord[]): string[] {
  const map = new Map<string, string>();
  for (const t of EXTINTOR_TIPOS) {
    map.set(normalizeText(t), t);
  }
  for (const r of records) {
    const t = String(r.tipo || '').trim();
    if (t && !map.has(normalizeText(t))) {
      map.set(normalizeText(t), t);
    }
  }
  return Array.from(map.values());
}

export function filterExtintores(
  records: ExtintorRecord[],
  options: ExtintoresFilterOptions
): ExtintorRecord[] {
  const q = normalizeText(options.search);
  const targetFilial =
    options.filial && options.filial !== 'Todas' ? normalizeText(options.filial) : '';
  const targetTipo =
    options.tipo && options.tipo !== 'Todos' ? normalizeText(options.tipo) : '';

  return records.filter((rec) => {
    if (targetFilial && normalizeText(rec.filial) !== targetFilial) {
      return false;
    }

    if (targetTipo && normalizeText(rec.tipo) !== targetTipo) {
      return false;
    }

    if (options.statusValidade !== 'Todos') {
      if (normalizeExtintorValidadeStatus(rec.statusValidade) !== options.statusValidade) {
        return false;
      }
    }

    if (options.statusInspecao !== 'Todos') {
      if (options.statusInspecao === 'Com Avaria') {
        if (!isExtintorAvaria(rec.statusInspecao)) return false;
      } else if (options.statusInspecao === 'OK') {
        if (isExtintorAvaria(rec.statusInspecao)) return false;
      } else if (normalizeText(rec.statusInspecao) !== normalizeText(options.statusInspecao)) {
        return false;
      }
    }

    if (!q) return true;

    const haystack = normalizeText(
      `${rec.idExtintor} ${rec.localizacao} ${rec.observacoes} ${rec.filial} ${rec.tipo} ${rec.capacidade}`
    );
    return haystack.includes(q);
  });
}

export function addYearsBrDate(dateBr: string, years: number): string {
  const match = String(dateBr || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return '';
  return `${match[1]}/${match[2]}/${Number(match[3]) + years}`;
}

export function deriveExtintorStatusValidade(
  validadeRecargaBr: string,
  referenceDate: Date = new Date()
): ExtintorValidadeStatus {
  const exp = parseDateBr(validadeRecargaBr);
  if (!exp) return 'Válido';
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const diffDays = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Vencido';
  if (diffDays <= 30) return 'A Vencer (30d)';
  return 'Válido';
}

// --- Hidrantes (NR-23) Helpers ---

export const HIDRANTE_TIPOS_MANGUEIRA = [
  'Tipo 1',
  'Tipo 2 (Comercial)',
  'Tipo 3',
  'Tipo 4',
  'Tipo 5',
] as const;

export const HIDRANTE_COMPRIMENTOS = ['15 m', '20 m', '25 m', '30 m'] as const;

export const HIDRANTE_DIAMETROS = ['1.1/2"', '2.1/2"'] as const;

export const HIDRANTE_TIPOS_ESGUICHO = [
  'Regulável',
  'Agulheta (Jato Sólido)',
  'Sem Esguicho',
] as const;

export const HIDRANTE_CHAVE_STORZ_OPTIONS = [
  'Sim (1.1/2" e 2.1/2")',
  'Sim (2 unidades)',
  'Não / Faltando',
] as const;

export const HIDRANTE_INSPECAO_OPTIONS: readonly HidranteInspecaoStatus[] = [
  'OK',
  'Sem Esguicho',
  'Sem Chave Storz',
  'Mangueira Danificada',
  'Obstruído',
  'Sem Lacre',
  'Vazamento',
  'Vencido',
  'Em Manutenção',
] as const;

export type HidranteValidadeFilter = 'Todos' | HidranteValidadeStatus;
export type HidranteInspecaoFilter = 'Todos' | 'OK' | 'Com Avaria' | string;

export interface HidrantesStats {
  total: number;
  validos: number;
  aVencer: number;
  vencidos: number;
  comAvaria: number;
  filiaisCount: number;
}

export interface HidrantesFilterOptions {
  search: string;
  filial: string;
  tipoEsguicho: string;
  chaveStorz: string;
  statusValidade: HidranteValidadeFilter;
  statusInspecao: HidranteInspecaoFilter;
}

export function normalizeHidranteValidadeStatus(raw: string): HidranteValidadeStatus {
  return normalizeExtintorValidadeStatus(raw);
}

export function isHidranteAvaria(statusInspecao: string): boolean {
  return isExtintorAvaria(statusInspecao);
}

export function isChaveStorzMissing(value: string): boolean {
  const n = normalizeText(value);
  if (!n) return true;
  return n.includes('nao') || n.includes('faltando') || n.includes('sem ') || n === 'ausente';
}

export function matchesTipoEsguichoFilter(recordValue: string, filterValue: string): boolean {
  if (!filterValue || filterValue === 'Todos') return true;
  const rec = normalizeText(recordValue);
  const flt = normalizeText(filterValue);
  if (rec === flt) return true;
  if (flt.includes('regulavel')) return rec.includes('regulavel');
  if (flt.includes('agulheta') || flt.includes('jato solido')) {
    return rec.includes('agulheta') || rec.includes('jato solido');
  }
  if (flt.includes('sem esguicho') || flt.includes('nao possui')) {
    return rec.includes('sem esguicho') || rec.includes('nao possui') || rec === 'nenhum' || !rec;
  }
  return rec === flt;
}

export function matchesChaveStorzFilter(recordValue: string, filterValue: string): boolean {
  if (!filterValue || filterValue === 'Todos') return true;
  const rec = normalizeText(recordValue);
  const flt = normalizeText(filterValue);
  if (rec === flt) return true;
  if (flt.includes('nao') || flt.includes('faltando')) {
    return isChaveStorzMissing(recordValue);
  }
  return rec === flt;
}

export function computeHidrantesStats(records: HidranteRecord[]): HidrantesStats {
  let validos = 0;
  let aVencer = 0;
  let vencidos = 0;
  let comAvaria = 0;
  const filiais = new Set<string>();

  for (const r of records) {
    const valStatus = normalizeHidranteValidadeStatus(r.statusValidade);
    if (valStatus === 'Vencido') vencidos++;
    else if (valStatus === 'A Vencer (30d)') aVencer++;
    else validos++;

    if (isHidranteAvaria(r.statusInspecao)) {
      comAvaria++;
    }

    const f = String(r.filial || '').trim();
    if (f) filiais.add(f);
  }

  return {
    total: records.length,
    validos,
    aVencer,
    vencidos,
    comAvaria,
    filiaisCount: filiais.size,
  };
}

export function extractHidrantesFiliais(records: HidranteRecord[]): string[] {
  const set = new Set<string>();
  for (const r of records) {
    const f = String(r.filial || '').trim();
    if (f) set.add(f);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function extractHidrantesEsguichos(records: HidranteRecord[]): string[] {
  const options: string[] = [...HIDRANTE_TIPOS_ESGUICHO];
  for (const r of records) {
    const val = String(r.tipoEsguicho || '').trim();
    if (!val) continue;
    const alreadyCovered = options.some((opt) => matchesTipoEsguichoFilter(val, opt));
    if (!alreadyCovered) {
      options.push(val);
    }
  }
  return options;
}

export function extractHidrantesChavesStorz(records: HidranteRecord[]): string[] {
  const options: string[] = [...HIDRANTE_CHAVE_STORZ_OPTIONS];
  for (const r of records) {
    const val = String(r.chaveStorz || '').trim();
    if (!val) continue;
    const alreadyCovered = options.some((opt) => matchesChaveStorzFilter(val, opt));
    if (!alreadyCovered) {
      options.push(val);
    }
  }
  return options;
}

export function filterHidrantes(
  records: HidranteRecord[],
  options: HidrantesFilterOptions
): HidranteRecord[] {
  const q = normalizeText(options.search);
  const targetFilial =
    options.filial && options.filial !== 'Todas' ? normalizeText(options.filial) : '';

  return records.filter((rec) => {
    if (targetFilial && normalizeText(rec.filial) !== targetFilial) {
      return false;
    }

    if (!matchesTipoEsguichoFilter(rec.tipoEsguicho, options.tipoEsguicho)) {
      return false;
    }

    if (!matchesChaveStorzFilter(rec.chaveStorz, options.chaveStorz)) {
      return false;
    }

    if (options.statusValidade !== 'Todos') {
      if (normalizeHidranteValidadeStatus(rec.statusValidade) !== options.statusValidade) {
        return false;
      }
    }

    if (options.statusInspecao !== 'Todos') {
      if (options.statusInspecao === 'Com Avaria') {
        if (!isHidranteAvaria(rec.statusInspecao)) return false;
      } else if (options.statusInspecao === 'OK') {
        if (isHidranteAvaria(rec.statusInspecao)) return false;
      } else if (normalizeText(rec.statusInspecao) !== normalizeText(options.statusInspecao)) {
        return false;
      }
    }

    if (!q) return true;

    const haystack = normalizeText(
      `${rec.idHidrante} ${rec.localizacao} ${rec.observacoes} ${rec.filial} ${rec.tipoMangueira} ${rec.comprimento} ${rec.diametro} ${rec.tipoEsguicho} ${rec.chaveStorz}`
    );
    return haystack.includes(q);
  });
}

export function deriveHidranteStatusValidade(
  validadeTesteBr: string,
  referenceDate: Date = new Date()
): HidranteValidadeStatus {
  return deriveExtintorStatusValidade(validadeTesteBr, referenceDate);
}

