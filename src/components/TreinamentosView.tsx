import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ClipboardList,
  Columns3,
  Copy,
  Download,
  ExternalLink,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  SheetTableBlock,
  TrainingStatus,
  TreinamentoFormInput,
  TreinamentoRecord,
  TreinamentosExtrasData,
} from '../types/sst';
import {
  PLANILHAS_IDS,
  calcularVencimento,
  exportToCsv,
  formatDateBr,
  formatDateIso,
} from '../utils/sstCalculations';
import {
  buildKanbanSstBoard,
  formatMissingTrainingsCopyList,
  parseMatrizColaboradores,
  parseMatrizObrigatoria,
  promoteEmbeddedHeaderRow,
  type KanbanLane,
} from '../utils/treinamentoMatrixHelpers';

type TreinamentoSubTab = 'base' | 'matriz_obrigatoria' | 'matriz_colaboradores' | 'kanban';

interface TreinamentosViewProps {
  records: TreinamentoRecord[];
  extras: TreinamentosExtrasData;
  saving: boolean;
  isModalOpen: boolean;
  onOpenCreate: () => void;
  onCloseModal: () => void;
  onRefresh: () => void;
  onRequestCreate: (data: TreinamentoFormInput) => void;
  onRequestCreateBatch: (dataList: TreinamentoFormInput[]) => void;
  onRequestUpdate: (existing: TreinamentoRecord, data: TreinamentoFormInput) => void;
  onRequestToggleSigned: (record: TreinamentoRecord, assinado: boolean) => void;
  onRequestDelete: (record: TreinamentoRecord) => void;
}

const NORMAS_COMUNS = [
  'NR-05',
  'NR-06',
  'NR-10',
  'NR-11',
  'NR-12',
  'NR-13',
  'NR-17',
  'NR-18',
  'NR-20',
  'NR-23',
  'NR-33',
  'NR-35',
];

function emptyForm(): TreinamentoFormInput {
  return {
    filial: '',
    dataRealizacao: formatDateIso(new Date()),
    treinamento: '',
    norma: '',
    setor: '',
    cargaHoraria: '',
    chapa: '',
    colaborador: '',
    funcao: '',
    responsavel: '',
    assinado: false,
    validadeMeses: 12,
  };
}

function extractNormaFromText(text: string): string {
  const match = text.match(/NR[-\s]?0*(\d+)/i);
  if (!match) return '';
  const num = match[1].padStart(2, '0');
  return `NR-${num}`;
}

interface BatchParticipant {
  chapa: string;
  colaborador: string;
  funcao: string;
  setor: string;
}

function RawSheetTable({
  block: rawBlock,
  searchQuery,
  emptyMessage,
}: {
  block: SheetTableBlock;
  searchQuery: string;
  emptyMessage: string;
}) {
  const block = useMemo(() => promoteEmbeddedHeaderRow(rawBlock), [rawBlock]);

  const headers = useMemo(() => {
    if (block.headers.length > 0) return block.headers;
    if (block.rows.length > 0) return Object.keys(block.rows[0]).filter((k) => k !== '_row');
    return [];
  }, [block]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return block.rows;
    return block.rows.filter((row) =>
      headers.some((h) => String(row[h] ?? '').toLowerCase().includes(q))
    );
  }, [block.rows, headers, searchQuery]);

  if (filteredRows.length === 0) {
    return (
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-10 text-center">
        <p className="text-sm font-medium text-slate-300">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 bg-[#0F172A] text-xs font-medium text-slate-400">
              {headers.map((h) => (
                <th key={h} className="py-3 px-4 whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 text-xs">
            {filteredRows.map((row, rIdx) => (
              <tr key={`${row._row ?? rIdx}`} className="hover:bg-slate-800/40">
                {headers.map((h) => (
                  <td key={h} className="py-2.5 px-4 text-slate-200 whitespace-pre-line">
                    {String(row[h] ?? '—') || '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SyncRequiredCard({
  tabTitle,
  sheetName,
  onRefresh,
}: {
  tabTitle: string;
  sheetName: string;
  onRefresh: () => void;
}) {
  return (
    <div className="bg-[#111827] border border-amber-700/60 rounded-lg p-6 space-y-4">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-white">
            Sincronização da aba &ldquo;{sheetName}&rdquo; pendente no Apps Script
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
            O seu Web App atual do Google Apps Script está retornando apenas a aba{' '}
            <span className="font-mono text-teal-300">Base_Treinamentos</span>. Para visualizar{' '}
            <strong className="text-white">{tabTitle}</strong> em tempo real aqui, atualize o{' '}
            <span className="font-mono text-slate-200">Código.gs</span> com a versão atualizada e
            publique como <strong className="text-white">Nova versão</strong> em{' '}
            <em>Implantar &gt; Gerenciar implantações &gt; Editar</em>.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 pl-8">
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Atualizar Dados Agora
        </button>
        <a
          href={`https://docs.google.com/spreadsheets/d/${PLANILHAS_IDS.TREINAMENTOS}/edit`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0F172A] border border-slate-700 hover:bg-slate-800 rounded-md"
        >
          Abrir Planilha de Treinamentos
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

const LANE_STYLES: Record<
  KanbanLane['tone'],
  { borderTop: string; badge: string; dot: string }
> = {
  danger: {
    borderTop: 'border-t-rose-500',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dot: 'bg-rose-400',
  },
  warn: {
    borderTop: 'border-t-amber-500',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400',
  },
  info: {
    borderTop: 'border-t-teal-500',
    badge: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    dot: 'bg-teal-400',
  },
  success: {
    borderTop: 'border-t-emerald-500',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-400',
  },
};

export function TreinamentosView({
  records,
  extras,
  saving,
  isModalOpen,
  onOpenCreate,
  onCloseModal,
  onRefresh,
  onRequestCreate,
  onRequestCreateBatch,
  onRequestUpdate,
  onRequestToggleSigned,
  onRequestDelete,
}: TreinamentosViewProps) {
  const [activeTab, setActiveTab] = useState<TreinamentoSubTab>('base');

  // --- Base de Treinamentos state ---
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | TrainingStatus>('Todos');
  const [filialFilter, setFilialFilter] = useState('Todas');
  const [editingRow, setEditingRow] = useState<TreinamentoRecord | null>(null);
  const [prefillOpen, setPrefillOpen] = useState(false);

  // --- Matriz Obrigatória state ---
  const [obrigSearch, setObrigSearch] = useState('');
  const [obrigSetor, setObrigSetor] = useState('Todos');
  const [obrigViewMode, setObrigViewMode] = useState<'cards' | 'table'>('cards');

  // --- Matriz Colaboradores (Faltantes por Colaborador) state ---
  const [colabSearch, setColabSearch] = useState('');
  const [colabFilial, setColabFilial] = useState('Todas');
  const [colabMissingFilter, setColabMissingFilter] = useState('Todos');
  const [colabFilterMode, setColabFilterMode] = useState<'todos' | 'pendentes' | 'em_dia'>(
    'pendentes'
  );
  const [colabViewMode, setColabViewMode] = useState<'lista' | 'cards' | 'table'>('lista');
  const [copiedMissingList, setCopiedMissingList] = useState(false);

  // --- Kanban SST state ---
  const [kanbanSearch, setKanbanSearch] = useState('');
  const [kanbanFilial, setKanbanFilial] = useState('Todas');
  const [kanbanNorma, setKanbanNorma] = useState('Todas');
  const [kanbanMissingSource, setKanbanMissingSource] = useState<'relatorio_filial' | 'matriz'>(
    'relatorio_filial'
  );
  const [kanbanViewMode, setKanbanViewMode] = useState<'board' | 'relatorio' | 'kanban_raw'>(
    'board'
  );
  const [laneLimits, setLaneLimits] = useState<Record<string, number>>({
    faltante: 40,
    pendente: 40,
    assinado: 40,
  });

  // --- Modal state ---
  const [modalMode, setModalMode] = useState<'single' | 'batch'>('single');
  const [form, setForm] = useState<TreinamentoFormInput>(emptyForm());
  const [participants, setParticipants] = useState<BatchParticipant[]>([
    { chapa: '', colaborador: '', funcao: '', setor: '' },
    { chapa: '', colaborador: '', funcao: '', setor: '' },
  ]);
  const [formError, setFormError] = useState('');

  // --- Parsed extra sheets ---
  const mandatoryGroups = useMemo(
    () => parseMatrizObrigatoria(extras.matrizObrigatoria),
    [extras.matrizObrigatoria]
  );

  const collaboratorGaps = useMemo(
    () => parseMatrizColaboradores(extras.matrizColaboradores),
    [extras.matrizColaboradores]
  );

  const kanbanLanes = useMemo(
    () =>
      buildKanbanSstBoard(
        records,
        extras.relatorioFilial,
        extras.kanbanSst,
        collaboratorGaps,
        kanbanMissingSource
      ),
    [records, extras.relatorioFilial, extras.kanbanSst, collaboratorGaps, kanbanMissingSource]
  );

  const kanbanTotalCards = useMemo(
    () => kanbanLanes.reduce((sum, lane) => sum + lane.cards.length, 0),
    [kanbanLanes]
  );

  // --- Base de Treinamentos computed ---
  const filiais = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.filial) set.add(r.filial);
    });
    return Array.from(set).sort();
  }, [records]);

  const counts = useMemo(() => {
    let vencido = 0;
    let aVencer = 0;
    let emDia = 0;
    for (const r of records) {
      if (r.status === 'Vencido') vencido++;
      else if (r.status === 'A Vencer') aVencer++;
      else emDia++;
    }
    return { total: records.length, vencido, aVencer, emDia };
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== 'Todos' && r.status !== statusFilter) return false;
      if (filialFilter !== 'Todas' && r.filial !== filialFilter) return false;
      if (!q) return true;
      return (
        r.colaborador.toLowerCase().includes(q) ||
        r.chapa.toLowerCase().includes(q) ||
        r.treinamento.toLowerCase().includes(q) ||
        r.norma.toLowerCase().includes(q) ||
        r.setor.toLowerCase().includes(q) ||
        r.funcao.toLowerCase().includes(q)
      );
    });
  }, [records, search, statusFilter, filialFilter]);

  // --- Matriz Obrigatória computed ---
  const obrigSetores = useMemo(() => {
    const set = new Set<string>();
    mandatoryGroups.forEach((g) => {
      if (g.setor) set.add(g.setor);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [mandatoryGroups]);

  const obrigUniqueTrainingsCount = useMemo(() => {
    const set = new Set<string>();
    mandatoryGroups.forEach((g) => {
      g.treinamentos.forEach((t) => set.add(t.treinamento.toLowerCase()));
    });
    return set.size;
  }, [mandatoryGroups]);

  const filteredMandatory = useMemo(() => {
    const q = obrigSearch.trim().toLowerCase();
    return mandatoryGroups.filter((g) => {
      if (obrigSetor !== 'Todos' && g.setor !== obrigSetor) return false;
      if (!q) return true;
      if (g.cargo.toLowerCase().includes(q) || g.setor.toLowerCase().includes(q)) return true;
      return g.treinamentos.some(
        (t) =>
          t.treinamento.toLowerCase().includes(q) ||
          t.norma.toLowerCase().includes(q) ||
          t.detalhe.toLowerCase().includes(q)
      );
    });
  }, [mandatoryGroups, obrigSearch, obrigSetor]);

  // --- Matriz Colaboradores computed ---
  const colabFiliais = useMemo(() => {
    const set = new Set<string>();
    collaboratorGaps.forEach((c) => {
      if (c.filial) set.add(c.filial);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [collaboratorGaps]);

  const colabMissingTrainingsOptions = useMemo(() => {
    const set = new Set<string>();
    collaboratorGaps.forEach((c) => {
      c.faltantes.forEach((f) => set.add(f));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [collaboratorGaps]);

  const colabKpis = useMemo(() => {
    let comPendencias = 0;
    let emDia = 0;
    let totalFaltantes = 0;
    for (const c of collaboratorGaps) {
      if (c.faltantes.length > 0) {
        comPendencias++;
        totalFaltantes += c.faltantes.length;
      } else if (c.statusResumo === 'Em Dia') {
        emDia++;
      }
    }
    return {
      total: collaboratorGaps.length,
      comPendencias,
      emDia,
      totalFaltantes,
    };
  }, [collaboratorGaps]);

  const filteredColabs = useMemo(() => {
    const q = colabSearch.trim().toLowerCase();
    return collaboratorGaps.filter((c) => {
      if (colabFilial !== 'Todas' && c.filial !== colabFilial) return false;
      if (colabMissingFilter !== 'Todos' && !c.faltantes.includes(colabMissingFilter)) return false;
      if (colabFilterMode === 'pendentes' && c.faltantes.length === 0) return false;
      if (colabFilterMode === 'em_dia' && c.statusResumo !== 'Em Dia') return false;
      if (!q) return true;
      return (
        c.colaborador.toLowerCase().includes(q) ||
        c.chapa.toLowerCase().includes(q) ||
        c.cargo.toLowerCase().includes(q) ||
        c.setor.toLowerCase().includes(q) ||
        c.filial.toLowerCase().includes(q) ||
        c.faltantes.some((f) => f.toLowerCase().includes(q)) ||
        c.aVencer.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [collaboratorGaps, colabSearch, colabFilial, colabMissingFilter, colabFilterMode]);

  const handleCopyMissingList = async () => {
    const text = formatMissingTrainingsCopyList(filteredColabs);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMissingList(true);
      window.setTimeout(() => setCopiedMissingList(false), 2500);
    } catch {
      // Clipboard blocked in some embedded contexts
    }
  };

  const handleExportMissingColabsCsv = () => {
    const headers = [
      'Colaborador',
      'Chapa',
      'Filial',
      'Setor',
      'Função',
      'Qtd Faltantes',
      'Treinamentos Faltantes',
      'Assinatura Pendente',
      '% Conformidade',
    ];
    const rows = filteredColabs.map((c) => [
      c.colaborador,
      c.chapa,
      c.filial,
      c.setor,
      c.cargo,
      c.faltantes.length,
      c.faltantes.join('; '),
      c.aVencer.join('; '),
      `${c.compliancePct}%`,
    ]);
    downloadCsv(`colaboradores_faltantes_${formatDateIso(new Date())}.csv`, headers, rows);
  };

  // --- Kanban SST computed ---
  const kanbanFiliais = useMemo(() => {
    const set = new Set<string>();
    kanbanLanes.forEach((lane) => {
      lane.cards.forEach((card) => {
        if (card.filial) set.add(card.filial);
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [kanbanLanes]);

  const kanbanNormas = useMemo(() => {
    const set = new Set<string>();
    kanbanLanes.forEach((lane) => {
      lane.cards.forEach((card) => {
        if (card.norma) set.add(card.norma);
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [kanbanLanes]);

  const filteredKanbanLanes = useMemo(() => {
    const q = kanbanSearch.trim().toLowerCase();
    return kanbanLanes.map((lane) => ({
      ...lane,
      cards: lane.cards.filter((card) => {
        if (kanbanFilial !== 'Todas' && card.filial !== kanbanFilial) return false;
        if (kanbanNorma !== 'Todas' && card.norma !== kanbanNorma) return false;
        if (!q) return true;
        return (
          card.titulo.toLowerCase().includes(q) ||
          card.subtitulo.toLowerCase().includes(q) ||
          card.colaborador.toLowerCase().includes(q) ||
          card.chapa.toLowerCase().includes(q) ||
          card.treinamento.toLowerCase().includes(q) ||
          card.norma.toLowerCase().includes(q) ||
          card.cargo.toLowerCase().includes(q) ||
          card.setor.toLowerCase().includes(q) ||
          card.filial.toLowerCase().includes(q) ||
          card.detalhes.some((d) => d.toLowerCase().includes(q))
        );
      }),
    }));
  }, [kanbanLanes, kanbanSearch, kanbanFilial, kanbanNorma]);

  // --- Modal helpers ---
  const showModal = isModalOpen || editingRow !== null || prefillOpen;

  const previewCalc = useMemo(
    () => calcularVencimento(form.dataRealizacao, form.validadeMeses),
    [form.dataRealizacao, form.validadeMeses]
  );

  const openPrefilledCreate = (partial: Partial<TreinamentoFormInput>) => {
    const base = emptyForm();
    const trName = partial.treinamento || '';
    const extractedNorma = partial.norma || extractNormaFromText(trName);
    setEditingRow(null);
    setModalMode('single');
    setForm({
      ...base,
      ...partial,
      norma: extractedNorma,
      filial: partial.filial || filiais[0] || '',
    });
    setFormError('');
    setPrefillOpen(true);
  };

  const openEdit = (rec: TreinamentoRecord) => {
    setEditingRow(rec);
    setPrefillOpen(false);
    setModalMode('single');
    setForm({
      filial: rec.filial,
      dataRealizacao: formatDateIso(rec.dataRealizacao) || rec.dataRealizacao,
      treinamento: rec.treinamento,
      norma: rec.norma,
      setor: rec.setor,
      cargaHoraria: rec.cargaHoraria,
      chapa: rec.chapa,
      colaborador: rec.colaborador,
      funcao: rec.funcao,
      responsavel: rec.responsavel,
      assinado: rec.assinado,
      validadeMeses: rec.validadeMeses,
    });
    setFormError('');
  };

  const closeAll = () => {
    setEditingRow(null);
    setPrefillOpen(false);
    setModalMode('single');
    setForm(emptyForm());
    setParticipants([
      { chapa: '', colaborador: '', funcao: '', setor: '' },
      { chapa: '', colaborador: '', funcao: '', setor: '' },
    ]);
    setFormError('');
    onCloseModal();
  };

  const downloadCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csv = exportToCsv(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBaseCsv = () => {
    const headers = [
      'Filial',
      'Data Realização',
      'Treinamento',
      'Norma',
      'Setor',
      'Carga Horária',
      'Chapa',
      'Colaborador',
      'Função',
      'Responsável',
      'Assinado',
      'Validade (Meses)',
      'Data Vencimento',
      'Dias Restantes',
      'Status',
    ];
    const rows = filtered.map((r) => [
      r.filial,
      r.dataRealizacao,
      r.treinamento,
      r.norma,
      r.setor,
      r.cargaHoraria,
      r.chapa,
      r.colaborador,
      r.funcao,
      r.responsavel,
      r.assinado ? 'Sim' : 'Não',
      r.validadeMeses,
      r.dataVencimento,
      r.diasRestantes,
      r.status,
    ]);
    downloadCsv(`treinamentos_nr_${formatDateIso(new Date())}.csv`, headers, rows);
  };

  const handleExportBlockCsv = (filenamePrefix: string, block: SheetTableBlock) => {
    const headers =
      block.headers.length > 0
        ? block.headers
        : block.rows.length > 0
          ? Object.keys(block.rows[0]).filter((k) => k !== '_row')
          : [];
    const rows = block.rows.map((r) => headers.map((h) => String(r[h] ?? '')));
    downloadCsv(`${filenamePrefix}_${formatDateIso(new Date())}.csv`, headers, rows);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.filial.trim()) {
      setFormError('Informe a filial.');
      return;
    }
    if (!form.dataRealizacao.trim()) {
      setFormError('Informe a data de realização do treinamento.');
      return;
    }
    if (!form.treinamento.trim()) {
      setFormError('Informe o nome do treinamento.');
      return;
    }
    if (!form.norma.trim()) {
      setFormError('Informe a norma regulamentadora (ex: NR-35).');
      return;
    }

    const formattedDataBr = formatDateBr(form.dataRealizacao) || form.dataRealizacao;

    if (editingRow) {
      if (!form.colaborador.trim()) {
        setFormError('Informe o nome do colaborador.');
        return;
      }
      const target = editingRow;
      const payload = { ...form, dataRealizacao: formattedDataBr };
      closeAll();
      onRequestUpdate(target, payload);
      return;
    }

    if (modalMode === 'single') {
      if (!form.colaborador.trim()) {
        setFormError('Informe o nome do colaborador.');
        return;
      }
      const payload = { ...form, dataRealizacao: formattedDataBr };
      closeAll();
      onRequestCreate(payload);
      return;
    }

    const validParticipants = participants.filter((p) => p.colaborador.trim().length > 0);
    if (validParticipants.length === 0) {
      setFormError('Adicione pelo menos um colaborador na lista da turma.');
      return;
    }
    const batchPayload: TreinamentoFormInput[] = validParticipants.map((p) => ({
      filial: form.filial.trim(),
      dataRealizacao: formattedDataBr,
      treinamento: form.treinamento.trim(),
      norma: form.norma.trim(),
      setor: p.setor.trim() || form.setor.trim(),
      cargaHoraria: form.cargaHoraria.trim(),
      chapa: p.chapa.trim(),
      colaborador: p.colaborador.trim(),
      funcao: p.funcao.trim(),
      responsavel: form.responsavel.trim(),
      assinado: form.assinado,
      validadeMeses: form.validadeMeses,
    }));
    closeAll();
    onRequestCreateBatch(batchPayload);
  };

  const inputClass =
    'w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500';

  const subTabs: {
    key: TreinamentoSubTab;
    label: string;
    icon: typeof ClipboardList;
    count: number | null;
  }[] = [
    {
      key: 'base',
      label: 'Base de Treinamentos',
      icon: ClipboardList,
      count: records.length,
    },
    {
      key: 'matriz_obrigatoria',
      label: 'Matriz Obrigatória',
      icon: BookOpenCheck,
      count: extras.synced
        ? mandatoryGroups.length || extras.matrizObrigatoria.rows.length
        : null,
    },
    {
      key: 'matriz_colaboradores',
      label: 'Faltantes por Colaborador',
      icon: UserCheck,
      count: extras.synced
        ? colabKpis.comPendencias || collaboratorGaps.length || extras.matrizColaboradores.rows.length
        : null,
    },
    {
      key: 'kanban',
      label: 'Kanban SST',
      icon: Columns3,
      count: extras.synced || records.length > 0 ? kanbanTotalCards : null,
    },
  ];

  const kanbanGridCols = 'grid-cols-1 lg:grid-cols-3';

  return (
    <div className="space-y-6">
      {extras.error && (
        <div
          role="alert"
          className="p-4 rounded-lg border border-rose-700/70 bg-rose-950/40 text-rose-100 space-y-2.5"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">
                Erro ao ler a planilha de Treinamentos no Apps Script
              </p>
              <p className="text-xs font-mono text-rose-200">{extras.error}</p>
              {extras.error.toLowerCase().includes('object sheet') && (
                <p className="text-xs text-rose-200/90 leading-relaxed pt-1">
                  Uma das abas selecionadas no seu <span className="font-mono">Código.gs</span> é
                  uma aba de gráfico (<span className="font-mono">OBJECT sheet</span>) e não uma
                  grade de células. No Apps Script, ignore abas do tipo{' '}
                  <span className="font-mono">SpreadsheetApp.SheetType.OBJECT</span> (aceite apenas{' '}
                  <span className="font-mono">SpreadsheetApp.SheetType.GRID</span>) e publique como{' '}
                  <strong>Nova versão</strong>.
                </p>
              )}
            </div>
          </div>
          <div className="pl-8">
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Testar Novamente
            </button>
          </div>
        </div>
      )}
      {/* 4-Tab Primary Sub-Navigation */}
      <div className="border-b border-slate-800">
        <div
          className="flex flex-wrap items-center gap-1 -mb-px"
          role="tablist"
          aria-label="Visualizações do módulo de Treinamentos NR"
        >
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-teal-400 text-teal-300 bg-teal-500/5'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.count !== null && (
                  <span
                    className={`px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded ${
                      active
                        ? 'bg-teal-500/20 text-teal-200'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: BASE DE TREINAMENTOS                                       */}
      {/* ================================================================= */}
      {activeTab === 'base' && (
        <div className="space-y-5">
          {/* Toolbar */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-md self-start"
              role="tablist"
              aria-label="Filtrar treinamentos por status"
            >
              {(
                [
                  { key: 'Todos', label: `Todos (${counts.total})` },
                  { key: 'Vencido', label: `Vencidos (${counts.vencido})` },
                  { key: 'A Vencer', label: `A Vencer (${counts.aVencer})` },
                  { key: 'Em Dia', label: `Em Dia (${counts.emDia})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.key}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap font-mono tabular-nums cursor-pointer ${
                    statusFilter === tab.key
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[210px] sm:flex-none sm:w-64">
                <Search
                  className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar colaborador ou NR"
                  aria-label="Buscar treinamentos"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                />
              </div>

              <select
                value={filialFilter}
                onChange={(e) => setFilialFilter(e.target.value)}
                aria-label="Filtrar treinamentos por filial"
                className="px-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-200"
              >
                <option value="Todas">Todas as filiais</option>
                {filiais.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleExportBaseCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#111827] border border-slate-800 rounded-md hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Exportar CSV
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-200">
                  Nenhum treinamento encontrado com os filtros selecionados.
                </p>
                <button
                  type="button"
                  onClick={onOpenCreate}
                  className="mt-3 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md cursor-pointer"
                >
                  Cadastrar treinamento
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0F172A] text-xs font-medium text-slate-400">
                      <th className="py-3 px-4">Colaborador</th>
                      <th className="py-3 px-3">Treinamento / Norma</th>
                      <th className="py-3 px-3">Filial / Setor</th>
                      <th className="py-3 px-3 text-right">Realização</th>
                      <th className="py-3 px-3 text-right">Vencimento</th>
                      <th className="py-3 px-3 text-right">Status</th>
                      <th className="py-3 px-3 text-center">Assinado</th>
                      <th className="py-3 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-sm">
                    {filtered.map((tr) => (
                      <tr key={tr.sheetRowNumber} className="hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-100">{tr.colaborador}</div>
                          <div className="text-xs text-slate-400">
                            {tr.funcao || 'Função não informada'}
                            {tr.chapa && (
                              <>
                                {' · '}
                                <span className="font-mono tabular-nums">#{tr.chapa}</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-slate-200">{tr.treinamento}</div>
                          <div className="text-xs text-slate-400">
                            <span className="font-mono font-medium text-teal-300">{tr.norma}</span>
                            {tr.cargaHoraria && ` · ${tr.cargaHoraria}`}
                            {tr.responsavel && ` · ${tr.responsavel}`}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-400">
                          <div className="font-medium text-slate-200">{tr.filial}</div>
                          <div>{tr.setor || '—'}</div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-300 whitespace-nowrap">
                          {tr.dataRealizacao || '—'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-200 whitespace-nowrap">
                          <div>{tr.dataVencimento || 'Sem validade'}</div>
                          {typeof tr.diasRestantes === 'number' && (
                            <div className="text-slate-400">
                              {tr.diasRestantes < 0
                                ? `${Math.abs(tr.diasRestantes)}d atraso`
                                : `${tr.diasRestantes}d restantes`}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              tr.status === 'Vencido'
                                ? 'text-rose-400'
                                : tr.status === 'A Vencer'
                                  ? 'text-amber-400'
                                  : 'text-emerald-400'
                            }`}
                          >
                            {tr.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={tr.assinado}
                            disabled={saving}
                            onChange={(e) => onRequestToggleSigned(tr, e.target.checked)}
                            aria-label={`Lista assinada de ${tr.colaborador} (${tr.norma})`}
                            className="w-4 h-4 accent-teal-400 rounded cursor-pointer"
                          />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(tr)}
                              aria-label={`Editar treinamento de ${tr.colaborador}`}
                              className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDelete(tr)}
                              aria-label={`Excluir treinamento de ${tr.colaborador}`}
                              className="p-1.5 text-slate-400 hover:text-rose-400 rounded hover:bg-rose-950/60 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: MATRIZ OBRIGATÓRIA (por Cargo / Função na admissão)        */}
      {/* ================================================================= */}
      {activeTab === 'matriz_obrigatoria' && (
        <div className="space-y-5">
          {!extras.synced ? (
            <SyncRequiredCard
              tabTitle="Matriz Obrigatória por Cargo e Função"
              sheetName={extras.matrizObrigatoria.sheetName}
              onRefresh={onRefresh}
            />
          ) : (
            <>
              {/* KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-400">Cargos / Funções Mapeadas</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                    {mandatoryGroups.length}
                  </p>
                </div>
                <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-400">Setores Contemplados</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-teal-300 mt-1">
                    {obrigSetores.length}
                  </p>
                </div>
                <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-400">Treinamentos Obrigatórios Únicos</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                    {obrigUniqueTrainingsCount}
                  </p>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search
                      className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={obrigSearch}
                      onChange={(e) => setObrigSearch(e.target.value)}
                      placeholder="Buscar cargo, função, setor ou NR..."
                      aria-label="Buscar na Matriz Obrigatória"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  {obrigSetores.length > 0 && (
                    <select
                      value={obrigSetor}
                      onChange={(e) => setObrigSetor(e.target.value)}
                      aria-label="Filtrar Matriz Obrigatória por setor"
                      className="px-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-200"
                    >
                      <option value="Todos">Todos os setores</option>
                      {obrigSetores.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex items-center p-0.5 bg-[#111827] border border-slate-800 rounded-md">
                    <button
                      type="button"
                      onClick={() => setObrigViewMode('cards')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
                        obrigViewMode === 'cards'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                      Por Cargo
                    </button>
                    <button
                      type="button"
                      onClick={() => setObrigViewMode('table')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
                        obrigViewMode === 'table'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Planilha
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleExportBlockCsv('matriz_obrigatoria', extras.matrizObrigatoria)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#111827] border border-slate-800 rounded-md hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    CSV
                  </button>
                </div>
              </div>

              {/* Content */}
              {obrigViewMode === 'table' ||
              (mandatoryGroups.length === 0 && extras.matrizObrigatoria.rows.length > 0) ? (
                <RawSheetTable
                  block={extras.matrizObrigatoria}
                  searchQuery={obrigSearch}
                  emptyMessage="Nenhum registro encontrado na aba matriz_Obrigatoria."
                />
              ) : filteredMandatory.length === 0 ? (
                <div className="bg-[#111827] border border-slate-800 rounded-lg p-10 text-center">
                  <p className="text-sm font-medium text-slate-300">
                    Nenhum cargo encontrado com os filtros aplicados.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {filteredMandatory.map((group) => (
                    <div
                      key={group.key}
                      className="bg-[#111827] border border-slate-800 rounded-lg p-5 flex flex-col gap-3"
                    >
                      <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-white truncate">
                            {group.cargo}
                          </h3>
                          {group.setor && (
                            <p className="text-xs text-slate-400 mt-0.5">{group.setor}</p>
                          )}
                        </div>
                        <span className="px-2 py-0.5 text-xs font-mono tabular-nums font-medium text-teal-300 bg-teal-500/10 border border-teal-500/30 rounded shrink-0">
                          {group.treinamentos.length}{' '}
                          {group.treinamentos.length === 1 ? 'obrigatório' : 'obrigatórios'}
                        </span>
                      </div>

                      <ul className="space-y-2">
                        {group.treinamentos.map((tr, idx) => (
                          <li
                            key={`${group.key}-${tr.treinamento}-${idx}`}
                            className="flex items-center justify-between gap-3 px-3 py-2 bg-[#0F172A] border border-slate-800/90 rounded-md"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-medium text-slate-100">
                                  {tr.treinamento}
                                </span>
                                {tr.norma && (
                                  <span className="text-[11px] font-mono text-teal-300">
                                    {tr.norma}
                                  </span>
                                )}
                              </div>
                              {(tr.validade || tr.cargaHoraria || tr.detalhe) && (
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                  {[tr.validade, tr.cargaHoraria, tr.detalhe]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                openPrefilledCreate({
                                  funcao: group.cargo,
                                  setor: group.setor,
                                  treinamento: tr.treinamento,
                                  norma: tr.norma,
                                  cargaHoraria: tr.cargaHoraria,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-300 hover:text-slate-950 bg-teal-500/10 hover:bg-teal-400 border border-teal-500/30 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                              Registrar
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: MATRIZ COLABORADORES (Quais treinamentos faltam a cada um) */}
      {/* ================================================================= */}
      {activeTab === 'matriz_colaboradores' && (
        <div className="space-y-5">
          {!extras.synced ? (
            <SyncRequiredCard
              tabTitle="Matriz de Colaboradores (Treinamentos Faltantes)"
              sheetName={extras.matrizColaboradores.sheetName}
              onRefresh={onRefresh}
            />
          ) : (
            <>
              {/* 4 Clickable KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setColabFilterMode('todos')}
                  className={`text-left bg-[#111827] border rounded-lg p-4 transition-colors cursor-pointer ${
                    colabFilterMode === 'todos'
                      ? 'border-teal-500/70'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <p className="text-xs text-slate-400">Total de Colaboradores</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                    {colabKpis.total}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setColabFilterMode('pendentes')}
                  className={`text-left bg-[#111827] border rounded-lg p-4 transition-colors cursor-pointer ${
                    colabFilterMode === 'pendentes'
                      ? 'border-rose-500/70'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <p className="text-xs text-slate-400">Com Treinamentos Faltantes</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-rose-400 mt-1">
                    {colabKpis.comPendencias}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setColabFilterMode('em_dia')}
                  className={`text-left bg-[#111827] border rounded-lg p-4 transition-colors cursor-pointer ${
                    colabFilterMode === 'em_dia'
                      ? 'border-emerald-500/70'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <p className="text-xs text-slate-400">100% Em Dia</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                    {colabKpis.emDia}
                  </p>
                </button>

                <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-400">Total de Pendências</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-amber-400 mt-1">
                    {colabKpis.totalFaltantes}
                  </p>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search
                      className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={colabSearch}
                      onChange={(e) => setColabSearch(e.target.value)}
                      placeholder="Buscar colaborador, chapa ou NR faltante..."
                      aria-label="Buscar na Matriz de Colaboradores"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  {colabFiliais.length > 0 && (
                    <select
                      value={colabFilial}
                      onChange={(e) => setColabFilial(e.target.value)}
                      aria-label="Filtrar colaboradores por filial"
                      className="px-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-200"
                    >
                      <option value="Todas">Todas as filiais</option>
                      {colabFiliais.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  )}

                  {colabMissingTrainingsOptions.length > 0 && (
                    <select
                      value={colabMissingFilter}
                      onChange={(e) => setColabMissingFilter(e.target.value)}
                      aria-label="Filtrar por treinamento faltante"
                      className="px-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-200 max-w-[260px]"
                    >
                      <option value="Todos">Todos os treinamentos faltantes</option>
                      {colabMissingTrainingsOptions.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  )}

                  <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-[#111827] border border-slate-800 rounded-md cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={colabFilterMode === 'pendentes'}
                      onChange={(e) =>
                        setColabFilterMode(e.target.checked ? 'pendentes' : 'todos')
                      }
                      className="w-3.5 h-3.5 accent-rose-400 rounded"
                    />
                    Somente com faltantes
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex items-center p-0.5 bg-[#111827] border border-slate-800 rounded-md">
                    <button
                      type="button"
                      onClick={() => setColabViewMode('lista')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
                        colabViewMode === 'lista'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" aria-hidden="true" />
                      Lista Direta
                    </button>
                    <button
                      type="button"
                      onClick={() => setColabViewMode('cards')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
                        colabViewMode === 'cards'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                      Cards
                    </button>
                    <button
                      type="button"
                      onClick={() => setColabViewMode('table')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
                        colabViewMode === 'table'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Planilha
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyMissingList}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-300 bg-teal-500/10 border border-teal-500/30 rounded-md hover:bg-teal-500/20 whitespace-nowrap cursor-pointer"
                  >
                    {copiedMissingList ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copiar Lista
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleExportMissingColabsCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#111827] border border-slate-800 rounded-md hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    CSV
                  </button>
                </div>
              </div>

              {/* Content */}
              {colabViewMode === 'table' ||
              (collaboratorGaps.length === 0 && extras.matrizColaboradores.rows.length > 0) ? (
                <RawSheetTable
                  block={extras.matrizColaboradores}
                  searchQuery={colabSearch}
                  emptyMessage="Nenhum registro encontrado na aba matriz_colaboradores."
                />
              ) : filteredColabs.length === 0 ? (
                <div className="bg-[#111827] border border-slate-800 rounded-lg p-10 text-center">
                  <p className="text-sm font-medium text-slate-300">
                    Nenhum colaborador encontrado com os filtros selecionados.
                  </p>
                </div>
              ) : colabViewMode === 'lista' ? (
                <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 bg-[#0F172A] text-xs font-medium text-slate-400">
                          <th className="py-3 px-4">Colaborador</th>
                          <th className="py-3 px-3">Filial / Setor</th>
                          <th className="py-3 px-4">Treinamentos que Faltam</th>
                          <th className="py-3 px-3 text-right">Conformidade</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80 text-sm">
                        {filteredColabs.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-800/35 align-top">
                            <td className="py-3.5 px-4 min-w-[230px]">
                              <div className="font-semibold text-white">{item.colaborador}</div>
                              <div className="text-xs text-slate-400 mt-0.5">
                                {item.cargo || 'Cargo não informado'}
                                {item.chapa && (
                                  <>
                                    {' · '}
                                    <span className="font-mono tabular-nums">#{item.chapa}</span>
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-xs text-slate-400 whitespace-nowrap">
                              <div className="font-medium text-slate-200">{item.filial || '—'}</div>
                              <div>{item.setor || '—'}</div>
                            </td>
                            <td className="py-3.5 px-4">
                              {item.faltantes.length === 0 ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  Nenhum treinamento faltante
                                </span>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {item.faltantes.map((tr) => (
                                    <button
                                      key={`${item.id}-row-miss-${tr}`}
                                      type="button"
                                      onClick={() =>
                                        openPrefilledCreate({
                                          colaborador: item.colaborador,
                                          chapa: item.chapa,
                                          filial: item.filial,
                                          funcao: item.cargo,
                                          setor: item.setor,
                                          treinamento: tr,
                                        })
                                      }
                                      title={`Clique para registrar "${tr}" para ${item.colaborador}`}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-rose-100 bg-rose-950/50 border border-rose-800/70 hover:border-teal-400 hover:text-white rounded transition-colors cursor-pointer"
                                    >
                                      <span>{tr}</span>
                                      <Plus className="w-3 h-3 text-teal-400 shrink-0" aria-hidden="true" />
                                    </button>
                                  ))}
                                </div>
                              )}
                              {item.aVencer.length > 0 && (
                                <p className="text-[11px] text-amber-300/90 mt-1.5">
                                  Assinatura pendente: {item.aVencer.join(', ')}
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums">
                              <span
                                className={`text-xs font-semibold ${
                                  item.faltantes.length > 0
                                    ? 'text-rose-400'
                                    : item.aVencer.length > 0
                                      ? 'text-amber-300'
                                      : 'text-emerald-400'
                                }`}
                              >
                                {item.compliancePct}%
                              </span>
                              <div className="text-[11px] text-slate-400">
                                {item.faltantes.length}{' '}
                                {item.faltantes.length === 1 ? 'falta' : 'faltas'}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {filteredColabs.map((item) => {
                    const barColor =
                      item.statusResumo === 'Pendente'
                        ? 'bg-rose-500'
                        : item.statusResumo === 'A Vencer'
                          ? 'bg-amber-400'
                          : 'bg-emerald-400';

                    return (
                      <div
                        key={item.id}
                        className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4"
                      >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-semibold text-white">
                                {item.colaborador}
                              </h3>
                              {item.chapa && (
                                <span className="text-xs font-mono tabular-nums text-slate-400">
                                  #{item.chapa}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {[item.cargo, item.setor, item.filial].filter(Boolean).join(' · ') ||
                                'Cargo não informado'}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <span
                              className={`text-xs font-semibold ${
                                item.statusResumo === 'Pendente'
                                  ? 'text-rose-400'
                                  : item.statusResumo === 'A Vencer'
                                    ? 'text-amber-400'
                                    : 'text-emerald-400'
                              }`}
                            >
                              {item.statusResumo}
                            </span>
                            <div className="text-xs font-mono tabular-nums text-slate-300 mt-0.5">
                              {item.compliancePct}%
                            </div>
                          </div>
                        </div>

                        {/* Compliance bar */}
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${barColor} transition-all`}
                            style={{ width: `${Math.max(4, item.compliancePct)}%` }}
                          />
                        </div>

                        {/* Missing Trainings */}
                        {item.faltantes.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-300">
                              Falta Treinar ({item.faltantes.length})
                            </p>
                            <div className="space-y-1.5">
                              {item.faltantes.map((tr) => (
                                <div
                                  key={`${item.id}-miss-${tr}`}
                                  className="flex items-center justify-between gap-2 px-3 py-2 bg-rose-950/25 border border-rose-900/50 rounded-md"
                                >
                                  <span className="text-xs font-medium text-rose-100">{tr}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openPrefilledCreate({
                                        colaborador: item.colaborador,
                                        chapa: item.chapa,
                                        filial: item.filial,
                                        funcao: item.cargo,
                                        setor: item.setor,
                                        treinamento: tr,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" aria-hidden="true" />
                                    Registrar
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Expiring Trainings */}
                        {item.aVencer.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">
                              A Vencer / Reciclagem ({item.aVencer.length})
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {item.aVencer.map((tr) => (
                                <button
                                  key={`${item.id}-warn-${tr}`}
                                  type="button"
                                  onClick={() =>
                                    openPrefilledCreate({
                                      colaborador: item.colaborador,
                                      chapa: item.chapa,
                                      filial: item.filial,
                                      funcao: item.cargo,
                                      setor: item.setor,
                                      treinamento: tr,
                                    })
                                  }
                                  title="Clique para registrar reciclagem"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-amber-200 bg-amber-950/40 border border-amber-800/60 hover:border-amber-500 rounded cursor-pointer"
                                >
                                  <span>{tr}</span>
                                  <Plus className="w-3 h-3 text-amber-400" aria-hidden="true" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Completed Summary */}
                        {item.concluidos.length > 0 && (
                          <div className="flex items-start gap-2 pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>
                              <strong className="text-emerald-300 font-mono tabular-nums">
                                {item.concluidos.length}
                              </strong>{' '}
                              em dia: {item.concluidos.join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: KANBAN DE TREINAMENTOS DE SST                              */}
      {/*   Faltante (relatorio_filial) | Pendente (base) | Assinado (base) */}
      {/* ================================================================= */}
      {activeTab === 'kanban' && (
        <div className="space-y-5">
          {!extras.synced && records.length === 0 ? (
            <SyncRequiredCard
              tabTitle="Kanban de Treinamentos de SST"
              sheetName={extras.relatorioFilial.sheetName}
              onRefresh={onRefresh}
            />
          ) : (
            <>
              {/* 3-Lane Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#111827] border border-slate-800 border-l-2 border-l-rose-500 rounded-lg p-4 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-400">
                      Faltantes ({kanbanMissingSource === 'relatorio_filial' ? 'relatorio_filial' : 'Todas as filiais'})
                    </p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-rose-400 mt-1">
                      {filteredKanbanLanes[0]?.cards.length ?? 0}
                    </p>
                  </div>
                  {collaboratorGaps.length > 0 && (
                    <div className="inline-flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => setKanbanMissingSource('relatorio_filial')}
                        className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                          kanbanMissingSource === 'relatorio_filial'
                            ? 'bg-rose-500/15 text-rose-200 border-rose-500/40'
                            : 'text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        Relatório Filial
                      </button>
                      <button
                        type="button"
                        onClick={() => setKanbanMissingSource('matriz')}
                        className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                          kanbanMissingSource === 'matriz'
                            ? 'bg-rose-500/15 text-rose-200 border-rose-500/40'
                            : 'text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        Todas Filiais
                      </button>
                    </div>
                  )}
                </div>
                <div className="bg-[#111827] border border-slate-800 border-l-2 border-l-amber-400 rounded-lg p-4">
                  <p className="text-xs text-slate-400">Pendentes de Assinatura (Base)</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-amber-300 mt-1">
                    {filteredKanbanLanes[1]?.cards.length ?? 0}
                  </p>
                </div>
                <div className="bg-[#111827] border border-slate-800 border-l-2 border-l-emerald-400 rounded-lg p-4">
                  <p className="text-xs text-slate-400">Assinados (Base)</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                    {filteredKanbanLanes[2]?.cards.length ?? 0}
                  </p>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search
                      className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={kanbanSearch}
                      onChange={(e) => setKanbanSearch(e.target.value)}
                      placeholder="Buscar colaborador, chapa, treinamento ou NR..."
                      aria-label="Buscar no Kanban de Treinamentos"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  {kanbanFiliais.length > 0 && (
                    <select
                      value={kanbanFilial}
                      onChange={(e) => setKanbanFilial(e.target.value)}
                      aria-label="Filtrar Kanban por filial"
                      className="px-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-200"
                    >
                      <option value="Todas">Todas as filiais</option>
                      {kanbanFiliais.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  )}

                  {kanbanNormas.length > 0 && (
                    <select
                      value={kanbanNorma}
                      onChange={(e) => setKanbanNorma(e.target.value)}
                      aria-label="Filtrar Kanban por Norma"
                      className="px-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-200 font-mono"
                    >
                      <option value="Todas">Todas as NRs</option>
                      {kanbanNormas.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex items-center p-0.5 bg-[#111827] border border-slate-800 rounded-md">
                    <button
                      type="button"
                      onClick={() => setKanbanViewMode('board')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
                        kanbanViewMode === 'board'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Quadro
                    </button>
                    <button
                      type="button"
                      onClick={() => setKanbanViewMode('relatorio')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
                        kanbanViewMode === 'relatorio'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Relatório Filial
                    </button>
                    {extras.kanbanSst.rows.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setKanbanViewMode('kanban_raw')}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
                          kanbanViewMode === 'kanban_raw'
                            ? 'bg-slate-800 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Aba Kanban
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const rows: (string | number)[][] = [];
                      filteredKanbanLanes.forEach((lane) => {
                        lane.cards.forEach((c) => {
                          rows.push([
                            lane.title,
                            c.filial,
                            c.chapa,
                            c.colaborador || c.titulo,
                            c.cargo,
                            c.setor,
                            c.treinamento || c.subtitulo,
                            c.norma,
                            c.prazo,
                            c.prioridade,
                          ]);
                        });
                      });
                      downloadCsv(
                        `kanban_sst_${formatDateIso(new Date())}.csv`,
                        [
                          'Coluna',
                          'Filial',
                          'Chapa',
                          'Colaborador',
                          'Cargo',
                          'Setor',
                          'Treinamento',
                          'Norma',
                          'Vencimento/Prazo',
                          'Status',
                        ],
                        rows
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#111827] border border-slate-800 rounded-md hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    CSV
                  </button>
                </div>
              </div>

              {/* Board or Raw Table */}
              {kanbanViewMode === 'relatorio' ? (
                <RawSheetTable
                  block={extras.relatorioFilial}
                  searchQuery={kanbanSearch}
                  emptyMessage="Nenhum registro encontrado na aba relatorio_filial."
                />
              ) : kanbanViewMode === 'kanban_raw' ? (
                <RawSheetTable
                  block={extras.kanbanSst}
                  searchQuery={kanbanSearch}
                  emptyMessage="Nenhum registro encontrado na aba kanban_sst."
                />
              ) : (
                <div className={`grid ${kanbanGridCols} gap-4 items-start`}>
                  {filteredKanbanLanes.map((lane) => {
                    const st = LANE_STYLES[lane.tone];
                    const limit = laneLimits[lane.key] ?? 40;
                    const visibleCards = lane.cards.slice(0, limit);
                    const remaining = lane.cards.length - visibleCards.length;

                    return (
                      <section
                        key={lane.key}
                        aria-label={`Coluna ${lane.title}`}
                        className={`bg-[#0F172A] border border-slate-800 border-t-2 ${st.borderTop} rounded-lg flex flex-col`}
                      >
                        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`}
                              aria-hidden="true"
                            />
                            <h3 className="text-xs font-semibold text-white truncate">
                              {lane.title}
                            </h3>
                          </div>
                          <span
                            className={`px-2 py-0.5 text-[11px] font-mono tabular-nums font-semibold border rounded shrink-0 ${st.badge}`}
                          >
                            {lane.cards.length}
                          </span>
                        </div>

                        <div className="p-3 space-y-2.5 max-h-[68vh] overflow-y-auto">
                          {visibleCards.length === 0 ? (
                            <p className="text-xs text-slate-500 text-center py-6">
                              Sem itens nesta coluna
                            </p>
                          ) : (
                            <>
                              {visibleCards.map((card) => (
                                <article
                                  key={card.id}
                                  className="bg-[#111827] border border-slate-800 hover:border-slate-700 rounded-md p-3.5 space-y-2 transition-colors"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0 space-y-0.5">
                                      <h4 className="text-xs font-semibold text-white leading-snug">
                                        {card.titulo}
                                      </h4>
                                      {card.subtitulo && (
                                        <p className="text-xs text-teal-300 font-medium leading-snug">
                                          {card.subtitulo}
                                        </p>
                                      )}
                                    </div>
                                    {card.norma && (
                                      <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold text-teal-300 bg-teal-500/10 border border-teal-500/30 rounded shrink-0">
                                        {card.norma}
                                      </span>
                                    )}
                                  </div>

                                  {(card.filial || card.cargo || card.setor) && (
                                    <p className="text-[11px] text-slate-400">
                                      {[card.filial, card.cargo, card.setor]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </p>
                                  )}

                                  {(card.prazo || card.prioridade) && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                                      {card.prazo && (
                                        <span className="text-slate-300">
                                          {card.baseRecord ? 'Venc:' : 'Prazo:'} {card.prazo}
                                        </span>
                                      )}
                                      {card.prioridade && (
                                        <span
                                          className={`font-semibold ${
                                            card.prioridade === 'Vencido'
                                              ? 'text-rose-400'
                                              : card.prioridade === 'A Vencer'
                                                ? 'text-amber-300'
                                                : card.prioridade === 'Em Dia'
                                                  ? 'text-emerald-400'
                                                  : 'text-amber-300'
                                          }`}
                                        >
                                          {card.prioridade}
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  {card.detalhes.length > 0 && (
                                    <div className="space-y-0.5 pt-1 border-t border-slate-800/80">
                                      {card.detalhes.map((d) => (
                                        <p
                                          key={d}
                                          className="text-[11px] text-slate-400 truncate"
                                        >
                                          {d}
                                        </p>
                                      ))}
                                    </div>
                                  )}

                                  <div className="pt-1.5 flex items-center justify-end gap-2">
                                    {lane.key === 'faltante' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openPrefilledCreate({
                                            colaborador: card.colaborador || card.titulo,
                                            chapa: card.chapa,
                                            treinamento: card.treinamento || card.subtitulo,
                                            norma: card.norma,
                                            filial: card.filial,
                                            funcao: card.cargo,
                                            setor: card.setor,
                                          })
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded transition-colors cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" aria-hidden="true" />
                                        Registrar
                                      </button>
                                    )}

                                    {lane.key === 'pendente' && card.baseRecord && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={saving}
                                          onClick={() => openEdit(card.baseRecord!)}
                                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 rounded cursor-pointer"
                                        >
                                          <Pencil className="w-3 h-3" aria-hidden="true" />
                                          Editar
                                        </button>
                                        <button
                                          type="button"
                                          disabled={saving}
                                          onClick={() =>
                                            onRequestToggleSigned(card.baseRecord!, true)
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:text-slate-950 bg-emerald-500/15 hover:bg-emerald-400 border border-emerald-500/30 rounded transition-colors cursor-pointer disabled:opacity-50"
                                        >
                                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                          Assinar
                                        </button>
                                      </>
                                    )}

                                    {lane.key === 'assinado' && card.baseRecord && (
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => openEdit(card.baseRecord!)}
                                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 rounded cursor-pointer"
                                      >
                                        <Pencil className="w-3 h-3" aria-hidden="true" />
                                        Detalhes
                                      </button>
                                    )}
                                  </div>
                                </article>
                              ))}

                              {remaining > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLaneLimits((prev) => ({
                                      ...prev,
                                      [lane.key]: limit + 40,
                                    }))
                                  }
                                  className="w-full py-2 text-xs font-medium text-teal-300 bg-[#111827] border border-slate-800 hover:border-teal-500/50 rounded-md cursor-pointer"
                                >
                                  Mostrar mais (+{remaining})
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
            </>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* CREATE / BATCH / EDIT MODAL                                       */}
      {/* ================================================================= */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-tr-title"
        >
          <div className="bg-[#111827] border border-slate-700 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 id="modal-tr-title" className="text-base font-semibold text-white">
                {editingRow ? 'Editar Treinamento' : 'Cadastrar Treinamento NR'}
              </h2>
              <button
                type="button"
                onClick={closeAll}
                aria-label="Fechar janela de treinamento"
                className="p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
              {!editingRow && (
                <div className="inline-flex items-center gap-1 p-1 bg-[#0B1120] border border-slate-800 rounded-md">
                  <button
                    type="button"
                    onClick={() => setModalMode('single')}
                    className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                      modalMode === 'single'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Registro Individual
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalMode('batch')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                      modalMode === 'batch'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    Cadastro em Lote (Turma)
                  </button>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="p-3 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-800 rounded-md"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="tr-filial" className="block text-xs font-medium text-slate-300 mb-1">
                    Filial *
                  </label>
                  <input
                    id="tr-filial"
                    list="tr-filiais-list"
                    value={form.filial}
                    onChange={(e) => setForm({ ...form, filial: e.target.value })}
                    placeholder="Unidade"
                    className={inputClass}
                  />
                  <datalist id="tr-filiais-list">
                    {filiais.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="tr-data" className="block text-xs font-medium text-slate-300 mb-1">
                    Data Realização *
                  </label>
                  <input
                    id="tr-data"
                    type="date"
                    value={form.dataRealizacao}
                    onChange={(e) => setForm({ ...form, dataRealizacao: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </div>

                <div>
                  <label htmlFor="tr-validade" className="block text-xs font-medium text-slate-300 mb-1">
                    Validade (Meses)
                  </label>
                  <input
                    id="tr-validade"
                    type="number"
                    min={0}
                    max={120}
                    value={form.validadeMeses}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        validadeMeses: e.target.value === '' ? '' : Number(e.target.value),
                      })
                    }
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="tr-nome" className="block text-xs font-medium text-slate-300 mb-1">
                    Treinamento *
                  </label>
                  <input
                    id="tr-nome"
                    type="text"
                    value={form.treinamento}
                    onChange={(e) => setForm({ ...form, treinamento: e.target.value })}
                    placeholder="Ex: Trabalho em Altura — Reciclagem"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="tr-norma" className="block text-xs font-medium text-slate-300 mb-1">
                    Norma (NR) *
                  </label>
                  <input
                    id="tr-norma"
                    list="tr-normas-list"
                    value={form.norma}
                    onChange={(e) => setForm({ ...form, norma: e.target.value })}
                    placeholder="Ex: NR-35"
                    className={`${inputClass} font-mono`}
                  />
                  <datalist id="tr-normas-list">
                    {NORMAS_COMUNS.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="tr-setor" className="block text-xs font-medium text-slate-300 mb-1">
                    Setor
                  </label>
                  <input
                    id="tr-setor"
                    type="text"
                    value={form.setor}
                    onChange={(e) => setForm({ ...form, setor: e.target.value })}
                    placeholder="Ex: Manutenção"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="tr-carga" className="block text-xs font-medium text-slate-300 mb-1">
                    Carga Horária
                  </label>
                  <input
                    id="tr-carga"
                    type="text"
                    value={form.cargaHoraria}
                    onChange={(e) => setForm({ ...form, cargaHoraria: e.target.value })}
                    placeholder="Ex: 8h"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="tr-resp" className="block text-xs font-medium text-slate-300 mb-1">
                    Responsável / Instrutor
                  </label>
                  <input
                    id="tr-resp"
                    type="text"
                    value={form.responsavel}
                    onChange={(e) => setForm({ ...form, responsavel: e.target.value })}
                    placeholder="Instrutor responsável"
                    className={inputClass}
                  />
                </div>
              </div>

              {modalMode === 'single' || editingRow ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-800">
                  <div>
                    <label htmlFor="tr-chapa" className="block text-xs font-medium text-slate-300 mb-1">
                      Chapa / Matrícula
                    </label>
                    <input
                      id="tr-chapa"
                      type="text"
                      value={form.chapa}
                      onChange={(e) => setForm({ ...form, chapa: e.target.value })}
                      placeholder="Matrícula"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label htmlFor="tr-colab" className="block text-xs font-medium text-slate-300 mb-1">
                      Colaborador *
                    </label>
                    <input
                      id="tr-colab"
                      type="text"
                      value={form.colaborador}
                      onChange={(e) => setForm({ ...form, colaborador: e.target.value })}
                      placeholder="Nome completo"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="tr-funcao" className="block text-xs font-medium text-slate-300 mb-1">
                      Função
                    </label>
                    <input
                      id="tr-funcao"
                      type="text"
                      value={form.funcao}
                      onChange={(e) => setForm({ ...form, funcao: e.target.value })}
                      placeholder="Cargo / função"
                      className={inputClass}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-3 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">
                      Participantes da Turma
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setParticipants([
                          ...participants,
                          { chapa: '', colaborador: '', funcao: '', setor: '' },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Adicionar linha
                    </button>
                  </div>

                  <div className="space-y-2">
                    {participants.map((p, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={p.chapa}
                          onChange={(e) => {
                            const next = [...participants];
                            next[idx] = { ...p, chapa: e.target.value };
                            setParticipants(next);
                          }}
                          placeholder="Chapa"
                          aria-label={`Chapa do participante ${idx + 1}`}
                          className="col-span-2 px-2.5 py-1.5 text-xs bg-[#0B1120] border border-slate-700 rounded text-slate-100 font-mono"
                        />
                        <input
                          type="text"
                          value={p.colaborador}
                          onChange={(e) => {
                            const next = [...participants];
                            next[idx] = { ...p, colaborador: e.target.value };
                            setParticipants(next);
                          }}
                          placeholder="Nome do colaborador *"
                          aria-label={`Nome do participante ${idx + 1}`}
                          className="col-span-5 px-2.5 py-1.5 text-xs bg-[#0B1120] border border-slate-700 rounded text-slate-100"
                        />
                        <input
                          type="text"
                          value={p.funcao}
                          onChange={(e) => {
                            const next = [...participants];
                            next[idx] = { ...p, funcao: e.target.value };
                            setParticipants(next);
                          }}
                          placeholder="Função"
                          aria-label={`Função do participante ${idx + 1}`}
                          className="col-span-4 px-2.5 py-1.5 text-xs bg-[#0B1120] border border-slate-700 rounded text-slate-100"
                        />
                        <button
                          type="button"
                          disabled={participants.length <= 1}
                          onClick={() =>
                            setParticipants(participants.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remover participante ${idx + 1}`}
                          className="col-span-1 p-1.5 text-slate-500 hover:text-rose-400 disabled:opacity-30 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-[#0B1120] border border-slate-800 rounded-md">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.assinado}
                    onChange={(e) => setForm({ ...form, assinado: e.target.checked })}
                    className="w-4 h-4 accent-teal-400 rounded"
                  />
                  Lista de presença assinada
                </label>

                <div className="text-xs text-slate-400 font-mono tabular-nums">
                  Vencimento:{' '}
                  <strong className="text-white">
                    {previewCalc.dataVencimento || 'Sem validade'}
                  </strong>{' '}
                  ·{' '}
                  <span
                    className={`font-semibold ${
                      previewCalc.status === 'Vencido'
                        ? 'text-rose-400'
                        : previewCalc.status === 'A Vencer'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    {previewCalc.status}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeAll}
                  className="px-4 py-2 text-xs font-medium text-slate-300 border border-slate-700 rounded-md hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-md cursor-pointer disabled:opacity-60"
                >
                  {editingRow
                    ? 'Revisar Alterações'
                    : modalMode === 'batch'
                      ? 'Revisar Turma'
                      : 'Revisar e Cadastrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
