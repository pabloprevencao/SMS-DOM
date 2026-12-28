import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Kanban,
  Search,
  ShieldCheck,
  Table2,
  X,
} from 'lucide-react';
import type { CipaData, EstabilidadeFormInput, EstabilidadeRecord } from '../types/sst';
import {
  buildCipaMeetingsKanban,
  buildCipaProcessKanban,
  computeCipaKpis,
  extractCipaUnidades,
  parseCipaCronograma,
  parseCipaMeetings,
  type CipaMeetingCard,
  type CipaProcessCard,
  type CipaProcessGroupMode,
  type CipaTone,
} from '../utils/cipaHelpers';
import { EstabilidadeTab } from './EstabilidadeTab';

export type CipaViewTab =
  | 'kanban_processo'
  | 'kanban_reunioes'
  | 'calendario'
  | 'planilha'
  | 'estabilidade';

interface CipaViewProps {
  data: CipaData;
  estabilidade?: EstabilidadeRecord[];
  knownFiliais?: string[];
  saving?: boolean;
  activeTab?: CipaViewTab;
  onActiveTabChange?: (tab: CipaViewTab) => void;
  isModalOpen?: boolean;
  onCloseModal?: () => void;
  onRequestCreateEstabilidade?: (data: EstabilidadeFormInput) => void;
  onRequestUpdateEstabilidade?: (
    existing: EstabilidadeRecord,
    data: EstabilidadeFormInput
  ) => void;
  onRequestDeleteEstabilidade?: (record: EstabilidadeRecord) => void;
}

type RawSheetTab = 'cronograma' | 'alertas';

const LANE_STYLES: Record<
  CipaTone,
  { borderTop: string; dot: string; countBg: string; badge: string }
> = {
  danger: {
    borderTop: 'border-t-rose-500',
    dot: 'bg-rose-400',
    countBg: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  warn: {
    borderTop: 'border-t-amber-400',
    dot: 'bg-amber-400',
    countBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  info: {
    borderTop: 'border-t-sky-400',
    dot: 'bg-sky-400',
    countBg: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  success: {
    borderTop: 'border-t-emerald-400',
    dot: 'bg-emerald-400',
    countBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
};

const INITIAL_MEETING_LANE_LIMIT = 12;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatDiasLabel(dias: number | null, realizada: boolean): string {
  if (dias === null) return '';
  if (realizada) {
    if (dias === 0) return 'Hoje';
    if (dias < 0) return `há ${Math.abs(dias)}d`;
    return `${dias}d`;
  }
  if (dias === 0) return 'Hoje';
  if (dias === 1) return 'Amanhã';
  if (dias < 0) return `${Math.abs(dias)}d atraso`;
  return `em ${dias}d`;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function CipaView({
  data,
  estabilidade = [],
  knownFiliais = [],
  saving = false,
  activeTab: controlledActiveTab,
  onActiveTabChange,
  isModalOpen = false,
  onCloseModal,
  onRequestCreateEstabilidade,
  onRequestUpdateEstabilidade,
  onRequestDeleteEstabilidade,
}: CipaViewProps) {
  const [internalActiveTab, setInternalActiveTab] = useState<CipaViewTab>('kanban_processo');
  const activeTab = controlledActiveTab ?? internalActiveTab;
  const setActiveTab = (tab: CipaViewTab) => {
    setInternalActiveTab(tab);
    onActiveTabChange?.(tab);
  };
  const [groupMode, setGroupMode] = useState<CipaProcessGroupMode>('status');
  const [rawSheetTab, setRawSheetTab] = useState<RawSheetTab>('cronograma');
  const [search, setSearch] = useState('');
  const [unidadeFilter, setUnidadeFilter] = useState('Todas');
  const [selectedCard, setSelectedCard] = useState<CipaProcessCard | null>(null);
  const [expandedMeetingLanes, setExpandedMeetingLanes] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!selectedCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedCard(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCard]);

  const allUnidades = useMemo(() => extractCipaUnidades(data), [data]);
  const allMeetings = useMemo(() => parseCipaMeetings(data.alertas), [data.alertas]);
  const allProcessCards = useMemo(
    () => parseCipaCronograma(data.cronograma, allMeetings),
    [data.cronograma, allMeetings]
  );

  const filteredProcessCards = useMemo(() => {
    const q = normalizeText(search);
    return allProcessCards.filter((card) => {
      if (unidadeFilter !== 'Todas' && card.unidade !== unidadeFilter) return false;
      if (!q) return true;
      const haystack = normalizeText(
        [
          card.unidade,
          card.etapaAtual,
          card.alertaPrazo,
          card.checklistAcao,
          card.proximoMarco,
          card.terminoMandato,
        ].join(' ')
      );
      return haystack.includes(q);
    });
  }, [allProcessCards, search, unidadeFilter]);

  const filteredMeetings = useMemo(() => {
    const q = normalizeText(search);
    return allMeetings.filter((m) => {
      if (unidadeFilter !== 'Todas' && m.unidade !== unidadeFilter) return false;
      if (!q) return true;
      const haystack = normalizeText(
        [m.unidade, m.reuniao, m.data, m.horario, m.statusAlerta].join(' ')
      );
      return haystack.includes(q);
    });
  }, [allMeetings, search, unidadeFilter]);

  const kpis = useMemo(
    () => computeCipaKpis(filteredProcessCards, filteredMeetings),
    [filteredProcessCards, filteredMeetings]
  );

  const processLanes = useMemo(
    () => buildCipaProcessKanban(filteredProcessCards, groupMode),
    [filteredProcessCards, groupMode]
  );

  const meetingLanes = useMemo(
    () => buildCipaMeetingsKanban(filteredMeetings),
    [filteredMeetings]
  );

  // Lookup map to color-code calendar cells using live Base_Painel_Alertas status
  const meetingStatusLookup = useMemo(() => {
    const map = new Map<string, CipaMeetingCard>();
    allMeetings.forEach((m) => {
      const key = `${normalizeText(m.unidade)}|${normalizeText(m.reuniao)}`;
      map.set(key, m);
    });
    return map;
  }, [allMeetings]);

  const calendarColumns = useMemo(() => {
    if (data.calendario.length === 0) return [];
    const keys = Object.keys(data.calendario[0]).filter((k) => !k.startsWith('_'));
    if (unidadeFilter === 'Todas') return keys;
    return keys.filter((k, idx) => idx === 0 || k === unidadeFilter);
  }, [data.calendario, unidadeFilter]);

  const filteredCalendarRows = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return data.calendario;
    return data.calendario.filter((row) =>
      calendarColumns.some((col) => normalizeText(String(row[col] ?? '')).includes(q))
    );
  }, [data.calendario, calendarColumns, search]);

  const rawRows = useMemo(() => {
    const source = rawSheetTab === 'cronograma' ? data.cronograma : data.alertas;
    const q = normalizeText(search);
    return source.filter((row) => {
      const rowUnit = String(
        row['Unidade / Filial'] ?? row['Unidade'] ?? row['Filial'] ?? ''
      ).trim();
      if (unidadeFilter !== 'Todas' && rowUnit !== unidadeFilter) return false;
      if (!q) return true;
      return Object.entries(row).some(
        ([k, v]) => !k.startsWith('_') && normalizeText(String(v ?? '')).includes(q)
      );
    });
  }, [data.cronograma, data.alertas, rawSheetTab, search, unidadeFilter]);

  const rawColumns = useMemo(() => {
    const set = new Set<string>();
    rawRows.forEach((r) => {
      Object.keys(r).forEach((k) => {
        if (!k.startsWith('_')) set.add(k);
      });
    });
    return Array.from(set);
  }, [rawRows]);

  const selectedUnitMeetings = useMemo(() => {
    if (!selectedCard) return [];
    const key = normalizeText(selectedCard.unidade);
    return allMeetings
      .filter((m) => normalizeText(m.unidade) === key)
      .sort((a, b) => a.reuniaoNum - b.reuniaoNum);
  }, [selectedCard, allMeetings]);

  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: (string | number | null | undefined)[][] = [];
    let filename = 'cipa_nr5.csv';

    if (activeTab === 'kanban_reunioes') {
      headers = ['Unidade', 'Reunião', 'Data', 'Horário', 'Dias Restantes', 'Status / Alerta', 'Realizada'];
      rows = filteredMeetings.map((m) => [
        m.unidade,
        m.reuniao,
        m.data,
        m.horario,
        m.diasRestantes ?? '',
        m.statusAlerta,
        m.realizada ? 'Sim' : 'Não',
      ]);
      filename = 'cipa_kanban_reunioes.csv';
    } else if (activeTab === 'calendario') {
      headers = calendarColumns;
      rows = filteredCalendarRows.map((r) => calendarColumns.map((c) => r[c] ?? ''));
      filename = 'cipa_calendario_anual.csv';
    } else {
      headers = [
        'Unidade',
        'Etapa Atual',
        'Alerta de Prazo',
        'Dias p/ Convocação',
        'Próximo Marco',
        'Término do Mandato',
        'Checklist / Ação Recomendada',
      ];
      rows = filteredProcessCards.map((c) => [
        c.unidade,
        c.etapaAtual,
        c.alertaPrazo,
        c.diasConvocacao ?? '',
        c.proximoMarco,
        c.terminoMandato,
        c.checklistAcao,
      ]);
      filename = 'cipa_kanban_nr5.csv';
    }

    const csvContent =
      '\uFEFF' +
      [headers.map(escapeCsvCell).join(';'), ...rows.map((r) => r.map(escapeCsvCell).join(';'))].join(
        '\n'
      );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const meetingsProgressPct =
    kpis.reunioesTotal > 0 ? Math.round((kpis.reunioesConcluidas / kpis.reunioesTotal) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip (for NR-5 Process / Meetings / Calendar / Raw tabs) */}
      {activeTab !== 'estabilidade' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('kanban_processo')}
            className="text-left bg-[#111827] border border-slate-800 hover:border-slate-700 rounded-lg p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Unidades NR-5</span>
              <Kanban className="w-4 h-4 text-teal-400" aria-hidden="true" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-white font-mono tabular-nums">
                {kpis.unidadesTotal}
              </span>
              <span className="text-xs text-slate-400">
                {kpis.emProcessoEleitoral > 0
                  ? `${kpis.emProcessoEleitoral} em processo`
                  : 'monitoradas'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('kanban_processo');
              setGroupMode('status');
            }}
            className="text-left bg-[#111827] border border-slate-800 hover:border-rose-500/40 rounded-lg p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Alertas Críticos NR-5</span>
              <AlertTriangle
                className={`w-4 h-4 ${kpis.alertasUrgentes > 0 ? 'text-rose-400' : 'text-slate-500'}`}
                aria-hidden="true"
              />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span
                className={`text-2xl font-bold font-mono tabular-nums ${
                  kpis.alertasUrgentes > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {kpis.alertasUrgentes}
              </span>
              <span className="text-xs text-slate-400">preparar edital / convocação</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('kanban_reunioes')}
            className="text-left bg-[#111827] border border-slate-800 hover:border-amber-500/40 rounded-lg p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Reuniões Próximas (≤15d)</span>
              <Clock className="w-4 h-4 text-amber-400" aria-hidden="true" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-amber-400 font-mono tabular-nums">
                {kpis.reunioesProximas}
              </span>
              <span className="text-xs text-slate-400">
                {kpis.reunioesAtrasadas > 0
                  ? `+ ${kpis.reunioesAtrasadas} atrasadas`
                  : 'no alerta de calendário'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('kanban_reunioes')}
            className="text-left bg-[#111827] border border-slate-800 hover:border-emerald-500/40 rounded-lg p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Reuniões Realizadas</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold text-emerald-400 font-mono tabular-nums">
                {kpis.reunioesConcluidas}
                <span className="text-sm font-normal text-slate-500">/{kpis.reunioesTotal}</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-emerald-300">
                {meetingsProgressPct}%
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full bg-slate-800 rounded overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${meetingsProgressPct}%` }}
              />
            </div>
          </button>
        </div>
      )}

      {/* Sub-navigation + Filters */}
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3">
        <div
          className="flex flex-nowrap items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-md self-start max-w-full overflow-x-auto scroll-smooth"
          role="tablist"
          aria-label="Visualizações do módulo CIPA NR-5"
        >
          {(
            [
              {
                key: 'kanban_processo',
                label: `Kanban NR-5 (${filteredProcessCards.length})`,
                icon: Kanban,
              },
              {
                key: 'kanban_reunioes',
                label: `Kanban Reuniões (${filteredMeetings.length})`,
                icon: Calendar,
              },
              {
                key: 'calendario',
                label: `Calendário (${data.calendario.length})`,
                icon: CalendarDays,
              },
              {
                key: 'planilha',
                label: 'Planilha',
                icon: Table2,
              },
              {
                key: 'estabilidade',
                label: `Estabilidade (${estabilidade.length})`,
                icon: ShieldCheck,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={(e) => {
                  setActiveTab(tab.key);
                  e.currentTarget.scrollIntoView({
                    behavior: 'smooth',
                    inline: 'center',
                    block: 'nearest',
                  });
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums cursor-pointer ${
                  active
                    ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab !== 'estabilidade' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] sm:flex-none sm:w-64">
              <Search
                className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar unidade, etapa ou alerta"
                aria-label="Buscar registros da CIPA"
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
              />
            </div>

            {allUnidades.length > 0 && (
              <select
                value={unidadeFilter}
                onChange={(e) => setUnidadeFilter(e.target.value)}
                aria-label="Filtrar CIPA por unidade"
                className="px-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-teal-500"
              >
                <option value="Todas">Todas as unidades ({allUnidades.length})</option>
                {allUnidades.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#111827] border border-slate-800 hover:border-slate-700 text-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-teal-400" aria-hidden="true" />
              Exportar CSV
            </button>
          </div>
        )}
      </div>

      {/* TAB 5: ESTABILIDADE CIPA */}
      {activeTab === 'estabilidade' && (
        <div role="tabpanel" aria-label="Controle de Estabilidade CIPA">
          <EstabilidadeTab
            records={estabilidade}
            knownFiliais={knownFiliais}
            saving={saving}
            isModalOpen={isModalOpen}
            onCloseModal={onCloseModal}
            onRequestCreate={(payload) => onRequestCreateEstabilidade?.(payload)}
            onRequestUpdate={(existing, payload) =>
              onRequestUpdateEstabilidade?.(existing, payload)
            }
            onRequestDelete={(record) => onRequestDeleteEstabilidade?.(record)}
          />
        </div>
      )}

      {/* TAB 1: KANBAN PROCESSO NR-5 */}
      {activeTab === 'kanban_processo' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#111827] border border-slate-800 rounded-lg px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Agrupar quadro por:</span>
              <div className="inline-flex items-center gap-1 p-0.5 bg-[#0B1120] border border-slate-800 rounded">
                <button
                  type="button"
                  onClick={() => setGroupMode('status')}
                  aria-pressed={groupMode === 'status'}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                    groupMode === 'status'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Status / Urgência
                </button>
                <button
                  type="button"
                  onClick={() => setGroupMode('etapa')}
                  aria-pressed={groupMode === 'etapa'}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                    groupMode === 'etapa'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Etapa da Planilha
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-400">
              Fonte: <span className="font-mono text-teal-300">Base_Cronograma_NR5</span> — clique em{' '}
              <strong className="text-slate-200">Ver 8 marcos</strong> para abrir todas as datas legais.
            </p>
          </div>

          <div
            className={`grid grid-cols-1 md:grid-cols-2 ${
              groupMode === 'etapa' ? 'xl:grid-cols-5' : 'xl:grid-cols-4'
            } gap-4 items-start`}
          >
            {processLanes.map((lane) => {
              const style = LANE_STYLES[lane.tone];
              return (
                <section
                  key={lane.id}
                  aria-label={`Coluna ${lane.title}`}
                  className={`bg-[#111827] border border-slate-800 border-t-2 ${style.borderTop} rounded-lg flex flex-col min-h-[260px]`}
                >
                  <header className="px-4 py-3 border-b border-slate-800/80 flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                        <h3 className="text-sm font-semibold text-white leading-tight">
                          {lane.title}
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                        {lane.subtitle}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-xs font-mono font-semibold tabular-nums rounded border shrink-0 ${style.countBg}`}
                    >
                      {lane.cards.length}
                    </span>
                  </header>

                  <div className="p-3 space-y-3 flex-1">
                    {lane.cards.length === 0 ? (
                      <div className="border border-dashed border-slate-800 rounded-md py-8 px-3 text-center">
                        <p className="text-xs text-slate-500">Nenhuma unidade nesta coluna</p>
                      </div>
                    ) : (
                      lane.cards.map((card) => {
                        const cardStyle = LANE_STYLES[card.urgencyTone];
                        return (
                          <article
                            key={card.id}
                            className="bg-[#0F172A] border border-slate-800 hover:border-slate-700 rounded-md p-3.5 space-y-3 transition-colors"
                          >
                            <div className="space-y-1.5">
                              <h4 className="text-sm font-semibold text-white leading-snug">
                                {card.unidade}
                              </h4>
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="text-[11px] text-slate-400">
                                  {card.etapaAtual}
                                </span>
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-mono tabular-nums font-medium rounded border whitespace-nowrap ${cardStyle.badge}`}
                                >
                                  {card.alertaPrazo}
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs bg-[#0B1120] border border-slate-800/80 rounded p-2">
                              <div>
                                <span className="block text-[10px] uppercase tracking-wide text-slate-500">
                                  Próximo Marco
                                </span>
                                <span className="font-mono tabular-nums text-slate-100 font-medium">
                                  {card.proximoMarco || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] uppercase tracking-wide text-slate-500">
                                  Fim Mandato
                                </span>
                                <span className="font-mono tabular-nums text-slate-300">
                                  {card.terminoMandato || '—'}
                                </span>
                              </div>
                            </div>

                            {card.checklistAcao && (
                              <p
                                className={`text-xs leading-relaxed pl-2.5 border-l-2 ${
                                  card.isUrgent
                                    ? 'border-rose-500 text-rose-200/90'
                                    : 'border-slate-700 text-slate-300'
                                }`}
                              >
                                {card.checklistAcao}
                              </p>
                            )}

                            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                              <div className="text-[11px] text-slate-400 font-mono tabular-nums leading-snug">
                                {card.meetingsTotal > 0 ? (
                                  <>
                                    <span>
                                      Reuniões:{' '}
                                      <strong className="text-slate-200">
                                        {card.meetingsDone}/{card.meetingsTotal}
                                      </strong>
                                    </span>
                                    {card.nextMeeting?.data ? (
                                      <span className="block text-slate-500">
                                        Próx. {card.nextMeeting.data}
                                      </span>
                                    ) : null}
                                  </>
                                ) : (
                                  <span>Sem reuniões</span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setSelectedCard(card)}
                                aria-label={`Ver 8 marcos NR-5 de ${card.unidade}`}
                                className="inline-flex items-center gap-0.5 text-xs font-medium text-teal-400 hover:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Ver 8 marcos
                                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: KANBAN REUNIÕES */}
      {activeTab === 'kanban_reunioes' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#111827] border border-slate-800 rounded-lg px-4 py-3 text-xs text-slate-400">
            <span>
              Quadro de acompanhamento das reuniões mensais da CIPA em{' '}
              <span className="font-mono text-teal-300">Base_Painel_Alertas</span>
            </span>
            <span className="font-mono tabular-nums text-slate-300">
              {filteredMeetings.length} reuniões exibidas
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
            {meetingLanes.map((lane) => {
              const style = LANE_STYLES[lane.tone];
              const isExpanded = Boolean(expandedMeetingLanes[lane.id]);
              const visibleCards = isExpanded
                ? lane.cards
                : lane.cards.slice(0, INITIAL_MEETING_LANE_LIMIT);
              const hiddenCount = lane.cards.length - visibleCards.length;

              return (
                <section
                  key={lane.id}
                  aria-label={`Coluna ${lane.title}`}
                  className={`bg-[#111827] border border-slate-800 border-t-2 ${style.borderTop} rounded-lg flex flex-col min-h-[260px]`}
                >
                  <header className="px-4 py-3 border-b border-slate-800/80 flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                        <h3 className="text-sm font-semibold text-white leading-tight">
                          {lane.title}
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                        {lane.subtitle}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-xs font-mono font-semibold tabular-nums rounded border shrink-0 ${style.countBg}`}
                    >
                      {lane.cards.length}
                    </span>
                  </header>

                  <div className="p-3 space-y-2.5 flex-1">
                    {lane.cards.length === 0 ? (
                      <div className="border border-dashed border-slate-800 rounded-md py-8 px-3 text-center">
                        <p className="text-xs text-slate-500">Nenhuma reunião nesta coluna</p>
                      </div>
                    ) : (
                      <>
                        {visibleCards.map((meeting) => {
                          const diasText = formatDiasLabel(meeting.diasRestantes, meeting.realizada);
                          return (
                            <article
                              key={meeting.id}
                              className="bg-[#0F172A] border border-slate-800 hover:border-slate-700 rounded-md p-3 space-y-2 transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="text-sm font-semibold text-white truncate">
                                  {meeting.unidade}
                                </h4>
                                <span className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums bg-slate-800 text-slate-200 rounded shrink-0">
                                  {meeting.reuniao} Reunião
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-xs text-slate-300 font-mono tabular-nums">
                                <span>
                                  {meeting.data || '—'}
                                  {meeting.horario ? ` · ${meeting.horario}` : ''}
                                </span>
                                {diasText && (
                                  <span
                                    className={
                                      meeting.tone === 'danger'
                                        ? 'text-rose-400'
                                        : meeting.tone === 'warn'
                                          ? 'text-amber-300'
                                          : meeting.tone === 'success'
                                            ? 'text-emerald-400'
                                            : 'text-sky-300'
                                    }
                                  >
                                    {diasText}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/70">
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-medium rounded border ${style.badge}`}
                                >
                                  {meeting.statusAlerta}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {meeting.realizada ? 'Realizada' : 'Pendente'}
                                </span>
                              </div>
                            </article>
                          );
                        })}

                        {hiddenCount > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMeetingLanes((prev) => ({ ...prev, [lane.id]: true }))
                            }
                            className="w-full py-2 text-xs font-medium text-teal-400 hover:text-teal-300 bg-[#0B1120] border border-slate-800 hover:border-slate-700 rounded-md transition-colors cursor-pointer"
                          >
                            Mostrar mais (+{hiddenCount})
                          </button>
                        )}

                        {isExpanded && lane.cards.length > INITIAL_MEETING_LANE_LIMIT && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMeetingLanes((prev) => ({ ...prev, [lane.id]: false }))
                            }
                            className="w-full py-2 text-xs font-medium text-slate-400 hover:text-slate-200 bg-[#0B1120] border border-slate-800 rounded-md transition-colors cursor-pointer"
                          >
                            Recolher coluna
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CALENDÁRIO ANUAL */}
      {activeTab === 'calendario' && (
        <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <span>
              Matriz anual:{' '}
              <strong className="font-mono text-teal-300">Base_Calendario_CIPA</strong>
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Concluída
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                Próxima (≤15d)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-400" />
                Programada
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                Atrasada
              </span>
            </div>
          </div>

          {filteredCalendarRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Nenhum registro encontrado no calendário CIPA.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0F172A] text-xs font-medium text-slate-400">
                    {calendarColumns.map((col, idx) => (
                      <th
                        key={col}
                        className={`py-2.5 whitespace-nowrap ${idx === 0 ? 'px-3' : 'px-2.5'}`}
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs">
                  {filteredCalendarRows.map((row, idx) => {
                    const reuniaoLabel = String(row[calendarColumns[0]] ?? '').trim();
                    return (
                      <tr key={String(row._row ?? idx)} className="hover:bg-slate-800/40">
                        {calendarColumns.map((col, colIdx) => {
                          const val = String(row[col] ?? '').trim();
                          if (colIdx === 0) {
                            return (
                              <td
                                key={col}
                                className="py-2.5 px-3 font-mono font-semibold text-teal-300 whitespace-nowrap"
                              >
                                {val || '—'}
                              </td>
                            );
                          }
                          const match = meetingStatusLookup.get(
                            `${normalizeText(col)}|${normalizeText(reuniaoLabel)}`
                          );
                          const dotClass = match
                            ? LANE_STYLES[match.tone].dot
                            : 'bg-slate-600';
                          return (
                            <td
                              key={col}
                              className="py-2.5 px-2.5 font-mono tabular-nums text-[11px] text-slate-200 whitespace-nowrap"
                            >
                              {val ? (
                                <span
                                  className="inline-flex items-center gap-1.5"
                                  title={
                                    match
                                      ? `${col} · ${reuniaoLabel} — ${match.statusAlerta}`
                                      : val
                                  }
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
                                  {val}
                                </span>
                              ) : (
                                <span className="text-slate-600">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PLANILHA (RAW TABLES) */}
      {activeTab === 'planilha' && (
        <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <div className="inline-flex items-center gap-1 p-0.5 bg-[#0B1120] border border-slate-800 rounded">
              <button
                type="button"
                onClick={() => setRawSheetTab('cronograma')}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                  rawSheetTab === 'cronograma'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Base_Cronograma_NR5 ({data.cronograma.length})
              </button>
              <button
                type="button"
                onClick={() => setRawSheetTab('alertas')}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                  rawSheetTab === 'alertas'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Base_Painel_Alertas ({data.alertas.length})
              </button>
            </div>
            <span className="font-mono tabular-nums">{rawRows.length} registros</span>
          </div>

          {rawRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Nenhum registro encontrado nesta aba da planilha CIPA.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0F172A] text-xs font-medium text-slate-400">
                    {rawColumns.map((col) => (
                      <th key={col} className="py-3 px-4 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs">
                  {rawRows.map((row, idx) => (
                    <tr key={String(row._row ?? row._rowNumber ?? idx)} className="hover:bg-slate-800/40">
                      {rawColumns.map((col) => {
                        const val = String(row[col] ?? '').trim();
                        return (
                          <td key={col} className="py-3 px-4 text-slate-200 align-top">
                            {val || <span className="text-slate-600">—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* DETAIL MODAL: 8 MARCOS LEGAIS NR-5 */}
      {selectedCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cipa-milestones-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedCard(null);
          }}
        >
          <div className="bg-[#111827] border border-slate-800 rounded-xl w-full max-w-2xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <header className="px-6 py-4 border-b border-slate-800 flex items-start justify-between gap-4 bg-[#0F172A]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 id="cipa-milestones-title" className="text-lg font-semibold text-white">
                    Cronograma NR-5 — {selectedCard.unidade}
                  </h3>
                  <span
                    className={`px-2 py-0.5 text-xs font-mono rounded border ${
                      LANE_STYLES[selectedCard.urgencyTone].badge
                    }`}
                  >
                    {selectedCard.alertaPrazo}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Etapa atual: <strong className="text-slate-200">{selectedCard.etapaAtual}</strong> ·
                  Término do mandato:{' '}
                  <span className="font-mono text-slate-200">
                    {selectedCard.terminoMandato || '—'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                aria-label="Fechar detalhes dos 8 marcos NR-5"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="p-6 overflow-y-auto space-y-6">
              {selectedCard.checklistAcao && (
                <div
                  className={`p-3.5 rounded-lg border text-sm ${
                    selectedCard.isUrgent
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-100'
                      : 'bg-[#0F172A] border-slate-800 text-slate-200'
                  }`}
                >
                  <span className="block text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-1">
                    Checklist / Ação Imediata Recomendada (NR-05)
                  </span>
                  {selectedCard.checklistAcao}
                </div>
              )}

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Os 8 Marcos Legais do Processo Eleitoral (NR-5)
                </h4>
                <ol className="space-y-2">
                  {selectedCard.milestones.map((m) => (
                    <li
                      key={m.stepNumber}
                      className="flex items-center justify-between gap-4 px-3.5 py-2.5 bg-[#0F172A] border border-slate-800 rounded-md"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 rounded bg-slate-800 text-teal-300 font-mono text-xs font-semibold flex items-center justify-center shrink-0">
                          {m.stepNumber}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm text-slate-100 truncate">{m.label}</p>
                          <p className="text-[11px] font-mono text-slate-500">Item NR-5 {m.code}</p>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-medium text-teal-300 shrink-0">
                        {m.date || '—'}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              {selectedUnitMeetings.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                    Reuniões Mensais de {selectedCard.unidade} ({selectedCard.meetingsDone}/
                    {selectedCard.meetingsTotal} realizadas)
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {selectedUnitMeetings.map((m) => (
                      <div
                        key={m.id}
                        className="px-3 py-2 bg-[#0F172A] border border-slate-800 rounded-md flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-slate-200">{m.reuniao}</span>
                          <span className="block font-mono tabular-nums text-[11px] text-slate-400">
                            {m.data}
                          </span>
                        </div>
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${LANE_STYLES[m.tone].dot}`}
                          title={m.statusAlerta}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <footer className="px-6 py-3.5 border-t border-slate-800 bg-[#0F172A] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-md cursor-pointer"
              >
                Fechar
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
