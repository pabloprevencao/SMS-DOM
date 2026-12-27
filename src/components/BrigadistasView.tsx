import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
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
  BrigadistaStatus,
} from '../types/sst';
import {
  addOneYearBrDate,
  brToIsoDate,
  computeBrigadistasStats,
  extractBrigadistasFiliais,
  extractBrigadistasSetores,
  filterBrigadistas,
  isoToBrDate,
  normalizeBrigadistaStatus,
  type BrigadistaStatusFilter,
} from '../utils/brigadistasHelpers';
import { exportToCsv } from '../utils/sstCalculations';

interface BrigadistasViewProps {
  records: BrigadistaRecord[];
  saving: boolean;
  isModalOpen: boolean;
  onOpenCreate: () => void;
  onCloseModal: () => void;
  onRequestCreate: (data: BrigadistaFormInput) => void;
  onRequestUpdate: (existing: BrigadistaRecord, data: BrigadistaFormInput) => void;
  onRequestDelete: (record: BrigadistaRecord) => void;
}

const PAGE_SIZE = 50;

const STATUS_OPTIONS: BrigadistaStatus[] = ['Válido', 'A Vencer (30d)', 'Vencido'];

interface FormState {
  filial: string;
  nomeCompleto: string;
  setor: string;
  funcao: string;
  dataTreinamentoIso: string;
  validadeIso: string;
  statusValidade: BrigadistaStatus;
}

function createEmptyForm(): FormState {
  const todayIso = new Date().toISOString().slice(0, 10);
  const nextYearIso = brToIsoDate(addOneYearBrDate(isoToBrDate(todayIso)));
  return {
    filial: '',
    nomeCompleto: '',
    setor: '',
    funcao: '',
    dataTreinamentoIso: todayIso,
    validadeIso: nextYearIso,
    statusValidade: 'Válido',
  };
}

function getStatusBadgeClasses(status: BrigadistaStatus): string {
  switch (status) {
    case 'Vencido':
      return 'bg-rose-500/15 text-rose-300 border border-rose-500/35';
    case 'A Vencer (30d)':
      return 'bg-amber-500/15 text-amber-300 border border-amber-500/35';
    default:
      return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35';
  }
}

export function BrigadistasView({
  records,
  saving,
  isModalOpen,
  onOpenCreate,
  onCloseModal,
  onRequestCreate,
  onRequestUpdate,
  onRequestDelete,
}: BrigadistasViewProps) {
  const [search, setSearch] = useState('');
  const [filialFilter, setFilialFilter] = useState('Todas');
  const [statusFilter, setStatusFilter] = useState<BrigadistaStatusFilter>('Todos');
  const [page, setPage] = useState(1);

  const [editingRecord, setEditingRecord] = useState<BrigadistaRecord | null>(null);
  const [formState, setFormState] = useState<FormState>(() => createEmptyForm());
  const [validadeManuallyEdited, setValidadeManuallyEdited] = useState(false);

  const showModal = isModalOpen || editingRecord !== null;

  const stats = useMemo(() => computeBrigadistasStats(records), [records]);
  const filiais = useMemo(() => extractBrigadistasFiliais(records), [records]);
  const setores = useMemo(() => extractBrigadistasSetores(records), [records]);

  const filtered = useMemo(
    () =>
      filterBrigadistas(records, {
        search,
        filial: filialFilter,
        status: statusFilter,
      }),
    [records, search, filialFilter, statusFilter]
  );

  // Reset to page 1 when filters or records change
  useEffect(() => {
    setPage(1);
  }, [search, filialFilter, statusFilter, records.length]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageItems = useMemo(
    () => filtered.slice(pageStart, pageStart + PAGE_SIZE),
    [filtered, pageStart]
  );

  // Sync form state whenever create modal opens
  useEffect(() => {
    if (isModalOpen && !editingRecord) {
      setFormState(createEmptyForm());
      setValidadeManuallyEdited(false);
    }
  }, [isModalOpen, editingRecord]);

  // Close modal with Escape key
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

  const handleOpenEdit = (record: BrigadistaRecord) => {
    setEditingRecord(record);
    setValidadeManuallyEdited(true);
    setFormState({
      filial: record.filial || '',
      nomeCompleto: record.nomeCompleto || '',
      setor: record.setor || '',
      funcao: record.funcao || '',
      dataTreinamentoIso: brToIsoDate(record.dataTreinamento),
      validadeIso: brToIsoDate(record.validade),
      statusValidade: normalizeBrigadistaStatus(record.statusValidade),
    });
  };

  const handleCloseModal = () => {
    setEditingRecord(null);
    onCloseModal();
  };

  const handleDataTreinamentoChange = (isoValue: string) => {
    setFormState((prev) => {
      let nextValidade = prev.validadeIso;
      if (!validadeManuallyEdited && isoValue) {
        nextValidade = brToIsoDate(addOneYearBrDate(isoToBrDate(isoValue)));
      }
      return {
        ...prev,
        dataTreinamentoIso: isoValue,
        validadeIso: nextValidade,
      };
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const payload: BrigadistaFormInput = {
      filial: formState.filial.trim(),
      nomeCompleto: formState.nomeCompleto.trim(),
      setor: formState.setor.trim(),
      funcao: formState.funcao.trim(),
      dataTreinamento: formState.dataTreinamentoIso
        ? isoToBrDate(formState.dataTreinamentoIso)
        : '',
      validade: formState.validadeIso ? isoToBrDate(formState.validadeIso) : '',
      statusValidade: formState.statusValidade,
    };

    if (!payload.filial || !payload.nomeCompleto) return;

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
        'Filial',
        'Nome Completo',
        'Setor',
        'Função',
        'Data Treinamento',
        'Validade',
        'Status Validade',
      ],
      filtered.map((r) => [
        r.filial,
        r.nomeCompleto,
        r.setor,
        r.funcao,
        r.dataTreinamento,
        r.validade,
        normalizeBrigadistaStatus(r.statusValidade),
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `brigadistas-sms-dom-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasActiveFilters =
    search.trim() !== '' || filialFilter !== 'Todas' || statusFilter !== 'Todos';

  const validPct = stats.total > 0 ? Math.round((stats.validos / stats.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Summary Cards */}
      <section aria-label="Resumo de Brigadistas">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => setStatusFilter('Todos')}
            className={`text-left bg-[#111827] border rounded-xl p-5 transition-colors cursor-pointer ${
              statusFilter === 'Todos'
                ? 'border-teal-500/60 ring-1 ring-teal-500/30'
                : 'border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-400">Total de Brigadistas</p>
              <Flame className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-white font-mono tabular-nums">
              {stats.total}
            </p>
            <p className="mt-2 text-xs text-slate-400 font-mono tabular-nums">
              {stats.filiaisCount} {stats.filiaisCount === 1 ? 'filial ativa' : 'filiais ativas'}
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) => (prev === 'Válido' ? 'Todos' : 'Válido'))
            }
            className={`text-left bg-[#111827] border rounded-xl p-5 transition-colors cursor-pointer ${
              statusFilter === 'Válido'
                ? 'border-emerald-500/60 ring-1 ring-emerald-500/30'
                : 'border-slate-800 hover:border-emerald-500/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-400">Válidos</p>
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-emerald-300 font-mono tabular-nums">
              {stats.validos}
            </p>
            <p className="mt-2 text-xs text-slate-400 font-mono tabular-nums">
              {validPct}% do efetivo em dia
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === 'A Vencer (30d)' ? 'Todos' : 'A Vencer (30d)'
              )
            }
            className={`text-left bg-[#111827] border rounded-xl p-5 transition-colors cursor-pointer ${
              statusFilter === 'A Vencer (30d)'
                ? 'border-amber-500/60 ring-1 ring-amber-500/30'
                : 'border-slate-800 hover:border-amber-500/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-400">A Vencer (30d)</p>
              <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-amber-300 font-mono tabular-nums">
              {stats.aVencer}
            </p>
            <p className="mt-2 text-xs text-slate-400">Renovação programada</p>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) => (prev === 'Vencido' ? 'Todos' : 'Vencido'))
            }
            className={`text-left bg-[#111827] border rounded-xl p-5 transition-colors cursor-pointer ${
              statusFilter === 'Vencido'
                ? 'border-rose-500/60 ring-1 ring-rose-500/30'
                : 'border-slate-800 hover:border-rose-500/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-400">Vencidos</p>
              <span className="h-2 w-2 rounded-full bg-rose-400" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-rose-300 font-mono tabular-nums">
              {stats.vencidos}
            </p>
            <p className="mt-2 text-xs text-slate-400">Reciclagem obrigatória</p>
          </button>
        </div>
      </section>

      {/* Filters, Search & Actions Toolbar */}
      <section
        aria-label="Filtros e ações de Brigadistas"
        className="bg-[#111827] border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-3">
          {/* Search by Nome Completo or Função */}
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por Nome Completo ou Função..."
              aria-label="Buscar brigadista por nome completo ou função"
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

          {/* Filial Dropdown */}
          <select
            value={filialFilter}
            onChange={(e) => setFilialFilter(e.target.value)}
            aria-label="Filtrar por Filial"
            className="px-3 py-2 text-xs sm:text-sm text-slate-200 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400 min-w-[170px]"
          >
            <option value="Todas">Todas as filiais ({filiais.length})</option>
            {filiais.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          {/* Status Validade Dropdown */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as BrigadistaStatusFilter)}
            aria-label="Filtrar por Status Validade"
            className="px-3 py-2 text-xs sm:text-sm text-slate-200 bg-[#0F172A] border border-slate-700/90 rounded-md focus:outline-none focus:border-teal-400 min-w-[165px]"
          >
            <option value="Todos">Todos os status</option>
            <option value="Válido">Válido</option>
            <option value="A Vencer (30d)">A Vencer (30d)</option>
            <option value="Vencido">Vencido</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFilialFilter('Todas');
                setStatusFilter('Todos');
              }}
              className="px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white border border-slate-700 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer"
            >
              Limpar filtros
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
            Novo Brigadista
          </button>
        </div>
      </section>

      {/* Responsive Table Container */}
      <section
        aria-label="Lista de Brigadistas"
        className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">Efetivo da Brigada de Incêndio</h2>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              ({filtered.length} {filtered.length === 1 ? 'registro' : 'registros'})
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
              Nenhum brigadista encontrado com os filtros atuais.
            </p>
            <p className="text-xs text-slate-400">
              Ajuste os filtros de busca ou clique em Novo Brigadista para cadastrar.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0F172A] text-xs font-medium text-slate-400">
                    <th className="py-2.5 px-3 whitespace-nowrap">Filial</th>
                    <th className="py-2.5 px-3">Nome Completo</th>
                    <th className="py-2.5 px-3">Setor</th>
                    <th className="py-2.5 px-3">Função</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Data Treinamento</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Validade</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Status Validade</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs sm:text-[13px]">
                  {pageItems.map((rec) => {
                    const normalizedStatus = normalizeBrigadistaStatus(rec.statusValidade);
                    return (
                      <tr
                        key={`${rec.rowNumber}-${rec.nomeCompleto}`}
                        className="hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-3 font-medium text-slate-200 whitespace-nowrap">
                          {rec.filial || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-white max-w-[210px]">
                          {rec.nomeCompleto || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300 max-w-[140px]">
                          {rec.setor || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300 max-w-[170px]">
                          {rec.funcao || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-300 whitespace-nowrap">
                          {rec.dataTreinamento || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-200 whitespace-nowrap">
                          {rec.validade || '—'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${getStatusBadgeClasses(
                              normalizedStatus
                            )}`}
                          >
                            {normalizedStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleOpenEdit(rec)}
                              aria-label={`Editar ${rec.nomeCompleto}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-200 hover:text-white bg-[#0F172A] hover:bg-slate-800 border border-slate-700/80 rounded transition-colors cursor-pointer disabled:opacity-40"
                            >
                              <Pencil className="w-3 h-3 text-teal-400" aria-hidden="true" />
                              Editar
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => onRequestDelete(rec)}
                              aria-label={`Excluir ${rec.nomeCompleto}`}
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

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <div className="px-5 py-3.5 border-t border-slate-800 bg-[#0F172A]/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
                <span className="font-mono tabular-nums">
                  Mostrando {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, filtered.length)} de{' '}
                  {filtered.length} brigadistas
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

      {/* Create / Edit Brigadista Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="brigadista-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) {
              handleCloseModal();
            }
          }}
        >
          <div className="w-full max-w-xl bg-[#111827] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Flame className="w-5 h-5 text-red-400 shrink-0" aria-hidden="true" />
                <div>
                  <h2 id="brigadista-modal-title" className="text-base font-semibold text-white">
                    {editingRecord ? 'Editar Brigadista' : 'Novo Brigadista'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {editingRecord
                      ? `Editando linha ${editingRecord.rowNumber} da planilha Brigadistas`
                      : 'Cadastre um novo membro da brigada na planilha Brigadistas'}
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
                <div className="sm:col-span-2">
                  <label
                    htmlFor="brig-nome"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Nome Completo *
                  </label>
                  <input
                    id="brig-nome"
                    type="text"
                    required
                    value={formState.nomeCompleto}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, nomeCompleto: e.target.value }))
                    }
                    placeholder="Ex: Maria da Silva Santos"
                    className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="brig-filial"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Filial *
                  </label>
                  <input
                    id="brig-filial"
                    type="text"
                    required
                    list="brigadistas-filiais-list"
                    value={formState.filial}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, filial: e.target.value }))
                    }
                    placeholder="Ex: BANGU"
                    className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  />
                  <datalist id="brigadistas-filiais-list">
                    {filiais.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="brig-setor"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Setor
                  </label>
                  <input
                    id="brig-setor"
                    type="text"
                    list="brigadistas-setores-list"
                    value={formState.setor}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, setor: e.target.value }))
                    }
                    placeholder="Ex: PREVENÇÃO DE PERDAS"
                    className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  />
                  <datalist id="brigadistas-setores-list">
                    {setores.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="brig-funcao"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Função
                  </label>
                  <input
                    id="brig-funcao"
                    type="text"
                    value={formState.funcao}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, funcao: e.target.value }))
                    }
                    placeholder="Ex: FISCAL DE PREVENÇÃO DE PERDAS"
                    className="w-full px-3 py-2 text-sm text-white placeholder-slate-500 bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="brig-data-treinamento"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Data Treinamento
                  </label>
                  <input
                    id="brig-data-treinamento"
                    type="date"
                    value={formState.dataTreinamentoIso}
                    onChange={(e) => handleDataTreinamentoChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-white bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  />
                </div>

                <div>
                  <label
                    htmlFor="brig-validade"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Validade
                  </label>
                  <input
                    id="brig-validade"
                    type="date"
                    value={formState.validadeIso}
                    onChange={(e) => {
                      setValidadeManuallyEdited(true);
                      setFormState((prev) => ({ ...prev, validadeIso: e.target.value }));
                    }}
                    className="w-full px-3 py-2 text-sm text-white bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400 font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="brig-status"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Status Validade
                  </label>
                  <select
                    id="brig-status"
                    value={formState.statusValidade}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        statusValidade: e.target.value as BrigadistaStatus,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm text-white bg-[#0F172A] border border-slate-700 rounded-md focus:outline-none focus:border-teal-400"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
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
                  {editingRecord ? 'Salvar Alterações' : 'Cadastrar Brigadista'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
