import { useMemo, useState } from 'react';
import { ArrowRight, Calculator, ExternalLink, Plus, ShieldCheck } from 'lucide-react';
import type { ExecutiveSummary, ModuleKey, SheetKey, SstDataset } from '../types/sst';
import {
  PLANILHAS_IDS,
  isManutencaoConcluida,
  normalizeManutencaoStatus,
} from '../utils/sstCalculations';
import {
  buildOverviewCipaHighlights,
  buildOverviewMenuCards,
  type OverviewMenuCardItem,
} from '../utils/overviewHelpers';
import { BRAND_LOGO_PATH, ModuleLogo } from './ModuleLogos';

interface OverviewViewProps {
  dataset: SstDataset;
  summary: ExecutiveSummary;
  onNavigate: (module: ModuleKey) => void;
  onQuickAction: (module: ModuleKey) => void;
  onOpenCipaEstabilidade?: () => void;
  onRecalcularTreinamentos: () => void;
}

const ACCENT_METRIC_CLASSES: Record<OverviewMenuCardItem['accentTone'], string> = {
  orange: 'text-orange-300',
  sky: 'text-sky-300',
  emerald: 'text-emerald-300',
  rose: 'text-rose-300',
  amber: 'text-yellow-300',
  red: 'text-red-300',
};

const ACCENT_HOVER_CLASSES: Record<OverviewMenuCardItem['accentTone'], string> = {
  orange:
    'hover:border-orange-400/55 hover:bg-[#131c30] hover:shadow-[0_0_0_1px_rgba(251,146,60,0.12)]',
  sky: 'hover:border-sky-400/55 hover:bg-[#131c30] hover:shadow-[0_0_0_1px_rgba(56,189,248,0.12)]',
  emerald:
    'hover:border-emerald-400/55 hover:bg-[#131c30] hover:shadow-[0_0_0_1px_rgba(52,211,153,0.12)]',
  rose: 'hover:border-rose-400/55 hover:bg-[#131c30] hover:shadow-[0_0_0_1px_rgba(251,113,133,0.12)]',
  amber:
    'hover:border-yellow-400/55 hover:bg-[#131c30] hover:shadow-[0_0_0_1px_rgba(250,204,21,0.12)]',
  red: 'hover:border-red-400/55 hover:bg-[#131c30] hover:shadow-[0_0_0_1px_rgba(248,113,113,0.12)]',
};

const QUICK_SHEETS: { key: SheetKey; label: string }[] = [
  { key: 'MANUTENCAO', label: 'Manutenção' },
  { key: 'TREINAMENTOS', label: 'Treinamentos' },
  { key: 'CIPA', label: 'CIPA' },
  { key: 'ACIDENTES', label: 'Acidentes' },
  { key: 'EPI', label: 'EPI' },
];

export function OverviewView({
  dataset,
  summary,
  onNavigate,
  onQuickAction,
  onOpenCipaEstabilidade,
  onRecalcularTreinamentos,
}: OverviewViewProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const menuCards = useMemo(
    () => buildOverviewMenuCards(dataset, summary),
    [dataset, summary]
  );

  const cipaHighlights = useMemo(
    () => buildOverviewCipaHighlights(dataset),
    [dataset]
  );

  const urgentTrainings = useMemo(
    () =>
      dataset.treinamentos
        .filter((t) => t.status === 'Vencido' || t.status === 'A Vencer')
        .sort((a, b) => {
          const da = typeof a.diasRestantes === 'number' ? a.diasRestantes : 9999;
          const db = typeof b.diasRestantes === 'number' ? b.diasRestantes : 9999;
          return da - db;
        })
        .slice(0, 6),
    [dataset.treinamentos]
  );

  const openTickets = useMemo(
    () =>
      dataset.manutencao
        .filter((m) => !isManutencaoConcluida(m.Status))
        .sort((a, b) => {
          const rank = (p: string) =>
            p === 'Crítica' || p === 'Critica' ? 0 : p === 'Alta' ? 1 : p === 'Média' ? 2 : 3;
          return rank(a.Prioridade) - rank(b.Prioridade);
        })
        .slice(0, 5),
    [dataset.manutencao]
  );

  const branchRows = useMemo(() => {
    const branchMap = new Map<
      string,
      { vencidos: number; aVencer: number; emDia: number; chamados: number }
    >();
    for (const t of dataset.treinamentos) {
      const key = t.filial || 'Sem Filial';
      const curr = branchMap.get(key) || { vencidos: 0, aVencer: 0, emDia: 0, chamados: 0 };
      if (t.status === 'Vencido') curr.vencidos++;
      else if (t.status === 'A Vencer') curr.aVencer++;
      else curr.emDia++;
      branchMap.set(key, curr);
    }
    for (const m of dataset.manutencao) {
      if (isManutencaoConcluida(m.Status)) continue;
      const key = m.Filial || 'Sem Filial';
      const curr = branchMap.get(key) || { vencidos: 0, aVencer: 0, emDia: 0, chamados: 0 };
      curr.chamados++;
      branchMap.set(key, curr);
    }
    return Array.from(branchMap.entries()).slice(0, 8);
  }, [dataset.treinamentos, dataset.manutencao]);

  const complianceRate =
    summary.treinamentosTotal > 0
      ? Math.round((summary.treinamentosEmDia / summary.treinamentosTotal) * 100)
      : 0;

  return (
    <div className="space-y-7">
      {/* Brand Portal Header with Attached DOM Atacadista Logo */}
      <section
        aria-label="Identidade e cabeçalho da central de SST"
        className="bg-[#111827] border border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 min-w-0">
          <div className="bg-white rounded-lg px-4 py-2.5 flex items-center justify-center shrink-0 self-start sm:self-auto shadow-xs">
            {!logoFailed ? (
              <img
                src={BRAND_LOGO_PATH}
                alt="DOM Atacadista"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-9 sm:h-10 w-auto object-contain select-none"
              />
            ) : (
              <span className="text-base font-bold tracking-tight text-slate-900">
                DOM ATACADISTA
              </span>
            )}
          </div>

          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white [text-wrap:balance]">
              Central de Prevenção e SST
            </h2>
            <p className="text-sm text-slate-400 mt-1 max-w-2xl">
              Acesse diretamente todos os módulos operacionais de Segurança do Trabalho e acompanhe os indicadores sincronizados das 8 bases conectadas.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-800 lg:pl-6 shrink-0">
          <div>
            <p className="text-xs text-slate-400">Conformidade NR</p>
            <p className="text-2xl font-semibold text-teal-300 font-mono tabular-nums mt-0.5">
              {summary.treinamentosTotal > 0 ? `${complianceRate}%` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Pendências Críticas</p>
            <p
              className={`text-2xl font-semibold font-mono tabular-nums mt-0.5 ${
                summary.chamadosAltaPrioridade +
                  summary.treinamentosVencidos +
                  summary.brigadistasVencidos +
                  summary.extintoresVencidos >
                0
                  ? 'text-rose-400'
                  : 'text-emerald-400'
              }`}
            >
              {summary.chamadosAltaPrioridade +
                summary.treinamentosVencidos +
                summary.brigadistasVencidos +
                summary.extintoresVencidos}
            </p>
          </div>
        </div>
      </section>

      {/* Main Screen Interactive Menu with Custom Logo for Each Module */}
      <section aria-label="Menu principal na tela inicial" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Menu Principal de Módulos</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Escolha uma área para abrir o painel completo ou iniciar um novo registro
            </p>
          </div>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            6 módulos SST · 8 bases conectadas
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {menuCards.map((card) => (
            <article
              key={card.key}
              className={`h-full bg-[#111827] border border-slate-800 ${ACCENT_HOVER_CLASSES[card.accentTone]} rounded-xl p-5 flex flex-col justify-between transition-all duration-200`}
            >
              <div className="flex-1 flex flex-col">
                <div className="flex items-center gap-3.5 min-w-0">
                  <ModuleLogo module={card.key} size="lg" />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-white truncate">
                      {card.title}
                    </h3>
                    <p
                      title={card.primaryMetric}
                      className={`${
                        card.key === 'nr23' ? 'text-xs' : 'text-sm'
                      } font-semibold font-mono tabular-nums mt-0.5 whitespace-nowrap truncate ${
                        ACCENT_METRIC_CLASSES[card.accentTone]
                      }`}
                    >
                      {card.primaryMetric}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-400 leading-relaxed min-h-[2.25rem]">
                  {card.subtitle}
                </p>

                <p
                  title={card.secondaryMetric}
                  className="mt-auto pt-3 text-xs text-slate-300 font-mono tabular-nums whitespace-nowrap truncate"
                >
                  {card.secondaryMetric}
                </p>
              </div>

              <div className="pt-3.5 mt-3.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate(card.key)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-400 hover:text-teal-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {card.actionLabel}
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>

                {card.quickCreateLabel ? (
                  <button
                    type="button"
                    onClick={() => onQuickAction(card.key)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white bg-[#0F172A] hover:bg-slate-800 border border-slate-700/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-teal-400 shrink-0" aria-hidden="true" />
                    {card.quickCreateLabel}
                  </button>
                ) : card.secondaryActionLabel ? (
                  <button
                    type="button"
                    onClick={() =>
                      card.key === 'cipa' && onOpenCipaEstabilidade
                        ? onOpenCipaEstabilidade()
                        : onNavigate(card.key)
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white bg-[#0F172A] hover:bg-slate-800 border border-slate-700/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-400 shrink-0" aria-hidden="true" />
                    {card.secondaryActionLabel}
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>

        {/* Utility Bar: Direct Access to Spreadsheets & NR Recalculation */}
        <article className="bg-[#111827] border border-slate-800 hover:border-slate-700 rounded-xl p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors">
          <div className="flex items-center gap-3.5 min-w-0">
            <ModuleLogo module="sheets" size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3 className="text-sm font-semibold text-white">Planilhas & Ferramentas</h3>
                <span className="text-xs font-semibold font-mono tabular-nums text-slate-300">
                  8 bases sincronizadas
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs">
                {QUICK_SHEETS.map((sheet) => (
                  <a
                    key={sheet.key}
                    href={`https://docs.google.com/spreadsheets/d/${PLANILHAS_IDS[sheet.key]}/edit`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-slate-300 hover:text-teal-300 transition-colors whitespace-nowrap"
                  >
                    {sheet.label}
                    <ExternalLink className="w-3 h-3 opacity-70" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-800/80 shrink-0">
            <button
              type="button"
              onClick={onRecalcularTreinamentos}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-300 hover:text-teal-200 bg-[#0F172A] hover:bg-slate-800 border border-slate-700/80 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
              Recalcular Validades NR
            </button>
          </div>
        </article>
      </section>

      {/* Executive KPI Strip */}
      <section aria-label="Indicadores executivos de SST">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-800 rounded-lg bg-[#111827] divide-y sm:divide-y-0 sm:divide-x divide-slate-800 overflow-hidden">
          <div className="p-5">
            <p className="text-xs font-medium text-slate-400">Treinamentos NR</p>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-3xl font-semibold tracking-tight text-white font-mono tabular-nums">
                {summary.treinamentosTotal > 0 ? `${complianceRate}%` : '—'}
              </span>
              <span className="text-xs font-medium text-slate-400 font-mono tabular-nums whitespace-nowrap">
                {summary.treinamentosEmDia}/{summary.treinamentosTotal} em dia
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
              <span className={summary.treinamentosVencidos > 0 ? 'text-rose-400 font-medium' : ''}>
                {summary.treinamentosVencidos} vencidos
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className={summary.treinamentosAVencer > 0 ? 'text-amber-400 font-medium' : ''}>
                {summary.treinamentosAVencer} a vencer
              </span>
            </div>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-400">Manutenção de Segurança</p>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-3xl font-semibold tracking-tight text-white font-mono tabular-nums">
                {summary.chamadosAbertos}
              </span>
              <span className="text-xs font-medium text-slate-400 whitespace-nowrap">
                chamados abertos
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
              <span
                className={summary.chamadosAltaPrioridade > 0 ? 'text-rose-400 font-medium' : ''}
              >
                {summary.chamadosAltaPrioridade} prioridade alta
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>SLA {summary.tempoMedioResolucaoDias}d</span>
            </div>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-400">Controle de Acidentes (CAT)</p>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-3xl font-semibold tracking-tight text-white font-mono tabular-nums">
                {summary.acidentesTotal}
              </span>
              <span className="text-xs font-medium text-slate-400 whitespace-nowrap">
                registros
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
              <span
                className={summary.acidentesComAfastamento > 0 ? 'text-amber-400 font-medium' : ''}
              >
                {summary.acidentesComAfastamento} c/ afastamento
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>{summary.diasAfastadosTotal} dias</span>
            </div>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-400">CIPA (NR-5) e Brigadistas</p>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-3xl font-semibold tracking-tight text-white font-mono tabular-nums">
                {summary.brigadistasTotal}
              </span>
              <span className="text-xs font-medium text-slate-400 whitespace-nowrap">
                brigadistas ativos
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 font-mono tabular-nums">
              <span>{summary.cipaAlertasAtivos} alertas NR-5</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>{summary.epiTotal} itens EPI</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-column operational split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Urgent Training Renewals */}
        <section className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Vencimentos de Treinamentos NR
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Registros vencidos ou com renovação prevista nos próximos 30 dias
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('treinamentos')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver matriz completa
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {urgentTrainings.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-200">
                Nenhum treinamento vencido ou a vencer encontrado.
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Os dados exibidos refletem diretamente a aba {dataset.meta.treinamentosSheetName}.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0F172A] text-xs font-medium text-slate-400">
                    <th className="py-2.5 px-5">Colaborador</th>
                    <th className="py-2.5 px-3">Norma / Unidade</th>
                    <th className="py-2.5 px-5 text-right">Vencimento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {urgentTrainings.map((tr) => (
                    <tr
                      key={tr.sheetRowNumber}
                      className="hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-5">
                        <div className="font-medium text-slate-100">
                          {tr.colaborador || 'Não informado'}
                        </div>
                        <div className="text-xs text-slate-400">
                          {tr.funcao || 'Sem função'}
                          {tr.chapa && (
                            <>
                              {' · '}
                              <span className="font-mono tabular-nums">#{tr.chapa}</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-200 font-medium text-xs sm:text-sm">
                          <span className="font-mono text-teal-300">{tr.norma || 'NR'}</span>
                          {tr.filial ? ` · ${tr.filial}` : ''}
                        </div>
                        <div className="text-xs text-slate-400 max-w-[230px] truncate">
                          {tr.treinamento}
                        </div>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div
                          className={`text-xs font-semibold font-mono tabular-nums ${
                            tr.status === 'Vencido' ? 'text-rose-400' : 'text-amber-400'
                          }`}
                        >
                          {tr.status}{' '}
                          {typeof tr.diasRestantes === 'number'
                            ? `(${tr.diasRestantes}d)`
                            : ''}
                        </div>
                        <div className="font-mono tabular-nums text-xs text-slate-400">
                          {tr.dataVencimento || '—'}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right 5 cols: Open Maintenance Tickets */}
        <section className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">Chamados Prioritários</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Pendências em aberto na planilha {dataset.meta.manutencaoSheetName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('manutencao')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Abrir Manutenção
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {openTickets.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-200">
                Nenhum chamado de manutenção em aberto.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-800/80">
              {openTickets.map((ticket) => (
                <li
                  key={ticket._row}
                  className="px-5 py-3.5 hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                    <span className="font-mono tabular-nums font-medium text-slate-300">
                      {ticket['ID Chamado']} {ticket.Filial ? `· ${ticket.Filial}` : ''}
                    </span>
                    <span
                      className={`font-semibold ${
                        ticket.Prioridade === 'Crítica' || ticket.Prioridade === 'Critica'
                          ? 'text-rose-400'
                          : ticket.Prioridade === 'Alta'
                            ? 'text-orange-400'
                            : ticket.Prioridade === 'Média'
                              ? 'text-amber-400'
                              : 'text-slate-400'
                      }`}
                    >
                      Prioridade {ticket.Prioridade}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-100 leading-snug">
                    {ticket.Problema}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-400">
                    <span>{normalizeManutencaoStatus(ticket.Status)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ticket.Solicitante || 'Sem solicitante'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {ticket['Tempo (Dias)']}d em aberto
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Bottom 2-column analytical split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Conformidade por Filial</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Distribuição de treinamentos NR e chamados abertos por unidade
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs shrink-0">
              <span className="text-emerald-400 font-medium whitespace-nowrap">Em Dia</span>
              <span className="text-amber-400 font-medium whitespace-nowrap">A Vencer</span>
              <span className="text-rose-400 font-medium whitespace-nowrap">Vencido</span>
            </div>
          </div>

          {branchRows.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              Nenhuma unidade com registros carregados nas planilhas.
            </p>
          ) : (
            <div className="space-y-4">
              {branchRows.map(([branch, counts]) => {
                const totalTr = counts.emDia + counts.aVencer + counts.vencidos;
                const pctOk = totalTr > 0 ? (counts.emDia / totalTr) * 100 : 0;
                const pctWarn = totalTr > 0 ? (counts.aVencer / totalTr) * 100 : 0;
                const pctExp = totalTr > 0 ? (counts.vencidos / totalTr) * 100 : 0;

                return (
                  <div key={branch} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">{branch}</span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {totalTr} NR · {counts.chamados} chamados abertos
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full rounded bg-slate-800 overflow-hidden flex"
                      role="img"
                      aria-label={`${branch}: ${counts.emDia} em dia, ${counts.aVencer} a vencer, ${counts.vencidos} vencidos`}
                    >
                      {pctOk > 0 && (
                        <div style={{ width: `${pctOk}%` }} className="bg-emerald-500 h-full" />
                      )}
                      {pctWarn > 0 && (
                        <div style={{ width: `${pctWarn}%` }} className="bg-amber-500 h-full" />
                      )}
                      {pctExp > 0 && (
                        <div style={{ width: `${pctExp}%` }} className="bg-rose-500 h-full" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">Alertas CIPA (NR-5)</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Prazos eleitorais prioritários e próximas reuniões
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('cipa')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Abrir Kanban NR-5
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {cipaHighlights.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              Sem alertas críticos ou reuniões imediatas na CIPA.
            </div>
          ) : (
            <ul className="divide-y divide-slate-800/80">
              {cipaHighlights.map((item) => (
                <li key={item.id} className="px-5 py-3.5 hover:bg-slate-800/40 transition-colors">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white">{item.unidade}</span>
                    <span className="font-mono tabular-nums text-slate-400">{item.date}</span>
                  </div>
                  <p
                    className={`mt-1 text-xs font-medium ${
                      item.tone === 'danger' ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-400 leading-snug line-clamp-2">
                    {item.detail}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
