import type { BrigadistaRecord, BrigadistaStatus } from '../types/sst';

export type BrigadistaStatusFilter = 'Todos' | BrigadistaStatus;

export interface BrigadistasStats {
  total: number;
  validos: number;
  aVencer: number;
  vencidos: number;
  filiaisCount: number;
}

export interface BrigadistasFilterOptions {
  search: string;
  filial: string;
  status: BrigadistaStatusFilter;
}

function normalizeText(value: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeBrigadistaStatus(raw: string): BrigadistaStatus {
  const n = normalizeText(raw);
  if (n.includes('vencid') || n.includes('expirad') || n.includes('atras')) {
    return 'Vencido';
  }
  if (n.includes('a vencer') || n.includes('vencer') || n.includes('30d') || n.includes('alerta')) {
    return 'A Vencer (30d)';
  }
  return 'Válido';
}

export function computeBrigadistasStats(records: BrigadistaRecord[]): BrigadistasStats {
  let validos = 0;
  let aVencer = 0;
  let vencidos = 0;
  const filiais = new Set<string>();

  for (const r of records) {
    const status = normalizeBrigadistaStatus(r.statusValidade);
    if (status === 'Vencido') vencidos++;
    else if (status === 'A Vencer (30d)') aVencer++;
    else validos++;

    const f = String(r.filial || '').trim();
    if (f) filiais.add(f);
  }

  return {
    total: records.length,
    validos,
    aVencer,
    vencidos,
    filiaisCount: filiais.size,
  };
}

export function extractBrigadistasFiliais(records: BrigadistaRecord[]): string[] {
  const set = new Set<string>();
  for (const r of records) {
    const f = String(r.filial || '').trim();
    if (f) set.add(f);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function extractBrigadistasSetores(records: BrigadistaRecord[]): string[] {
  const set = new Set<string>();
  for (const r of records) {
    const s = String(r.setor || '').trim();
    if (s) set.add(s);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function filterBrigadistas(
  records: BrigadistaRecord[],
  options: BrigadistasFilterOptions
): BrigadistaRecord[] {
  const q = normalizeText(options.search);
  const targetFilial = options.filial && options.filial !== 'Todas' ? normalizeText(options.filial) : '';

  return records.filter((rec) => {
    if (targetFilial && normalizeText(rec.filial) !== targetFilial) {
      return false;
    }

    if (options.status !== 'Todos') {
      if (normalizeBrigadistaStatus(rec.statusValidade) !== options.status) {
        return false;
      }
    }

    if (!q) return true;

    const haystack = normalizeText(
      `${rec.nomeCompleto} ${rec.funcao} ${rec.setor} ${rec.filial}`
    );
    return haystack.includes(q);
  });
}

export function addOneYearBrDate(dateBr: string): string {
  const match = String(dateBr || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return '';
  const day = match[1];
  const month = match[2];
  const year = Number(match[3]) + 1;
  return `${day}/${month}/${year}`;
}

export function isoToBrDate(iso: string): string {
  const match = String(iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function brToIsoDate(br: string): string {
  const match = String(br || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return '';
  return `${match[3]}-${match[2]}-${match[1]}`;
}
