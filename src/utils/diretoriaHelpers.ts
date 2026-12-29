import type { SstDataset } from '../types/sst';
import {
  computeBrigadistasStats,
  normalizeBrigadistaStatus,
} from './brigadistasHelpers';
import {
  displayShortFilial,
  isManutencaoConcluida,
  normalizeFilialKey,
  normalizeManutencaoStatus,
  normalizePrioridade,
} from './manutencaoHelpers';
import { parseDateBr } from './sstCalculations';

export interface UnifiedFilialOption {
  key: string;
  label: string;
}

export interface TrainingStatusSlice {
  name: string;
  value: number;
  color: string;
}

export interface BrigadistasFilialBar {
  filial: string;
  validos: number;
  aVencer: number;
  vencidos: number;
  total: number;
}

export interface ManutencaoFilialBar {
  filial: string;
  critica: number;
  alta: number;
  media: number;
  baixa: number;
  total: number;
}

export interface AcidenteChartPoint {
  label: string;
  total: number;
  comAfastamento: number;
}

export type AttentionCategory = 'manutencao' | 'brigadistas' | 'treinamentos';
export type AttentionSeverity = 'critico' | 'alerta';

export interface AttentionPointItem {
  id: string;
  category: AttentionCategory;
  categoryLabel: string;
  severity: AttentionSeverity;
  filial: string;
  title: string;
  detail: string;
  metric: string;
}

export interface DiretoriaDashboardData {
  kpis: {
    treinamentosTotal: number;
    treinamentosEmDia: number;
    treinamentosAVencer: number;
    treinamentosVencidos: number;
    treinamentosCompliancePct: number;
    brigadistasTotal: number;
    brigadistasValidos: number;
    brigadistasAVencer: number;
    brigadistasVencidos: number;
    brigadistasValidPct: number;
    manutencaoAbertos: number;
    manutencaoPendentes: number;
    manutencaoEmAndamento: number;
    manutencaoResolvidos: number;
    manutencaoCriticosAlta: number;
    manutencaoTempoMedioDias: number;
    acidentesTotal: number;
    acidentesComAfastamento: number;
    acidentesSemAfastamento: number;
    acidentesDiasAfastados: number;
  };
  treinamentosPorStatus: TrainingStatusSlice[];
  brigadistasPorFilial: BrigadistasFilialBar[];
  manutencaoPorFilial: ManutencaoFilialBar[];
  manutencaoShowingOnlyOpen: boolean;
  acidentesPorMes: AcidenteChartPoint[];
  acidentesPorFilial: AcidenteChartPoint[];
  acidentesPorSetor: AcidenteChartPoint[];
  pontosAtencao: AttentionPointItem[];
  pontosAtencaoCounts: {
    total: number;
    manutencao: number;
    brigadistas: number;
    treinamentos: number;
  };
}

export function isDiretoriaModeFromSearch(search: string): boolean {
  try {
    const params = new URLSearchParams(search || '');
    return (params.get('modo') || '').trim().toLowerCase() === 'diretoria';
  } catch {
    return false;
  }
}

function formatBranchLabel(raw: string): string {
  const short = displayShortFilial(raw);
  if (!short || short === 'Sem filial') return 'Sem Filial';
  // If all uppercase like "NOVA IGUAÇU" or "BANGU", title-case nicely for charts while keeping Roman numerals
  if (short === short.toUpperCase() && short.length > 3) {
    return short
      .toLowerCase()
      .split(/\s+/)
      .map((word) => {
        if (word === 'da' || word === 'de' || word === 'do' || word === 'dos' || word === 'das') {
          return word;
        }
        if (word === 'i' || word === 'ii' || word === 'iii') {
          return word.toUpperCase();
        }
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }
  return short;
}

function registerBranch(map: Map<string, string>, raw: string) {
  const key = normalizeFilialKey(raw);
  if (!key) return;
  const label = formatBranchLabel(raw);
  const existing = map.get(key);
  if (!existing) {
    map.set(key, label);
    return;
  }
  if (/[áéíóúâêôãõç]/i.test(label) && !/[áéíóúâêôãõç]/i.test(existing)) {
    map.set(key, label);
  }
}

function getAcidenteFilial(reg: Record<string, string | number>): string {
  return String(
    reg['Filial'] || reg['FILIAL'] || reg['Unidade'] || reg['UNIDADE'] || reg['Loja'] || ''
  ).trim();
}

function getAcidenteSetor(reg: Record<string, string | number>): string {
  return String(
    reg['Setor'] || reg['SETOR'] || reg['Seção'] || reg['SEÇÃO'] || reg['Area'] || reg['Área'] || ''
  ).trim();
}

function getAcidenteDate(reg: Record<string, string | number>): Date | null {
  const raw =
    reg['Data'] ||
    reg['DATA'] ||
    reg['Data do Acidente'] ||
    reg['Data Acidente'] ||
    reg['Data Ocorrência'] ||
    '';
  return parseDateBr(String(raw));
}

function isAcidenteComAfastamento(reg: Record<string, string | number>): {
  afastado: boolean;
  dias: number;
} {
  const afast = String(
    reg['Afastamento'] || reg['Com Afastamento'] || reg['Afastamento?'] || ''
  )
    .trim()
    .toLowerCase();
  const diasRaw = Number(
    reg['Dias Afastados'] || reg['Dias de Afastamento'] || reg['Dias Perdidos'] || 0
  );
  const dias = Number.isFinite(diasRaw) && diasRaw > 0 ? diasRaw : 0;
  const afastado =
    afast === 'sim' || afast === 'true' || afast === 's' || afast === 'com afastamento' || dias > 0;
  return { afastado, dias };
}

export function extractUnifiedFiliais(dataset: SstDataset): UnifiedFilialOption[] {
  const map = new Map<string, string>();
  for (const t of dataset.treinamentos) registerBranch(map, t.filial);
  for (const b of dataset.brigadistas) registerBranch(map, b.filial);
  for (const m of dataset.manutencao) registerBranch(map, m.Filial);
  for (const a of dataset.acidentes.registros) registerBranch(map, getAcidenteFilial(a));

  return Array.from(map.entries())
    .map(([key, label]) => ({ key, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

export function filterDatasetByFilial(dataset: SstDataset, filialKey: string): SstDataset {
  if (!filialKey || filialKey === 'Todas') {
    return dataset;
  }
  const target = normalizeFilialKey(filialKey);
  if (!target) return dataset;

  return {
    ...dataset,
    treinamentos: dataset.treinamentos.filter((t) => normalizeFilialKey(t.filial) === target),
    brigadistas: dataset.brigadistas.filter((b) => normalizeFilialKey(b.filial) === target),
    manutencao: dataset.manutencao.filter((m) => normalizeFilialKey(m.Filial) === target),
    acidentes: {
      ...dataset.acidentes,
      registros: dataset.acidentes.registros.filter(
        (a) => normalizeFilialKey(getAcidenteFilial(a)) === target
      ),
    },
  };
}

export function buildDiretoriaData(
  dataset: SstDataset,
  filialKey: string
): DiretoriaDashboardData {
  const scoped = filterDatasetByFilial(dataset, filialKey);

  // 1. Treinamentos KPIs & Donut
  let trEmDia = 0;
  let trAVencer = 0;
  let trVencidos = 0;
  for (const t of scoped.treinamentos) {
    if (t.status === 'Vencido') trVencidos++;
    else if (t.status === 'A Vencer') trAVencer++;
    else trEmDia++;
  }
  const trTotal = scoped.treinamentos.length;
  const trCompliancePct = trTotal > 0 ? Math.round((trEmDia / trTotal) * 100) : 0;

  const treinamentosPorStatus: TrainingStatusSlice[] = [
    { name: 'Em Dia', value: trEmDia, color: '#10b981' },
    { name: 'A Vencer', value: trAVencer, color: '#f59e0b' },
    { name: 'Vencidos', value: trVencidos, color: '#f43f5e' },
  ];

  // 2. Brigadistas KPIs & Stacked Bar by Filial
  const brigStats = computeBrigadistasStats(scoped.brigadistas);
  const brigValidPct =
    brigStats.total > 0 ? Math.round((brigStats.validos / brigStats.total) * 100) : 0;

  const brigBranchMap = new Map<string, BrigadistasFilialBar>();
  for (const b of scoped.brigadistas) {
    const bKey = normalizeFilialKey(b.filial) || 'sem-filial';
    const bLabel = formatBranchLabel(b.filial);
    const entry = brigBranchMap.get(bKey) || {
      filial: bLabel,
      validos: 0,
      aVencer: 0,
      vencidos: 0,
      total: 0,
    };
    const st = normalizeBrigadistaStatus(b.statusValidade);
    if (st === 'Vencido') entry.vencidos++;
    else if (st === 'A Vencer (30d)') entry.aVencer++;
    else entry.validos++;
    entry.total++;
    brigBranchMap.set(bKey, entry);
  }
  const brigadistasPorFilial = Array.from(brigBranchMap.values())
    .sort((a, b) => b.total - a.total || a.filial.localeCompare(b.filial, 'pt-BR'))
    .slice(0, 14);

  // 3. Manutenção KPIs & Bar by Filial / Prioridade
  let manPendentes = 0;
  let manEmAndamento = 0;
  let manResolvidos = 0;
  let manCriticosAlta = 0;
  let tempoSoma = 0;
  let tempoCount = 0;

  const openTickets = scoped.manutencao.filter((m) => !isManutencaoConcluida(m.Status));
  for (const m of scoped.manutencao) {
    const status = normalizeManutencaoStatus(m.Status);
    const prio = normalizePrioridade(m.Prioridade);
    if (status === 'Concluído') {
      manResolvidos++;
      if (typeof m['Tempo (Dias)'] === 'number' && Number.isFinite(m['Tempo (Dias)'])) {
        tempoSoma += Math.max(0, m['Tempo (Dias)']);
        tempoCount++;
      }
    } else {
      if (status === 'Em Andamento') manEmAndamento++;
      else manPendentes++;
      if (prio === 'Crítica' || prio === 'Alta') manCriticosAlta++;
    }
  }
  // If no resolved tickets yet, compute average age of open tickets so SLA metric is still informative
  if (tempoCount === 0 && openTickets.length > 0) {
    for (const m of openTickets) {
      if (typeof m['Tempo (Dias)'] === 'number' && Number.isFinite(m['Tempo (Dias)'])) {
        tempoSoma += Math.max(0, m['Tempo (Dias)']);
        tempoCount++;
      }
    }
  }
  const manTempoMedioDias = tempoCount > 0 ? Math.round(tempoSoma / tempoCount) : 0;

  const manSource = openTickets.length > 0 ? openTickets : scoped.manutencao;
  const manBranchMap = new Map<string, ManutencaoFilialBar>();
  for (const m of manSource) {
    const mKey = normalizeFilialKey(m.Filial) || 'sem-filial';
    const mLabel = formatBranchLabel(m.Filial);
    const entry = manBranchMap.get(mKey) || {
      filial: mLabel,
      critica: 0,
      alta: 0,
      media: 0,
      baixa: 0,
      total: 0,
    };
    const prio = normalizePrioridade(m.Prioridade);
    if (prio === 'Crítica') entry.critica++;
    else if (prio === 'Alta') entry.alta++;
    else if (prio === 'Baixa') entry.baixa++;
    else entry.media++;
    entry.total++;
    manBranchMap.set(mKey, entry);
  }
  const manutencaoPorFilial = Array.from(manBranchMap.values())
    .sort(
      (a, b) =>
        b.critica + b.alta - (a.critica + a.alta) ||
        b.total - a.total ||
        a.filial.localeCompare(b.filial, 'pt-BR')
    )
    .slice(0, 12);

  // 4. Acidentes (CAT) KPIs & Charts (Monthly evolution, by Branch, by Sector)
  let acComAfastamento = 0;
  let acDiasTotal = 0;
  const acMonthMap = new Map<string, { sortKey: string; label: string; total: number; comAfastamento: number }>();
  const acFilialMap = new Map<string, AcidenteChartPoint>();
  const acSetorMap = new Map<string, AcidenteChartPoint>();

  for (const reg of scoped.acidentes.registros) {
    const { afastado, dias } = isAcidenteComAfastamento(reg);
    if (afastado) acComAfastamento++;
    acDiasTotal += dias;

    const dt = getAcidenteDate(reg);
    if (dt) {
      const y = dt.getFullYear();
      const m = dt.getMonth() + 1;
      const sortKey = `${y}-${String(m).padStart(2, '0')}`;
      const label = `${String(m).padStart(2, '0')}/${String(y).slice(-2)}`;
      const entry = acMonthMap.get(sortKey) || { sortKey, label, total: 0, comAfastamento: 0 };
      entry.total++;
      if (afastado) entry.comAfastamento++;
      acMonthMap.set(sortKey, entry);
    }

    const fRaw = getAcidenteFilial(reg);
    const fKey = normalizeFilialKey(fRaw) || 'sem-filial';
    const fLabel = formatBranchLabel(fRaw);
    const fEntry = acFilialMap.get(fKey) || { label: fLabel, total: 0, comAfastamento: 0 };
    fEntry.total++;
    if (afastado) fEntry.comAfastamento++;
    acFilialMap.set(fKey, fEntry);

    const sRaw = getAcidenteSetor(reg) || 'Não informado';
    const sKey = sRaw.toLowerCase();
    const sEntry = acSetorMap.get(sKey) || { label: sRaw, total: 0, comAfastamento: 0 };
    sEntry.total++;
    if (afastado) sEntry.comAfastamento++;
    acSetorMap.set(sKey, sEntry);
  }

  const acidentesPorMes: AcidenteChartPoint[] = Array.from(acMonthMap.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map(({ label, total, comAfastamento }) => ({ label, total, comAfastamento }));

  const acidentesPorFilial: AcidenteChartPoint[] = Array.from(acFilialMap.values())
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'pt-BR'))
    .slice(0, 12);

  const acidentesPorSetor: AcidenteChartPoint[] = Array.from(acSetorMap.values())
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'pt-BR'))
    .slice(0, 10);

  // 5. Pontos de Atenção (Critical decision items)
  const pontosAtencao: AttentionPointItem[] = [];

  // 5a. Treinamentos vencidos (and A Vencer if any)
  const urgentTrainings = scoped.treinamentos
    .filter((t) => t.status === 'Vencido' || t.status === 'A Vencer')
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'Vencido' ? -1 : 1;
      const da = typeof a.diasRestantes === 'number' ? a.diasRestantes : 9999;
      const db = typeof b.diasRestantes === 'number' ? b.diasRestantes : 9999;
      return da - db;
    });

  for (const t of urgentTrainings) {
    pontosAtencao.push({
      id: `tr-${t.sheetRowNumber}`,
      category: 'treinamentos',
      categoryLabel: 'Treinamento NR',
      severity: t.status === 'Vencido' ? 'critico' : 'alerta',
      filial: formatBranchLabel(t.filial),
      title: `${t.colaborador || 'Colaborador'} — ${t.norma || t.treinamento}`,
      detail: `${t.treinamento || 'Treinamento obrigatório'} · Vencimento ${t.dataVencimento || '—'}`,
      metric:
        t.status === 'Vencido'
          ? `Vencido${typeof t.diasRestantes === 'number' ? ` (${t.diasRestantes}d)` : ''}`
          : `A Vencer${typeof t.diasRestantes === 'number' ? ` (${t.diasRestantes}d)` : ''}`,
    });
  }

  // 5b. Manutenções Crítica / Alta pendentes
  const criticalMaintenance = openTickets
    .filter((m) => {
      const p = normalizePrioridade(m.Prioridade);
      return p === 'Crítica' || p === 'Alta';
    })
    .sort((a, b) => {
      const ra = normalizePrioridade(a.Prioridade) === 'Crítica' ? 0 : 1;
      const rb = normalizePrioridade(b.Prioridade) === 'Crítica' ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return (b['Tempo (Dias)'] || 0) - (a['Tempo (Dias)'] || 0);
    });

  for (const m of criticalMaintenance) {
    const prio = normalizePrioridade(m.Prioridade);
    pontosAtencao.push({
      id: `man-${m._row}-${m['ID Chamado']}`,
      category: 'manutencao',
      categoryLabel: 'Manutenção',
      severity: prio === 'Crítica' ? 'critico' : 'alerta',
      filial: formatBranchLabel(m.Filial),
      title: `${m['ID Chamado'] || 'Chamado'} — ${m.Problema || 'Ocorrência de segurança'}`,
      detail: `${normalizeManutencaoStatus(m.Status)} · Solicitante: ${m.Solicitante || 'Não informado'}`,
      metric: `Prioridade ${prio} · ${m['Tempo (Dias)'] || 0}d`,
    });
  }

  // 5c. Brigadistas Vencidos e A Vencer (30d)
  const criticalBrigadistas = scoped.brigadistas
    .filter((b) => {
      const st = normalizeBrigadistaStatus(b.statusValidade);
      return st === 'Vencido' || st === 'A Vencer (30d)';
    })
    .sort((a, b) => {
      const sa = normalizeBrigadistaStatus(a.statusValidade) === 'Vencido' ? 0 : 1;
      const sb = normalizeBrigadistaStatus(b.statusValidade) === 'Vencido' ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return a.filial.localeCompare(b.filial, 'pt-BR') || a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR');
    });

  for (const b of criticalBrigadistas) {
    const st = normalizeBrigadistaStatus(b.statusValidade);
    pontosAtencao.push({
      id: `brig-${b.rowNumber}-${b.nomeCompleto}`,
      category: 'brigadistas',
      categoryLabel: 'Brigadista',
      severity: st === 'Vencido' ? 'critico' : 'alerta',
      filial: formatBranchLabel(b.filial),
      title: b.nomeCompleto || 'Brigadista',
      detail: `${b.funcao || b.setor || 'Brigada de Incêndio'} · Validade ${b.validade || '—'}`,
      metric: st,
    });
  }

  // Sort overall: critico before alerta
  pontosAtencao.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critico' ? -1 : 1;
    return 0;
  });

  return {
    kpis: {
      treinamentosTotal: trTotal,
      treinamentosEmDia: trEmDia,
      treinamentosAVencer: trAVencer,
      treinamentosVencidos: trVencidos,
      treinamentosCompliancePct: trCompliancePct,
      brigadistasTotal: brigStats.total,
      brigadistasValidos: brigStats.validos,
      brigadistasAVencer: brigStats.aVencer,
      brigadistasVencidos: brigStats.vencidos,
      brigadistasValidPct: brigValidPct,
      manutencaoAbertos: openTickets.length,
      manutencaoPendentes: manPendentes,
      manutencaoEmAndamento: manEmAndamento,
      manutencaoResolvidos: manResolvidos,
      manutencaoCriticosAlta: manCriticosAlta,
      manutencaoTempoMedioDias: manTempoMedioDias,
      acidentesTotal: scoped.acidentes.registros.length,
      acidentesComAfastamento: acComAfastamento,
      acidentesSemAfastamento: Math.max(0, scoped.acidentes.registros.length - acComAfastamento),
      acidentesDiasAfastados: acDiasTotal,
    },
    treinamentosPorStatus,
    brigadistasPorFilial,
    manutencaoPorFilial,
    manutencaoShowingOnlyOpen: openTickets.length > 0,
    acidentesPorMes,
    acidentesPorFilial,
    acidentesPorSetor,
    pontosAtencao,
    pontosAtencaoCounts: {
      total: pontosAtencao.length,
      manutencao: criticalMaintenance.length,
      brigadistas: criticalBrigadistas.length,
      treinamentos: urgentTrainings.length,
    },
  };
}
