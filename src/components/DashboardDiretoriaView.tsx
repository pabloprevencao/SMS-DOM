import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type { SstDataset } from '../types/sst';
import {
  buildDiretoriaData,
  extractUnifiedFiliais,
  type AttentionCategory,
} from '../utils/diretoriaHelpers';

interface DashboardDiretoriaViewProps {
  dataset: SstDataset;
  lastSyncAt: string | null;
  isStandaloneMode: boolean;
  onEnterStandaloneMode?: () => void;
}

type AcidenteChartMode = 'mensal' | 'filial' | 'setor';
type AttentionFilter = 'todos' | AttentionCategory;

const TOOLTIP_STYLE = {
  backgroundColor: '#0F172A',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#F1F5F9',
  fontSize: '12px',
  boxShadow: '0 10px 25px rgba(0,0,0,0.45)',
};

const TOOLTIP_ITEM_STYLE = {
  color: '#E2E8F0',
  paddingTop: '2px',
  paddingBottom: '2px',
};

const TOOLTIP_LABEL_STYLE = {
  color: '#FFFFFF',
  fontWeight: 600,
  marginBottom: '4px',
};

function truncateAxisLabel(label: string, maxLen = 14): string {
  const s = String(label || '');
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

export function DashboardDiretoriaView({
  dataset,
  lastSyncAt,
  isStandaloneMode,
  onEnterStandaloneMode,
}: DashboardDiretoriaViewProps) {
  const [selectedFilial, setSelectedFilial] = useState('Todas');
  const [acidenteMode, setAcidenteMode] = useState<AcidenteChartMode | null>(null);
  const [attentionFilter, setAttentionFilter] = useState<AttentionFilter>('todos');
  const [showAllAttention, setShowAllAttention] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const filiais = useMemo(() => extractUnifiedFiliais(dataset), [dataset]);
  const data = useMemo(
    () => buildDiretoriaData(dataset, selectedFilial),
    [dataset, selectedFilial]
  );

  const selectedFilialLabel = useMemo(() => {
    if (selectedFilial === 'Todas') return 'Todas as Filiais';
    return filiais.find((f) => f.key === selectedFilial)?.label || selectedFilial;
  }, [filiais, selectedFilial]);

  // Default to monthly evolution if at least 2 months exist, otherwise by branch
  const effectiveAcidenteMode: AcidenteChartMode =
    acidenteMode ?? (data.acidentesPorMes.length >= 2 ? 'mensal' : 'filial');

  const activeAcidenteSeries = useMemo(() => {
    if (effectiveAcidenteMode === 'mensal') return data.acidentesPorMes;
    if (effectiveAcidenteMode === 'setor') return data.acidentesPorSetor;
    return data.acidentesPorFilial;
  }, [
    effectiveAcidenteMode,
    data.acidentesPorMes,
    data.acidentesPorSetor,
    data.acidentesPorFilial,
  ]);

  const filteredAttention = useMemo(() => {
    if (attentionFilter === 'todos') return data.pontosAtencao;
    return data.pontosAtencao.filter((item) => item.category === attentionFilter);
  }, [data.pontosAtencao, attentionFilter]);

  const visibleAttention = showAllAttention
    ? filteredAttention
    : filteredAttention.slice(0, 18);

  const handleCopyShareLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?modo=diretoria`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2600);
    } catch {
      // Fallback if clipboard API unavailable inside restricted iframe
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2600);
    }
  };

  const formattedSync = lastSyncAt
    ? new Date(lastSyncAt).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Sincronizando...';

  const nonZeroTrainingSlices = data.treinamentosPorStatus.filter((s) => s.value > 0);

  return (
    <div className="space-y-6 diretoria-root">
      {/* Print-Only Formal Header Summary */}
      <div className="hidden print:flex items-center justify-between border-b border-slate-300 pb-3 mb-4">
        <div>
          <p className="text-lg font-bold text-slate-900">
            DOM Atacadista — Painel Executivo de SST
          </p>
          <p className="text-xs text-slate-600">
            Escopo: {selectedFilialLabel} · Atualizado em {formattedSync}
          </p>
        </div>
        <p className="text-xs text-slate-500 font-mono">Relatório Somente Leitura</p>
      </div>

      {/* Global Filter Bar */}
      <section
        aria-label="Filtro global por filial"
        className="no-print bg-[#111827] border border-slate-800 rounded-xl px-4 py-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <Building2 className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
            <label htmlFor="diretoria-filial-select" className="whitespace-nowrap">
              Filtrar por Filial
            </label>
          </div>

          <select
            id="diretoria-filial-select"
            value={selectedFilial}
            onChange={(e) => {
              setSelectedFilial(e.target.value);
              setShowAllAttention(false);
            }}
            aria-label="Selecionar filial para todos os indicadores"
            className="px-3 py-2 text-xs sm:text-sm text-white bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 min-w-[220px]"
          >
            <option value="Todas">Todas as Filiais ({filiais.length} unidades)</option>
            {filiais.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>

          {selectedFilial !== 'Todas' && (
            <button
              type="button"
              onClick={() => setSelectedFilial('Todas')}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-[#0F172A] border border-slate-700 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer"
            >
              Limpar filtro
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isStandaloneMode && (
            <>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0F172A] border border-slate-700 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    Link ?modo=diretoria copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-teal-400" aria-hidden="true" />
                    Copiar link Diretoria
                  </>
                )}
              </button>

              {onEnterStandaloneMode && (
                <button
                  type="button"
                  onClick={onEnterStandaloneMode}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0F172A] border border-slate-700 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
                  Modo Apresentação
                </button>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Exportar / Imprimir PDF
              </button>
            </>
          )}

          {isStandaloneMode && (
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              Visão ativa: <strong className="text-slate-200">{selectedFilialLabel}</strong>
            </span>
          )}
        </div>
      </section>

      {/* 4 Executive KPI Cards */}
      <section aria-label="Indicadores executivos principais">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 diretoria-kpi-grid">
          {/* KPI 1: Conformidade Treinamentos NR */}
          <article className="print-card print-avoid-break bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            <p className="text-xs font-medium text-slate-400">Conformidade Treinamentos NR</p>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span className="text-3xl font-semibold tracking-tight text-teal-300 font-mono tabular-nums">
                {data.kpis.treinamentosTotal > 0 ? `${data.kpis.treinamentosCompliancePct}%` : '—'}
              </span>
              <span className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
                {data.kpis.treinamentosEmDia}/{data.kpis.treinamentosTotal} em dia
              </span>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
              <span className={data.kpis.treinamentosVencidos > 0 ? 'text-rose-400 font-medium' : ''}>
                {data.kpis.treinamentosVencidos} vencidos
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className={data.kpis.treinamentosAVencer > 0 ? 'text-amber-400 font-medium' : ''}>
                {data.kpis.treinamentosAVencer} a vencer
              </span>
            </div>
          </article>

          {/* KPI 2: Brigadistas Válidos */}
          <article className="print-card print-avoid-break bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            <p className="text-xs font-medium text-slate-400">Brigadistas Válidos</p>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span className="text-3xl font-semibold tracking-tight text-emerald-300 font-mono tabular-nums">
                {data.kpis.brigadistasValidos}
              </span>
              <span className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
                de {data.kpis.brigadistasTotal} ({data.kpis.brigadistasValidPct}%)
              </span>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
              <span className={data.kpis.brigadistasAVencer > 0 ? 'text-amber-400 font-medium' : ''}>
                {data.kpis.brigadistasAVencer} a vencer (30d)
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className={data.kpis.brigadistasVencidos > 0 ? 'text-rose-400 font-medium' : ''}>
                {data.kpis.brigadistasVencidos} vencidos
              </span>
            </div>
          </article>

          {/* KPI 3: Manutenções em Aberto */}
          <article className="print-card print-avoid-break bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            <p className="text-xs font-medium text-slate-400">Manutenções em Aberto</p>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span className="text-3xl font-semibold tracking-tight text-orange-300 font-mono tabular-nums">
                {data.kpis.manutencaoAbertos}
              </span>
              <span className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
                {data.kpis.manutencaoPendentes} pend. · {data.kpis.manutencaoEmAndamento} and.
              </span>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
              <span className={data.kpis.manutencaoCriticosAlta > 0 ? 'text-rose-400 font-medium' : ''}>
                {data.kpis.manutencaoCriticosAlta} crítica/alta
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>Média {data.kpis.manutencaoTempoMedioDias}d</span>
            </div>
          </article>

          {/* KPI 4: Acidentes / CATs */}
          <article className="print-card print-avoid-break bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            <p className="text-xs font-medium text-slate-400">Acidentes / CATs</p>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span className="text-3xl font-semibold tracking-tight text-rose-300 font-mono tabular-nums">
                {data.kpis.acidentesTotal}
              </span>
              <span className="text-xs text-slate-400 whitespace-nowrap">
                registrados no período
              </span>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 font-mono tabular-nums">
              <span
                className={data.kpis.acidentesComAfastamento > 0 ? 'text-amber-400 font-medium whitespace-nowrap' : 'whitespace-nowrap'}
              >
                {data.kpis.acidentesComAfastamento} c/ afast.
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="whitespace-nowrap">{data.kpis.acidentesDiasAfastados}d perdidos</span>
            </div>
          </article>
        </div>
      </section>

      {/* 4 Interactive Recharts Visualizations */}
      <section aria-label="Gráficos executivos de SST" className="grid grid-cols-1 xl:grid-cols-2 gap-6 diretoria-charts-grid">
        {/* Chart 1: Treinamentos por Status (Donut) */}
        <article className="print-card print-avoid-break bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Treinamentos NR por Status</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Distribuição de validade ({data.kpis.treinamentosTotal} registros em {selectedFilialLabel})
              </p>
            </div>
          </div>

          {data.kpis.treinamentosTotal === 0 ? (
            <div className="h-[270px] flex items-center justify-center text-sm text-slate-400">
              Sem registros de treinamentos para esta filial.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-7 relative h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroTrainingSlices}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={64}
                      outerRadius={98}
                      paddingAngle={nonZeroTrainingSlices.length > 1 ? 3 : 0}
                      stroke="#111827"
                      strokeWidth={2}
                      isAnimationActive={false}
                    >
                      {nonZeroTrainingSlices.map((slice) => (
                        <Cell key={slice.name} fill={slice.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      itemStyle={TOOLTIP_ITEM_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      formatter={(value: unknown, name: unknown) => {
                        const num = Number(value) || 0;
                        const pct =
                          data.kpis.treinamentosTotal > 0
                            ? Math.round((num / data.kpis.treinamentosTotal) * 100)
                            : 0;
                        return [`${num} (${pct}%)`, String(name)];
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-semibold text-white font-mono tabular-nums">
                    {data.kpis.treinamentosCompliancePct}%
                  </span>
                  <span className="text-xs text-slate-400">Em Dia</span>
                </div>
              </div>

              <div className="sm:col-span-5 space-y-3">
                {data.treinamentosPorStatus.map((slice) => {
                  const pct =
                    data.kpis.treinamentosTotal > 0
                      ? Math.round((slice.value / data.kpis.treinamentosTotal) * 100)
                      : 0;
                  return (
                    <div
                      key={slice.name}
                      className="flex items-center justify-between gap-3 py-2 border-b border-slate-800/80 last:border-b-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: slice.color }}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-slate-200 truncate">
                          {slice.name}
                        </span>
                      </div>
                      <div className="text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-sm font-semibold text-white">{slice.value}</span>
                        <span className="text-xs text-slate-400 ml-1.5">({pct}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </article>

        {/* Chart 2: Brigadistas por Filial e Status (Stacked Bar) */}
        <article className="print-card print-avoid-break bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Brigadistas por Filial e Status
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Efetivo válido, a vencer (30d) e vencido por unidade
              </p>
            </div>
          </div>

          {data.brigadistasPorFilial.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
              Nenhum brigadista encontrado para esta filial.
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.brigadistasPorFilial}
                  margin={{ top: 8, right: 12, left: -14, bottom: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis
                    dataKey="filial"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    tickFormatter={(v) => truncateAxisLabel(String(v), 12)}
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                    height={52}
                    stroke="#334155"
                  />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="#334155" allowDecimals={false} />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={TOOLTIP_ITEM_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '4px' }} />
                  <Bar dataKey="validos" name="Válidos" stackId="brig" fill="#10b981" maxBarSize={44} isAnimationActive={false} />
                  <Bar dataKey="aVencer" name="A Vencer (30d)" stackId="brig" fill="#f59e0b" maxBarSize={44} isAnimationActive={false} />
                  <Bar dataKey="vencidos" name="Vencidos" stackId="brig" fill="#f43f5e" radius={[3, 3, 0, 0]} maxBarSize={44} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        {/* Chart 3: Chamados de Manutenção por Filial / Prioridade */}
        <article className="print-card print-avoid-break bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Manutenção por Filial e Prioridade
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {data.manutencaoShowingOnlyOpen
                  ? 'Chamados em aberto agrupados por unidade e criticidade'
                  : 'Histórico total de chamados por unidade e criticidade'}
              </p>
            </div>
          </div>

          {data.manutencaoPorFilial.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
              Nenhum chamado de manutenção encontrado para esta filial.
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.manutencaoPorFilial}
                  margin={{ top: 8, right: 12, left: -14, bottom: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis
                    dataKey="filial"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    tickFormatter={(v) => truncateAxisLabel(String(v), 12)}
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                    height={52}
                    stroke="#334155"
                  />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="#334155" allowDecimals={false} />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={TOOLTIP_ITEM_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '4px' }} />
                  <Bar dataKey="critica" name="Crítica" stackId="man" fill="#f43f5e" maxBarSize={44} isAnimationActive={false} />
                  <Bar dataKey="alta" name="Alta" stackId="man" fill="#f97316" maxBarSize={44} isAnimationActive={false} />
                  <Bar dataKey="media" name="Média" stackId="man" fill="#f59e0b" maxBarSize={44} isAnimationActive={false} />
                  <Bar dataKey="baixa" name="Baixa" stackId="man" fill="#64748b" radius={[3, 3, 0, 0]} maxBarSize={44} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        {/* Chart 4: Acidentes (CAT) — Evolução Mensal / Por Filial / Por Setor */}
        <article className="print-card print-avoid-break bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Acidentes de Trabalho (CAT)</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {effectiveAcidenteMode === 'mensal'
                  ? 'Evolução mensal de ocorrências e afastamentos'
                  : effectiveAcidenteMode === 'setor'
                    ? 'Distribuição de ocorrências por setor'
                    : 'Distribuição de ocorrências por filial'}
              </p>
            </div>

            <div className="no-print inline-flex items-center p-0.5 bg-[#0F172A] border border-slate-800 rounded-lg self-start shrink-0">
              {(
                [
                  { id: 'mensal', label: 'Mensal' },
                  { id: 'filial', label: 'Filial' },
                  { id: 'setor', label: 'Setor' },
                ] as const
              ).map((tab) => {
                const active = effectiveAcidenteMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAcidenteMode(tab.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-teal-500/20 text-teal-200 border border-teal-500/35'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {activeAcidenteSeries.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
              Nenhum registro de CAT encontrado para esta seleção.
            </div>
          ) : effectiveAcidenteMode === 'mensal' ? (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={activeAcidenteSeries}
                  margin={{ top: 8, right: 12, left: -14, bottom: 8 }}
                >
                  <defs>
                    <linearGradient id="catTotalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="catAfastGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="#334155" />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="#334155" allowDecimals={false} />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={TOOLTIP_ITEM_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '4px' }} />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total CATs"
                    stroke="#38bdf8"
                    strokeWidth={2}
                    fill="url(#catTotalGrad)"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="comAfastamento"
                    name="Com Afastamento"
                    stroke="#f43f5e"
                    strokeWidth={2}
                    fill="url(#catAfastGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeAcidenteSeries}
                  margin={{ top: 8, right: 12, left: -14, bottom: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    tickFormatter={(v) => truncateAxisLabel(String(v), 12)}
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                    height={52}
                    stroke="#334155"
                  />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="#334155" allowDecimals={false} />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={TOOLTIP_ITEM_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '4px' }} />
                  <Bar dataKey="total" name="Total CATs" fill="#38bdf8" radius={[3, 3, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                  <Bar
                    dataKey="comAfastamento"
                    name="Com Afastamento"
                    fill="#f43f5e"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </section>

      {/* Quadro de Pontos de Atenção (Resumo para Tomada de Decisão) */}
      <section
        aria-label="Quadro de Pontos de Atenção"
        className="print-card bg-[#111827] border border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="w-5 h-5 text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-white">
                Pontos de Atenção para Tomada de Decisão
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Treinamentos vencidos/a vencer, brigadistas com renovação pendente e chamados de manutenção Crítica/Alta
              </p>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'todos', label: `Todos (${data.pontosAtencaoCounts.total})` },
                { id: 'manutencao', label: `Manutenção (${data.pontosAtencaoCounts.manutencao})` },
                { id: 'brigadistas', label: `Brigadistas (${data.pontosAtencaoCounts.brigadistas})` },
                { id: 'treinamentos', label: `Treinamentos (${data.pontosAtencaoCounts.treinamentos})` },
              ] as const
            ).map((tab) => {
              const active = attentionFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setAttentionFilter(tab.id);
                    setShowAllAttention(false);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-teal-500/20 text-teal-200 border border-teal-500/35'
                      : 'bg-[#0F172A] text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredAttention.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-emerald-400" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-200">
              Nenhum ponto crítico pendente nesta visualização.
            </p>
            <p className="text-xs text-slate-400">
              Todos os indicadores críticos filtrados estão em conformidade para {selectedFilialLabel}.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0F172A] text-xs font-medium text-slate-400">
                    <th className="py-2.5 px-4 whitespace-nowrap">Nível</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Área</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Filial</th>
                    <th className="py-2.5 px-3">Item Crítico / Pendência</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs sm:text-[13px]">
                  {visibleAttention.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-800/40 transition-colors print-avoid-break"
                    >
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                            item.severity === 'critico'
                              ? 'bg-rose-500/15 text-rose-300 border border-rose-500/35'
                              : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                          }`}
                        >
                          {item.severity === 'critico' ? 'Crítico' : 'Atenção'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 font-medium whitespace-nowrap">
                        {item.categoryLabel}
                      </td>
                      <td className="py-2.5 px-3 text-slate-200 font-medium whitespace-nowrap">
                        {item.filial}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-white leading-snug">{item.title}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{item.detail}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            item.severity === 'critico' ? 'text-rose-300' : 'text-amber-300'
                          }`}
                        >
                          {item.metric}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredAttention.length > 18 && (
              <div className="no-print px-5 py-3 border-t border-slate-800 bg-[#0F172A]/60 flex items-center justify-between text-xs text-slate-400">
                <span className="font-mono tabular-nums">
                  Exibindo {visibleAttention.length} de {filteredAttention.length} pontos de atenção
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllAttention((prev) => !prev)}
                  className="font-semibold text-teal-400 hover:text-teal-300 cursor-pointer"
                >
                  {showAllAttention
                    ? 'Mostrar resumo (18 itens)'
                    : `Exibir todos os ${filteredAttention.length} itens`}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
