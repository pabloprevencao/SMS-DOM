import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Building2,
  Check,
  Copy,
  Download,
  Factory,
  HardHat,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type { EpiData } from '../types/sst';
import { exportToCsv, formatDateIso } from '../utils/sstCalculations';
import {
  type NormalizedEpiItem,
  computeEpiStats,
  filterEpiBySetorCargo,
  formatEpiCopyList,
  getCargosForSetor,
  mapEpiFormToSheetPayload,
  normalizeEpiRows,
  searchEpiCatalog,
} from '../utils/epiHelpers';

interface EpiViewProps {
  data: EpiData;
  saving: boolean;
  isModalOpen: boolean;
  onOpenCreate: () => void;
  onCloseModal: () => void;
  onRequestCreate: (dados: Record<string, string>) => void;
}

type EpiSubView = 'consultar' | 'novo' | 'catalogo';

const CATALOG_PAGE_SIZE = 48;

export function EpiView({
  data,
  saving,
  isModalOpen,
  onCloseModal,
  onRequestCreate,
}: EpiViewProps) {
  const [subView, setSubView] = useState<EpiSubView>('consultar');

  // Consultar filters
  const [selectedSetor, setSelectedSetor] = useState('');
  const [selectedCargo, setSelectedCargo] = useState('');

  // Catálogo search + pagination
  const [catalogSearch, setCatalogSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(CATALOG_PAGE_SIZE);

  // Copy feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedList, setCopiedList] = useState(false);

  // Novo Cadastro form
  const [setorChoice, setSetorChoice] = useState('');
  const [customSetor, setCustomSetor] = useState('');
  const [cargoChoice, setCargoChoice] = useState('');
  const [customCargo, setCustomCargo] = useState('');
  const [epiName, setEpiName] = useState('');
  const [numeroEpi, setNumeroEpi] = useState('');
  const [caValue, setCaValue] = useState('');
  const [fabricante, setFabricante] = useState('');
  const [formError, setFormError] = useState('');

  // Sync top-bar / sidebar "Novo EPI" CTA into dedicated Novo Cadastro sub-view
  useEffect(() => {
    if (isModalOpen) {
      setSubView('novo');
      setFormError('');
      onCloseModal();
    }
  }, [isModalOpen, onCloseModal]);

  const items = useMemo(() => normalizeEpiRows(data), [data]);
  const stats = useMemo(() => computeEpiStats(items), [items]);

  const availableCargos = useMemo(
    () => getCargosForSetor(items, selectedSetor),
    [items, selectedSetor]
  );

  // Clear selectedCargo if user switches Setor to one that doesn't include that cargo
  const handleSetorChange = (nextSetor: string) => {
    setSelectedSetor(nextSetor);
    if (nextSetor && nextSetor !== '__ALL__' && selectedCargo) {
      const nextCargos = getCargosForSetor(items, nextSetor);
      if (!nextCargos.includes(selectedCargo)) {
        setSelectedCargo('');
      }
    }
  };

  const consultResults = useMemo(
    () => filterEpiBySetorCargo(items, selectedSetor, selectedCargo),
    [items, selectedSetor, selectedCargo]
  );

  const catalogResults = useMemo(
    () => searchEpiCatalog(items, catalogSearch),
    [items, catalogSearch]
  );

  // Reset catalog pagination when search changes
  useEffect(() => {
    setVisibleCount(CATALOG_PAGE_SIZE);
  }, [catalogSearch]);

  const visibleCatalog = useMemo(
    () => catalogResults.slice(0, visibleCount),
    [catalogResults, visibleCount]
  );

  const hasSelection = Boolean(selectedSetor || selectedCargo);

  const selectionHeaderLabel = useMemo(() => {
    const parts: string[] = [];
    if (selectedSetor === '__ALL__') parts.push('Todos os setores');
    else if (selectedSetor) parts.push(selectedSetor);
    if (selectedCargo) parts.push(selectedCargo);
    return parts.join(' · ');
  }, [selectedSetor, selectedCargo]);

  const copyText = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for restricted clipboard contexts
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    if (key === '__LIST__') {
      setCopiedList(true);
      window.setTimeout(() => setCopiedList(false), 2000);
    } else {
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  // Auto-fill Nº EPI, CA, Fabricante when user picks an existing EPI in Novo Cadastro
  const handleEpiNameChange = (value: string) => {
    setEpiName(value);
    const match = stats.uniqueEpis.find(
      (u) => u.epi.toLowerCase() === value.trim().toLowerCase()
    );
    if (match) {
      if (!numeroEpi && match.numeroEpi) setNumeroEpi(match.numeroEpi);
      if (!caValue && match.ca) setCaValue(match.ca);
      if (!fabricante && match.fabricante) setFabricante(match.fabricante);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSetor =
      setorChoice === '__NEW__' ? customSetor.trim() : setorChoice.trim();
    const resolvedCargo =
      cargoChoice === '__NEW__' ? customCargo.trim() : cargoChoice.trim();

    if (!resolvedSetor) {
      setFormError('Selecione ou crie um Setor (Seção).');
      return;
    }
    if (!resolvedCargo) {
      setFormError('Selecione ou crie um Cargo (Função).');
      return;
    }
    if (!epiName.trim()) {
      setFormError('Informe o nome do EPI.');
      return;
    }
    if (!numeroEpi.trim()) {
      setFormError('Informe o Nº EPI.');
      return;
    }

    setFormError('');
    const payload = mapEpiFormToSheetPayload(data.headers, {
      setor: resolvedSetor,
      cargo: resolvedCargo,
      epi: epiName.trim(),
      numeroEpi: numeroEpi.trim(),
      ca: caValue.trim(),
      fabricante: fabricante.trim(),
    });

    onRequestCreate(payload);
    setEpiName('');
    setNumeroEpi('');
    setCaValue('');
    setFabricante('');
  };

  const handleExportCsv = () => {
    const cols =
      data.headers.length > 0
        ? data.headers
        : ['Setor', 'Função', 'Nº EPI', 'EPI', 'CA', 'Fabricante'];
    const rows = catalogResults.map((item) =>
      cols.map((c) => String(item.raw[c] ?? ''))
    );
    const csv = exportToCsv(cols, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `epi_por_funcao_${formatDateIso(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700/90 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500';

  const renderEpiCard = (item: NormalizedEpiItem, showContext: boolean) => {
    const isCopied = copiedId === item.id;
    return (
      <article
        key={item.id}
        className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-700 transition-colors"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            {item.numeroEpi ? (
              <span className="px-2.5 py-1 text-xs font-mono tabular-nums font-semibold text-teal-300 bg-teal-950/70 border border-teal-800/80 rounded-md whitespace-nowrap shrink-0">
                Nº {item.numeroEpi}
              </span>
            ) : (
              <span className="px-2.5 py-1 text-xs font-mono text-slate-400 bg-slate-800/80 border border-slate-700 rounded-md">
                EPI
              </span>
            )}
            {showContext && (item.setor || item.cargo) && (
              <p className="text-[11px] text-slate-400 truncate text-right" title={`${item.setor} · ${item.cargo}`}>
                {[item.setor, item.cargo].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>

          <h3 className="text-sm font-semibold text-white leading-snug">
            {item.epi || 'EPI sem descrição'}
          </h3>
        </div>

        <div className="pt-3 border-t border-slate-800/90 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="text-slate-400 shrink-0">CA</span>
              <span className="font-mono tabular-nums font-semibold text-slate-100 truncate">
                {item.ca || 'Não informado'}
              </span>
            </div>

            {item.ca && (
              <button
                type="button"
                onClick={() => copyText(item.ca, item.id)}
                aria-label={`Copiar CA de ${item.epi}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-200 bg-[#0B1120] hover:bg-slate-800 border border-slate-700 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {isCopied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-slate-400" aria-hidden="true" />
                    Copiar
                  </>
                )}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Factory className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span className="truncate">
              Fabricante:{' '}
              <span className="text-slate-300">{item.fabricante || 'Não informado'}</span>
            </span>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar matching Consulta de EPI's 3 modes: Consultar, Catálogo, Novo */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1 border-b border-slate-800/90">
        <div
          role="tablist"
          aria-label="Modos de consulta de EPI"
          className="inline-flex items-center gap-1.5 pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'consultar'}
            onClick={() => setSubView('consultar')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'consultar'
                ? 'bg-teal-500/15 text-teal-300 border border-teal-500/40'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
            }`}
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            Consultar
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'catalogo'}
            onClick={() => setSubView('catalogo')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'catalogo'
                ? 'bg-teal-500/15 text-teal-300 border border-teal-500/40'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Catálogo
            <span className="font-mono tabular-nums text-[11px] text-teal-300/90">
              ({stats.totalRegistros})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'novo'}
            onClick={() => {
              setSubView('novo');
              setFormError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subView === 'novo'
                ? 'bg-teal-400 text-slate-950 border border-teal-300'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-slate-800'
            }`}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Novo Cadastro
          </button>
        </div>

        {subView === 'catalogo' && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="mb-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#111827] border border-slate-800 rounded-md hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Exportar CSV
          </button>
        )}
      </div>

      {/* ================================================================= */}
      {/* SUB-VIEW 1: CONSULTAR (Setor + Cargo -> KPIs or Mandatory Cards)  */}
      {/* ================================================================= */}
      {subView === 'consultar' && (
        <section aria-label="Consultar EPIs por setor e cargo" className="space-y-6">
          {/* Filter Card */}
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-white">Filtrar por Setor e Cargo</h2>
              </div>

              {hasSelection && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSetor('');
                    setSelectedCargo('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Limpar filtros
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="epi-filter-setor"
                  className="block text-xs font-medium text-slate-400 mb-1.5"
                >
                  Setor (Seção)
                </label>
                <select
                  id="epi-filter-setor"
                  value={selectedSetor}
                  onChange={(e) => handleSetorChange(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Selecione um setor...</option>
                  <option value="__ALL__">Todos os setores</option>
                  {stats.setores.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="epi-filter-cargo"
                  className="block text-xs font-medium text-slate-400 mb-1.5"
                >
                  Cargo (Função)
                </label>
                <select
                  id="epi-filter-cargo"
                  value={selectedCargo}
                  onChange={(e) => setSelectedCargo(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Selecione um cargo...</option>
                  {availableCargos.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Empty selection -> 3 KPI Cards + Synced Base Prompt */}
          {!hasSelection ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Total de Setores</span>
                    <Building2 className="w-4 h-4 text-teal-400" aria-hidden="true" />
                  </div>
                  <p className="text-3xl font-bold font-mono tabular-nums text-white">
                    {stats.setores.length}
                  </p>
                  <p className="text-xs text-slate-400">Seções ativas</p>
                </div>

                <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Total de Cargos</span>
                    <Briefcase className="w-4 h-4 text-sky-400" aria-hidden="true" />
                  </div>
                  <p className="text-3xl font-bold font-mono tabular-nums text-white">
                    {stats.cargos.length}
                  </p>
                  <p className="text-xs text-slate-400">Funções mapeadas</p>
                </div>

                <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Total de EPIs</span>
                    <HardHat className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  </div>
                  <p className="text-3xl font-bold font-mono tabular-nums text-white">
                    {stats.uniqueEpis.length}
                  </p>
                  <p className="text-xs text-slate-400">Cadastrados na base</p>
                </div>
              </div>

              <div className="border border-dashed border-slate-800 bg-[#0F172A]/60 rounded-xl px-6 py-10 text-center space-y-1.5">
                <p className="text-sm font-medium text-slate-200">
                  Selecione um Setor ou Cargo acima para visualizar os EPIs obrigatórios
                </p>
                <p className="text-xs text-slate-400">
                  Base sincronizada com{' '}
                  <span className="font-mono tabular-nums text-slate-300">
                    {stats.totalRegistros}
                  </span>{' '}
                  registros da planilha Google Sheets.
                </p>
              </div>
            </div>
          ) : (
            /* Selected Setor / Cargo -> Mandatory EPIs Summary + Copy List + 3-col Card Grid */
            <div className="space-y-5">
              <div className="bg-[#111827] border border-slate-800 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-white font-mono tabular-nums">
                    {consultResults.length}{' '}
                    <span className="font-sans">
                      {consultResults.length === 1 ? 'EPI obrigatório' : 'EPIs obrigatórios'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">{selectionHeaderLabel}</p>
                </div>

                {consultResults.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      copyText(formatEpiCopyList(selectionHeaderLabel, consultResults), '__LIST__')
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-300 bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-700/80 rounded-lg cursor-pointer transition-colors whitespace-nowrap"
                  >
                    {copiedList ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Lista copiada
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copiar lista
                      </>
                    )}
                  </button>
                )}
              </div>

              {consultResults.length === 0 ? (
                <div className="bg-[#111827] border border-slate-800 rounded-xl p-10 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-200">
                    Nenhum EPI obrigatório cadastrado para esta combinação.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubView('novo')}
                    className="text-xs font-semibold text-teal-400 hover:text-teal-300 cursor-pointer"
                  >
                    Cadastrar novo EPI para este cargo
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {consultResults.map((item) => renderEpiCard(item, !selectedCargo))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* SUB-VIEW 2: CATÁLOGO (Instant search + 3-col cards + Load More)   */}
      {/* ================================================================= */}
      {subView === 'catalogo' && (
        <section aria-label="Catálogo completo de EPIs" className="space-y-5">
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-white">Catálogo de EPIs</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Busca instantânea por cargo, nome do EPI, CA ou fabricante.
              </p>
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Buscar por cargo, EPI, CA ou fabricante..."
                aria-label="Buscar no catálogo de EPIs"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#0B1120] border border-slate-700/90 rounded-lg text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono tabular-nums">
              <span>{catalogResults.length} registros no catálogo</span>
              <span>
                Exibindo {visibleCatalog.length} de {catalogResults.length}
              </span>
            </div>
          </div>

          {visibleCatalog.length === 0 ? (
            <div className="bg-[#111827] border border-slate-800 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-200">
                Nenhum EPI encontrado no catálogo.
              </p>
              {catalogSearch && (
                <button
                  type="button"
                  onClick={() => setCatalogSearch('')}
                  className="text-xs font-semibold text-teal-400 hover:text-teal-300 cursor-pointer"
                >
                  Limpar busca
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {visibleCatalog.map((item) => renderEpiCard(item, true))}
              </div>

              {visibleCatalog.length < catalogResults.length && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + CATALOG_PAGE_SIZE)}
                    className="px-5 py-2.5 text-xs font-semibold text-slate-200 bg-[#111827] hover:bg-slate-800 border border-slate-700 rounded-lg cursor-pointer transition-colors font-mono tabular-nums"
                  >
                    Carregar mais ({catalogResults.length - visibleCatalog.length} restantes)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* SUB-VIEW 3: NOVO CADASTRO (Matches reference Novo Cadastro de EPI) */}
      {/* ================================================================= */}
      {subView === 'novo' && (
        <section aria-label="Cadastrar novo EPI na planilha" className="max-w-xl mx-auto">
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-lg bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400 shrink-0">
                <Plus className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold text-white">Novo Cadastro de EPI</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Adicione um novo setor, cargo ou EPI diretamente na planilha Google Sheets.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateSubmit} noValidate className="space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="p-3 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-800 rounded-md"
                >
                  {formError}
                </div>
              )}

              <div>
                <label
                  htmlFor="novo-epi-setor"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Setor (Seção) *
                </label>
                <select
                  id="novo-epi-setor"
                  value={setorChoice}
                  onChange={(e) => setSetorChoice(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Selecione um setor existente...</option>
                  <option value="__NEW__">+ Criar novo setor...</option>
                  {stats.setores.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {setorChoice === '__NEW__' && (
                <div>
                  <label
                    htmlFor="novo-epi-setor-custom"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Nome do Novo Setor *
                  </label>
                  <input
                    id="novo-epi-setor-custom"
                    type="text"
                    value={customSetor}
                    onChange={(e) => setCustomSetor(e.target.value)}
                    placeholder="Ex.: LOGÍSTICA FRIA"
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="novo-epi-cargo"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Cargo (Função) *
                </label>
                <select
                  id="novo-epi-cargo"
                  value={cargoChoice}
                  onChange={(e) => setCargoChoice(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Selecione um cargo existente...</option>
                  <option value="__NEW__">+ Criar novo cargo...</option>
                  {stats.cargos.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {cargoChoice === '__NEW__' && (
                <div>
                  <label
                    htmlFor="novo-epi-cargo-custom"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Nome do Novo Cargo *
                  </label>
                  <input
                    id="novo-epi-cargo-custom"
                    type="text"
                    value={customCargo}
                    onChange={(e) => setCustomCargo(e.target.value)}
                    placeholder="Ex.: Operador de câmara fria"
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="novo-epi-nome"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  EPI (selecione um existente ou digite um novo) *
                </label>
                <input
                  id="novo-epi-nome"
                  type="text"
                  list="epi-existing-list"
                  value={epiName}
                  onChange={(e) => handleEpiNameChange(e.target.value)}
                  placeholder="Ex.: Luva térmica para altas temperaturas"
                  className={inputClass}
                />
                <datalist id="epi-existing-list">
                  {stats.uniqueEpis.map((u) => (
                    <option key={u.epi} value={u.epi} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-4">
                  <label
                    htmlFor="novo-epi-numero"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Nº EPI *
                  </label>
                  <input
                    id="novo-epi-numero"
                    type="text"
                    value={numeroEpi}
                    onChange={(e) => setNumeroEpi(e.target.value)}
                    placeholder="Ex.: 13"
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div className="sm:col-span-8">
                  <label
                    htmlFor="novo-epi-ca"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    CA (Certificado de Aprovação)
                  </label>
                  <input
                    id="novo-epi-ca"
                    type="text"
                    value={caValue}
                    onChange={(e) => setCaValue(e.target.value)}
                    placeholder="Ex.: 37292 / 17244"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="novo-epi-fabricante"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Fabricante
                </label>
                <input
                  id="novo-epi-fabricante"
                  type="text"
                  value={fabricante}
                  onChange={(e) => setFabricante(e.target.value)}
                  placeholder="Ex.: LAMARE / ART FORMA / RIO VALLEY"
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                Salvar na planilha
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
