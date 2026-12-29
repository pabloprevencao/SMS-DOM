import { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  ExternalLink,
  Flame,
  LayoutGrid,
  MinusCircle,
  Plus,
  Save,
  Search,
  Send,
  User,
  X,
} from 'lucide-react';
import type {
  ManutencaoPrioridade,
  ManutencaoRecord,
  ManutencaoStatus,
} from '../types/sst';
import { formatDateBr, formatDateIso, isSafeHttpUrl } from '../utils/sstCalculations';
import {
  STANDARD_FILIAIS,
  computeMaintenanceStats,
  filterMaintenanceTickets,
  getFilterBranches,
  isManutencaoConcluida,
  normalizeManutencaoStatus,
  normalizePrioridade,
} from '../utils/manutencaoHelpers';

interface ManutencaoViewProps {
  records: ManutencaoRecord[];
  saving: boolean;
  isModalOpen: boolean;
  onOpenCreate: () => void;
  onCloseModal: () => void;
  onRequestCreate: (
    dados: Omit<ManutencaoRecord, '_row' | 'ID Chamado' | 'Tempo (Dias)'>
  ) => void;
  onRequestUpdate: (
    ticket: ManutencaoRecord,
    dados: Omit<ManutencaoRecord, '_row' | 'ID Chamado' | 'Tempo (Dias)'>,
    reasonLabel?: string
  ) => void;
}

type SubView = 'inicio' | 'novo' | 'chamados';

interface TicketFormState {
  Data: string;
  Filial: string;
  CustomFilial: string;
  Solicitante: string;
  Problema: string;
  Prioridade: ManutencaoPrioridade;
  Status: ManutencaoStatus;
  'Data de Resolução': string;
  Observações: string;
  Foto: string;
}

function emptyNewForm(): TicketFormState {
  return {
    Data: formatDateIso(new Date()),
    Filial: STANDARD_FILIAIS[0],
    CustomFilial: '',
    Solicitante: '',
    Problema: '',
    Prioridade: 'Alta',
    Status: 'Pendente',
    'Data de Resolução': '',
    Observações: '',
    Foto: '',
  };
}

function priorityStyle(prio: string): string {
  const norm = normalizePrioridade(prio);
  if (norm === 'Crítica') return 'text-rose-300 bg-rose-950/70 border-rose-800/80';
  if (norm === 'Alta') return 'text-orange-300 bg-orange-950/70 border-orange-800/80';
  if (norm === 'Média') return 'text-amber-300 bg-amber-950/70 border-amber-800/80';
  return 'text-slate-300 bg-slate-800 border-slate-700';
}

function statusStyle(status: string): string {
  const norm = normalizeManutencaoStatus(status);
  if (norm === 'Concluído') return 'text-emerald-300 bg-emerald-950/70 border-emerald-800/80';
  if (norm === 'Em Andamento') return 'text-sky-300 bg-sky-950/70 border-sky-800/80';
  return 'text-amber-300 bg-amber-950/70 border-amber-800/80';
}

export function ManutencaoView({
  records,
  saving,
  isModalOpen,
  onOpenCreate,
  onCloseModal,
  onRequestCreate,
  onRequestUpdate,
}: ManutencaoViewProps) {
  const [subView, setSubView] = useState<SubView>('inicio');

  // Filter state for Chamados sub-view
  const [search, setSearch] = useState('');
  const [prioridadeFilter, setPrioridadeFilter] = useState('Todas');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [filialFilter, setFilialFilter] = useState('Todas');

  // Dedicated "Novo Chamado" form state
  const [newForm, setNewForm] = useState<TicketFormState>(emptyNewForm);
  const [newError, setNewError] = useState('');

  // Edit / Detail modal state
  const [editingTicket, setEditingTicket] = useState<ManutencaoRecord | null>(null);
  const [editForm, setEditForm] = useState<TicketFormState>(emptyNewForm);
  const [editError, setEditError] = useState('');

  // Sync top-bar / sidebar "Novo Chamado" CTA into the dedicated Novo Chamado sub-view
  useEffect(() => {
    if (isModalOpen) {
      setSubView('novo');
      setNewError('');
      onCloseModal();
    }
  }, [isModalOpen, onCloseModal]);

  // Close edit modal on Escape key
  useEffect(() => {
    if (!editingTicket) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingTicket(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingTicket]);

  const stats = useMemo(() => computeMaintenanceStats(records), [records]);
  const filterBranches = useMemo(() => getFilterBranches(records), [records]);

  const selectFilialOptions = useMemo(() => {
    const set = new Set<string>(STANDARD_FILIAIS);
    records.forEach((r) => {
      const f = String(r.Filial || '').trim();
      if (f) set.add(f);
    });
    return Array.from(set);
  }, [records]);

  const hasBaixa = useMemo(
    () => records.some((r) => normalizePrioridade(r.Prioridade) === 'Baixa'),
    [records]
  );

  const filteredTickets = useMemo(
    () =>
      filterMaintenanceTickets(records, {
        search,
        prioridade: prioridadeFilter,
        status: statusFilter,
        filialKey: filialFilter,
      }),
    [records, search, prioridadeFilter, statusFilter, filialFilter]
  );

  const hasActiveFilters =
    search.trim() !== '' ||
    prioridadeFilter !== 'Todas' ||
    statusFilter !== 'Todos' ||
    filialFilter !== 'Todas';

  const resetFilters = () => {
    setSearch('');
    setPrioridadeFilter('Todas');
    setStatusFilter('Todos');
    setFilialFilter('Todas');
  };

  const navigateToFilteredList = (preset: {
    prioridade?: string;
    status?: string;
    filialKey?: string;
  }) => {
    setSearch('');
    setPrioridadeFilter(preset.prioridade ?? 'Todas');
    setStatusFilter(preset.status ?? 'Todos');
    setFilialFilter(preset.filialKey ?? 'Todas');
    setSubView('chamados');
  };

  const openEditModal = (ticket: ManutencaoRecord) => {
    const ticketFilial = String(ticket.Filial || '').trim();
    const isKnownFilial = selectFilialOptions.includes(ticketFilial);
    const normPrio = normalizePrioridade(ticket.Prioridade);
    const normStatus: ManutencaoStatus = normalizeManutencaoStatus(ticket.Status);

    setEditingTicket(ticket);
    setEditForm({
      Data: ticket.Data || formatDateIso(new Date()),
      Filial: isKnownFilial ? ticketFilial : ticketFilial ? 'Outra' : STANDARD_FILIAIS[0],
      CustomFilial: isKnownFilial ? '' : ticketFilial,
      Solicitante: ticket.Solicitante || '',
      Problema: ticket.Problema || '',
      Prioridade: normPrio,
      Status: normStatus,
      'Data de Resolução': ticket['Data de Resolução'] || '',
      Observações: ticket.Observações || '',
      Foto: ticket.Foto || '',
    });
    setEditError('');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedFilial =
      newForm.Filial === 'Outra' ? newForm.CustomFilial.trim() : newForm.Filial.trim();

    if (!newForm.Data.trim()) {
      setNewError('Informe a data de abertura do chamado.');
      return;
    }
    if (!resolvedFilial) {
      setNewError('Informe o nome da filial.');
      return;
    }
    if (!newForm.Solicitante.trim()) {
      setNewError('Informe o nome do solicitante.');
      return;
    }
    if (!newForm.Problema.trim()) {
      setNewError('Descreva objetivamente o problema.');
      return;
    }
    if (newForm.Foto.trim() && !isSafeHttpUrl(newForm.Foto.trim())) {
      setNewError('O link da foto deve começar com https:// ou http://.');
      return;
    }

    setNewError('');
    const payload: Omit<ManutencaoRecord, '_row' | 'ID Chamado' | 'Tempo (Dias)'> = {
      Data: newForm.Data,
      Filial: resolvedFilial,
      Solicitante: newForm.Solicitante.trim(),
      Problema: newForm.Problema.trim(),
      Prioridade: newForm.Prioridade,
      Status: newForm.Status,
      'Data de Resolução':
        newForm.Status === 'Concluído'
          ? newForm['Data de Resolução'] || formatDateIso(new Date())
          : '',
      Observações: newForm.Observações.trim(),
      Foto: newForm.Foto.trim(),
    };

    onRequestCreate(payload);
    setNewForm(emptyNewForm());
    setSubView('chamados');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicket) return;

    const resolvedFilial =
      editForm.Filial === 'Outra' ? editForm.CustomFilial.trim() : editForm.Filial.trim();

    if (!editForm.Data.trim()) {
      setEditError('Informe a data de abertura.');
      return;
    }
    if (!resolvedFilial) {
      setEditError('Informe a filial.');
      return;
    }
    if (!editForm.Problema.trim()) {
      setEditError('Informe a descrição do problema.');
      return;
    }
    if (editForm.Foto.trim() && !isSafeHttpUrl(editForm.Foto.trim())) {
      setEditError('O link da foto deve começar com https:// ou http://.');
      return;
    }

    setEditError('');
    const target = editingTicket;
    const payload: Omit<ManutencaoRecord, '_row' | 'ID Chamado' | 'Tempo (Dias)'> = {
      Data: editForm.Data,
      Filial: resolvedFilial,
      Solicitante: editForm.Solicitante.trim(),
      Problema: editForm.Problema.trim(),
      Prioridade: editForm.Prioridade,
      Status: editForm.Status,
      'Data de Resolução':
        editForm.Status === 'Concluído'
          ? editForm['Data de Resolução'] || formatDateIso(new Date())
          : editForm['Data de Resolução'] || '',
      Observações: editForm.Observações.trim(),
      Foto: editForm.Foto.trim(),
    };

    setEditingTicket(null);
    onRequestUpdate(target, payload);
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700/90 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500';

  const maxBranchTotal = stats.byBranch[0]?.total || 1;

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar matching Controle de Manutenção's 3 modes: Início, Novo, Chamados */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1 border-b border-slate-800/90">
        <div
          role="tablist"
          aria-label="Modos de manutenção"
          className="inline-flex items-center gap-1.5 pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'inicio'}
            onClick={() => setSubView('inicio')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'inicio'
                ? 'bg-teal-500/15 text-teal-300 border border-teal-500/40'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            Início
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'chamados'}
            onClick={() => setSubView('chamados')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'chamados'
                ? 'bg-teal-500/15 text-teal-300 border border-teal-500/40'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
            Chamados
            <span className="font-mono tabular-nums text-[11px] text-teal-300/90">
              ({stats.total})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'novo'}
            onClick={() => {
              setSubView('novo');
              setNewError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'novo'
                ? 'bg-teal-400 text-slate-950 border border-teal-300'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-slate-800'
            }`}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Novo Chamado
          </button>
        </div>

        {subView === 'chamados' && hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="mb-3 text-xs font-medium text-teal-400 hover:text-teal-300 cursor-pointer"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {/* ================================================================= */}
      {/* SUB-VIEW 1: INÍCIO (5 KPIs + Chamados por Filial + Últimos Críticos) */}
      {/* ================================================================= */}
      {subView === 'inicio' && (
        <div className="space-y-6">
          {/* 5 Interactive KPI Cards */}
          <section aria-label="Indicadores de chamados">
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4">
              {/* Total de Chamados */}
              <button
                type="button"
                onClick={() => navigateToFilteredList({})}
                className="group text-left bg-[#111827] hover:bg-[#152033] border border-slate-800 hover:border-slate-700 rounded-xl p-4 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/25 flex items-center justify-center text-sky-400">
                    <ClipboardList className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-slate-400">
                    {stats.emAndamento} em andamento
                    <ChevronRight
                      className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-200 transition-colors"
                      aria-hidden="true"
                    />
                  </span>
                </div>
                <p className="mt-4 text-3xl font-bold font-mono tabular-nums text-white">
                  {stats.total}
                </p>
                <p className="mt-1 text-xs text-slate-400">Total de Chamados</p>
              </button>

              {/* Críticos */}
              <button
                type="button"
                onClick={() => navigateToFilteredList({ prioridade: 'Crítica' })}
                className="group text-left bg-[#111827] hover:bg-[#152033] border border-slate-800 hover:border-rose-800/70 rounded-xl p-4 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/25 flex items-center justify-center text-rose-400">
                    <AlertOctagon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <ChevronRight
                    className="w-3.5 h-3.5 text-slate-500 group-hover:text-rose-300 transition-colors"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-4 text-3xl font-bold font-mono tabular-nums text-rose-400">
                  {stats.criticos}
                </p>
                <p className="mt-1 text-xs text-slate-400">Críticos</p>
              </button>

              {/* Alta Prioridade */}
              <button
                type="button"
                onClick={() => navigateToFilteredList({ prioridade: 'Alta' })}
                className="group text-left bg-[#111827] hover:bg-[#152033] border border-slate-800 hover:border-orange-800/70 rounded-xl p-4 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/25 flex items-center justify-center text-orange-400">
                    <Flame className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <ChevronRight
                    className="w-3.5 h-3.5 text-slate-500 group-hover:text-orange-300 transition-colors"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-4 text-3xl font-bold font-mono tabular-nums text-orange-400">
                  {stats.altaPrioridade}
                </p>
                <p className="mt-1 text-xs text-slate-400">Alta Prioridade</p>
              </button>

              {/* Pendentes */}
              <button
                type="button"
                onClick={() => navigateToFilteredList({ status: 'Pendente' })}
                className="group text-left bg-[#111827] hover:bg-[#152033] border border-slate-800 hover:border-amber-800/70 rounded-xl p-4 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400">
                    <Clock className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <ChevronRight
                    className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-300 transition-colors"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-4 text-3xl font-bold font-mono tabular-nums text-amber-400">
                  {stats.pendentes}
                </p>
                <p className="mt-1 text-xs text-slate-400">Pendentes</p>
              </button>

              {/* Concluídos */}
              <button
                type="button"
                onClick={() => navigateToFilteredList({ status: 'Concluído' })}
                className="group text-left bg-[#111827] hover:bg-[#152033] border border-slate-800 hover:border-emerald-800/70 rounded-xl p-4 transition-colors cursor-pointer col-span-2 sm:col-span-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <ChevronRight
                    className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-300 transition-colors"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-4 text-3xl font-bold font-mono tabular-nums text-emerald-400">
                  {stats.concluidos}
                </p>
                <p className="mt-1 text-xs text-slate-400">Concluídos</p>
              </button>
            </div>
          </section>

          {/* 2-Column Analytical Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Chamados por Filial */}
            <section
              aria-label="Chamados por Filial"
              className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-white">Chamados por Filial</h2>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {stats.byBranch.length} {stats.byBranch.length === 1 ? 'unidade' : 'unidades'}
                </span>
              </div>

              {stats.byBranch.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="text-sm text-slate-300">Nenhum chamado registrado por filial.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubView('novo');
                      onOpenCreate();
                    }}
                    className="text-xs font-semibold text-teal-400 hover:text-teal-300 cursor-pointer"
                  >
                    Abrir primeiro chamado
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {stats.byBranch.map((branch) => {
                    const widthPct = Math.max(8, Math.round((branch.total / maxBranchTotal) * 100));
                    const barColor = branch.criticos > 0 ? 'bg-teal-400' : 'bg-emerald-400';

                    return (
                      <button
                        key={branch.key}
                        type="button"
                        onClick={() => navigateToFilteredList({ filialKey: branch.key })}
                        className="w-full text-left group p-2 -mx-2 rounded-lg hover:bg-slate-800/50 transition-colors cursor-pointer space-y-2"
                      >
                        <div className="flex items-baseline justify-between gap-3 text-xs">
                          <span className="font-medium text-slate-200 group-hover:text-white truncate">
                            {branch.label}
                          </span>
                          <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                            {branch.criticos > 0 && (
                              <span className="text-rose-400 font-medium">
                                {branch.criticos} crít.
                              </span>
                            )}
                            <span className="font-bold text-white">{branch.total}</span>
                          </div>
                        </div>
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${barColor}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right: Últimos Chamados Críticos */}
            <section
              aria-label="Últimos Chamados Críticos"
              className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-white">Últimos Chamados Críticos</h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToFilteredList({ prioridade: 'Crítica' })}
                  className="text-xs font-semibold text-teal-400 hover:text-teal-300 cursor-pointer whitespace-nowrap"
                >
                  Ver todos
                </button>
              </div>

              {stats.latestCriticos.length === 0 ? (
                <div className="p-10 text-center space-y-1">
                  <p className="text-sm font-medium text-slate-200">
                    Nenhum chamado crítico encontrado.
                  </p>
                  <p className="text-xs text-slate-400">
                    Chamados marcados com prioridade Crítica aparecerão aqui em ordem recente.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {stats.latestCriticos.map((ticket) => (
                    <button
                      key={ticket._row}
                      type="button"
                      onClick={() => openEditModal(ticket)}
                      aria-label={`Abrir chamado crítico ${ticket['ID Chamado']} em ${ticket.Filial}`}
                      className="w-full text-left px-5 py-4 hover:bg-slate-800/40 transition-colors flex items-center justify-between gap-4 cursor-pointer group"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono tabular-nums font-semibold text-rose-300">
                            {ticket['ID Chamado']}
                          </span>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-300">{ticket.Filial || 'Sem filial'}</span>
                          <span
                            className={`px-2 py-0.5 text-[11px] font-medium rounded border ${statusStyle(
                              ticket.Status
                            )}`}
                          >
                            {normalizeManutencaoStatus(ticket.Status)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-white truncate">
                          {ticket.Problema}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                          <span>{formatDateBr(ticket.Data)}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {ticket['Tempo (Dias)']}{' '}
                            {ticket['Tempo (Dias)'] === 1 ? 'dia' : 'dias'}
                          </span>
                          {ticket.Solicitante && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-sans">{ticket.Solicitante}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <ChevronRight
                        className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-VIEW 2: CHAMADOS (Search + 3 filter rows + 3-col clickable cards) */}
      {/* ================================================================= */}
      {subView === 'chamados' && (
        <div className="space-y-5">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white">Chamados</h2>
              <p className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
                {filteredTickets.length} de {records.length} registros
              </p>
            </div>
          </div>

          {/* Full-width Search Bar */}
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por ID, problema, filial ou solicitante..."
              aria-label="Buscar chamados de manutenção"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#111827] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
            />
          </div>

          {/* 3 Rows of Interactive Filter Controls (Prioridade / Status / Filial) */}
          <div className="space-y-2.5">
            {/* Row 1: Prioridade */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 w-16 shrink-0">Prioridade</span>
              {(['Todas', 'Crítica', 'Alta', 'Média', ...(hasBaixa ? ['Baixa'] : [])] as const).map(
                (prio) => {
                  const active = prioridadeFilter === prio;
                  return (
                    <button
                      key={prio}
                      type="button"
                      onClick={() => setPrioridadeFilter(prio)}
                      aria-pressed={active}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-400 text-slate-950 border-teal-300 font-semibold'
                          : 'bg-[#111827] text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                      }`}
                    >
                      {prio}
                    </button>
                  );
                }
              )}
            </div>

            {/* Row 2: Status */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 w-16 shrink-0">Status</span>
              {(['Todos', 'Pendente', 'Em Andamento', 'Concluído'] as const).map((st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-teal-400 text-slate-950 border-teal-300 font-semibold'
                        : 'bg-[#111827] text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>

            {/* Row 3: Filial */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 w-16 shrink-0">Filial</span>
              <button
                type="button"
                onClick={() => setFilialFilter('Todas')}
                aria-pressed={filialFilter === 'Todas'}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  filialFilter === 'Todas'
                    ? 'bg-teal-400 text-slate-950 border-teal-300 font-semibold'
                    : 'bg-[#111827] text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                Todas
              </button>
              {filterBranches.map((b) => {
                const active = filialFilter === b.key;
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => setFilialFilter(b.key)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-teal-400 text-slate-950 border-teal-300 font-semibold'
                        : 'bg-[#111827] text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-Column Card Grid */}
          {filteredTickets.length === 0 ? (
            <div className="bg-[#111827] border border-slate-800 rounded-xl p-12 text-center space-y-3">
              <p className="text-sm font-medium text-slate-200">
                Nenhum chamado encontrado com os filtros atuais.
              </p>
              <div className="flex items-center justify-center gap-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-4 py-2 text-xs font-medium text-slate-200 border border-slate-700 rounded-md hover:bg-slate-800 cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSubView('novo')}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md cursor-pointer"
                >
                  Abrir Chamado
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredTickets.map((ticket) => {
                const prioLabel = normalizePrioridade(ticket.Prioridade);
                const statusLabel = normalizeManutencaoStatus(ticket.Status);
                const resolved = isManutencaoConcluida(ticket.Status);

                return (
                  <button
                    key={ticket._row}
                    type="button"
                    onClick={() => openEditModal(ticket)}
                    aria-label={`Editar chamado ${ticket['ID Chamado']} — ${ticket.Filial}: ${ticket.Problema}`}
                    className="text-left bg-[#111827] hover:bg-[#152033] border border-slate-800 hover:border-slate-700 rounded-xl p-4 transition-colors flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono tabular-nums text-xs font-bold text-teal-400">
                          {ticket['ID Chamado']}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 text-[11px] font-medium rounded border ${priorityStyle(
                              prioLabel
                            )}`}
                          >
                            {prioLabel}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[11px] font-medium rounded border ${statusStyle(
                              statusLabel
                            )}`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                      </div>

                      <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2">
                        {ticket.Problema}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                          {ticket.Filial || 'Sem filial'}
                        </span>
                        {ticket.Solicitante && (
                          <span className="inline-flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                            {ticket.Solicitante}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800/90 flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-slate-400">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                        {formatDateBr(ticket.Data)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          resolved ? 'text-emerald-400' : 'text-orange-400'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {ticket['Tempo (Dias)']} {ticket['Tempo (Dias)'] === 1 ? 'dia' : 'dias'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-VIEW 3: NOVO CHAMADO (Dedicated Centered Form matching reference) */}
      {/* ================================================================= */}
      {subView === 'novo' && (
        <div className="max-w-2xl mx-auto space-y-5">
          <div>
            <h2 className="text-2xl font-bold text-white">Novo Chamado</h2>
            <p className="text-sm text-slate-400 mt-1">
              Registre uma nova solicitação de manutenção. O ID será gerado automaticamente na
              planilha.
            </p>
          </div>

          <form
            onSubmit={handleCreateSubmit}
            noValidate
            className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5"
          >
            {newError && (
              <div
                role="alert"
                className="p-3 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-800 rounded-md"
              >
                {newError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="novo-data" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Data
                </label>
                <input
                  id="novo-data"
                  type="date"
                  value={newForm.Data}
                  onChange={(e) => setNewForm({ ...newForm, Data: e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label
                  htmlFor="novo-filial"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Filial
                </label>
                <select
                  id="novo-filial"
                  value={newForm.Filial}
                  onChange={(e) => setNewForm({ ...newForm, Filial: e.target.value })}
                  className={inputClass}
                >
                  {selectFilialOptions.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                  <option value="Outra">Outra</option>
                </select>
              </div>
            </div>

            {newForm.Filial === 'Outra' && (
              <div>
                <label
                  htmlFor="novo-filial-custom"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Nome da Filial
                </label>
                <input
                  id="novo-filial-custom"
                  type="text"
                  value={newForm.CustomFilial}
                  onChange={(e) => setNewForm({ ...newForm, CustomFilial: e.target.value })}
                  placeholder="Ex.: Filial Barra"
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label
                htmlFor="novo-solicitante"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Solicitante
              </label>
              <input
                id="novo-solicitante"
                type="text"
                value={newForm.Solicitante}
                onChange={(e) => setNewForm({ ...newForm, Solicitante: e.target.value })}
                placeholder="Nome de quem abriu o chamado"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="novo-problema"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Problema
              </label>
              <input
                id="novo-problema"
                type="text"
                value={newForm.Problema}
                onChange={(e) => setNewForm({ ...newForm, Problema: e.target.value })}
                placeholder="Descreva objetivamente a ocorrência"
                className={inputClass}
              />
            </div>

            {/* Prioridade Segmented Toggle Buttons */}
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-medium text-slate-300">Prioridade</legend>
              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      value: 'Crítica',
                      icon: AlertOctagon,
                      activeClass: 'bg-rose-950/70 border-rose-500/80 text-rose-200',
                    },
                    {
                      value: 'Alta',
                      icon: Flame,
                      activeClass: 'bg-orange-950/70 border-orange-500/80 text-orange-200',
                    },
                    {
                      value: 'Média',
                      icon: MinusCircle,
                      activeClass: 'bg-amber-950/70 border-amber-500/80 text-amber-200',
                    },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const pressed = newForm.Prioridade === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => setNewForm({ ...newForm, Prioridade: opt.value })}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        pressed
                          ? opt.activeClass
                          : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {opt.value}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Status Segmented Toggle Buttons */}
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-medium text-slate-300">Status</legend>
              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      value: 'Pendente',
                      activeClass: 'bg-amber-950/70 border-amber-500/80 text-amber-200',
                    },
                    {
                      value: 'Em Andamento',
                      activeClass: 'bg-sky-950/70 border-sky-500/80 text-sky-200',
                    },
                    {
                      value: 'Concluído',
                      activeClass: 'bg-emerald-950/70 border-emerald-500/80 text-emerald-200',
                    },
                  ] as const
                ).map((opt) => {
                  const pressed = newForm.Status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => setNewForm({ ...newForm, Status: opt.value })}
                      className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        pressed
                          ? opt.activeClass
                          : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      {opt.value}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="novo-obs"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Observações
              </label>
              <textarea
                id="novo-obs"
                rows={3}
                value={newForm.Observações}
                onChange={(e) => setNewForm({ ...newForm, Observações: e.target.value })}
                placeholder="Detalhes adicionais, setor exato ou equipamentos envolvidos..."
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="novo-foto"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                URL da Foto (opcional)
              </label>
              <input
                id="novo-foto"
                type="url"
                value={newForm.Foto}
                onChange={(e) => setNewForm({ ...newForm, Foto: e.target.value })}
                placeholder="https://..."
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              Abrir Chamado
            </button>
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* EDIT / DETAIL MODAL (Matches reference MAN-022 edit modal!)       */}
      {/* ================================================================= */}
      {editingTicket && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-man-edit-title"
        >
          <div className="bg-[#111827] border border-slate-700 rounded-xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-man-edit-title"
                  className="text-base font-bold font-mono tabular-nums text-teal-400 flex items-center gap-2"
                >
                  <span>{editingTicket['ID Chamado']}</span>
                  <span className="text-slate-600 font-sans">·</span>
                  <span className="text-xs font-medium text-slate-300">
                    {editingTicket['Tempo (Dias)']}{' '}
                    {editingTicket['Tempo (Dias)'] === 1 ? 'dia' : 'dias'}
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">Editar detalhes e andamento</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                aria-label="Fechar detalhes do chamado"
                className="p-1.5 text-slate-400 hover:text-white border border-slate-800 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} noValidate className="p-6 space-y-4">
              {editError && (
                <div
                  role="alert"
                  className="p-3 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-800 rounded-md"
                >
                  {editError}
                </div>
              )}

              {/* Status do Chamado */}
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-medium text-slate-300">Status do Chamado</legend>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        value: 'Pendente',
                        activeClass: 'bg-amber-950/70 border-amber-500/80 text-amber-200',
                      },
                      {
                        value: 'Em Andamento',
                        activeClass: 'bg-sky-950/70 border-sky-500/80 text-sky-200',
                      },
                      {
                        value: 'Concluído',
                        activeClass: 'bg-emerald-950/70 border-emerald-500/80 text-emerald-200',
                      },
                    ] as const
                  ).map((opt) => {
                    const pressed = editForm.Status === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={pressed}
                        onClick={() =>
                          setEditForm((prev) => ({
                            ...prev,
                            Status: opt.value,
                            'Data de Resolução':
                              opt.value === 'Concluído'
                                ? prev['Data de Resolução'] || formatDateIso(new Date())
                                : prev['Data de Resolução'],
                          }))
                        }
                        className={`py-2 px-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          pressed
                            ? opt.activeClass
                            : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.value}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Data de Resolução + Hoje button */}
              <div>
                <label
                  htmlFor="edit-data-res"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Data de Resolução
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="edit-data-res"
                    type="date"
                    value={editForm['Data de Resolução']}
                    onChange={(e) =>
                      setEditForm({ ...editForm, 'Data de Resolução': e.target.value })
                    }
                    className={`${inputClass} font-mono flex-1`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm((prev) => ({
                        ...prev,
                        Status: 'Concluído',
                        'Data de Resolução': formatDateIso(new Date()),
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-emerald-300 bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-700/80 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    Hoje
                  </button>
                </div>
              </div>

              {/* Observações */}
              <div>
                <label htmlFor="edit-obs" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Observações
                </label>
                <textarea
                  id="edit-obs"
                  rows={3}
                  value={editForm.Observações}
                  onChange={(e) => setEditForm({ ...editForm, Observações: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div className="border-t border-slate-800 pt-4 space-y-4">
                <div>
                  <label
                    htmlFor="edit-problema"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Problema
                  </label>
                  <input
                    id="edit-problema"
                    type="text"
                    value={editForm.Problema}
                    onChange={(e) => setEditForm({ ...editForm, Problema: e.target.value })}
                    className={inputClass}
                  />
                </div>

                {/* Prioridade */}
                <fieldset className="space-y-1.5">
                  <legend className="text-xs font-medium text-slate-300">Prioridade</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {
                          value: 'Crítica',
                          activeClass: 'bg-rose-950/70 border-rose-500/80 text-rose-200',
                        },
                        {
                          value: 'Alta',
                          activeClass: 'bg-orange-950/70 border-orange-500/80 text-orange-200',
                        },
                        {
                          value: 'Média',
                          activeClass: 'bg-amber-950/70 border-amber-500/80 text-amber-200',
                        },
                      ] as const
                    ).map((opt) => {
                      const pressed = editForm.Prioridade === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={pressed}
                          onClick={() => setEditForm({ ...editForm, Prioridade: opt.value })}
                          className={`py-2 px-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                            pressed
                              ? opt.activeClass
                              : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {opt.value}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="edit-filial"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Filial
                    </label>
                    <select
                      id="edit-filial"
                      value={editForm.Filial}
                      onChange={(e) => setEditForm({ ...editForm, Filial: e.target.value })}
                      className={inputClass}
                    >
                      {selectFilialOptions.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                      <option value="Outra">Outra</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-data"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Data de Abertura
                    </label>
                    <input
                      id="edit-data"
                      type="date"
                      value={editForm.Data}
                      onChange={(e) => setEditForm({ ...editForm, Data: e.target.value })}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>

                {editForm.Filial === 'Outra' && (
                  <div>
                    <label
                      htmlFor="edit-filial-custom"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Nome da Filial
                    </label>
                    <input
                      id="edit-filial-custom"
                      type="text"
                      value={editForm.CustomFilial}
                      onChange={(e) => setEditForm({ ...editForm, CustomFilial: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="edit-solicitante"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Solicitante
                  </label>
                  <input
                    id="edit-solicitante"
                    type="text"
                    value={editForm.Solicitante}
                    onChange={(e) => setEditForm({ ...editForm, Solicitante: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="edit-foto" className="text-xs font-medium text-slate-300">
                      Foto (URL opcional)
                    </label>
                    {editForm.Foto && isSafeHttpUrl(editForm.Foto) && (
                      <a
                        href={editForm.Foto}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-teal-400 hover:text-teal-300"
                      >
                        Abrir foto
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <input
                    id="edit-foto"
                    type="url"
                    value={editForm.Foto}
                    onChange={(e) => setEditForm({ ...editForm, Foto: e.target.value })}
                    placeholder="https://..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditingTicket(null)}
                  className="px-4 py-2.5 text-xs font-medium text-slate-300 border border-slate-700 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 px-4 inline-flex items-center justify-center gap-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
