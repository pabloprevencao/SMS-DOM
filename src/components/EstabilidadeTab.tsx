import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Kanban,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  EstabilidadeFormInput,
  EstabilidadeRecord,
  EstabilidadeReeleicao,
  EstabilidadeStatus,
} from '../types/sst';
import { brToIsoDate, isoToBrDate } from '../utils/brigadistasHelpers';
import { addYearsBrDate } from '../utils/nr23Helpers';
import { exportToCsv } from '../utils/sstCalculations';
import {
  ESTABILIDADE_REELEICAO_OPTIONS,
  ESTABILIDADE_STATUS_OPTIONS,
  SEM_FILIAL_FILTER,
  buildEstabilidadeKanban,
  calculateDaysRemainingFromDate,
  computeEstabilidadeStats,
  deriveEstabilidadeStatusFromDays,
  extractEstabilidadeFiliais,
  filterEstabilidade,
  formatDiasRestantesPtBr,
  formatDiasRestantesShort,
  getEffectiveDiasRestantes,
  normalizeEstabilidadeStatus,
  normalizeReeleicao,
  type EstabilidadeReeleicaoFilter,
  type EstabilidadeStatusFilter,
} from '../utils/estabilidadeHelpers';

interface EstabilidadeTabProps {
  records: EstabilidadeRecord[];
  knownFiliais?: string[];
  saving: boolean;
  isModalOpen?: boolean;
  onCloseModal?: () => void;
  onRequestCreate: (data: EstabilidadeFormInput) => void;
  onRequestUpdate: (existing: EstabilidadeRecord, data: EstabilidadeFormInput) => void;
  onRequestDelete: (record: EstabilidadeRecord) => void;
}

type EstabilidadeViewMode = 'kanban' | 'tabela';

const PAGE_SIZE = 50;
const INITIAL_KANBAN_LIMIT = 24;

interface EstabilidadeFormState {
  colaborador: string;
  filial: string;
  funcao: string;
  setor: string;
  posseCipaIso: string;
  fimMandatoIso: string;
  fimEstabilidadeIso: string;
  diasRestantes: string;
  statusEstabilidade: EstabilidadeStatus;
  reeleicao: EstabilidadeReeleicao;
}

const COLUMN_STYLES: Record<
  'success' | 'warn' | 'danger',
  {
    borderTop: string;
    headerText: string;
    countBadge: string;
    daysText: string;
  }
> = {
  success: {
    borderTop: 'border-t-emerald-400',
    headerText: 'text-emerald-300',
    countBadge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    daysText: 'text-emerald-300',
  },
  warn: {
    borderTop: 'border-t-amber-400',
    headerText: 'text-amber-300',
    countBadge: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    daysText: 'text-amber-300',
  },
  danger: {
    borderTop: 'border-t-rose-500',
    headerText: 'text-rose-300',
    countBadge: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    daysText: 'text-rose-300',
  },
};

function getTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function createEmptyFormState(): EstabilidadeFormState {
  const todayIso = getTodayIso();
  const todayBr = isoToBrDate(todayIso);
  const fimMandatoBr = addYearsBrDate(todayBr, 1);
  const fimEstabilidadeBr = addYearsBrDate(todayBr, 2);
  const dias = calculateDaysRemainingFromDate(fimEstabilidadeBr);

  return {
    colaborador: '',
    filial: '',
    funcao: '',
    setor: '',
    posseCipaIso: todayIso,
    fimMandatoIso: brToIsoDate(fimMandatoBr),
    fimEstabilidadeIso: brToIsoDate(fimEstabilidadeBr),
    diasRestantes: dias !== null ? String(dias) : '',
    statusEstabilidade: deriveEstabilidadeStatusFromDays(dias),
    reeleicao: 'PODE',
  };
}

function recordToFormState(rec: EstabilidadeRecord): EstabilidadeFormState {
  const effectiveDays = getEffectiveDiasRestantes(rec);
  const status = normalizeEstabilidadeStatus(
    rec.statusEstabilidade,
    rec.diasRestantes,
    rec.fimEstabilidade
  );
  return {
    colaborador: rec.colaborador || '',
    filial: rec.filial || '',
    funcao: rec.funcao || '',
    setor: rec.setor || '',
    posseCipaIso: brToIsoDate(rec.posseCipa),
    fimMandatoIso: brToIsoDate(rec.fimMandato),
    fimEstabilidadeIso: brToIsoDate(rec.fimEstabilidade),
    diasRestantes: effectiveDays !== null ? String(effectiveDays) : String(rec.diasRestantes ?? ''),
    statusEstabilidade: status,
    reeleicao: normalizeReeleicao(rec.reeleicao),
  };
}

function getStatusBadgeClass(status: EstabilidadeStatus): string {
  if (status === 'Vencido') {
    return 'bg-rose-500/15 text-rose-300 border border-rose-500/40';
  }
  if (status === 'A Vencer') {
    return 'bg-amber-500/15 text-amber-300 border border-amber-500/40';
  }
  return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
}

function getReeleicaoBadgeClass(reeleicao: EstabilidadeReeleicao): string {
  if (reeleicao === 'PODE') {
    return 'bg-teal-500/15 text-teal-300 border border-teal-500/35';
  }
  return 'bg-slate-800 text-slate-300 border border-slate-700';
}

export function EstabilidadeTab({
  records,
  knownFiliais = [],
  saving,
  isModalOpen = false,
  onCloseModal,
  onRequestCreate,
  onRequestUpdate,
  onRequestDelete,
}: EstabilidadeTabProps) {
  const [viewMode, setViewMode] = useState<EstabilidadeViewMode>('kanban');
  const [search, setSearch] = useState('');
  const [filialFilter, setFilialFilter] = useState('Todas');
  const [statusFilter, setStatusFilter] = useState<EstabilidadeStatusFilter>('Todos');
  const [reeleicaoFilter, setReeleicaoFilter] =
    useState<EstabilidadeReeleicaoFilter>('Todos');
  const [page, setPage] = useState(1);
  const [expandedCols, setExpandedCols] = useState<Record<string, boolean>>({});

  const [createOpen, setCreateOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<EstabilidadeRecord | null>(null);
  const [form, setForm] = useState<EstabilidadeFormState>(() => createEmptyFormState());
  const [formError, setFormError] = useState<string | null>(null);

  const modalVisible = createOpen || isModalOpen || editingRecord !== null;

  useEffect(() => {
    if (editingRecord) {
      setForm(recordToFormState(editingRecord));
      setFormError(null);
    } else if (createOpen || isModalOpen) {
      setForm(createEmptyFormState());
      setFormError(null);
    }
  }, [createOpen, isModalOpen, editingRecord]);

  useEffect(() => {
    if (!modalVisible) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCreateOpen(false);
        setEditingRecord(null);
        setFormError(null);
        onCloseModal?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalVisible, onCloseModal]);

  const stats = useMemo(() => computeEstabilidadeStats(records), [records]);
  const filiais = useMemo(() => extractEstabilidadeFiliais(records), [records]);
  const hasRecordsWithoutFilial = useMemo(
    () => records.some((r) => !String(r.filial || '').trim()),
    [records]
  );

  const allFilialSuggestions = useMemo(() => {
    const set = new Set<string>([...filiais, ...knownFiliais]);
    return Array.from(set)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [filiais, knownFiliais]);

  const filtered = useMemo(
    () =>
      filterEstabilidade(records, {
        search,
        filial: filialFilter,
        status: statusFilter,
        reeleicao: reeleicaoFilter,
      }),
    [records, search, filialFilter, statusFilter, reeleicaoFilter]
  );

  const kanbanColumns = useMemo(() => buildEstabilidadeKanban(filtered), [filtered]);

  useEffect(() => {
    setPage(1);
  }, [search, filialFilter, statusFilter, reeleicaoFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    filialFilter !== 'Todas' ||
    statusFilter !== 'Todos' ||
    reeleicaoFilter !== 'Todos';

  const clearFilters = () => {
    setSearch('');
    setFilialFilter('Todas');
    setStatusFilter('Todos');
    setReeleicaoFilter('Todos');
  };

  const closeModal = () => {
    setCreateOpen(false);
    setEditingRecord(null);
    setFormError(null);
    onCloseModal?.();
  };

  const handlePosseChange = (isoValue: string) => {
    const brValue = isoToBrDate(isoValue);
    if (!brValue) {
      setForm((prev) => ({ ...prev, posseCipaIso: isoValue }));
      return;
    }
    const nextFimMandatoBr = addYearsBrDate(brValue, 1);
    const nextFimEstabilidadeBr = addYearsBrDate(brValue, 2);
    const nextDays = calculateDaysRemainingFromDate(nextFimEstabilidadeBr);

    setForm((prev) => ({
      ...prev,
      posseCipaIso: isoValue,
      fimMandatoIso: brToIsoDate(nextFimMandatoBr) || prev.fimMandatoIso,
      fimEstabilidadeIso: brToIsoDate(nextFimEstabilidadeBr) || prev.fimEstabilidadeIso,
      diasRestantes: nextDays !== null ? String(nextDays) : prev.diasRestantes,
      statusEstabilidade:
        nextDays !== null ? deriveEstabilidadeStatusFromDays(nextDays) : prev.statusEstabilidade,
    }));
  };

  const handleFimMandatoChange = (isoValue: string) => {
    const brValue = isoToBrDate(isoValue);
    if (!brValue) {
      setForm((prev) => ({ ...prev, fimMandatoIso: isoValue }));
      return;
    }
    const nextFimEstabilidadeBr = addYearsBrDate(brValue, 1);
    const nextDays = calculateDaysRemainingFromDate(nextFimEstabilidadeBr);
    setForm((prev) => ({
      ...prev,
      fimMandatoIso: isoValue,
      fimEstabilidadeIso: brToIsoDate(nextFimEstabilidadeBr) || prev.fimEstabilidadeIso,
      diasRestantes: nextDays !== null ? String(nextDays) : prev.diasRestantes,
      statusEstabilidade:
        nextDays !== null ? deriveEstabilidadeStatusFromDays(nextDays) : prev.statusEstabilidade,
    }));
  };

  const handleFimEstabilidadeChange = (isoValue: string) => {
    const brValue = isoToBrDate(isoValue);
    const nextDays = brValue ? calculateDaysRemainingFromDate(brValue) : null;
    setForm((prev) => ({
      ...prev,
      fimEstabilidadeIso: isoValue,
      diasRestantes: nextDays !== null ? String(nextDays) : prev.diasRestantes,
      statusEstabilidade:
        nextDays !== null ? deriveEstabilidadeStatusFromDays(nextDays) : prev.statusEstabilidade,
    }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const colaboradorClean = form.colaborador.trim();
    if (!colaboradorClean) {
      setFormError('Informe o nome do Colaborador.');
      return;
    }

    const posseBr = isoToBrDate(form.posseCipaIso);
    const fimMandatoBr = isoToBrDate(form.fimMandatoIso);
    const fimEstabilidadeBr = isoToBrDate(form.fimEstabilidadeIso);
    const calculatedDays = fimEstabilidadeBr
      ? calculateDaysRemainingFromDate(fimEstabilidadeBr)
      : null;

    const payload: EstabilidadeFormInput = {
      colaborador: colaboradorClean,
      filial: form.filial.trim(),
      funcao: form.funcao.trim(),
      setor: form.setor.trim(),
      posseCipa: posseBr,
      fimMandato: fimMandatoBr,
      fimEstabilidade: fimEstabilidadeBr,
      diasRestantes:
        form.diasRestantes.trim() !== ''
          ? form.diasRestantes.trim()
          : calculatedDays !== null
            ? calculatedDays
            : '',
      statusEstabilidade: form.statusEstabilidade,
      reeleicao: form.reeleicao,
    };

    if (editingRecord) {
      onRequestUpdate(editingRecord, payload);
    } else {
      onRequestCreate(payload);
    }
    closeModal();
  };

  const handleExportCsv = () => {
    const csvContent = exportToCsv(
      [
        'Colaborador',
        'Filial',
        'Função',
        'Setor',
        'Posse CIPA',
        'Fim Mandato',
        'Fim Estabilidade',
        'Dias Restantes',
        'Status Estabilidade',
        'Reeleição',
      ],
      filtered.map((r) => [
        r.colaborador,
        r.filial,
        r.funcao,
        r.setor,
        r.posseCipa,
        r.fimMandato,
        r.fimEstabilidade,
        getEffectiveDiasRestantes(r) ?? '',
        normalizeEstabilidadeStatus(r.statusEstabilidade, r.diasRestantes, r.fimEstabilidade),
        normalizeReeleicao(r.reeleicao),
      ])
    );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cipa_estabilidade.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* 5 Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('Todos');
            setReeleicaoFilter('Todos');
          }}
          className={`text-left bg-[#111827] border rounded-lg p-4 transition-colors cursor-pointer ${
            statusFilter === 'Todos' && reeleicaoFilter === 'Todos'
              ? 'border-teal-500/40'
              : 'border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Total de Membros</span>
            <Users className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white font-mono tabular-nums">{stats.total}</p>
          <p className="text-[11px] text-slate-500 mt-1">cipeiros registrados</p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'Estável' ? 'Todos' : 'Estável'))
          }
          className={`text-left bg-[#111827] border rounded-lg p-4 transition-colors cursor-pointer ${
            statusFilter === 'Estável'
              ? 'border-emerald-500/50 bg-emerald-500/5'
              : 'border-slate-800 hover:border-emerald-500/35'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Estáveis</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-400 font-mono tabular-nums">
            {stats.estaveis}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">estabilidade vigente</p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'A Vencer' ? 'Todos' : 'A Vencer'))
          }
          className={`text-left bg-[#111827] border rounded-lg p-4 transition-colors cursor-pointer ${
            statusFilter === 'A Vencer'
              ? 'border-amber-500/50 bg-amber-500/5'
              : 'border-slate-800 hover:border-amber-500/35'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">A Vencer</span>
            <Clock className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-400 font-mono tabular-nums">
            {stats.aVencer}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">próximos do término</p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'Vencido' ? 'Todos' : 'Vencido'))
          }
          className={`text-left bg-[#111827] border rounded-lg p-4 transition-colors cursor-pointer ${
            statusFilter === 'Vencido'
              ? 'border-rose-500/50 bg-rose-500/5'
              : 'border-slate-800 hover:border-rose-500/35'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Vencidos</span>
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-400 font-mono tabular-nums">
            {stats.vencidos}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">estabilidade encerrada</p>
        </button>

        <button
          type="button"
          onClick={() =>
            setReeleicaoFilter((prev) => (prev === 'PODE' ? 'Todos' : 'PODE'))
          }
          className={`col-span-2 sm:col-span-1 text-left bg-[#111827] border rounded-lg p-4 transition-colors cursor-pointer ${
            reeleicaoFilter === 'PODE'
              ? 'border-teal-500/50 bg-teal-500/5'
              : 'border-slate-800 hover:border-teal-500/35'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Aptos à Reeleição</span>
            <Award className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-teal-300 font-mono tabular-nums">
            {stats.aptosReeleicao}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">reeleição = PODE</p>
        </button>
      </div>

      {/* Filters + View Switcher + Actions Toolbar */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-3.5 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          {/* Search + Dropdowns */}
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            <div className="relative flex-1 min-w-[180px] sm:max-w-[235px]">
              <Search
                className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar colaborador, função ou setor"
                aria-label="Buscar estabilidade por colaborador, função ou setor"
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#0F172A] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
              />
            </div>

            <select
              value={filialFilter}
              onChange={(e) => setFilialFilter(e.target.value)}
              aria-label="Filtrar estabilidade por Filial"
              className="px-2.5 py-2 text-xs bg-[#0F172A] border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-teal-500"
            >
              <option value="Todas">Todas as Filiais</option>
              {filiais.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
              {hasRecordsWithoutFilial && (
                <option value={SEM_FILIAL_FILTER}>Sem filial informada</option>
              )}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as EstabilidadeStatusFilter)}
              aria-label="Filtrar estabilidade por Status"
              className="px-2.5 py-2 text-xs bg-[#0F172A] border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-teal-500"
            >
              <option value="Todos">Todos os Status</option>
              {ESTABILIDADE_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={reeleicaoFilter}
              onChange={(e) => setReeleicaoFilter(e.target.value as EstabilidadeReeleicaoFilter)}
              aria-label="Filtrar estabilidade por Reeleição"
              className="px-2.5 py-2 text-xs bg-[#0F172A] border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-teal-500"
            >
              <option value="Todos">Reeleição: Todas</option>
              {ESTABILIDADE_REELEICAO_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>

          {/* Right Controls: View Switcher + CSV */}
          <div className="flex flex-wrap items-center justify-between xl:justify-end gap-2 shrink-0">
            <div
              className="inline-flex items-center gap-1 p-1 bg-[#0B1120] border border-slate-800 rounded-md"
              role="group"
              aria-label="Alternar visualização de Estabilidade"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'kanban'}
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-teal-500/15 text-teal-300 border border-teal-500/35'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" aria-hidden="true" />
                Kanban
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'tabela'}
                onClick={() => setViewMode('tabela')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'tabela'
                    ? 'bg-teal-500/15 text-teal-300 border border-teal-500/35'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                Tabela
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0F172A] border border-slate-800 hover:border-slate-700 text-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-teal-400" aria-hidden="true" />
              CSV
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/70 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-400" aria-hidden="true" />
            Controle de estabilidade provisória CIPA (NR-5) · organização automática por status
          </span>
          <span className="font-mono tabular-nums text-slate-300">
            {filtered.length} de {records.length} membros exibidos
          </span>
        </div>
      </div>

      {/* KANBAN VIEW (3 automatic status columns, horizontal smooth scroll on mobile) */}
      {viewMode === 'kanban' && (
        <div
          className="flex lg:grid lg:grid-cols-3 gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 -mx-1 px-1 items-start"
          aria-label="Quadro Kanban de Estabilidade CIPA"
        >
          {kanbanColumns.map((col) => {
            const style = COLUMN_STYLES[col.tone];
            const isExpanded = Boolean(expandedCols[col.id]);
            const visibleCards = isExpanded ? col.cards : col.cards.slice(0, INITIAL_KANBAN_LIMIT);
            const hiddenCount = col.cards.length - visibleCards.length;

            return (
              <section
                key={col.id}
                aria-label={`Coluna ${col.title}`}
                className={`bg-[#111827] border border-slate-800 border-t-2 ${style.borderTop} rounded-lg flex flex-col min-h-[280px] min-w-[300px] sm:min-w-[340px] lg:min-w-0 w-[86vw] sm:w-[360px] lg:w-auto snap-start shrink-0`}
              >
                <header className="px-4 py-3 border-b border-slate-800/80 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className={`text-sm font-semibold leading-tight ${style.headerText}`}>
                      {col.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1 leading-snug">{col.subtitle}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-xs font-mono font-semibold tabular-nums rounded border shrink-0 ${style.countBadge}`}
                  >
                    {col.cards.length}
                  </span>
                </header>

                <div className="p-3 space-y-3 flex-1">
                  {col.cards.length === 0 ? (
                    <div className="border border-dashed border-slate-800 rounded-md py-10 px-4 text-center space-y-2">
                      <p className="text-xs text-slate-500">
                        Nenhum membro na coluna {col.title}
                      </p>
                    </div>
                  ) : (
                    <>
                      {visibleCards.map((rec) => {
                        const effectiveDays = getEffectiveDiasRestantes(rec);
                        const reeleicaoNorm = normalizeReeleicao(rec.reeleicao);

                        return (
                          <article
                            key={`${rec.rowNumber}-${rec.colaborador}`}
                            className="bg-[#0F172A] border border-slate-800 hover:border-slate-700 rounded-md p-3.5 space-y-3 transition-colors"
                          >
                            {/* Top: Name + Reeleição badge */}
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="text-sm font-semibold text-white leading-snug min-w-0">
                                {rec.colaborador}
                              </h4>
                              <span
                                className={`px-2 py-0.5 text-[10px] font-semibold tracking-wide rounded whitespace-nowrap shrink-0 ${getReeleicaoBadgeClass(
                                  reeleicaoNorm
                                )}`}
                                title={`Reeleição: ${reeleicaoNorm}`}
                              >
                                {reeleicaoNorm}
                              </span>
                            </div>

                            {/* Metadata: Filial · Função · Setor (clean unboxed text) */}
                            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-relaxed">
                              <span className="text-slate-200 font-medium">
                                {rec.filial || 'Sem filial'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{rec.funcao || 'Função não informada'}</span>
                              <span aria-hidden="true">·</span>
                              <span>{rec.setor || 'Setor não informado'}</span>
                            </div>

                            {/* Dates & Days Remaining Strip */}
                            <div className="grid grid-cols-2 gap-2 text-xs bg-[#0B1120] border border-slate-800/80 rounded p-2.5">
                              <div>
                                <span className="block text-[10px] text-slate-500">
                                  Fim Estabilidade
                                </span>
                                <span className="font-mono tabular-nums text-slate-100 font-medium">
                                  {rec.fimEstabilidade || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-slate-500">
                                  Dias Restantes
                                </span>
                                <span
                                  className={`font-mono tabular-nums font-medium whitespace-nowrap ${style.daysText}`}
                                  title={formatDiasRestantesPtBr(effectiveDays)}
                                >
                                  {effectiveDays !== null
                                    ? `${effectiveDays.toLocaleString('pt-BR')} dias`
                                    : '—'}
                                </span>
                              </div>
                            </div>

                            {/* Footer: Posse info + Edit/Delete */}
                            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                              <span className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                                Posse: {rec.posseCipa || '—'}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setEditingRecord(rec)}
                                  disabled={saving}
                                  aria-label={`Editar membro ${rec.colaborador}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 rounded transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <Pencil className="w-3 h-3" aria-hidden="true" />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRequestDelete(rec)}
                                  disabled={saving}
                                  aria-label={`Excluir membro ${rec.colaborador}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-rose-300 hover:text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 rounded transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                                  Excluir
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}

                      {hiddenCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCols((prev) => ({ ...prev, [col.id]: true }))
                          }
                          className="w-full py-2 text-xs font-medium text-teal-400 hover:text-teal-300 bg-[#0B1120] border border-slate-800 hover:border-slate-700 rounded-md transition-colors cursor-pointer"
                        >
                          Mostrar mais (+{hiddenCount})
                        </button>
                      )}

                      {isExpanded && col.cards.length > INITIAL_KANBAN_LIMIT && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCols((prev) => ({ ...prev, [col.id]: false }))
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
      )}

      {/* TABLE VIEW */}
      {viewMode === 'tabela' && (
        <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-300">
                {records.length === 0
                  ? 'Nenhum membro cadastrado na aba Estabilidade.'
                  : 'Nenhum membro encontrado com os filtros selecionados.'}
              </p>
              <div className="flex items-center justify-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Novo Membro
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0F172A] text-[11px] font-semibold text-slate-400">
                      <th className="py-2.5 px-2.5 whitespace-nowrap">Colaborador</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Filial</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Função</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Setor</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Posse CIPA</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Fim Mandato</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Fim Estab.</th>
                      <th className="py-2.5 px-2 text-right whitespace-nowrap">Dias</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Status</th>
                      <th className="py-2.5 px-2 whitespace-nowrap">Reeleição</th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-xs">
                    {pageItems.map((rec) => {
                      const status = normalizeEstabilidadeStatus(
                        rec.statusEstabilidade,
                        rec.diasRestantes,
                        rec.fimEstabilidade
                      );
                      const reeleicao = normalizeReeleicao(rec.reeleicao);
                      const effectiveDays = getEffectiveDiasRestantes(rec);

                      return (
                        <tr
                          key={`${rec.rowNumber}-${rec.colaborador}`}
                          className="hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-2.5 px-2.5 font-medium text-white max-w-[200px] truncate">
                            <span title={rec.colaborador}>{rec.colaborador}</span>
                          </td>
                          <td className="py-2.5 px-2 text-slate-300 max-w-[115px] truncate">
                            <span title={rec.filial || 'Sem filial'}>
                              {rec.filial || <span className="text-slate-600">—</span>}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-slate-300 max-w-[125px] truncate">
                            <span title={rec.funcao || ''}>
                              {rec.funcao || <span className="text-slate-600">—</span>}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-slate-300 max-w-[130px] truncate">
                            <span title={rec.setor || ''}>
                              {rec.setor || <span className="text-slate-600">—</span>}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {rec.posseCipa || <span className="text-slate-600">—</span>}
                          </td>
                          <td className="py-2.5 px-2 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {rec.fimMandato || <span className="text-slate-600">—</span>}
                          </td>
                          <td className="py-2.5 px-2 font-mono tabular-nums text-slate-100 whitespace-nowrap">
                            {rec.fimEstabilidade || <span className="text-slate-600">—</span>}
                          </td>
                          <td
                            className={`py-2.5 px-2 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                              status === 'Vencido'
                                ? 'text-rose-300'
                                : status === 'A Vencer'
                                  ? 'text-amber-300'
                                  : 'text-emerald-300'
                            }`}
                            title={formatDiasRestantesPtBr(effectiveDays)}
                          >
                            {formatDiasRestantesShort(effectiveDays)}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded whitespace-nowrap ${getStatusBadgeClass(
                                status
                              )}`}
                            >
                              {status}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-semibold rounded whitespace-nowrap ${getReeleicaoBadgeClass(
                                reeleicao
                              )}`}
                            >
                              {reeleicao}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingRecord(rec)}
                                disabled={saving}
                                aria-label={`Editar membro ${rec.colaborador}`}
                                title="Editar"
                                className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestDelete(rec)}
                                disabled={saving}
                                aria-label={`Excluir membro ${rec.colaborador}`}
                                title="Excluir"
                                className="p-1.5 text-rose-400 hover:text-rose-200 hover:bg-rose-500/15 rounded transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono tabular-nums">
                    Página {safePage} de {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0F172A] border border-slate-800 rounded text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      Anterior
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0F172A] border border-slate-800 rounded text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      Próxima
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* MODAL: + NOVO MEMBRO / EDITAR MEMBRO */}
      {modalVisible && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="estabilidade-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="bg-[#111827] border border-slate-800 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <header className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 bg-[#0F172A]">
              <div>
                <h3 id="estabilidade-modal-title" className="text-base font-semibold text-white">
                  {editingRecord
                    ? `Editar Membro — ${editingRecord.colaborador}`
                    : 'Novo Membro — Estabilidade CIPA'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {editingRecord
                    ? `Atualizar registro da linha ${editingRecord.rowNumber} na planilha de Estabilidade.`
                    : 'Cadastrar membro da CIPA para controle automático de estabilidade e reeleição.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Fechar modal de estabilidade"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 text-xs font-medium rounded-md bg-rose-950/60 border border-rose-800 text-rose-200"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="estab-colaborador"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Colaborador <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="estab-colaborador"
                    type="text"
                    value={form.colaborador}
                    onChange={(e) => setForm((prev) => ({ ...prev, colaborador: e.target.value }))}
                    placeholder="Nome completo do cipeiro"
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="estab-filial"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Filial
                  </label>
                  <input
                    id="estab-filial"
                    type="text"
                    list="estabilidade-filiais-list"
                    value={form.filial}
                    onChange={(e) => setForm((prev) => ({ ...prev, filial: e.target.value }))}
                    placeholder="Ex: CD Matriz, Loja Bangu"
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                  />
                  <datalist id="estabilidade-filiais-list">
                    {allFilialSuggestions.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="estab-setor"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Setor
                  </label>
                  <input
                    id="estab-setor"
                    type="text"
                    value={form.setor}
                    onChange={(e) => setForm((prev) => ({ ...prev, setor: e.target.value }))}
                    placeholder="Ex: PRODUÇÃO, LOGÍSTICA"
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="estab-funcao"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Função
                  </label>
                  <input
                    id="estab-funcao"
                    type="text"
                    value={form.funcao}
                    onChange={(e) => setForm((prev) => ({ ...prev, funcao: e.target.value }))}
                    placeholder="Ex: Operador Logístico"
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="estab-reeleicao"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Reeleição
                  </label>
                  <select
                    id="estab-reeleicao"
                    value={form.reeleicao}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        reeleicao: e.target.value as EstabilidadeReeleicao,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-teal-500"
                  >
                    {ESTABILIDADE_REELEICAO_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="estab-posse"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Posse CIPA
                  </label>
                  <input
                    id="estab-posse"
                    type="date"
                    value={form.posseCipaIso}
                    onChange={(e) => handlePosseChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="estab-fim-mandato"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Fim do Mandato
                  </label>
                  <input
                    id="estab-fim-mandato"
                    type="date"
                    value={form.fimMandatoIso}
                    onChange={(e) => handleFimMandatoChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="estab-fim-estabilidade"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Fim da Estabilidade
                  </label>
                  <input
                    id="estab-fim-estabilidade"
                    type="date"
                    value={form.fimEstabilidadeIso}
                    onChange={(e) => handleFimEstabilidadeChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="estab-status"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Status Estabilidade
                  </label>
                  <select
                    id="estab-status"
                    value={form.statusEstabilidade}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        statusEstabilidade: e.target.value as EstabilidadeStatus,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-teal-500"
                  >
                    {ESTABILIDADE_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 bg-[#0B1120] border border-slate-800 rounded-md px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    Dias restantes calculados a partir do Fim da Estabilidade:
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-teal-300">
                    {form.diasRestantes !== ''
                      ? `${Number(form.diasRestantes).toLocaleString('pt-BR')} dias`
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  {editingRecord ? 'Salvar Alterações' : 'Cadastrar Membro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
