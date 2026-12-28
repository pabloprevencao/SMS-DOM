import type {
  EstabilidadeRecord,
  EstabilidadeReeleicao,
  EstabilidadeStatus,
} from '../types/sst';

export type EstabilidadeStatusFilter = 'Todos' | EstabilidadeStatus;
export type EstabilidadeReeleicaoFilter = 'Todos' | EstabilidadeReeleicao;

export interface EstabilidadeFilterState {
  search: string;
  filial: string;
  status: EstabilidadeStatusFilter;
  reeleicao: EstabilidadeReeleicaoFilter;
}

export interface EstabilidadeStats {
  total: number;
  estaveis: number;
  aVencer: number;
  vencidos: number;
  aptosReeleicao: number;
}

export interface EstabilidadeKanbanColumn {
  id: 'estavel' | 'a_vencer' | 'vencido';
  status: EstabilidadeStatus;
  title: string;
  subtitle: string;
  tone: 'success' | 'warn' | 'danger';
  cards: EstabilidadeRecord[];
}

export const ESTABILIDADE_STATUS_OPTIONS: readonly EstabilidadeStatus[] = [
  'Estável',
  'A Vencer',
  'Vencido',
] as const;

export const ESTABILIDADE_REELEICAO_OPTIONS: readonly EstabilidadeReeleicao[] = [
  'PODE',
  'NÃO PODE',
] as const;

export const SEM_FILIAL_FILTER = '__SEM_FILIAL__';

function normalizeText(value: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Parses `diasRestantes` coming from Google Sheets / Apps Script,
 * including pt-BR thousands separators like "-1.927" or "1.024".
 */
export function parseDiasRestantesPtBr(
  raw: number | string | null | undefined
): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.trunc(raw) : null;
  }
  const str = String(raw ?? '').trim();
  if (!str) return null;

  // Match Brazilian thousands format: e.g. "-1.927", "1.200", "-12.345"
  if (/^-?\d{1,3}(\.\d{3})+$/.test(str)) {
    const parsed = Number(str.replace(/\./g, ''));
    return Number.isFinite(parsed) ? parsed : null;
  }

  // Fallback for standard integers or decimals with comma/dot
  const cleaned = str.replace(/\s+/g, '').replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(num) : null;
}

/**
 * Parses dd/MM/yyyy or yyyy-MM-dd into a UTC-midnight Date (or null).
 */
export function parseEstabilidadeDate(raw: string): Date | null {
  const s = String(raw || '').trim();
  if (!s) return null;

  const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) {
    const d = Number(br[1]);
    const m = Number(br[2]);
    const y = Number(br[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return new Date(y, m - 1, d);
    }
  }

  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]);
    const d = Number(iso[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return new Date(y, m - 1, d);
    }
  }

  return null;
}

export function calculateDaysRemainingFromDate(
  dateStr: string,
  today: Date = new Date()
): number | null {
  const target = parseEstabilidadeDate(dateStr);
  if (!target) return null;
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((startTarget.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24));
}

export function deriveEstabilidadeStatusFromDays(dias: number | null): EstabilidadeStatus {
  if (dias === null) return 'Estável';
  if (dias < 0) return 'Vencido';
  if (dias <= 30) return 'A Vencer';
  return 'Estável';
}

export function normalizeEstabilidadeStatus(
  rawStatus: string,
  diasRestantes?: number | string | null,
  fimEstabilidade?: string,
  today: Date = new Date()
): EstabilidadeStatus {
  const n = normalizeText(rawStatus);
  if (n.includes('vencid') || n.includes('expirad') || n.includes('encerrad')) {
    return 'Vencido';
  }
  if (n.includes('vencer') || n.includes('atencao') || n.includes('proximo') || n.includes('alerta')) {
    return 'A Vencer';
  }
  if (
    n.includes('estavel') ||
    n.includes('valido') ||
    n.includes('em dia') ||
    n.includes('ativo') ||
    n.includes('vigente')
  ) {
    return 'Estável';
  }

  const parsedDays = parseDiasRestantesPtBr(diasRestantes);
  if (parsedDays !== null) {
    return deriveEstabilidadeStatusFromDays(parsedDays);
  }

  if (fimEstabilidade) {
    const computedDays = calculateDaysRemainingFromDate(fimEstabilidade, today);
    if (computedDays !== null) {
      return deriveEstabilidadeStatusFromDays(computedDays);
    }
  }

  return 'Estável';
}

export function normalizeReeleicao(raw: string): EstabilidadeReeleicao {
  const n = normalizeText(raw);
  if (n.includes('nao') || n === 'n' || n === 'false' || n === '0') {
    return 'NÃO PODE';
  }
  return 'PODE';
}

export function getEffectiveDiasRestantes(
  record: Pick<EstabilidadeRecord, 'diasRestantes' | 'fimEstabilidade'>,
  today: Date = new Date()
): number | null {
  const parsed = parseDiasRestantesPtBr(record.diasRestantes);
  if (parsed !== null) return parsed;
  return calculateDaysRemainingFromDate(record.fimEstabilidade, today);
}

export function formatDiasRestantesPtBr(dias: number | null): string {
  if (dias === null) return '—';
  const formattedAbs = Math.abs(dias).toLocaleString('pt-BR');
  if (dias === 0) return 'Vence hoje';
  if (dias === 1) return '1 dia restante';
  if (dias > 1) return `${formattedAbs} dias restantes`;
  if (dias === -1) return 'Vencido há 1 dia';
  return `Vencido há ${formattedAbs} dias`;
}

export function formatDiasRestantesShort(dias: number | null): string {
  if (dias === null) return '—';
  return `${dias.toLocaleString('pt-BR')} d`;
}

export function computeEstabilidadeStats(
  records: EstabilidadeRecord[],
  today: Date = new Date()
): EstabilidadeStats {
  let estaveis = 0;
  let aVencer = 0;
  let vencidos = 0;
  let aptosReeleicao = 0;

  for (const r of records) {
    const status = normalizeEstabilidadeStatus(
      r.statusEstabilidade,
      r.diasRestantes,
      r.fimEstabilidade,
      today
    );
    if (status === 'Vencido') vencidos += 1;
    else if (status === 'A Vencer') aVencer += 1;
    else estaveis += 1;

    if (normalizeReeleicao(r.reeleicao) === 'PODE') {
      aptosReeleicao += 1;
    }
  }

  return {
    total: records.length,
    estaveis,
    aVencer,
    vencidos,
    aptosReeleicao,
  };
}

export function extractEstabilidadeFiliais(records: EstabilidadeRecord[]): string[] {
  const set = new Set<string>();
  for (const r of records) {
    const f = String(r.filial || '').trim();
    if (f) set.add(f);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function filterEstabilidade(
  records: EstabilidadeRecord[],
  filters: EstabilidadeFilterState,
  today: Date = new Date()
): EstabilidadeRecord[] {
  const q = normalizeText(filters.search);
  const filialTarget = filters.filial;

  return records.filter((r) => {
    if (filialTarget === SEM_FILIAL_FILTER) {
      if (String(r.filial || '').trim() !== '') return false;
    } else if (filialTarget && filialTarget !== 'Todas') {
      if (String(r.filial || '').trim() !== filialTarget) return false;
    }

    if (filters.status !== 'Todos') {
      const normalizedStatus = normalizeEstabilidadeStatus(
        r.statusEstabilidade,
        r.diasRestantes,
        r.fimEstabilidade,
        today
      );
      if (normalizedStatus !== filters.status) return false;
    }

    if (filters.reeleicao !== 'Todos') {
      if (normalizeReeleicao(r.reeleicao) !== filters.reeleicao) return false;
    }

    if (q) {
      const haystack = normalizeText([r.colaborador, r.funcao, r.setor].join(' '));
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function buildEstabilidadeKanban(
  records: EstabilidadeRecord[],
  today: Date = new Date()
): EstabilidadeKanbanColumn[] {
  const estavelCards: EstabilidadeRecord[] = [];
  const aVencerCards: EstabilidadeRecord[] = [];
  const vencidoCards: EstabilidadeRecord[] = [];

  for (const r of records) {
    const status = normalizeEstabilidadeStatus(
      r.statusEstabilidade,
      r.diasRestantes,
      r.fimEstabilidade,
      today
    );
    if (status === 'Vencido') {
      vencidoCards.push(r);
    } else if (status === 'A Vencer') {
      aVencerCards.push(r);
    } else {
      estavelCards.push(r);
    }
  }

  const sortByDaysAsc = (a: EstabilidadeRecord, b: EstabilidadeRecord) => {
    const da = getEffectiveDiasRestantes(a, today) ?? 999999;
    const db = getEffectiveDiasRestantes(b, today) ?? 999999;
    if (da !== db) return da - db;
    return a.colaborador.localeCompare(b.colaborador, 'pt-BR');
  };

  // For Vencido, show most recently expired first (e.g. -10 before -3000)
  const sortExpiredMostRecentFirst = (a: EstabilidadeRecord, b: EstabilidadeRecord) => {
    const da = getEffectiveDiasRestantes(a, today) ?? -999999;
    const db = getEffectiveDiasRestantes(b, today) ?? -999999;
    if (da !== db) return db - da;
    return a.colaborador.localeCompare(b.colaborador, 'pt-BR');
  };

  return [
    {
      id: 'estavel',
      status: 'Estável',
      title: 'Estável',
      subtitle: 'Estabilidade vigente (> 30 dias)',
      tone: 'success',
      cards: estavelCards.sort(sortByDaysAsc),
    },
    {
      id: 'a_vencer',
      status: 'A Vencer',
      title: 'A Vencer',
      subtitle: 'Estabilidade próxima do vencimento',
      tone: 'warn',
      cards: aVencerCards.sort(sortByDaysAsc),
    },
    {
      id: 'vencido',
      status: 'Vencido',
      title: 'Vencido',
      subtitle: 'Período de estabilidade encerrado',
      tone: 'danger',
      cards: vencidoCards.sort(sortExpiredMostRecentFirst),
    },
  ];
}
