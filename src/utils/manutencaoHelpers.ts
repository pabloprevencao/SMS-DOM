import type { ManutencaoPrioridade, ManutencaoRecord } from '../types/sst';
import { isManutencaoConcluida, normalizeManutencaoStatus } from './sstCalculations';

export { isManutencaoConcluida, normalizeManutencaoStatus };

export const STANDARD_FILIAIS = [
  'Filial Campo Grande',
  'Filial Bangu',
  'Filial Taquara',
  'Filial Realengo',
  'Filial Inhaúma',
  'Filial Resende',
] as const;

export function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizeFilialKey(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^filial\s+/i, '')
    .trim();
  return stripAccents(cleaned).toLowerCase();
}

export function displayShortFilial(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return 'Sem filial';
  return trimmed.replace(/^filial\s+/i, '').trim() || trimmed;
}

export function normalizePrioridade(raw: string): ManutencaoPrioridade {
  const norm = stripAccents(String(raw || '').trim()).toLowerCase();
  if (norm === 'critica' || norm === 'urgente') return 'Crítica';
  if (norm === 'alta') return 'Alta';
  if (norm === 'baixa') return 'Baixa';
  return 'Média';
}

export function isCritica(raw: string): boolean {
  return normalizePrioridade(raw) === 'Crítica';
}

export function isAlta(raw: string): boolean {
  return normalizePrioridade(raw) === 'Alta';
}

export function extractTicketNumber(id: string): number {
  const match = String(id || '').match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

export function sortMaintenanceNewestFirst(records: ManutencaoRecord[]): ManutencaoRecord[] {
  return [...records].sort((a, b) => {
    const numDiff = extractTicketNumber(b['ID Chamado']) - extractTicketNumber(a['ID Chamado']);
    if (numDiff !== 0) return numDiff;
    if (b.Data !== a.Data) return b.Data.localeCompare(a.Data);
    return b._row - a._row;
  });
}

export interface BranchSummaryItem {
  key: string;
  label: string;
  total: number;
  criticos: number;
}

export interface MaintenanceStats {
  total: number;
  emAndamento: number;
  criticos: number;
  altaPrioridade: number;
  pendentes: number;
  concluidos: number;
  byBranch: BranchSummaryItem[];
  latestCriticos: ManutencaoRecord[];
}

export function computeMaintenanceStats(records: ManutencaoRecord[]): MaintenanceStats {
  const sorted = sortMaintenanceNewestFirst(records);
  let emAndamento = 0;
  let criticos = 0;
  let altaPrioridade = 0;
  let pendentes = 0;
  let concluidos = 0;

  const branchMap = new Map<string, BranchSummaryItem>();

  for (const r of sorted) {
    const status = normalizeManutencaoStatus(r.Status);
    const prio = normalizePrioridade(r.Prioridade);

    if (status === 'Em Andamento') emAndamento++;
    else if (status === 'Concluído') concluidos++;
    else pendentes++;

    if (prio === 'Crítica') criticos++;
    if (prio === 'Alta') altaPrioridade++;

    const key = normalizeFilialKey(r.Filial) || 'sem-filial';
    const shortLabel = displayShortFilial(r.Filial);
    const existing = branchMap.get(key);
    if (existing) {
      existing.total += 1;
      if (prio === 'Crítica') existing.criticos += 1;
      // Prefer accented display label (e.g. "Inhaúma" over "Inhauma")
      if (/[áéíóúâêôãõç]/i.test(shortLabel) && !/[áéíóúâêôãõç]/i.test(existing.label)) {
        existing.label = shortLabel;
      }
    } else {
      branchMap.set(key, {
        key,
        label: shortLabel,
        total: 1,
        criticos: prio === 'Crítica' ? 1 : 0,
      });
    }
  }

  const byBranch = Array.from(branchMap.values()).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.criticos !== a.criticos) return b.criticos - a.criticos;
    return a.label.localeCompare(b.label, 'pt-BR');
  });

  const latestCriticos = sorted.filter((r) => isCritica(r.Prioridade)).slice(0, 5);

  return {
    total: sorted.length,
    emAndamento,
    criticos,
    altaPrioridade,
    pendentes,
    concluidos,
    byBranch,
    latestCriticos,
  };
}

export interface MaintenanceFilters {
  search: string;
  prioridade: string; // 'Todas' | 'Crítica' | 'Alta' | 'Média' | 'Baixa'
  status: string; // 'Todos' | 'Pendente' | 'Em Andamento' | 'Concluído'
  filialKey: string; // 'Todas' | normalized branch key
}

export function filterMaintenanceTickets(
  records: ManutencaoRecord[],
  filters: MaintenanceFilters
): ManutencaoRecord[] {
  const q = stripAccents(filters.search.trim()).toLowerCase();
  return sortMaintenanceNewestFirst(records).filter((r) => {
    if (filters.prioridade !== 'Todas') {
      if (normalizePrioridade(r.Prioridade) !== filters.prioridade) return false;
    }
    if (filters.status !== 'Todos') {
      if (normalizeManutencaoStatus(r.Status) !== normalizeManutencaoStatus(filters.status)) {
        return false;
      }
    }
    if (filters.filialKey !== 'Todas') {
      if (normalizeFilialKey(r.Filial) !== filters.filialKey) return false;
    }
    if (!q) return true;
    const haystack = stripAccents(
      `${r['ID Chamado']} ${r.Problema} ${r.Filial} ${r.Solicitante} ${r.Observações}`
    ).toLowerCase();
    return haystack.includes(q);
  });
}

export function getFilterBranches(records: ManutencaoRecord[]): { key: string; label: string }[] {
  const map = new Map<string, string>();
  for (const std of STANDARD_FILIAIS) {
    map.set(normalizeFilialKey(std), displayShortFilial(std));
  }
  for (const r of records) {
    const key = normalizeFilialKey(r.Filial);
    if (!key) continue;
    const label = displayShortFilial(r.Filial);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, label);
    } else if (/[áéíóúâêôãõç]/i.test(label) && !/[áéíóúâêôãõç]/i.test(existing)) {
      map.set(key, label);
    }
  }
  return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
}
