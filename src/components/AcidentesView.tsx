import { useMemo, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import type { AcidentesData } from '../types/sst';
import { exportToCsv, formatDateBr, formatDateIso } from '../utils/sstCalculations';

interface AcidentesViewProps {
  data: AcidentesData;
  saving: boolean;
  isModalOpen: boolean;
  onOpenCreate: () => void;
  onCloseModal: () => void;
  onRequestCreate: (dados: Record<string, string>) => void;
}

const DEFAULT_CAT_FIELDS = [
  'Data',
  'Filial',
  'Colaborador',
  'Setor',
  'Função',
  'Tipo de Acidente',
  'Parte do Corpo',
  'Afastamento',
  'Dias Afastados',
  'Número CAT',
  'Gravidade',
  'Status',
  'Descrição',
];

export function AcidentesView({
  data,
  saving,
  isModalOpen,
  onOpenCreate,
  onCloseModal,
  onRequestCreate,
}: AcidentesViewProps) {
  const [search, setSearch] = useState('');
  const [filialFilter, setFilialFilter] = useState('Todas');
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const fields = useMemo(
    () => (data.headers.length > 0 ? data.headers : DEFAULT_CAT_FIELDS),
    [data.headers]
  );

  // Extract dropdown suggestions per column from Base_Cadastro_CAT + existing rows
  const suggestionsByField = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const field of fields) {
      const set = new Set<string>();
      data.opcoesCadastro.forEach((o) => {
        const v = String(o[field] || '').trim();
        if (v) set.add(v);
      });
      data.registros.forEach((r) => {
        const v = String(r[field] || '').trim();
        if (v) set.add(v);
      });
      if (set.size > 0) map.set(field, Array.from(set).sort());
    }
    return map;
  }, [fields, data.opcoesCadastro, data.registros]);

  const filiais = suggestionsByField.get('Filial') || [];

  const metrics = useMemo(() => {
    const total = data.registros.length;
    let comAfastamento = 0;
    let diasTotal = 0;
    const byTipo = new Map<string, number>();

    for (const r of data.registros) {
      const afast = String(r['Afastamento'] || r['Com Afastamento'] || '').toLowerCase();
      const dias = Number(r['Dias Afastados'] || r['Dias de Afastamento'] || 0);
      if (afast === 'sim' || afast === 'true' || dias > 0) comAfastamento++;
      if (Number.isFinite(dias) && dias > 0) diasTotal += dias;

      const tipo = String(
        r['Tipo de Acidente'] || r['Tipo'] || r['Natureza'] || 'Não classificado'
      ).trim();
      if (tipo) byTipo.set(tipo, (byTipo.get(tipo) || 0) + 1);
    }

    return {
      total,
      comAfastamento,
      semAfastamento: Math.max(0, total - comAfastamento),
      diasTotal,
      byTipo: Array.from(byTipo.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5),
    };
  }, [data.registros]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.registros.filter((r) => {
      if (filialFilter !== 'Todas' && String(r['Filial'] || '') !== filialFilter) return false;
      if (!q) return true;
      return Object.entries(r).some(
        ([k, v]) => k !== '_row' && String(v || '').toLowerCase().includes(q)
      );
    });
  }, [data.registros, search, filialFilter]);

  const handleClose = () => {
    setFormValues({});
    setFormError('');
    onCloseModal();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hasAnyValue = fields.some((f) => String(formValues[f] || '').trim().length > 0);
    if (!hasAnyValue) {
      setFormError('Preencha pelo menos os campos principais da ocorrência antes de continuar.');
      return;
    }
    const payload: Record<string, string> = {};
    for (const f of fields) {
      const val = String(formValues[f] || '').trim();
      payload[f] = f.toLowerCase() === 'data' && val ? formatDateBr(val) || val : val;
    }
    handleClose();
    onRequestCreate(payload);
  };

  const handleExportCsv = () => {
    const rows = filtered.map((r) => fields.map((h) => String(r[h] ?? '')));
    const csv = exportToCsv(fields, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `controle_cat_${formatDateIso(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const inputClass =
    'w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500';

  return (
    <div className="space-y-6">
      {/* KPI Strip + Type Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-4 border border-slate-800 rounded-lg bg-[#111827] divide-y sm:divide-y-0 sm:divide-x divide-slate-800 overflow-hidden">
          <div className="p-4">
            <p className="text-xs text-slate-400">Total de CATs</p>
            <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-white">
              {metrics.total}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-400">Com Afastamento</p>
            <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-rose-400">
              {metrics.comAfastamento}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-400">Sem Afastamento</p>
            <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-emerald-400">
              {metrics.semAfastamento}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-400">Dias Perdidos</p>
            <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-amber-400">
              {metrics.diasTotal}
            </p>
          </div>
        </div>

        <div className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-lg p-4 flex flex-col justify-center">
          <p className="text-xs font-medium text-slate-400 mb-2.5">Distribuição por Tipo</p>
          {metrics.byTipo.length === 0 ? (
            <p className="text-xs text-slate-500">Sem registros para classificar.</p>
          ) : (
            <div className="space-y-2">
              {metrics.byTipo.map(([tipo, count]) => {
                const pct = metrics.total > 0 ? Math.round((count / metrics.total) * 100) : 0;
                return (
                  <div key={tipo} className="flex items-center gap-3 text-xs">
                    <span className="w-36 truncate text-slate-200 font-medium">{tipo}</span>
                    <div className="flex-1 h-2 bg-slate-800 rounded overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-teal-400 rounded"
                      />
                    </div>
                    <span className="w-16 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap shrink-0">
                      {count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[210px] sm:w-64">
            <Search
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar colaborador ou CAT"
              aria-label="Buscar registros de acidentes"
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
            />
          </div>

          {filiais.length > 0 && (
            <select
              value={filialFilter}
              onChange={(e) => setFilialFilter(e.target.value)}
              aria-label="Filtrar acidentes por filial"
              className="px-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-200"
            >
              <option value="Todas">Todas as filiais</option>
              {filiais.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#111827] border border-slate-800 rounded-md hover:bg-slate-800 whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Exportar CSV
        </button>
      </div>

      {/* Dynamic Table matching exact columns of Base_Controle_CAT */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-200">
              Nenhum registro encontrado em Base_Controle_CAT.
            </p>
            <button
              type="button"
              onClick={onOpenCreate}
              className="mt-3 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md cursor-pointer"
            >
              Registrar ocorrência
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0F172A] text-xs font-medium text-slate-400">
                  {fields.map((col) => (
                    <th key={col} className="py-3 px-4 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {filtered.map((reg, idx) => (
                  <tr key={String(reg._row || idx)} className="hover:bg-slate-800/40 align-top">
                    {fields.map((col) => {
                      const val = String(reg[col] ?? '').trim();
                      const lowCol = col.toLowerCase();
                      if (lowCol.includes('data') || lowCol.includes('cat') || lowCol.includes('dias')) {
                        return (
                          <td
                            key={col}
                            className="py-3 px-4 font-mono tabular-nums text-xs text-slate-300 whitespace-nowrap"
                          >
                            {val || '—'}
                          </td>
                        );
                      }
                      if (lowCol.includes('afastamento') && val.toLowerCase() === 'sim') {
                        return (
                          <td key={col} className="py-3 px-4 text-xs font-semibold text-rose-400 whitespace-nowrap">
                            {val}
                          </td>
                        );
                      }
                      if (lowCol.includes('gravidade')) {
                        const cls =
                          val.toLowerCase().includes('grave')
                            ? 'text-rose-400'
                            : val.toLowerCase().includes('moder')
                              ? 'text-amber-400'
                              : 'text-slate-300';
                        return (
                          <td key={col} className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${cls}`}>
                            {val || '—'}
                          </td>
                        );
                      }
                      return (
                        <td key={col} className="py-3 px-4 text-slate-200 max-w-xs">
                          {val || '—'}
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

      {/* Dynamic Registration Modal matching Base_Controle_CAT columns */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-cat-title"
        >
          <div className="bg-[#111827] border border-slate-700 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 id="modal-cat-title" className="text-base font-semibold text-white">
                Registrar Ocorrência / CAT (Base_Controle_CAT)
              </h2>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Fechar registro de CAT"
                className="p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="p-3 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-800 rounded-md"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {fields.map((field, index) => {
                  const listId = `cat-list-${index}`;
                  const suggestions = suggestionsByField.get(field) || [];
                  const isLong =
                    field.toLowerCase().includes('descri') ||
                    field.toLowerCase().includes('obs') ||
                    field.toLowerCase().includes('relato');
                  const isDate = field.toLowerCase() === 'data';

                  return (
                    <div key={field} className={isLong ? 'sm:col-span-2' : ''}>
                      <label
                        htmlFor={`cat-field-${index}`}
                        className="block text-xs font-medium text-slate-300 mb-1"
                      >
                        {field}
                      </label>
                      {isLong ? (
                        <textarea
                          id={`cat-field-${index}`}
                          rows={3}
                          value={formValues[field] || ''}
                          onChange={(e) =>
                            setFormValues({ ...formValues, [field]: e.target.value })
                          }
                          className={inputClass}
                        />
                      ) : (
                        <>
                          <input
                            id={`cat-field-${index}`}
                            type={isDate ? 'date' : 'text'}
                            list={suggestions.length > 0 ? listId : undefined}
                            value={formValues[field] || ''}
                            onChange={(e) =>
                              setFormValues({ ...formValues, [field]: e.target.value })
                            }
                            className={`${inputClass} ${isDate ? 'font-mono' : ''}`}
                          />
                          {suggestions.length > 0 && (
                            <datalist id={listId}>
                              {suggestions.map((opt) => (
                                <option key={opt} value={opt} />
                              ))}
                            </datalist>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-xs font-medium text-slate-300 border border-slate-700 rounded-md hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md cursor-pointer disabled:opacity-60"
                >
                  Revisar e Gravar CAT
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
