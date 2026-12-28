import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Droplets,
  FireExtinguisher,
  Flame,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BrigadistaFormInput,
  BrigadistaRecord,
  ExtintorFormInput,
  ExtintorInspecaoStatus,
  ExtintorRecord,
  ExtintorValidadeStatus,
  HidranteFormInput,
  HidranteRecord,
} from '../types/sst';
import { BrigadistasView } from './BrigadistasView';
import { HidrantesTab } from './HidrantesTab';
import { brToIsoDate, isoToBrDate } from '../utils/brigadistasHelpers';
import {
  EXTINTOR_CAPACIDADES,
  EXTINTOR_INSPECAO_OPTIONS,
  EXTINTOR_TIPOS,
  addYearsBrDate,
  computeExtintoresStats,
  deriveExtintorStatusValidade,
  extractExtintoresFiliais,
  extractExtintoresTipos,
  filterExtintores,
  isExtintorAvaria,
  normalizeExtintorValidadeStatus,
  type ExtintorInspecaoFilter,
  type ExtintorValidadeFilter,
} from '../utils/nr23Helpers';
import { exportToCsv } from '../utils/sstCalculations';

export type Nr23Tab = 'extintores' | 'hidrantes' | 'brigadistas';

interface Nr23ViewProps {
  records: ExtintorRecord[];
  hidrantes: HidranteRecord[];
  brigadistas: BrigadistaRecord[];
  knownFiliais?: string[];
  saving: boolean;
  isModalOpen: boolean;
  activeTab: Nr23Tab;
  onActiveTabChange: (tab: Nr23Tab) => void;
  onOpenCreate: () => void;
  onCloseModal: () => void;
  onRequestCreate: (data: ExtintorFormInput) => void;
  onRequestUpdate: (existing: ExtintorRecord, data: ExtintorFormInput) => void;
  onRequestDelete: (record: ExtintorRecord) => void;
  onRequestCreateHidrante: (data: HidranteFormInput) => void;
  onRequestUpdateHidrante: (existing: HidranteRecord, data: HidranteFormInput) => void;
  onRequestDeleteHidrante: (record: HidranteRecord) => void;
  onRequestCreateBrigadista: (data: BrigadistaFormInput) => void;
  onRequestUpdateBrigadista: (existing: BrigadistaRecord, data: BrigadistaFormInput) => void;
  onRequestDeleteBrigadista: (record: BrigadistaRecord) => void;
}

const PAGE_SIZE = 50;

interface FormState {
  idExtintor: string;
  filial: string;
  localizacao: string;
  tipo: string;
  capacidade: string;
  ultimaRecargaIso: string;
  validadeRecargaIso: string;
  validadeTesteHidrostaticoIso: string;
  statusInspecao: string;
  observacoes: string;
}

function createEmptyForm(): FormState {
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayBr = isoToBrDate(todayIso);
  return {
    idExtintor: '',
    filial: '',
    localizacao: '',
    tipo: EXTINTOR_TIPOS[0],
    capacidade: '6 kg',
    ultimaRecargaIso: todayIso,
    validadeRecargaIso: brToIsoDate(addYearsBrDate(todayBr, 1)),
    validadeTesteHidrostaticoIso: brToIsoDate(addYearsBrDate(todayBr, 5)),
    statusInspecao: 'OK',
    observacoes: '',
  };
}

function getValidadeBadgeClasses(status: ExtintorValidadeStatus): string {
  switch (status) {
    case 'Vencido':
      return 'bg-rose-500/15 text-rose-300 border border-rose-500/35';
    case 'A Vencer (30d)':
      return 'bg-amber-500/15 text-amber-300 border border-amber-500/35';
    default:
      return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35';
  }
}

function getInspecaoBadgeClasses(statusInspecao: string): string {
  if (!isExtintorAvaria(statusInspecao)) {
    return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35';
  }
  const lower = statusInspecao.toLowerCase();
  if (lower.includes('recarga')) {
    return 'bg-sky-500/15 text-sky-300 border border-sky-500/35';
  }
  if (lower.includes('vencid') || lower.includes('despressuriz')) {
    return 'bg-rose-500/15 text-rose-300 border border-rose-500/35';
  }
  return 'bg-orange-500/15 text-orange-300 border border-orange-500/35';
}

export function Nr23View({
  records,
  hidrantes,
  brigadistas,
  knownFiliais = [],
  saving,
  isModalOpen,
  activeTab,
  onActiveTabChange,
  onOpenCreate,
  onCloseModal,
  onRequestCreate,
  onRequestUpdate,
  onRequestDelete,
  onRequestCreateHidrante,
  onRequestUpdateHidrante,
  onRequestDeleteHidrante,
  onRequestCreateBrigadista,
  onRequestUpdateBrigadista,
  onRequestDeleteBrigadista,
}: Nr23ViewProps) {
  const [search, setSearch] = useState('');
  const [filialFilter, setFilialFilter] = useState('Todas');
  const [tipoFilter, setTipoFilter] = useState('Todos');
  const [statusValidadeFilter, setStatusValidadeFilter] =
    useState<ExtintorValidadeFilter>('Todos');
  const [statusInspecaoFilter, setStatusInspecaoFilter] =
    useState<ExtintorInspecaoFilter>('Todos');
  const [page, setPage] = useState(1);

  const [editingRecord, setEditingRecord] = useState<ExtintorRecord | null>(null);
  const [formState, setFormState] = useState<FormState>(() => createEmptyForm());
  const [datesManuallyEdited, setDatesManuallyEdited] = useState(false);

  const showModal = (isModalOpen && activeTab === 'extintores') || editingRecord !== null;

  const stats = useMemo(() => computeExtintoresStats(records), [records]);
  const filiais = useMemo(() => extractExtintoresFiliais(records), [records]);
  const tipos = useMemo(() => extractExtintoresTipos(records), [records]);

  const branchSuggestions = useMemo(() => {
    const set = new Set<string>([...filiais, ...knownFiliais]);
    return Array.from(set)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [filiais, knownFiliais]);

  const filtered = useMemo(
    () =>
      filterExtintores(records, {
        search,
        filial: filialFilter,
        tipo: tipoFilter,
        statusValidade: statusValidadeFilter,
        statusInspecao: statusInspecaoFilter,
      }),
    [records, search, filialFilter, tipoFilter, statusValidadeFilter, statusInspecaoFilter]
  );

  useEffect(() => {
    setPage(1);
  }, [search, filialFilter, tipoFilter, statusValidadeFilter, statusInspecaoFilter, records.length]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageItems = useMemo(
    () => filtered.slice(pageStart, pageStart + PAGE_SIZE),
    [filtered, pageStart]
  );

  useEffect(() => {
    if (isModalOpen && activeTab === 'extintores' && !editingRecord) {
      setFormState(createEmptyForm());
      setDatesManuallyEdited(false);
    }
  }, [isModalOpen, activeTab, editingRecord]);

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        setEditingRecord(null);
        onCloseModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal, saving, onCloseModal]);

  const handleOpenEdit = (record: ExtintorRecord) => {
    setEditingRecord(record);
    setDatesManuallyEdited(true);
    setFormState({
      idExtintor: record.idExtintor || '',
      filial: record.filial || '',
      localizacao: record.localizacao || '',
      tipo: record.tipo || EXTINTOR_TIPOS[0],
      capacidade: record.capacidade || '6 kg',
      ultimaRecargaIso: brToIsoDate(record.ultimaRecarga),
      validadeRecargaIso: brToIsoDate(record.validadeRecarga),
      validadeTesteHidrostaticoIso: brToIsoDate(record.validadeTesteHidrostatico),
      statusInspecao: record.statusInspecao || 'OK',
      observacoes: record.observacoes || '',
    });
  };

  const handleCloseModal = () => {
    setEditingRecord(null);
    onCloseModal();
  };

  const handleUltimaRecargaChange = (isoValue: string) => {
    setFormState((prev) => {
      let nextValRecarga = prev.validadeRecargaIso;
      let nextValHidro = prev.validadeTesteHidrostaticoIso;
      if (!datesManuallyEdited && isoValue) {
        const br = isoToBrDate(isoValue);
        nextValRecarga = brToIsoDate(addYearsBrDate(br, 1));
        nextValHidro = brToIsoDate(addYearsBrDate(br, 5));
      }
      return {
        ...prev,
        ultimaRecargaIso: isoValue,
        validadeRecargaIso: nextValRecarga,
        validadeTesteHidrostaticoIso: nextValHidro,
      };
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const filial = formState.filial.trim();
    const localizacao = formState.localizacao.trim();
    if (!filial || !localizacao) return;

    const validadeRecargaBr = formState.validadeRecargaIso
      ? isoToBrDate(formState.validadeRecargaIso)
      : '';

    const payload: ExtintorFormInput = {
      idExtintor: formState.idExtintor.trim(),
      filial,
      localizacao,
      tipo: formState.tipo.trim(),
      capacidade: formState.capacidade.trim(),
      ultimaRecarga: formState.ultimaRecargaIso ? isoToBrDate(formState.ultimaRecargaIso) : '',
      validadeRecarga: validadeRecargaBr,
      validadeTesteHidrostatico: formState.validadeTesteHidrostaticoIso
        ? isoToBrDate(formState.validadeTesteHidrostaticoIso)
        : '',
      statusInspecao: formState.statusInspecao || 'OK',
      statusValidade: deriveExtintorStatusValidade(validadeRecargaBr),
      observacoes: formState.observacoes.trim(),
    };

    if (editingRecord) {
      const target = editingRecord;
      handleCloseModal();
      onRequestUpdate(target, payload);
    } else {
      handleCloseModal();
      onRequestCreate(payload);
    }
  };

  const handleExportCsv = () => {
    const csv = exportToCsv(
      [
        'ID / Nº',
        'Filial',
        'Localização',
        'Tipo',
        'Capacidade',
        'Última Recarga',
        'Validade Recarga',
        'Teste Hidrostático',
        'Status Inspeção',
        'Status Validade',
        'Observações',
      ],
      filtered.map((r) => [
        r.idExtintor,
        r.filial,
        r.localizacao,
        r.tipo,
        r.capacidade,
        r.ultimaRecarga,
        r.validadeRecarga,
        r.validadeTesteHidrostatico,
        r.statusInspecao,
        normalizeExtintorValidadeStatus(r.statusValidade),
        r.observacoes,
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nr23-extintores-sms-dom-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    filialFilter !== 'Todas' ||
    tipoFilter !== 'Todos' ||
    statusValidadeFilter !== 'Todos' ||
    statusInspecaoFilter !== 'Todos';

  const clearFilters = () => {
    setSearch('');
    setFilialFilter('Todas');
    setTipoFilter('Todos');
    setStatusValidadeFilter('Todos');
    setStatusInspecaoFilter('Todos');
  };

  return (
    <div className="space-y-6">
      {/* Internal Tab Navigation: Extintores | Hidrantes | Brigadistas */}
      <div
        role="tablist"
        aria-label="Seções do módulo NR-23"
        className="flex flex-nowrap items-center gap-2 overflow-x-auto scroll-smooth border-b border-slate-800 pb-3 -mx-1 px-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'extintores'}
          onClick={() => onActiveTabChange('extintores')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'extintores'
              ? 'bg-teal-500/15 text-teal-200 border-teal-500/40'
              : 'bg-[#111827] text-slate-300 hover:text-white border-slate-800 hover:border-slate-700'
          }`}
        >
          <FireExtinguisher className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
          Extintores
          <span className="font-mono tabular-nums text-xs opacity-80">({stats.total})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'hidrantes'}
          onClick={() => onActiveTabChange('hidrantes')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'hidrantes'
              ? 'bg-teal-500/15 text-teal-200 border-teal-500/40'
              : 'bg-[#111827] text-slate-300 hover:text-white border-slate-800 hover:border-slate-700'
          }`}
        >
          <Droplets className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          Hidrantes
          <span className="font-mono tabular-nums text-xs opacity-80">({hidrantes.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'brigadistas'}
          onClick={() => onActiveTabChange('brigadistas')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'brigadistas'
              ? 'bg-teal-500/15 text-teal-200 border-teal-500/40'
              : 'bg-[#111827] text-slate-300 hover:text-white border-slate-800 hover:border-slate-700'
          }`}
        >
          <Flame className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
          Brigadistas
          <span className="font-mono tabular-nums text-xs opacity-80">({brigadistas.length})</span>
        </button>
      </div>

      {activeTab === 'hidrantes' ? (
        /* Aba 2: Hidrantes (Ativa e Conectada) */
        <HidrantesTab
          records={hidrantes}
          knownFiliais={knownFiliais}
          saving={saving}
          isModalOpen={isModalOpen}
          onCloseModal={onCloseModal}
          onRequestCreate={onRequestCreateHidrante}
          onRequestUpdate={onRequestUpdateHidrante}
          onRequestDelete={onRequestDeleteHidrante}
        />
      ) : activeTab === 'brigadistas' ? (
        /* Aba 3: Brigadistas (Integrada ao módulo NR-23) */
        <div role="tabpanel" aria-label="Controle de Brigadistas NR-23">
          <BrigadistasView
            records={brigadistas}
            saving={saving}
            isModalOpen={isModalOpen}
            onOpenCreate={onOpenCreate}
            onCloseModal={onCloseModal}
            onRequestCreate={onRequestCreateBrigadista}
            onRequestUpdate={onRequestUpdateBrigadista}
            onRequestDelete={onRequestDeleteBrigadista}
          />
        </div>
      ) : (
        /* Aba 1: Extintores */
        <div role="tabpanel" aria-label="Controle de Extintores NR-23" className="space-y-6">
          {/* 5 Top KPI Summary Cards */}
          <section aria-label="Resumo de Extintores">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              <button
                type="button"
                onClick={() => {
                  setStatusValidadeFilter('Todos');
                  setStatusInspecaoFilter('Todos');
                }}
                className={`text-left bg-[#111827] border rounded-xl p-4 transition-colors cursor-pointer ${
                  statusValidadeFilter === 'Todos' && statusInspecaoFilter === 'Todos'
                    ? 'border-teal-500/60 ring-1 ring-teal-500/30'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-400">Total de Extintores</p>
                  <FireExtinguisher className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-white font-mono tabular-nums">
                  {stats.total}
                </p>
                <p className="mt-1.5 text-xs text-slate-400 font-mono tabular-nums">
                  {stats.filiaisCount} {stats.filiaisCount === 1 ? 'filial' : 'filiais'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusInspecaoFilter('Todos');
                  setStatusValidadeFilter((prev) => (prev === 'Válido' ? 'Todos' : 'Válido'));
                }}
                className={`text-left bg-[#111827] border rounded-xl p-4 transition-colors cursor-pointer ${
                  statusValidadeFilter === 'Válido'
                    ? 'border-emerald-500/60 ring-1 ring-emerald-500/30'
                    : 'border-slate-800 hover:border-emerald-500/40'
                }`}
              >
                <p className="text-xs font-medium text-slate-400">Válidos</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-emerald-300 font-mono tabular-nums">
                  {stats.validos}
                </p>
                <p className="mt-1.5 text-xs text-slate-400 font-mono tabular-nums">
                  {stats.total > 0 ? Math.round((stats.validos / stats.total) * 100) : 0}% em dia
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusInspecaoFilter('Todos');
                  setStatusValidadeFilter((prev) =>
                    prev === 'A Vencer (30d)' ? 'Todos' : 'A Vencer (30d)'
                  );
                }}
                className={`text-left bg-[#111827] border rounded-xl p-4 transition-colors cursor-pointer ${
                  statusValidadeFilter === 'A Vencer (30d)'
                    ? 'border-amber-500/60 ring-1 ring-amber-500/30'
                    : 'border-slate-800 hover:border-amber-500/40'
                }`}
              >
                <p className="text-xs font-medium text-slate-400">A Vencer (30d)</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-amber-300 font-mono tabular-nums">
                  {stats.aVencer}
                </p>
                <p className="mt-1.5 text-xs text-slate-400">Recarga preventiva</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusInspecaoFilter('Todos');
                  setStatusValidadeFilter((prev) => (prev === 'Vencido' ? 'Todos' : 'Vencido'));
                }}
                className={`text-left bg-[#111827] border rounded-xl p-4 transition-colors cursor-pointer ${
                  statusValidadeFilter === 'Vencido'
                    ? 'border-rose-500/60 ring-1 ring-rose-500/30'
                    : 'border-slate-800 hover:border-rose-500/40'
                }`}
              >
                <p className="text-xs font-medium text-slate-400">Vencidos</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-rose-300 font-mono tabular-nums">
                  {stats.vencidos}
                </p>
                <p className="mt-1.5 text-xs text-slate-400">Troca imediata</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusValidadeFilter('Todos');
                  setStatusInspecaoFilter((prev) =>
                    prev === 'Com Avaria' ? 'Todos' : 'Com Avaria'
                  );
                }}
                className={`text-left bg-[#111827] border rounded-xl p-4 transition-colors cursor-pointer ${
                  statusInspecaoFilter === 'Com Avaria'
                    ? 'border-orange-500/60 ring-1 ring-orange-500/30'
                    : 'border-slate-800 hover:border-orange-500/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-400">Com Avaria / Pendência</p>
                  <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-orange-300 font-mono tabular-nums">
                  {stats.comAvaria}
                </p>
                <p className="mt-1.5 text-xs text-slate-400">Inspeção diferente de OK</p>
              </button>
            </div>
          </section>

          {/* Filters, Search & Actions Toolbar */}
          <section
            aria-label="Filtros e ações de Extintores"
            className="bg-[#111827] border border-slate-800 rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              {/* Search */}
              <div className="relative flex-1 min-w-[220px]">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por ID, Localização ou Observações..."
                  aria-label="Buscar extintor por ID, localização ou observações"
                  className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm text-slate-100 placeholder-slate-500 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Limpar busca"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white border border-slate-700 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filtered.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0F172A] border border-slate-700 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Exportar CSV
                </button>

                <button
                  type="button"
                  onClick={onOpenCreate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Novo Extintor
                </button>
              </div>
            </div>

            {/* Dropdown Filters Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <select
                value={filialFilter}
                onChange={(e) => setFilialFilter(e.target.value)}
                aria-label="Filtrar extintores por Filial"
                className="px-3 py-2 text-xs sm:text-sm text-slate-200 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400"
              >
                <option value="Todas">Todas as filiais ({filiais.length})</option>
                {filiais.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>

              <select
                value={tipoFilter}
                onChange={(e) => setTipoFilter(e.target.value)}
                aria-label="Filtrar extintores por Tipo"
                className="px-3 py-2 text-xs sm:text-sm text-slate-200 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400"
              >
                <option value="Todos">Todos os tipos</option>
                {tipos.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                value={statusValidadeFilter}
                onChange={(e) =>
                  setStatusValidadeFilter(e.target.value as ExtintorValidadeFilter)
                }
                aria-label="Filtrar extintores por Status Validade"
                className="px-3 py-2 text-xs sm:text-sm text-slate-200 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400"
              >
                <option value="Todos">Validade: Todos</option>
                <option value="Válido">Válido</option>
                <option value="A Vencer (30d)">A Vencer (30d)</option>
                <option value="Vencido">Vencido</option>
              </select>

              <select
                value={statusInspecaoFilter}
                onChange={(e) => setStatusInspecaoFilter(e.target.value)}
                aria-label="Filtrar extintores por Status Inspeção"
                className="px-3 py-2 text-xs sm:text-sm text-slate-200 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400"
              >
                <option value="Todos">Inspeção: Todos</option>
                <option value="OK">OK</option>
                <option value="Com Avaria">Com Avaria / Pendência</option>
                {EXTINTOR_INSPECAO_OPTIONS.filter((s) => s !== 'OK').map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* Responsive Table */}
          <section
            aria-label="Inventário de Extintores NR-23"
            className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-white">Inventário de Extintores</h2>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  ({filtered.length} {filtered.length === 1 ? 'equipamento' : 'equipamentos'})
                </span>
              </div>
              {totalPages > 1 && (
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  Página {safePage} de {totalPages}
                </span>
              )}
            </div>

            {filtered.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-medium text-slate-200">
                  Nenhum extintor encontrado com os filtros atuais.
                </p>
                <p className="text-xs text-slate-400">
                  Ajuste os filtros ou clique em Novo Extintor para cadastrar um equipamento.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-[#0F172A] text-xs font-medium text-slate-400">
                        <th className="py-2.5 px-3 whitespace-nowrap">ID / Nº</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Filial</th>
                        <th className="py-2.5 px-3">Localização</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Tipo / Cap.</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Val. Recarga</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Teste Hidro.</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Inspeção</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Validade</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 text-xs sm:text-[13px]">
                      {pageItems.map((rec) => {
                        const valStatus = normalizeExtintorValidadeStatus(rec.statusValidade);
                        const inspStatus = rec.statusInspecao || 'OK';
                        return (
                          <tr
                            key={`${rec.rowNumber}-${rec.idExtintor}`}
                            className="hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-teal-300 whitespace-nowrap">
                              {rec.idExtintor || '—'}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-slate-200 whitespace-nowrap">
                              {rec.filial || '—'}
                            </td>
                            <td className="py-2.5 px-3 max-w-[230px]">
                              <div className="font-medium text-white leading-snug">
                                {rec.localizacao || '—'}
                              </div>
                              {rec.observacoes && (
                                <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                                  {rec.observacoes}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-medium text-slate-100">{rec.tipo || '—'}</div>
                              <div className="text-[11px] font-mono tabular-nums text-slate-400">
                                {rec.capacidade || '—'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                              <div className="text-slate-100">{rec.validadeRecarga || '—'}</div>
                              {rec.ultimaRecarga && (
                                <div className="text-[11px] text-slate-400">
                                  Rec: {rec.ultimaRecarga}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-300 whitespace-nowrap">
                              {rec.validadeTesteHidrostatico || '—'}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${getInspecaoBadgeClasses(
                                  inspStatus
                                )}`}
                              >
                                {inspStatus}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${getValidadeBadgeClasses(
                                  valStatus
                                )}`}
                              >
                                {valStatus}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleOpenEdit(rec)}
                                  aria-label={`Editar ${rec.idExtintor || rec.localizacao}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-200 hover:text-white bg-[#0F172A] hover:bg-slate-800 border border-slate-700/80 rounded transition-colors cursor-pointer disabled:opacity-40"
                                >
                                  <Pencil className="w-3 h-3 text-teal-400" aria-hidden="true" />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => onRequestDelete(rec)}
                                  aria-label={`Excluir ${rec.idExtintor || rec.localizacao}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-rose-300 hover:text-rose-200 bg-rose-950/30 hover:bg-rose-950/60 border border-rose-800/60 rounded transition-colors cursor-pointer disabled:opacity-40"
                                >
                                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                                  Excluir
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
                  <div className="px-5 py-3.5 border-t border-slate-800 bg-[#0F172A]/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
                    <span className="font-mono tabular-nums">
                      Mostrando {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, filtered.length)}{' '}
                      de {filtered.length} extintores
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-slate-200 bg-[#111827] border border-slate-700 hover:bg-slate-800 rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        Anterior
                      </button>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-slate-200 bg-[#111827] border border-slate-700 hover:bg-slate-800 rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Próxima
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {/* Create / Edit Extintor Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="extintor-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) {
              handleCloseModal();
            }
          }}
        >
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#111827] border border-slate-700 rounded-xl shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 sticky top-0 bg-[#111827] z-10">
              <div className="flex items-center gap-2.5">
                <FireExtinguisher className="w-5 h-5 text-red-400 shrink-0" aria-hidden="true" />
                <div>
                  <h2 id="extintor-modal-title" className="text-base font-semibold text-white">
                    {editingRecord ? `Editar Extintor ${editingRecord.idExtintor}` : 'Novo Extintor'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {editingRecord
                      ? `Editando linha ${editingRecord.rowNumber} da planilha Extintores`
                      : 'Deixe ID / Nº em branco para gerar automaticamente EXT-XXX'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Fechar modal"
                className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ext-id"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    ID / Nº Extintor <span className="text-slate-500 font-normal">(opcional)</span>
                  </label>
                  <input
                    id="ext-id"
                    type="text"
                    value={formState.idExtintor}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, idExtintor: e.target.value }))
                    }
                    placeholder="Auto (EXT-XXX)"
                    className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ext-filial"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Filial *
                  </label>
                  <input
                    id="ext-filial"
                    type="text"
                    required
                    list="nr23-filiais-list"
                    value={formState.filial}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, filial: e.target.value }))
                    }
                    placeholder="Ex: Campo Grande"
                    className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  />
                  <datalist id="nr23-filiais-list">
                    {branchSuggestions.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="ext-localizacao"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Localização / Setor *
                  </label>
                  <input
                    id="ext-localizacao"
                    type="text"
                    required
                    value={formState.localizacao}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, localizacao: e.target.value }))
                    }
                    placeholder="Ex: Corredor Central - Frente de Caixa"
                    className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ext-tipo"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Tipo *
                  </label>
                  <select
                    id="ext-tipo"
                    value={formState.tipo}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, tipo: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm text-white bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  >
                    {EXTINTOR_TIPOS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                    {!EXTINTOR_TIPOS.includes(formState.tipo as (typeof EXTINTOR_TIPOS)[number]) &&
                      formState.tipo && <option value={formState.tipo}>{formState.tipo}</option>}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ext-capacidade"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Capacidade *
                  </label>
                  <select
                    id="ext-capacidade"
                    value={formState.capacidade}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, capacidade: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm text-white bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  >
                    {EXTINTOR_CAPACIDADES.map((cap) => (
                      <option key={cap} value={cap}>
                        {cap}
                      </option>
                    ))}
                    {!EXTINTOR_CAPACIDADES.includes(
                      formState.capacidade as (typeof EXTINTOR_CAPACIDADES)[number]
                    ) &&
                      formState.capacidade && (
                        <option value={formState.capacidade}>{formState.capacidade}</option>
                      )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ext-ultima-recarga"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Última Recarga
                  </label>
                  <input
                    id="ext-ultima-recarga"
                    type="date"
                    value={formState.ultimaRecargaIso}
                    onChange={(e) => handleUltimaRecargaChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-white bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ext-validade-recarga"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Validade Recarga
                  </label>
                  <input
                    id="ext-validade-recarga"
                    type="date"
                    value={formState.validadeRecargaIso}
                    onChange={(e) => {
                      setDatesManuallyEdited(true);
                      setFormState((prev) => ({ ...prev, validadeRecargaIso: e.target.value }));
                    }}
                    className="w-full px-3 py-2 text-sm text-white bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ext-teste-hidro"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Validade Teste Hidrostático
                  </label>
                  <input
                    id="ext-teste-hidro"
                    type="date"
                    value={formState.validadeTesteHidrostaticoIso}
                    onChange={(e) => {
                      setDatesManuallyEdited(true);
                      setFormState((prev) => ({
                        ...prev,
                        validadeTesteHidrostaticoIso: e.target.value,
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm text-white bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ext-status-inspecao"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Status Inspeção
                  </label>
                  <select
                    id="ext-status-inspecao"
                    value={formState.statusInspecao}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        statusInspecao: e.target.value as ExtintorInspecaoStatus,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm text-white bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  >
                    {EXTINTOR_INSPECAO_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="ext-observacoes"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Observações
                  </label>
                  <textarea
                    id="ext-observacoes"
                    rows={3}
                    value={formState.observacoes}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, observacoes: e.target.value }))
                    }
                    placeholder="Ex: Lacre intacto, manômetro na faixa verde, sinalização conforme NR-23..."
                    className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#0F172A] border border-slate-700 hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  {editingRecord ? 'Salvar Alterações' : 'Cadastrar Extintor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
