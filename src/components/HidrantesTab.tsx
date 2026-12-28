import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Droplets,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  HidranteFormInput,
  HidranteInspecaoStatus,
  HidranteRecord,
  HidranteValidadeStatus,
} from '../types/sst';
import { brToIsoDate, isoToBrDate } from '../utils/brigadistasHelpers';
import {
  HIDRANTE_CHAVE_STORZ_OPTIONS,
  HIDRANTE_COMPRIMENTOS,
  HIDRANTE_DIAMETROS,
  HIDRANTE_INSPECAO_OPTIONS,
  HIDRANTE_TIPOS_ESGUICHO,
  HIDRANTE_TIPOS_MANGUEIRA,
  addYearsBrDate,
  computeHidrantesStats,
  deriveHidranteStatusValidade,
  extractHidrantesChavesStorz,
  extractHidrantesEsguichos,
  extractHidrantesFiliais,
  filterHidrantes,
  isChaveStorzMissing,
  isHidranteAvaria,
  normalizeHidranteValidadeStatus,
  type HidranteInspecaoFilter,
  type HidranteValidadeFilter,
} from '../utils/nr23Helpers';
import { exportToCsv } from '../utils/sstCalculations';

interface HidrantesTabProps {
  records: HidranteRecord[];
  knownFiliais?: string[];
  saving: boolean;
  isModalOpen?: boolean;
  onCloseModal?: () => void;
  onRequestCreate: (data: HidranteFormInput) => void;
  onRequestUpdate: (existing: HidranteRecord, data: HidranteFormInput) => void;
  onRequestDelete: (record: HidranteRecord) => void;
}

const PAGE_SIZE = 50;

interface HidranteFormState {
  idHidrante: string;
  filial: string;
  localizacao: string;
  tipoMangueira: string;
  comprimento: string;
  diametro: string;
  tipoEsguicho: string;
  chaveStorz: string;
  ultimoTesteIso: string;
  validadeTesteIso: string;
  statusInspecao: string;
  observacoes: string;
}

function getTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function createEmptyFormState(): HidranteFormState {
  const todayIso = getTodayIso();
  const todayBr = isoToBrDate(todayIso);
  return {
    idHidrante: '',
    filial: '',
    localizacao: '',
    tipoMangueira: 'Tipo 2 (Comercial)',
    comprimento: '15 m',
    diametro: '1.1/2"',
    tipoEsguicho: 'Regulável',
    chaveStorz: 'Sim (1.1/2" e 2.1/2")',
    ultimoTesteIso: todayIso,
    validadeTesteIso: brToIsoDate(addYearsBrDate(todayBr, 1)),
    statusInspecao: 'OK',
    observacoes: '',
  };
}

function recordToFormState(rec: HidranteRecord): HidranteFormState {
  return {
    idHidrante: rec.idHidrante || '',
    filial: rec.filial || '',
    localizacao: rec.localizacao || '',
    tipoMangueira: rec.tipoMangueira || 'Tipo 2 (Comercial)',
    comprimento: rec.comprimento || '15 m',
    diametro: rec.diametro || '1.1/2"',
    tipoEsguicho: rec.tipoEsguicho || 'Regulável',
    chaveStorz: rec.chaveStorz || 'Sim (1.1/2" e 2.1/2")',
    ultimoTesteIso: brToIsoDate(rec.ultimoTesteHidrostatico),
    validadeTesteIso: brToIsoDate(rec.validadeTeste),
    statusInspecao: rec.statusInspecao || 'OK',
    observacoes: rec.observacoes || '',
  };
}

function getValidadeBadgeClass(status: HidranteValidadeStatus): string {
  if (status === 'Vencido') {
    return 'bg-rose-500/15 text-rose-300 border border-rose-500/40';
  }
  if (status === 'A Vencer (30d)') {
    return 'bg-amber-500/15 text-amber-300 border border-amber-500/40';
  }
  return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
}

function getInspecaoBadgeClass(statusInspecao: string): string {
  if (!isHidranteAvaria(statusInspecao)) {
    return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
  }
  const n = statusInspecao
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (n.includes('manutencao')) {
    return 'bg-sky-500/15 text-sky-300 border border-sky-500/40';
  }
  if (n.includes('lacre') || n.includes('obstruid')) {
    return 'bg-amber-500/15 text-amber-300 border border-amber-500/40';
  }
  return 'bg-rose-500/15 text-rose-300 border border-rose-500/40';
}

function mergeSelectOptions(base: readonly string[], current: string): string[] {
  const list = [...base];
  const trimmed = current.trim();
  if (trimmed && !list.includes(trimmed)) {
    list.push(trimmed);
  }
  return list;
}

export function HidrantesTab({
  records,
  knownFiliais = [],
  saving,
  isModalOpen = false,
  onCloseModal,
  onRequestCreate,
  onRequestUpdate,
  onRequestDelete,
}: HidrantesTabProps) {
  const [search, setSearch] = useState('');
  const [filialFilter, setFilialFilter] = useState('Todas');
  const [esguichoFilter, setEsguichoFilter] = useState('Todos');
  const [chaveStorzFilter, setChaveStorzFilter] = useState('Todos');
  const [statusValidadeFilter, setStatusValidadeFilter] =
    useState<HidranteValidadeFilter>('Todos');
  const [statusInspecaoFilter, setStatusInspecaoFilter] =
    useState<HidranteInspecaoFilter>('Todos');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<HidranteRecord | null>(null);
  const [form, setForm] = useState<HidranteFormState>(() => createEmptyFormState());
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

  const stats = useMemo(() => computeHidrantesStats(records), [records]);
  const filiais = useMemo(() => extractHidrantesFiliais(records), [records]);
  const esguichoOptions = useMemo(() => extractHidrantesEsguichos(records), [records]);
  const chaveStorzOptions = useMemo(() => extractHidrantesChavesStorz(records), [records]);

  const allFilialSuggestions = useMemo(() => {
    const set = new Set<string>([...filiais, ...knownFiliais]);
    return Array.from(set)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [filiais, knownFiliais]);

  const inspecaoFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const opt of HIDRANTE_INSPECAO_OPTIONS) {
      map.set(opt.toLowerCase(), opt);
    }
    for (const r of records) {
      const s = r.statusInspecao.trim();
      if (s && !map.has(s.toLowerCase())) {
        map.set(s.toLowerCase(), s);
      }
    }
    return Array.from(map.values());
  }, [records]);

  const filtered = useMemo(
    () =>
      filterHidrantes(records, {
        search,
        filial: filialFilter,
        tipoEsguicho: esguichoFilter,
        chaveStorz: chaveStorzFilter,
        statusValidade: statusValidadeFilter,
        statusInspecao: statusInspecaoFilter,
      }),
    [
      records,
      search,
      filialFilter,
      esguichoFilter,
      chaveStorzFilter,
      statusValidadeFilter,
      statusInspecaoFilter,
    ]
  );

  useEffect(() => {
    setPage(1);
  }, [
    search,
    filialFilter,
    esguichoFilter,
    chaveStorzFilter,
    statusValidadeFilter,
    statusInspecaoFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    filialFilter !== 'Todas' ||
    esguichoFilter !== 'Todos' ||
    chaveStorzFilter !== 'Todos' ||
    statusValidadeFilter !== 'Todos' ||
    statusInspecaoFilter !== 'Todos';

  const clearFilters = () => {
    setSearch('');
    setFilialFilter('Todas');
    setEsguichoFilter('Todos');
    setChaveStorzFilter('Todos');
    setStatusValidadeFilter('Todos');
    setStatusInspecaoFilter('Todos');
  };

  const closeModal = () => {
    setCreateOpen(false);
    setEditingRecord(null);
    setFormError(null);
    onCloseModal?.();
  };

  const handleUltimoTesteChange = (isoValue: string) => {
    const brValue = isoToBrDate(isoValue);
    const suggestedValidade = brValue ? brToIsoDate(addYearsBrDate(brValue, 1)) : '';
    setForm((prev) => ({
      ...prev,
      ultimoTesteIso: isoValue,
      validadeTesteIso: suggestedValidade || prev.validadeTesteIso,
    }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const filialClean = form.filial.trim();
    const localizacaoClean = form.localizacao.trim();

    if (!filialClean) {
      setFormError('Informe a Filial do hidrante.');
      return;
    }
    if (!localizacaoClean) {
      setFormError('Informe a Localização / Setor do hidrante.');
      return;
    }

    const ultimoTesteBr = isoToBrDate(form.ultimoTesteIso);
    const validadeTesteBr = isoToBrDate(form.validadeTesteIso);
    const derivedStatus = validadeTesteBr
      ? deriveHidranteStatusValidade(validadeTesteBr)
      : 'Válido';

    const payload: HidranteFormInput = {
      idHidrante: form.idHidrante.trim(),
      filial: filialClean,
      localizacao: localizacaoClean,
      tipoMangueira: form.tipoMangueira.trim() || 'Tipo 2 (Comercial)',
      comprimento: form.comprimento.trim() || '15 m',
      diametro: form.diametro.trim() || '1.1/2"',
      tipoEsguicho: form.tipoEsguicho.trim() || 'Regulável',
      chaveStorz: form.chaveStorz.trim() || 'Sim (1.1/2" e 2.1/2")',
      ultimoTesteHidrostatico: ultimoTesteBr,
      validadeTeste: validadeTesteBr,
      statusInspecao: (form.statusInspecao.trim() || 'OK') as HidranteInspecaoStatus,
      statusValidade: derivedStatus,
      observacoes: form.observacoes.trim(),
    };

    if (editingRecord) {
      const target = editingRecord;
      closeModal();
      onRequestUpdate(target, payload);
    } else {
      closeModal();
      onRequestCreate(payload);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'ID / Nº',
      'Filial',
      'Localização',
      'Tipo Mangueira',
      'Comprimento',
      'Diâmetro',
      'Tipo de Esguicho',
      'Chave Storz',
      'Último Teste Hidrostático',
      'Validade Teste',
      'Status Inspeção',
      'Status Validade',
      'Observações',
    ];
    const rows = filtered.map((r) => [
      r.idHidrante,
      r.filial,
      r.localizacao,
      r.tipoMangueira,
      r.comprimento,
      r.diametro,
      r.tipoEsguicho,
      r.chaveStorz,
      r.ultimoTesteHidrostatico,
      r.validadeTeste,
      r.statusInspecao,
      normalizeHidranteValidadeStatus(r.statusValidade),
      r.observacoes,
    ]);
    const csv = exportToCsv(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nr23-hidrantes-${getTodayIso()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div role="tabpanel" aria-label="Controle de Hidrantes NR-23" className="space-y-6">
      {/* 5 Top KPI Summary Cards */}
      <section aria-label="Resumo de Hidrantes">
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
              <p className="text-xs font-medium text-slate-400">Total de Hidrantes</p>
              <Droplets className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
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
            <p className="mt-1.5 text-xs text-slate-400">Teste preventivo</p>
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
            <p className="mt-2 text-3xl font-semibold tracking-tight text-rose-400 font-mono tabular-nums">
              {stats.vencidos}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">Teste imediato</p>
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
        aria-label="Filtros e ações de Hidrantes"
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
              aria-label="Buscar hidrante por ID, localização ou observações"
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm text-slate-100 placeholder-slate-500 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpar busca de hidrantes"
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
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Novo Hidrante
            </button>
          </div>
        </div>

        {/* 5 Dropdown Filters Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <select
            value={filialFilter}
            onChange={(e) => setFilialFilter(e.target.value)}
            aria-label="Filtrar hidrantes por Filial"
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
            value={esguichoFilter}
            onChange={(e) => setEsguichoFilter(e.target.value)}
            aria-label="Filtrar hidrantes por Tipo de Esguicho"
            className="px-3 py-2 text-xs sm:text-sm text-slate-200 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400"
          >
            <option value="Todos">Esguicho: Todos</option>
            {esguichoOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <select
            value={chaveStorzFilter}
            onChange={(e) => setChaveStorzFilter(e.target.value)}
            aria-label="Filtrar hidrantes por Chave Storz"
            className="px-3 py-2 text-xs sm:text-sm text-slate-200 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400"
          >
            <option value="Todos">Chave Storz: Todas</option>
            {chaveStorzOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <select
            value={statusValidadeFilter}
            onChange={(e) =>
              setStatusValidadeFilter(e.target.value as HidranteValidadeFilter)
            }
            aria-label="Filtrar hidrantes por Status Validade"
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
            aria-label="Filtrar hidrantes por Status Inspeção"
            className="px-3 py-2 text-xs sm:text-sm text-slate-200 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400"
          >
            <option value="Todos">Inspeção: Todos</option>
            <option value="OK">OK (Conforme)</option>
            <option value="Com Avaria">Com Avaria / Pendência</option>
            {inspecaoFilterOptions
              .filter((opt) => opt !== 'OK')
              .map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
          </select>
        </div>
      </section>

      {/* Responsive Hydrants Table */}
      <section
        aria-label="Tabela de Hidrantes NR-23"
        className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">Inventário de Hidrantes</h2>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              ({filtered.length}{' '}
              {filtered.length === 1 ? 'abrigo' : 'abrigos'}
              {filtered.length !== records.length ? ` de ${records.length}` : ''})
            </span>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Página anterior"
                className="p-1.5 rounded border border-slate-700 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span>
                Página {safePage} de {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Próxima página"
                className="p-1.5 rounded border border-slate-700 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {pageItems.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">
              {records.length === 0
                ? 'Nenhum hidrante cadastrado na planilha.'
                : 'Nenhum hidrante encontrado com os filtros aplicados.'}
            </p>
            <p className="text-xs text-slate-400">
              {records.length === 0
                ? 'Clique em "Novo Hidrante" para adicionar o primeiro ponto de combate a incêndio.'
                : 'Ajuste a busca ou clique em "Limpar filtros" para ver todos os registros.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0F172A] text-[11px] font-medium text-slate-400">
                  <th className="py-2.5 px-2.5 whitespace-nowrap">ID / Nº</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Filial</th>
                  <th className="py-2.5 px-2">Localização</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Mangueira</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Esguicho</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Chave Storz</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Val. Teste</th>
                  <th className="py-2.5 px-1.5 whitespace-nowrap">Inspeção</th>
                  <th className="py-2.5 px-1.5 whitespace-nowrap">Validade</th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {pageItems.map((rec) => {
                  const valStatus = normalizeHidranteValidadeStatus(rec.statusValidade);
                  const missingStorz = isChaveStorzMissing(rec.chaveStorz);
                  const mangueiraSpecs = [rec.comprimento, rec.diametro]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <tr
                      key={`${rec.rowNumber}-${rec.idHidrante}`}
                      className="hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <span className="font-mono font-semibold text-sky-300 text-[11px]">
                          {rec.idHidrante || `Linha ${rec.rowNumber}`}
                        </span>
                      </td>

                      <td className="py-2.5 px-2 whitespace-nowrap text-slate-200 font-medium text-[11px]">
                        {rec.filial || '—'}
                      </td>

                      <td className="py-2.5 px-2 max-w-[155px]">
                        <div className="text-slate-100 font-medium leading-snug text-[11px]">
                          {rec.localizacao || '—'}
                        </div>
                        {rec.observacoes && (
                          <div
                            className="text-[10px] text-slate-400 truncate mt-0.5"
                            title={rec.observacoes}
                          >
                            {rec.observacoes}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <div className="text-slate-100 font-medium text-[11px]">
                          {rec.tipoMangueira || '—'}
                        </div>
                        {mangueiraSpecs && (
                          <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                            {mangueiraSpecs}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-2 whitespace-nowrap text-slate-200 text-[11px]">
                        {rec.tipoEsguicho || '—'}
                      </td>

                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-medium ${
                            missingStorz ? 'text-rose-300' : 'text-slate-200'
                          }`}
                        >
                          {rec.chaveStorz || '—'}
                        </span>
                      </td>

                      <td className="py-2.5 px-2 whitespace-nowrap font-mono tabular-nums">
                        <div className="text-slate-100 text-[11px]">
                          {rec.validadeTeste || '—'}
                        </div>
                        {rec.ultimoTesteHidrostatico && (
                          <div className="text-[10px] text-slate-400">
                            Últ: {rec.ultimoTesteHidrostatico}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-1.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${getInspecaoBadgeClass(
                            rec.statusInspecao
                          )}`}
                        >
                          {rec.statusInspecao || 'OK'}
                        </span>
                      </td>

                      <td className="py-2.5 px-1.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${getValidadeBadgeClass(
                            valStatus
                          )}`}
                        >
                          {valStatus}
                        </span>
                      </td>

                      <td className="py-2.5 px-2.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => setEditingRecord(rec)}
                            aria-label={`Editar hidrante ${rec.idHidrante || rec.rowNumber}`}
                            className="inline-flex items-center gap-1 px-1.5 py-1 text-[11px] font-medium text-slate-200 hover:text-white bg-[#0F172A] hover:bg-slate-800 border border-slate-700 rounded transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <Pencil className="w-3 h-3 text-teal-400" aria-hidden="true" />
                            Editar
                          </button>

                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => onRequestDelete(rec)}
                            aria-label={`Excluir hidrante ${rec.idHidrante || rec.rowNumber}`}
                            className="inline-flex items-center gap-1 px-1.5 py-1 text-[11px] font-medium text-rose-300 hover:text-rose-200 bg-rose-950/30 hover:bg-rose-950/60 border border-rose-800/60 rounded transition-colors cursor-pointer disabled:opacity-40"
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
        )}
      </section>

      {/* Create / Edit Hydrant Modal */}
      {modalVisible && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hidrante-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="bg-[#0F172A] border border-slate-700 rounded-xl w-full max-w-2xl shadow-2xl my-auto">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Droplets className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <div>
                  <h2 id="hidrante-modal-title" className="text-base font-semibold text-white">
                    {editingRecord
                      ? `Editar Hidrante ${editingRecord.idHidrante}`
                      : 'Novo Hidrante'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {editingRecord
                      ? `Atualizando linha ${editingRecord.rowNumber} da planilha de Hidrantes`
                      : 'Deixe ID / Nº em branco para gerar automaticamente HID-XXX'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Fechar formulário de hidrante"
                className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 text-xs font-medium text-rose-200 bg-rose-950/60 border border-rose-800 rounded-md"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="hid-id"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    ID / Nº Hidrante <span className="text-slate-500">(opcional)</span>
                  </label>
                  <input
                    id="hid-id"
                    type="text"
                    value={form.idHidrante}
                    onChange={(e) => setForm((p) => ({ ...p, idHidrante: e.target.value }))}
                    placeholder="Auto (HID-XXX)"
                    className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  />
                </div>

                <div>
                  <label
                    htmlFor="hid-filial"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Filial <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="hid-filial"
                    type="text"
                    list="nr23-hidrante-filiais"
                    required
                    value={form.filial}
                    onChange={(e) => setForm((p) => ({ ...p, filial: e.target.value }))}
                    placeholder="Ex: Campo Grande"
                    className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  />
                  <datalist id="nr23-hidrante-filiais">
                    {allFilialSuggestions.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label
                  htmlFor="hid-localizacao"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Localização / Setor <span className="text-rose-400">*</span>
                </label>
                <input
                  id="hid-localizacao"
                  type="text"
                  required
                  value={form.localizacao}
                  onChange={(e) => setForm((p) => ({ ...p, localizacao: e.target.value }))}
                  placeholder="Ex: Corredor Central - Frente de Caixa"
                  className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="hid-tipo-mangueira"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Tipo Mangueira
                  </label>
                  <select
                    id="hid-tipo-mangueira"
                    value={form.tipoMangueira}
                    onChange={(e) => setForm((p) => ({ ...p, tipoMangueira: e.target.value }))}
                    className="w-full px-3 py-2 text-sm text-white bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  >
                    {mergeSelectOptions(HIDRANTE_TIPOS_MANGUEIRA, form.tipoMangueira).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="hid-comprimento"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Comprimento
                  </label>
                  <select
                    id="hid-comprimento"
                    value={form.comprimento}
                    onChange={(e) => setForm((p) => ({ ...p, comprimento: e.target.value }))}
                    className="w-full px-3 py-2 text-sm text-white bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  >
                    {mergeSelectOptions(HIDRANTE_COMPRIMENTOS, form.comprimento).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="hid-diametro"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Diâmetro
                  </label>
                  <select
                    id="hid-diametro"
                    value={form.diametro}
                    onChange={(e) => setForm((p) => ({ ...p, diametro: e.target.value }))}
                    className="w-full px-3 py-2 text-sm text-white bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  >
                    {mergeSelectOptions(HIDRANTE_DIAMETROS, form.diametro).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="hid-esguicho"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Tipo de Esguicho
                  </label>
                  <select
                    id="hid-esguicho"
                    value={form.tipoEsguicho}
                    onChange={(e) => setForm((p) => ({ ...p, tipoEsguicho: e.target.value }))}
                    className="w-full px-3 py-2 text-sm text-white bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  >
                    {mergeSelectOptions(HIDRANTE_TIPOS_ESGUICHO, form.tipoEsguicho).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="hid-chave-storz"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Chave Storz
                  </label>
                  <select
                    id="hid-chave-storz"
                    value={form.chaveStorz}
                    onChange={(e) => setForm((p) => ({ ...p, chaveStorz: e.target.value }))}
                    className="w-full px-3 py-2 text-sm text-white bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  >
                    {mergeSelectOptions(HIDRANTE_CHAVE_STORZ_OPTIONS, form.chaveStorz).map(
                      (opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="hid-ultimo-teste"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Último Teste Hidrostático
                  </label>
                  <input
                    id="hid-ultimo-teste"
                    type="date"
                    value={form.ultimoTesteIso}
                    onChange={(e) => handleUltimoTesteChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-white bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  />
                </div>

                <div>
                  <label
                    htmlFor="hid-validade-teste"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Validade Teste
                  </label>
                  <input
                    id="hid-validade-teste"
                    type="date"
                    value={form.validadeTesteIso}
                    onChange={(e) => setForm((p) => ({ ...p, validadeTesteIso: e.target.value }))}
                    className="w-full px-3 py-2 text-sm text-white bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  />
                </div>

                <div>
                  <label
                    htmlFor="hid-inspecao"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Status Inspeção
                  </label>
                  <select
                    id="hid-inspecao"
                    value={form.statusInspecao}
                    onChange={(e) => setForm((p) => ({ ...p, statusInspecao: e.target.value }))}
                    className="w-full px-3 py-2 text-sm text-white bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  >
                    {mergeSelectOptions(HIDRANTE_INSPECAO_OPTIONS, form.statusInspecao).map(
                      (opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="hid-observacoes"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Observações
                </label>
                <textarea
                  id="hid-observacoes"
                  rows={3}
                  value={form.observacoes}
                  onChange={(e) => setForm((p) => ({ ...p, observacoes: e.target.value }))}
                  placeholder="Ex: Abrigo lacrado, mangueira e esguicho em perfeito estado..."
                  className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#111827] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 resize-y"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#111827] border border-slate-700 hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  {editingRecord ? 'Salvar Alterações' : 'Cadastrar Hidrante'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
