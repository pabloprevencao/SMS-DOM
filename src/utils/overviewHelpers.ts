import type { ExecutiveSummary, ModuleKey, SstDataset } from '../types/sst';
import {
  computeCipaKpis,
  parseCipaCronograma,
  parseCipaMeetings,
} from './cipaHelpers';
import { normalizeEpiRows, computeEpiStats } from './epiHelpers';
import { computeBrigadistasStats } from './brigadistasHelpers';
import { computeExtintoresStats, computeHidrantesStats } from './nr23Helpers';

export type SmsPillar = 'seguranca' | 'saude' | 'meio_ambiente';
export type SmsPillarFilter = 'todos' | SmsPillar;

export interface SmsPortalPillarCard {
  key: SmsPillar;
  title: string;
  description: string;
  status: 'ativo' | 'em_construcao';
  statusLabel: string;
  summaryLine: string;
  metrics?: {
    activeModules: number;
    criticalPendings: number;
    complianceRate: number | null;
  };
  actionLabel: string;
}

export interface OverviewMenuCardItem {
  key: ModuleKey;
  title: string;
  subtitle: string;
  primaryMetric: string;
  secondaryMetric: string;
  accentTone: 'orange' | 'sky' | 'emerald' | 'rose' | 'amber' | 'red';
  pillar: SmsPillar;
  pillarLabel: 'Segurança' | 'Saúde' | 'Meio Ambiente';
  underConstruction?: boolean;
  actionLabel: string;
  quickCreateLabel?: string;
  secondaryActionLabel?: string;
}

export interface OverviewCipaHighlight {
  id: string;
  unidade: string;
  title: string;
  date: string;
  detail: string;
  tone: 'danger' | 'warn' | 'info';
}

export function buildSmsPillarPortalCards(
  summary: ExecutiveSummary
): SmsPortalPillarCard[] {
  const complianceRate =
    summary.treinamentosTotal > 0
      ? Math.round((summary.treinamentosEmDia / summary.treinamentosTotal) * 100)
      : null;

  const criticalPendings =
    summary.chamadosAltaPrioridade +
    summary.treinamentosVencidos +
    summary.brigadistasVencidos +
    summary.extintoresVencidos;

  const complianceText = complianceRate !== null ? `${complianceRate}%` : '—';

  return [
    {
      key: 'seguranca',
      title: 'Segurança do Trabalho',
      description:
        'Gestão integrada de NR-5 (CIPA), NR-23 (Incêndio), EPIs por função, treinamentos NR, manutenção preventiva e controle de CATs.',
      status: 'ativo',
      statusLabel: 'Ativo',
      summaryLine: `6 módulos ativos · ${criticalPendings} pendências críticas · ${complianceText} conformidade NR`,
      metrics: {
        activeModules: 6,
        criticalPendings,
        complianceRate,
      },
      actionLabel: 'Acessar Segurança',
    },
    {
      key: 'saude',
      title: 'Saúde Ocupacional',
      description:
        'Atestados médicos, PCMSO / ASO e indicadores de saúde',
      status: 'em_construcao',
      statusLabel: 'Em construção',
      summaryLine: 'Integração futura às planilhas do SMS DOM',
      actionLabel: 'Acessar Saúde',
    },
    {
      key: 'meio_ambiente',
      title: 'Meio Ambiente',
      description:
        'Gestão de resíduos, consumo de água/energia e licenças',
      status: 'em_construcao',
      statusLabel: 'Em construção',
      summaryLine: 'Integração futura às planilhas do SMS DOM',
      actionLabel: 'Acessar Meio Ambiente',
    },
  ];
}

export function buildOverviewMenuCards(
  dataset: SstDataset,
  summary: ExecutiveSummary
): OverviewMenuCardItem[] {
  const complianceRate =
    summary.treinamentosTotal > 0
      ? Math.round((summary.treinamentosEmDia / summary.treinamentosTotal) * 100)
      : 0;

  const cipaMeetings = parseCipaMeetings(dataset.cipa.alertas);
  const cipaProcess = parseCipaCronograma(dataset.cipa.cronograma, cipaMeetings);
  const cipaKpis = computeCipaKpis(cipaProcess, cipaMeetings);

  const normalizedEpis = normalizeEpiRows(dataset.epi);
  const epiStats = computeEpiStats(normalizedEpis);
  const brigadistasStats = computeBrigadistasStats(dataset.brigadistas);
  const extintoresStats = computeExtintoresStats(dataset.extintores);
  const hidrantesStats = computeHidrantesStats(dataset.hidrantes || []);

  return [
    {
      key: 'acidentes',
      title: 'Acidentes (CAT)',
      subtitle: 'Controle de ocorrências, afastamentos e indicadores de segurança',
      primaryMetric: `${summary.acidentesTotal} registros`,
      secondaryMetric: `${summary.acidentesComAfastamento} c/ afastamento · ${summary.diasAfastadosTotal} dias`,
      accentTone: 'rose',
      pillar: 'seguranca',
      pillarLabel: 'Segurança',
      actionLabel: 'Abrir Acidentes',
      quickCreateLabel: 'Registrar CAT',
    },
    {
      key: 'cipa',
      title: 'CIPA (NR-5)',
      subtitle: 'Kanban do processo eleitoral, reuniões mensais e calendário anual',
      primaryMetric: `${cipaKpis.unidadesTotal} unidades`,
      secondaryMetric: `${cipaKpis.alertasUrgentes} alertas NR-5 · ${cipaKpis.reunioesProximas} reuniões próximas`,
      accentTone: 'emerald',
      pillar: 'seguranca',
      pillarLabel: 'Segurança',
      actionLabel: 'Abrir Kanban CIPA',
      secondaryActionLabel: 'Estabilidade',
    },
    {
      key: 'epi',
      title: 'EPI por Função',
      subtitle: 'Consulta rápida por setor e cargo com catálogo completo de EPIs',
      primaryMetric: `${epiStats.uniqueEpis.length} EPIs`,
      secondaryMetric: `${epiStats.setores.length} setores · ${epiStats.cargos.length} cargos`,
      accentTone: 'amber',
      pillar: 'seguranca',
      pillarLabel: 'Segurança',
      actionLabel: 'Consultar EPIs',
      quickCreateLabel: 'Cadastrar EPI',
    },
    {
      key: 'manutencao',
      title: 'Manutenção',
      subtitle: 'Chamados corretivos, prioridades e acompanhamento por filial',
      primaryMetric: `${summary.chamadosAbertos} abertos`,
      secondaryMetric:
        summary.chamadosAltaPrioridade > 0
          ? `${summary.chamadosAltaPrioridade} críticos/alta · SLA ${summary.tempoMedioResolucaoDias}d`
          : `${summary.chamadosResolvidos} concluídos · SLA ${summary.tempoMedioResolucaoDias}d`,
      accentTone: 'orange',
      pillar: 'seguranca',
      pillarLabel: 'Segurança',
      actionLabel: 'Abrir Manutenção',
      quickCreateLabel: 'Novo Chamado',
    },
    {
      key: 'nr23',
      title: 'NR-23 / Incêndio',
      subtitle: 'Extintores, Hidrantes e Brigadistas',
      primaryMetric: `${extintoresStats.total} ext. · ${hidrantesStats.total} hid. · ${brigadistasStats.total} brig.`,
      secondaryMetric: `${extintoresStats.validos + hidrantesStats.validos + brigadistasStats.validos} válidos · ${extintoresStats.aVencer + hidrantesStats.aVencer + brigadistasStats.aVencer} a vencer · ${extintoresStats.vencidos + hidrantesStats.vencidos + brigadistasStats.vencidos} vencidos`,
      accentTone: 'red',
      pillar: 'seguranca',
      pillarLabel: 'Segurança',
      actionLabel: 'Abrir NR-23',
      quickCreateLabel: 'Novo Extintor',
    },
    {
      key: 'treinamentos',
      title: 'Treinamentos NR',
      subtitle: 'Matriz obrigatória, faltantes por colaborador e Kanban SST',
      primaryMetric: summary.treinamentosTotal > 0 ? `${complianceRate}% em dia` : '0 registros',
      secondaryMetric: `${summary.treinamentosVencidos} vencidos · ${summary.treinamentosPendentesAssinatura} s/ assinatura`,
      accentTone: 'sky',
      pillar: 'seguranca',
      pillarLabel: 'Segurança',
      actionLabel: 'Abrir Treinamentos',
      quickCreateLabel: 'Cadastrar',
    },
  ];
}

export function filterOverviewMenuCardsByPillar(
  cards: OverviewMenuCardItem[],
  pillarFilter: SmsPillarFilter
): OverviewMenuCardItem[] {
  if (pillarFilter === 'todos') return cards;
  return cards.filter((card) => card.pillar === pillarFilter);
}

export function buildOverviewCipaHighlights(
  dataset: SstDataset
): OverviewCipaHighlight[] {
  const meetings = parseCipaMeetings(dataset.cipa.alertas);
  const processes = parseCipaCronograma(dataset.cipa.cronograma, meetings);

  const highlights: OverviewCipaHighlight[] = [];

  // Prioritize urgent NR-5 electoral process alerts first
  processes
    .filter((p) => p.isUrgent || (p.etapaStep >= 2 && p.etapaStep <= 6))
    .slice(0, 3)
    .forEach((p) => {
      highlights.push({
        id: `proc-${p.id}`,
        unidade: p.unidade,
        title: `${p.alertaPrazo} · ${p.etapaAtual}`,
        date: p.proximoMarco || p.terminoMandato || '—',
        detail: p.checklistAcao || 'Acompanhar cronograma NR-5.',
        tone: p.isUrgent ? 'danger' : 'warn',
      });
    });

  // Add upcoming / overdue meetings up to 5 total items
  const remaining = Math.max(0, 5 - highlights.length);
  meetings
    .filter((m) => m.laneId === 'atrasadas' || m.laneId === 'proximas')
    .sort((a, b) => (a.diasRestantes ?? 9999) - (b.diasRestantes ?? 9999))
    .slice(0, remaining)
    .forEach((m) => {
      highlights.push({
        id: `meet-${m.id}`,
        unidade: m.unidade,
        title: `${m.reuniao} Reunião CIPA · ${m.statusAlerta}`,
        date: m.data || '—',
        detail: m.horario ? `Agendada para ${m.horario}` : 'Reunião ordinária CIPA',
        tone: m.laneId === 'atrasadas' ? 'danger' : 'warn',
      });
    });

  return highlights;
}
