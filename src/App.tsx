import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  ExternalLink,
  Menu,
  Plus,
  Printer,
  RefreshCw,
  X,
} from 'lucide-react';
import type {
  BrigadistaFormInput,
  BrigadistaRecord,
  EstabilidadeFormInput,
  EstabilidadeRecord,
  ExtintorFormInput,
  ExtintorRecord,
  HidranteFormInput,
  HidranteRecord,
  ManutencaoRecord,
  ModuleKey,
  PendingConfirmation,
  SheetKey,
  SstDataset,
  TreinamentoFormInput,
  TreinamentoRecord,
} from './types/sst';
import {
  AppsScriptPermissionError,
  addAcidenteViaAppsScript,
  addBrigadistaViaAppsScript,
  addEpiViaAppsScript,
  addEstabilidadeViaAppsScript,
  addExtintorViaAppsScript,
  addHidranteViaAppsScript,
  addManutencaoViaAppsScript,
  createTreinamentosViaAppsScript,
  deleteBrigadistaViaAppsScript,
  deleteEstabilidadeViaAppsScript,
  deleteExtintorViaAppsScript,
  deleteHidranteViaAppsScript,
  deleteTreinamentoViaAppsScript,
  fetchAllViaAppsScript,
  recalcularTreinamentosViaAppsScript,
  toggleSignedViaAppsScript,
  updateBrigadistaViaAppsScript,
  updateEstabilidadeViaAppsScript,
  updateExtintorViaAppsScript,
  updateHidranteViaAppsScript,
  updateManutencaoViaAppsScript,
  updateTreinamentoViaAppsScript,
} from './services/appsScriptApi';
import {
  PLANILHAS_IDS,
  computeExecutiveSummary,
} from './utils/sstCalculations';
import { ConfirmMutationModal } from './components/ConfirmMutationModal';
import { OverviewView } from './components/OverviewView';
import { ManutencaoView } from './components/ManutencaoView';
import { TreinamentosView } from './components/TreinamentosView';
import { CipaView, type CipaViewTab } from './components/CipaView';
import { AcidentesView } from './components/AcidentesView';
import { EpiView } from './components/EpiView';
import { Nr23View, type Nr23Tab } from './components/Nr23View';
import { DashboardDiretoriaView } from './components/DashboardDiretoriaView';
import { PortalHomeView } from './components/PortalHomeView';
import { PillarUnderConstructionView } from './components/PillarUnderConstructionView';
import { SplashIntro } from './components/SplashIntro';
import { BRAND_LOGO_PATH, ModuleLogo } from './components/ModuleLogos';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { isDiretoriaModeFromSearch } from './utils/diretoriaHelpers';
import type { SmsPillar } from './utils/overviewHelpers';
import { getModuleTheme, resolveActiveThemeKey } from './utils/moduleThemes';
import {
  markSplashSeenFlag,
  readSplashSeenFlag,
  shouldAutoShowSplash,
} from './utils/splashTimeline';

const TOP_NAV_ITEMS: { key: ModuleKey; label: string }[] = [
  { key: 'overview', label: 'Visão Geral' },
  { key: 'diretoria', label: 'Dashboard Diretoria' },
];

const SEGURANCA_NAV_ITEMS: { key: ModuleKey; label: string }[] = [
  { key: 'acidentes', label: 'Acidentes (CAT)' },
  { key: 'cipa', label: 'CIPA (NR-5)' },
  { key: 'epi', label: 'EPI por Função' },
  { key: 'manutencao', label: 'Manutenção' },
  { key: 'nr23', label: 'NR-23 / Incêndio' },
  { key: 'treinamentos', label: 'Treinamentos NR' },
];

const QUICK_ACTIONS: {
  module: ModuleKey;
  label: string;
  nr23Tab?: Nr23Tab;
  cipaTab?: CipaViewTab;
}[] = [
  { module: 'manutencao', label: 'Novo Chamado' },
  { module: 'treinamentos', label: 'Cadastrar Treinamento' },
  { module: 'cipa', label: 'Novo Membro CIPA', cipaTab: 'estabilidade' },
  { module: 'acidentes', label: 'Registrar CAT' },
  { module: 'epi', label: 'Cadastrar EPI' },
  { module: 'nr23', label: 'Novo Extintor', nr23Tab: 'extintores' },
  { module: 'nr23', label: 'Novo Hidrante', nr23Tab: 'hidrantes' },
  { module: 'nr23', label: 'Novo Brigadista', nr23Tab: 'brigadistas' },
];

const SPREADSHEET_LINKS: { key: SheetKey; label: string }[] = [
  { key: 'MANUTENCAO', label: 'Planilha Manutenção' },
  { key: 'TREINAMENTOS', label: 'Planilha Treinamentos' },
  { key: 'CIPA', label: 'Planilha CIPA' },
  { key: 'ACIDENTES', label: 'Planilha Acidentes' },
  { key: 'EPI', label: 'Planilha EPI' },
];

const MODULE_META: Record<
  ModuleKey,
  { title: string; subtitle: string; primaryActionLabel?: string }
> = {
  overview: {
    title: 'Visão Geral',
    subtitle: 'Indicadores consolidados em tempo real das planilhas de SST',
  },
  diretoria: {
    title: 'Dashboard Diretoria',
    subtitle: 'Painel executivo 100% somente leitura com gráficos consolidados, filtro global por filial e pontos de atenção',
  },
  manutencao: {
    title: 'Manutenção',
    subtitle: 'Painel de indicadores, filtros por filial e chamados sincronizados com Base_Manutencao',
    primaryActionLabel: 'Novo Chamado',
  },
  treinamentos: {
    title: 'Treinamentos NR',
    subtitle: 'Base de treinamentos, Matriz Obrigatória por cargo, Matriz de Colaboradores e Kanban SST',
    primaryActionLabel: 'Novo Treinamento',
  },
  cipa: {
    title: 'CIPA (NR-5)',
    subtitle: 'Kanban do processo eleitoral NR-5, reuniões, calendário anual e controle de estabilidade',
  },
  acidentes: {
    title: 'Acidentes (CAT)',
    subtitle: 'Controle de ocorrências, afastamentos e indicadores (Base_Controle_CAT)',
    primaryActionLabel: 'Registrar CAT',
  },
  epi: {
    title: 'EPI por Função',
    subtitle: 'Consulta por setor e cargo, catálogo pesquisável com cópia de CA e cadastro em EPI_por_Funcao',
    primaryActionLabel: 'Novo EPI',
  },
  brigadistas: {
    title: 'NR-23 / Incêndio',
    subtitle: 'Extintores, Hidrantes e Brigadistas',
    primaryActionLabel: 'Novo Brigadista',
  },
  nr23: {
    title: 'NR-23 / Incêndio',
    subtitle: 'Extintores, Hidrantes e Brigadistas — controle integrado de proteção contra incêndios',
    primaryActionLabel: 'Novo Extintor',
  },
  saude: {
    title: 'Saúde Ocupacional',
    subtitle: 'Pilar Saúde Ocupacional — Módulo em construção no SMS DOM',
  },
  meio_ambiente: {
    title: 'Meio Ambiente',
    subtitle: 'Pilar Meio Ambiente — Módulo em construção no SMS DOM',
  },
};

function emptyDataset(): SstDataset {
  return {
    manutencao: [],
    treinamentos: [],
    treinamentosExtras: {
      synced: false,
      matrizObrigatoria: { sheetName: 'matriz_Obrigatoria', headers: [], rows: [] },
      matrizColaboradores: { sheetName: 'matriz_colaboradores', headers: [], rows: [] },
      relatorioFilial: { sheetName: 'relatorio_filial', headers: [], rows: [] },
      kanbanSst: { sheetName: 'Kanban de Treinamentos de SST', headers: [], rows: [] },
    },
    cipa: { cronograma: [], calendario: [], alertas: [] },
    estabilidade: [],
    acidentes: { headers: [], registros: [], opcoesCadastro: [], calcDashboard: [] },
    epi: { headers: [], dados: [] },
    brigadistas: [],
    extintores: [],
    hidrantes: [],
    meta: {
      treinamentosSheetName: 'Base_Treinamentos',
      treinamentosSheetId: null,
      manutencaoSheetName: 'Base_Manutencao',
      acidentesSheetName: 'Base_Controle_CAT',
      epiSheetName: 'EPI_por_Funcao',
      brigadistasSheetName: 'Brigadistas',
      extintoresSheetName: 'Extintores',
      hidrantesSheetName: 'Hidrantes',
      estabilidadeSheetName: 'Estabilidade CIPA',
    },
  };
}

export default function App() {
  const [isDiretoriaStandalone, setIsDiretoriaStandalone] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isDiretoriaModeFromSearch(window.location.search) : false
  );
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return shouldAutoShowSplash({
      isDiretoriaMode: isDiretoriaModeFromSearch(window.location.search),
      search: window.location.search,
      hasSeenInSession: readSplashSeenFlag(),
    });
  });
  const [activePillar, setActivePillar] = useState<SmsPillar | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleKey>('overview');
  const [nr23ActiveTab, setNr23ActiveTab] = useState<Nr23Tab>('extintores');
  const [cipaActiveTab, setCipaActiveTab] = useState<CipaViewTab>('kanban_processo');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dataset, setDataset] = useState<SstDataset>(() => emptyDataset());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [createModalFor, setCreateModalFor] = useState<ModuleKey | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);

  useEffect(() => {
    const syncUrlMode = () => {
      const nextDiretoria = isDiretoriaModeFromSearch(window.location.search);
      setIsDiretoriaStandalone(nextDiretoria);
      if (nextDiretoria) {
        setShowSplash(false);
      }
    };
    window.addEventListener('popstate', syncUrlMode);
    return () => window.removeEventListener('popstate', syncUrlMode);
  }, []);

  const handleSplashComplete = useCallback(() => {
    markSplashSeenFlag();
    setShowSplash(false);
  }, []);

  const activeThemeKey = resolveActiveThemeKey(
    activePillar,
    activeModule,
    isDiretoriaStandalone
  );
  const activeTheme = useMemo(
    () => getModuleTheme(activeThemeKey),
    [activeThemeKey]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.style.setProperty('--module-accent-hex', activeTheme.hex);
    document.documentElement.style.setProperty('--module-accent-rgb', activeTheme.rgb);
    document.documentElement.dataset.moduleTheme = activeTheme.key;
  }, [activeTheme]);

  const enterDiretoriaStandaloneMode = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('modo', 'diretoria');
    window.history.pushState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
    setShowSplash(false);
    setIsDiretoriaStandalone(true);
  }, []);

  const showNotice = useCallback((type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setPermissionError(null);
    try {
      const nextDataset = await fetchAllViaAppsScript();
      setDataset(nextDataset);
      setLastSyncAt(new Date().toISOString());
    } catch (err) {
      if (err instanceof AppsScriptPermissionError) {
        setPermissionError(err.message);
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar os dados do Google Apps Script.';
        showNotice('error', msg);
      }
    } finally {
      setLoading(false);
    }
  }, [showNotice]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // --- Confirmed Mutation Runner ---
  const executeConfirmedMutation = async () => {
    if (!pendingConfirm) return;
    setSaving(true);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } catch (err) {
      setPendingConfirm(null);
      if (err instanceof AppsScriptPermissionError) {
        setPermissionError(err.message);
        return;
      }
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Erro ao gravar alteração na planilha.'
      );
    } finally {
      setSaving(false);
    }
  };

  // --- Mutation Requests (ALL require explicit user confirmation dialog) ---
  const requestCreateManutencao = (
    dados: Omit<ManutencaoRecord, '_row' | 'ID Chamado' | 'Tempo (Dias)'>
  ) => {
    setPendingConfirm({
      title: 'Confirmar novo chamado',
      description: 'Um novo registro de manutenção será gravado na planilha Base_Manutencao.',
      targetSheet: dataset.meta.manutencaoSheetName,
      details: [
        `Filial: ${dados.Filial} · Prioridade: ${dados.Prioridade}`,
        `Problema: ${dados.Problema}`,
      ],
      confirmLabel: 'Gravar Chamado',
      onConfirm: async () => {
        const novoId = await addManutencaoViaAppsScript(dados);
        await loadData();
        showNotice('success', `Chamado ${novoId} gravado em ${dataset.meta.manutencaoSheetName}.`);
      },
    });
  };

  const requestUpdateManutencao = (
    ticket: ManutencaoRecord,
    dados: Omit<ManutencaoRecord, '_row' | 'ID Chamado' | 'Tempo (Dias)'>,
    reasonLabel?: string
  ) => {
    setPendingConfirm({
      title: reasonLabel || `Atualizar chamado ${ticket['ID Chamado']}`,
      description: `A linha ${ticket._row} da planilha Base_Manutencao será atualizada.`,
      targetSheet: `${dataset.meta.manutencaoSheetName} (linha ${ticket._row})`,
      details: [
        `Status: ${ticket.Status} → ${dados.Status}`,
        `Problema: ${dados.Problema}`,
      ],
      confirmLabel: 'Atualizar Linha',
      onConfirm: async () => {
        await updateManutencaoViaAppsScript(ticket._row, ticket['ID Chamado'], dados);
        await loadData();
        showNotice('success', `Chamado ${ticket['ID Chamado']} atualizado na planilha.`);
      },
    });
  };

  const requestCreateTreinamento = (data: TreinamentoFormInput) => {
    setPendingConfirm({
      title: 'Confirmar cadastro de treinamento',
      description: 'Uma nova linha será gravada em Base_Treinamentos com validade calculada.',
      targetSheet: dataset.meta.treinamentosSheetName,
      details: [
        `Colaborador: ${data.colaborador} (${data.filial})`,
        `Curso: ${data.treinamento} · ${data.norma}`,
      ],
      confirmLabel: 'Gravar Treinamento',
      onConfirm: async () => {
        await createTreinamentosViaAppsScript([data]);
        await loadData();
        showNotice('success', 'Treinamento gravado em Base_Treinamentos.');
      },
    });
  };

  const requestCreateTreinamentoBatch = (dataList: TreinamentoFormInput[]) => {
    setPendingConfirm({
      title: `Confirmar cadastro em lote (${dataList.length} colaboradores)`,
      description: `${dataList.length} novas linhas serão inseridas em Base_Treinamentos.`,
      targetSheet: dataset.meta.treinamentosSheetName,
      details: [
        `Curso: ${dataList[0]?.treinamento} (${dataList[0]?.norma})`,
        `Participantes: ${dataList
          .slice(0, 4)
          .map((d) => d.colaborador)
          .join(', ')}${dataList.length > 4 ? ` e mais ${dataList.length - 4}` : ''}`,
      ],
      confirmLabel: `Gravar ${dataList.length} Registros`,
      onConfirm: async () => {
        await createTreinamentosViaAppsScript(dataList);
        await loadData();
        showNotice('success', `Turma com ${dataList.length} colaboradores gravada na planilha.`);
      },
    });
  };

  const requestUpdateTreinamento = (existing: TreinamentoRecord, data: TreinamentoFormInput) => {
    setPendingConfirm({
      title: 'Confirmar edição de treinamento',
      description: `A linha ${existing.sheetRowNumber} de Base_Treinamentos será atualizada.`,
      targetSheet: `${dataset.meta.treinamentosSheetName} (linha ${existing.sheetRowNumber})`,
      details: [
        `Colaborador: ${data.colaborador}`,
        `Curso: ${data.treinamento} (${data.norma})`,
      ],
      confirmLabel: 'Salvar Alteração',
      onConfirm: async () => {
        await updateTreinamentoViaAppsScript(existing.sheetRowNumber, data);
        await loadData();
        showNotice('success', 'Treinamento atualizado na planilha.');
      },
    });
  };

  const requestToggleSigned = (record: TreinamentoRecord, assinado: boolean) => {
    setPendingConfirm({
      title: assinado ? 'Marcar lista como assinada?' : 'Remover marcação de assinatura?',
      description: `A coluna Assinado (linha ${record.sheetRowNumber}) será atualizada.`,
      targetSheet: `${dataset.meta.treinamentosSheetName} (linha ${record.sheetRowNumber})`,
      details: [
        `Colaborador: ${record.colaborador}`,
        `Norma: ${record.norma} · Novo valor: ${assinado ? 'Assinado' : 'Pendente'}`,
      ],
      confirmLabel: 'Atualizar Assinatura',
      onConfirm: async () => {
        await toggleSignedViaAppsScript(record.sheetRowNumber, assinado);
        await loadData();
        showNotice('success', 'Status de assinatura atualizado na planilha.');
      },
    });
  };

  const requestDeleteTreinamento = (record: TreinamentoRecord) => {
    setPendingConfirm({
      title: 'Excluir linha de treinamento?',
      description: `Esta ação removerá permanentemente a linha ${record.sheetRowNumber} de Base_Treinamentos.`,
      targetSheet: `${dataset.meta.treinamentosSheetName} (linha ${record.sheetRowNumber})`,
      details: [
        `Colaborador: ${record.colaborador}`,
        `Treinamento: ${record.treinamento} (${record.norma})`,
      ],
      destructive: true,
      confirmLabel: 'Excluir Linha da Planilha',
      onConfirm: async () => {
        await deleteTreinamentoViaAppsScript(record.sheetRowNumber);
        await loadData();
        showNotice('success', 'Linha removida de Base_Treinamentos.');
      },
    });
  };

  const requestCreateAcidente = (dados: Record<string, string>) => {
    setPendingConfirm({
      title: 'Confirmar registro de CAT',
      description: 'Uma nova ocorrência será adicionada ao final da aba Base_Controle_CAT.',
      targetSheet: dataset.meta.acidentesSheetName,
      details: [
        `Colaborador: ${dados['Colaborador'] || '—'} · Filial: ${dados['Filial'] || '—'}`,
        `Tipo: ${dados['Tipo de Acidente'] || '—'} · Data: ${dados['Data'] || '—'}`,
      ],
      confirmLabel: 'Gravar CAT na Planilha',
      onConfirm: async () => {
        await addAcidenteViaAppsScript(dados);
        await loadData();
        showNotice('success', 'Ocorrência gravada em Base_Controle_CAT.');
      },
    });
  };

  const requestCreateEpi = (dados: Record<string, string>) => {
    setPendingConfirm({
      title: 'Confirmar cadastro de EPI por Função',
      description: 'Uma nova linha será adicionada na planilha EPI_por_Funcao.',
      targetSheet: dataset.meta.epiSheetName,
      details: [
        `Função: ${dados['Função'] || dados['Funcao'] || '—'}`,
        `EPI: ${dados['EPI'] || '—'} · CA: ${dados['CA'] || '—'}`,
      ],
      confirmLabel: 'Gravar EPI na Planilha',
      onConfirm: async () => {
        await addEpiViaAppsScript(dados);
        await loadData();
        showNotice('success', 'EPI cadastrado em EPI_por_Funcao.');
      },
    });
  };

  const requestCreateBrigadista = (data: BrigadistaFormInput) => {
    const sheetName = dataset.meta.brigadistasSheetName || 'Brigadistas';
    setPendingConfirm({
      title: 'Confirmar cadastro de brigadista',
      description: `Um novo registro será gravado na planilha ${sheetName}.`,
      targetSheet: sheetName,
      details: [
        `Brigadista: ${data.nomeCompleto} (${data.filial})`,
        `Função: ${data.funcao || '—'} · Validade: ${data.validade || '—'} (${data.statusValidade})`,
      ],
      confirmLabel: 'Gravar Brigadista',
      onConfirm: async () => {
        await addBrigadistaViaAppsScript(data);
        await loadData();
        showNotice('success', `Brigadista ${data.nomeCompleto} cadastrado com sucesso.`);
      },
    });
  };

  const requestUpdateBrigadista = (existing: BrigadistaRecord, data: BrigadistaFormInput) => {
    const sheetName = dataset.meta.brigadistasSheetName || 'Brigadistas';
    setPendingConfirm({
      title: 'Confirmar edição de brigadista',
      description: `A linha ${existing.rowNumber} da planilha ${sheetName} será atualizada.`,
      targetSheet: `${sheetName} (linha ${existing.rowNumber})`,
      details: [
        `Brigadista: ${data.nomeCompleto} (${data.filial})`,
        `Validade: ${data.validade || '—'} · Status: ${data.statusValidade}`,
      ],
      confirmLabel: 'Salvar Alteração',
      onConfirm: async () => {
        await updateBrigadistaViaAppsScript(existing.rowNumber, data);
        await loadData();
        showNotice('success', `Cadastro de ${data.nomeCompleto} atualizado na planilha.`);
      },
    });
  };

  const requestDeleteBrigadista = (record: BrigadistaRecord) => {
    const sheetName = dataset.meta.brigadistasSheetName || 'Brigadistas';
    setPendingConfirm({
      title: 'Excluir brigadista?',
      description: `Esta ação removerá permanentemente a linha ${record.rowNumber} da planilha ${sheetName}.`,
      targetSheet: `${sheetName} (linha ${record.rowNumber})`,
      details: [
        `Brigadista: ${record.nomeCompleto}`,
        `Filial: ${record.filial || '—'} · Função: ${record.funcao || '—'}`,
      ],
      destructive: true,
      confirmLabel: 'Excluir Brigadista',
      onConfirm: async () => {
        await deleteBrigadistaViaAppsScript(record.rowNumber);
        await loadData();
        showNotice('success', `Brigadista ${record.nomeCompleto} excluído da planilha.`);
      },
    });
  };

  const requestCreateExtintor = (data: ExtintorFormInput) => {
    const sheetName = dataset.meta.extintoresSheetName || 'Extintores';
    setPendingConfirm({
      title: 'Confirmar cadastro de extintor',
      description: `Um novo equipamento NR-23 será gravado na planilha ${sheetName}.`,
      targetSheet: sheetName,
      details: [
        `ID: ${data.idExtintor || 'Automático (EXT-XXX)'} · Filial: ${data.filial}`,
        `Local: ${data.localizacao} · ${data.tipo} (${data.capacidade})`,
        `Validade Recarga: ${data.validadeRecarga || '—'} · Inspeção: ${data.statusInspecao}`,
      ],
      confirmLabel: 'Gravar Extintor',
      onConfirm: async () => {
        const novoId = await addExtintorViaAppsScript(data);
        await loadData();
        showNotice(
          'success',
          `Extintor ${novoId || data.idExtintor || ''} cadastrado com sucesso em ${sheetName}.`.replace(
            /\s+/g,
            ' '
          )
        );
      },
    });
  };

  const requestUpdateExtintor = (existing: ExtintorRecord, data: ExtintorFormInput) => {
    const sheetName = dataset.meta.extintoresSheetName || 'Extintores';
    setPendingConfirm({
      title: `Confirmar edição do extintor ${existing.idExtintor}`,
      description: `A linha ${existing.rowNumber} da planilha ${sheetName} será atualizada.`,
      targetSheet: `${sheetName} (linha ${existing.rowNumber})`,
      details: [
        `ID: ${data.idExtintor || existing.idExtintor} · Filial: ${data.filial}`,
        `Local: ${data.localizacao} · ${data.tipo} (${data.capacidade})`,
        `Validade Recarga: ${data.validadeRecarga || '—'} · Inspeção: ${data.statusInspecao}`,
      ],
      confirmLabel: 'Salvar Alteração',
      onConfirm: async () => {
        await updateExtintorViaAppsScript(existing.rowNumber, data);
        await loadData();
        showNotice(
          'success',
          `Extintor ${data.idExtintor || existing.idExtintor} atualizado na planilha.`
        );
      },
    });
  };

  const requestDeleteExtintor = (record: ExtintorRecord) => {
    const sheetName = dataset.meta.extintoresSheetName || 'Extintores';
    setPendingConfirm({
      title: `Excluir extintor ${record.idExtintor}?`,
      description: `Esta ação removerá permanentemente a linha ${record.rowNumber} da planilha ${sheetName}.`,
      targetSheet: `${sheetName} (linha ${record.rowNumber})`,
      details: [
        `Extintor: ${record.idExtintor} · ${record.tipo} ${record.capacidade}`,
        `Filial: ${record.filial || '—'} · Local: ${record.localizacao || '—'}`,
      ],
      destructive: true,
      confirmLabel: 'Excluir Extintor',
      onConfirm: async () => {
        await deleteExtintorViaAppsScript(record.rowNumber);
        await loadData();
        showNotice('success', `Extintor ${record.idExtintor} excluído da planilha.`);
      },
    });
  };

  const requestCreateHidrante = (data: HidranteFormInput) => {
    const sheetName = dataset.meta.hidrantesSheetName || 'Hidrantes';
    setPendingConfirm({
      title: 'Confirmar cadastro de hidrante',
      description: `Um novo abrigo de hidrante NR-23 será gravado na planilha ${sheetName}.`,
      targetSheet: sheetName,
      details: [
        `ID: ${data.idHidrante || 'Automático (HID-XXX)'} · Filial: ${data.filial}`,
        `Local: ${data.localizacao} · ${data.tipoMangueira} (${data.comprimento} / ${data.diametro})`,
        `Esguicho: ${data.tipoEsguicho} · Chave Storz: ${data.chaveStorz}`,
      ],
      confirmLabel: 'Gravar Hidrante',
      onConfirm: async () => {
        const novoId = await addHidranteViaAppsScript(data);
        await loadData();
        showNotice(
          'success',
          `Hidrante ${novoId || data.idHidrante || ''} cadastrado com sucesso em ${sheetName}.`.replace(
            /\s+/g,
            ' '
          )
        );
      },
    });
  };

  const requestUpdateHidrante = (existing: HidranteRecord, data: HidranteFormInput) => {
    const sheetName = dataset.meta.hidrantesSheetName || 'Hidrantes';
    setPendingConfirm({
      title: `Confirmar edição do hidrante ${existing.idHidrante}`,
      description: `A linha ${existing.rowNumber} da planilha ${sheetName} será atualizada.`,
      targetSheet: `${sheetName} (linha ${existing.rowNumber})`,
      details: [
        `ID: ${data.idHidrante || existing.idHidrante} · Filial: ${data.filial}`,
        `Local: ${data.localizacao} · ${data.tipoMangueira} (${data.comprimento} / ${data.diametro})`,
        `Validade Teste: ${data.validadeTeste || '—'} · Inspeção: ${data.statusInspecao}`,
      ],
      confirmLabel: 'Salvar Alteração',
      onConfirm: async () => {
        await updateHidranteViaAppsScript(existing.rowNumber, data);
        await loadData();
        showNotice(
          'success',
          `Hidrante ${data.idHidrante || existing.idHidrante} atualizado na planilha.`
        );
      },
    });
  };

  const requestDeleteHidrante = (record: HidranteRecord) => {
    const sheetName = dataset.meta.hidrantesSheetName || 'Hidrantes';
    setPendingConfirm({
      title: `Excluir hidrante ${record.idHidrante}?`,
      description: `Esta ação removerá permanentemente a linha ${record.rowNumber} da planilha ${sheetName}.`,
      targetSheet: `${sheetName} (linha ${record.rowNumber})`,
      details: [
        `Hidrante: ${record.idHidrante} · ${record.tipoMangueira} (${record.comprimento})`,
        `Filial: ${record.filial || '—'} · Local: ${record.localizacao || '—'}`,
      ],
      destructive: true,
      confirmLabel: 'Excluir Hidrante',
      onConfirm: async () => {
        await deleteHidranteViaAppsScript(record.rowNumber);
        await loadData();
        showNotice('success', `Hidrante ${record.idHidrante} excluído da planilha.`);
      },
    });
  };

  const requestCreateEstabilidade = (data: EstabilidadeFormInput) => {
    const sheetName = dataset.meta.estabilidadeSheetName || 'Estabilidade CIPA';
    setPendingConfirm({
      title: 'Confirmar cadastro de membro CIPA',
      description: `Um novo registro de estabilidade será gravado na planilha ${sheetName}.`,
      targetSheet: sheetName,
      details: [
        `Colaborador: ${data.colaborador}${data.filial ? ` (${data.filial})` : ''}`,
        `Setor: ${data.setor || '—'} · Fim Estabilidade: ${data.fimEstabilidade || '—'} · Reeleição: ${data.reeleicao}`,
      ],
      confirmLabel: 'Gravar Membro',
      onConfirm: async () => {
        await addEstabilidadeViaAppsScript(data);
        await loadData();
        showNotice('success', `Membro ${data.colaborador} cadastrado em ${sheetName}.`);
      },
    });
  };

  const requestUpdateEstabilidade = (
    existing: EstabilidadeRecord,
    data: EstabilidadeFormInput
  ) => {
    const sheetName = dataset.meta.estabilidadeSheetName || 'Estabilidade CIPA';
    setPendingConfirm({
      title: `Confirmar edição de ${existing.colaborador}`,
      description: `A linha ${existing.rowNumber} da planilha ${sheetName} será atualizada.`,
      targetSheet: `${sheetName} (linha ${existing.rowNumber})`,
      details: [
        `Colaborador: ${data.colaborador}${data.filial ? ` (${data.filial})` : ''}`,
        `Fim Estabilidade: ${data.fimEstabilidade || '—'} · Status: ${data.statusEstabilidade || '—'} · Reeleição: ${data.reeleicao}`,
      ],
      confirmLabel: 'Salvar Alteração',
      onConfirm: async () => {
        await updateEstabilidadeViaAppsScript(existing.rowNumber, data);
        await loadData();
        showNotice('success', `Registro de ${data.colaborador} atualizado na planilha.`);
      },
    });
  };

  const requestDeleteEstabilidade = (record: EstabilidadeRecord) => {
    const sheetName = dataset.meta.estabilidadeSheetName || 'Estabilidade CIPA';
    setPendingConfirm({
      title: `Excluir membro ${record.colaborador}?`,
      description: `Esta ação removerá permanentemente a linha ${record.rowNumber} da planilha ${sheetName}.`,
      targetSheet: `${sheetName} (linha ${record.rowNumber})`,
      details: [
        `Colaborador: ${record.colaborador}`,
        `Setor: ${record.setor || '—'} · Fim Estabilidade: ${record.fimEstabilidade || '—'}`,
      ],
      destructive: true,
      confirmLabel: 'Excluir Membro',
      onConfirm: async () => {
        await deleteEstabilidadeViaAppsScript(record.rowNumber);
        await loadData();
        showNotice('success', `Membro ${record.colaborador} excluído da planilha.`);
      },
    });
  };

  const requestRecalcularTreinamentos = () => {
    setMobileMenuOpen(false);
    setPendingConfirm({
      title: 'Recalcular validades de todos os treinamentos?',
      description:
        'As colunas Data de Vencimento, Dias Restantes e Status serão recalculadas na planilha Base_Treinamentos.',
      targetSheet: dataset.meta.treinamentosSheetName,
      details: ['Ação: recalcularStatusTreinamentos()', 'Aviso prévio configurado: 30 dias'],
      confirmLabel: 'Recalcular Agora',
      onConfirm: async () => {
        await recalcularTreinamentosViaAppsScript();
        await loadData();
        showNotice('success', 'Validades e status de Base_Treinamentos recalculados com sucesso.');
      },
    });
  };

  const summary = useMemo(() => computeExecutiveSummary(dataset), [dataset]);
  const knownFiliais = useMemo(() => {
    const set = new Set<string>();
    for (const e of dataset.extintores) if (e.filial.trim()) set.add(e.filial.trim());
    for (const h of dataset.hidrantes) if (h.filial.trim()) set.add(h.filial.trim());
    for (const b of dataset.brigadistas) if (b.filial.trim()) set.add(b.filial.trim());
    for (const t of dataset.treinamentos) if (t.filial.trim()) set.add(t.filial.trim());
    for (const m of dataset.manutencao) if (m.Filial.trim()) set.add(m.Filial.trim());
    for (const est of dataset.estabilidade) if (est.filial.trim()) set.add(est.filial.trim());
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [
    dataset.extintores,
    dataset.hidrantes,
    dataset.brigadistas,
    dataset.treinamentos,
    dataset.manutencao,
    dataset.estabilidade,
  ]);
  const currentMeta = useMemo(() => {
    const base = MODULE_META[activeModule];
    if (activeModule === 'nr23') {
      if (nr23ActiveTab === 'hidrantes') {
        return { ...base, primaryActionLabel: 'Novo Hidrante' };
      }
      if (nr23ActiveTab === 'brigadistas') {
        return { ...base, primaryActionLabel: 'Novo Brigadista' };
      }
    }
    if (activeModule === 'cipa' && cipaActiveTab === 'estabilidade') {
      return { ...base, primaryActionLabel: 'Novo Membro' };
    }
    return base;
  }, [activeModule, nr23ActiveTab, cipaActiveTab]);

  const handleSelectPillar = (pillar: SmsPillar) => {
    setActivePillar(pillar);
    if (pillar === 'seguranca') {
      setActiveModule('overview');
    }
    setMobileMenuOpen(false);
  };

  const handleBackToPillars = () => {
    setActivePillar(null);
    setMobileMenuOpen(false);
  };

  const handleSelectNav = (key: ModuleKey) => {
    if (key === 'saude' || key === 'meio_ambiente') {
      setActivePillar(key);
      setMobileMenuOpen(false);
      return;
    }
    if (key === 'brigadistas') {
      setActiveModule('nr23');
      setNr23ActiveTab('brigadistas');
      setMobileMenuOpen(false);
      return;
    }
    setActiveModule(key);
    setMobileMenuOpen(false);
  };

  const handleQuickAction = (
    mod: ModuleKey,
    nr23Tab?: Nr23Tab,
    cipaTab?: CipaViewTab
  ) => {
    if (mod === 'brigadistas') {
      setActiveModule('nr23');
      setNr23ActiveTab('brigadistas');
      setCreateModalFor('nr23');
      setMobileMenuOpen(false);
      return;
    }
    if (mod === 'nr23' && nr23Tab) {
      setNr23ActiveTab(nr23Tab);
    }
    if (mod === 'cipa' && cipaTab) {
      setCipaActiveTab(cipaTab);
    }
    setActiveModule(mod);
    setCreateModalFor(mod);
    setMobileMenuOpen(false);
  };

  // --- Standalone 100% Read-Only Executive Mode (?modo=diretoria) ---
  if (isDiretoriaStandalone) {
    const formattedLastSync = lastSyncAt
      ? new Date(lastSyncAt).toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Carregando...';

    return (
      <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
        <header
          className={`no-print sticky top-0 z-30 module-themed-header backdrop-blur border-b ${activeTheme.headerBorderClass} px-4 sm:px-6 lg:px-8 py-3.5 transition-colors duration-300`}
        >
          <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="bg-white rounded-md px-2.5 py-1.5 flex items-center justify-center shrink-0">
                <img
                  src={BRAND_LOGO_PATH}
                  alt="DOM Atacadista"
                  referrerPolicy="no-referrer"
                  className="h-7 w-auto object-contain select-none"
                />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-semibold tracking-tight text-white truncate">
                  DOM Atacadista — Painel Executivo de SST
                </h1>
                <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                  Última atualização: {formattedLastSync}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={loading}
                onClick={loadData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#111827] border border-slate-700 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Atualizar Dados
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors duration-300 whitespace-nowrap shrink-0 cursor-pointer ${activeTheme.primaryButtonClass}`}
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Exportar / Imprimir PDF
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {notice && notice.type === 'error' && (
            <div
              role="status"
              className="no-print px-4 py-3 text-xs font-medium rounded-md border bg-rose-950/60 border-rose-800 text-rose-200 flex items-center justify-between gap-4"
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Fechar aviso"
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {permissionError && (
            <div
              role="alert"
              className="no-print p-5 rounded-lg border border-amber-700/80 bg-amber-950/40 text-amber-100 space-y-3"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1.5 text-sm">
                  <p className="font-semibold text-white">
                    Permissão pendente no Google Apps Script (Erro 403)
                  </p>
                  <p className="text-xs text-amber-200/90 leading-relaxed">{permissionError}</p>
                </div>
              </div>
              <div className="pl-8">
                <button
                  type="button"
                  onClick={loadData}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Atualizar Dados
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="space-y-4" aria-label="Carregando Painel Executivo de SST">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-32 bg-[#111827] border border-slate-800 rounded-xl p-5 animate-pulse"
                  >
                    <div className="h-3 w-28 bg-slate-800 rounded" />
                    <div className="h-8 w-20 bg-slate-800 rounded mt-4" />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="h-80 bg-[#111827] border border-slate-800 rounded-xl p-5 animate-pulse" />
                <div className="h-80 bg-[#111827] border border-slate-800 rounded-xl p-5 animate-pulse" />
              </div>
            </div>
          ) : (
            <DashboardDiretoriaView
              dataset={dataset}
              lastSyncAt={lastSyncAt}
              isStandaloneMode
            />
          )}
        </main>

        <OfflineIndicator />
      </div>
    );
  }

  // --- Home Portal of 3 Independent SMS Pillars (No Sidebar) ---
  if (activePillar === null) {
    return (
      <>
        <PortalHomeView
          summary={summary}
          loading={loading}
          onSelectPillar={handleSelectPillar}
        />
        {showSplash && <SplashIntro onComplete={handleSplashComplete} />}
        <OfflineIndicator />
      </>
    );
  }

  // --- Dedicated Pillar Pages for Saúde Ocupacional and Meio Ambiente (No Sidebar, Zero Apps Script Calls) ---
  if (activePillar === 'saude' || activePillar === 'meio_ambiente') {
    return (
      <>
        <PillarUnderConstructionView
          pillarKey={activePillar}
          onBackToPillars={handleBackToPillars}
        />
        {showSplash && <SplashIntro onComplete={handleSplashComplete} />}
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (264px) — Segurança do Trabalho Complete Workspace */}
      <aside
        aria-label="Menu principal de funções"
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-66 bg-[#0F172A] border-r border-slate-800/90 text-slate-200 flex flex-col shrink-0 transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-4 py-3.5 space-y-2.5 border-b border-slate-800/90 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleSelectNav('overview')}
              aria-label="Voltar para Visão Geral — DOM Atacadista Prevenção SST"
              className="bg-white/95 hover:bg-white rounded-xl px-3.5 py-2 flex items-center justify-center shrink-0 ring-1 ring-white/10 shadow-sm transition-all cursor-pointer"
            >
              <img
                src={BRAND_LOGO_PATH}
                alt="DOM Atacadista"
                referrerPolicy="no-referrer"
                className="h-7 w-auto object-contain select-none"
              />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Fechar menu lateral"
              className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleBackToPillars}
            className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-teal-300 bg-[#111827] hover:bg-slate-800/90 border border-slate-800 hover:border-teal-500/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Trocar Pilar
          </button>
        </div>

        <nav className="sidebar-scroll flex-1 px-3 py-3 space-y-3.5 overflow-y-auto">
          {/* Fixed Top Navigation */}
          <div className="flex flex-col gap-1">
            <p className="px-3 pb-1 text-xs font-medium text-slate-400">Painéis</p>
            {TOP_NAV_ITEMS.map((item) => {
              const active = activeModule === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectNav(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative w-full flex items-center gap-3 px-2.5 py-2 text-sm font-medium rounded-lg border transition-colors duration-300 whitespace-nowrap cursor-pointer ${
                    active
                      ? activeTheme.sidebarActiveClass
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white border-transparent'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full transition-colors duration-300 ${activeTheme.sidebarIndicatorClass}`}
                    />
                  )}
                  <ModuleLogo module={item.key} size="sm" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Segurança Pillar — 6 Alphabetical Modules */}
          <div className="flex flex-col gap-1 pt-2.5 border-t border-slate-800/80">
            <p
              className={`px-3 pb-1 text-xs font-medium transition-colors duration-300 ${activeTheme.sectionLabelClass}`}
            >
              Segurança
            </p>
            {SEGURANCA_NAV_ITEMS.map((item) => {
              const active = activeModule === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectNav(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative w-full flex items-center gap-3 px-2.5 py-1.5 text-sm font-medium rounded-lg border transition-colors duration-300 whitespace-nowrap cursor-pointer ${
                    active
                      ? activeTheme.sidebarActiveClass
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white border-transparent'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full transition-colors duration-300 ${activeTheme.sidebarIndicatorClass}`}
                    />
                  )}
                  <ModuleLogo module={item.key} size="sm" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Direct Quick Actions */}
          <div className="flex flex-col gap-0.5 pt-3 border-t border-slate-800/80">
            <p className="px-3 pb-1 text-xs font-medium text-slate-400">Ações Rápidas</p>
            {QUICK_ACTIONS.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => handleQuickAction(action.module, action.nr23Tab, action.cipaTab)}
                className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-medium text-slate-300 ${activeTheme.quickActionHoverClass} hover:bg-slate-800/60 rounded-md transition-colors duration-300 whitespace-nowrap cursor-pointer`}
              >
                <Plus
                  className={`w-3.5 h-3.5 shrink-0 transition-colors duration-300 ${activeTheme.quickActionIconClass}`}
                  aria-hidden="true"
                />
                <span className="truncate">{action.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={requestRecalcularTreinamentos}
              className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-medium text-slate-300 ${activeTheme.quickActionHoverClass} hover:bg-slate-800/60 rounded-md transition-colors duration-300 whitespace-nowrap cursor-pointer`}
            >
              <Calculator
                className={`w-3.5 h-3.5 shrink-0 transition-colors duration-300 ${activeTheme.quickActionIconClass}`}
                aria-hidden="true"
              />
              <span className="truncate">Recalcular Validades NR</span>
            </button>
          </div>

          {/* Direct links to the 5 Google Spreadsheets */}
          <div className="flex flex-col gap-0.5 pt-3 border-t border-slate-800/80">
            <p className="px-3 pb-1 text-xs font-medium text-slate-400">
              Abrir no Google Sheets
            </p>
            {SPREADSHEET_LINKS.map((sheet) => (
              <a
                key={sheet.key}
                href={`https://docs.google.com/spreadsheets/d/${PLANILHAS_IDS[sheet.key]}/edit`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800/50 rounded-md transition-colors whitespace-nowrap"
              >
                <span className="truncate">{sheet.label}</span>
                <ExternalLink className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
              </a>
            ))}
          </div>
        </nav>

        <div className="py-2.5 border-t border-slate-800 text-xs text-slate-400 px-4 shrink-0">
          Conectado via Apps Script
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract with Dynamic Module Theme */}
        <header
          className={`no-print sticky top-0 z-30 h-16 module-themed-header backdrop-blur border-b ${activeTheme.headerBorderClass} px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 transition-colors duration-300`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
              className="lg:hidden p-2 -ml-1 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Caminho atual" className="flex items-center gap-2.5 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                Prevenção SST
              </span>
              <span
                className={`hidden sm:inline font-semibold transition-colors duration-300 ${activeTheme.breadcrumbAccentClass}`}
                aria-hidden="true"
              >
                /
              </span>
              <span className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-5 rounded-full shrink-0 transition-colors duration-300 ${activeTheme.breadcrumbPillClass}`}
                />
                <ModuleLogo module={activeModule} size="sm" className="hidden sm:block" />
                <h1 className="text-base font-semibold text-white truncate">
                  {currentMeta.title}
                </h1>
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              disabled={loading}
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#111827] border border-slate-700 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Atualizar
            </button>

            {currentMeta.primaryActionLabel && (
              <button
                type="button"
                onClick={() => setCreateModalFor(activeModule)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors duration-300 whitespace-nowrap shrink-0 cursor-pointer ${activeTheme.primaryButtonClass}`}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                {currentMeta.primaryActionLabel}
              </button>
            )}
          </div>
        </header>

        {/* Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          <div className="no-print flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <p className="text-sm text-slate-400">{currentMeta.subtitle}</p>
            {lastSyncAt && (
              <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
                Atualizado às{' '}
                {new Date(lastSyncAt).toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

          {notice && (
            <div
              role="status"
              className={`px-4 py-3 text-xs font-medium rounded-md border flex items-center justify-between gap-4 ${
                notice.type === 'error'
                  ? 'bg-rose-950/60 border-rose-800 text-rose-200'
                  : 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Fechar aviso"
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {permissionError && (
            <div
              role="alert"
              className="p-5 rounded-lg border border-amber-700/80 bg-amber-950/40 text-amber-100 space-y-3"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1.5 text-sm">
                  <p className="font-semibold text-white">
                    Permissão pendente no Google Apps Script (Erro 403)
                  </p>
                  <p className="text-xs text-amber-200/90 leading-relaxed">{permissionError}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 pl-8">
                <button
                  type="button"
                  onClick={loadData}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Testar conexão novamente
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="space-y-4" aria-label="Carregando dados das Planilhas Google">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-[#111827] border border-slate-800 rounded-lg p-5 animate-pulse"
                  >
                    <div className="h-3 w-24 bg-slate-800 rounded" />
                    <div className="h-7 w-16 bg-slate-800 rounded mt-4" />
                  </div>
                ))}
              </div>
              <div className="h-72 bg-[#111827] border border-slate-800 rounded-lg p-5 animate-pulse" />
            </div>
          ) : (
            <>
              {activeModule === 'overview' && (
                <OverviewView
                  dataset={dataset}
                  summary={summary}
                  onNavigate={handleSelectNav}
                  onQuickAction={handleQuickAction}
                  onOpenCipaEstabilidade={() => {
                    setCipaActiveTab('estabilidade');
                    setActiveModule('cipa');
                  }}
                  onRecalcularTreinamentos={requestRecalcularTreinamentos}
                />
              )}

              {activeModule === 'diretoria' && (
                <DashboardDiretoriaView
                  dataset={dataset}
                  lastSyncAt={lastSyncAt}
                  isStandaloneMode={false}
                  onEnterStandaloneMode={enterDiretoriaStandaloneMode}
                />
              )}

              {activeModule === 'manutencao' && (
                <ManutencaoView
                  records={dataset.manutencao}
                  saving={saving}
                  isModalOpen={createModalFor === 'manutencao'}
                  onOpenCreate={() => setCreateModalFor('manutencao')}
                  onCloseModal={() => setCreateModalFor(null)}
                  onRequestCreate={requestCreateManutencao}
                  onRequestUpdate={requestUpdateManutencao}
                />
              )}

              {activeModule === 'treinamentos' && (
                <TreinamentosView
                  records={dataset.treinamentos}
                  extras={dataset.treinamentosExtras}
                  saving={saving}
                  isModalOpen={createModalFor === 'treinamentos'}
                  onOpenCreate={() => setCreateModalFor('treinamentos')}
                  onCloseModal={() => setCreateModalFor(null)}
                  onRefresh={loadData}
                  onRequestCreate={requestCreateTreinamento}
                  onRequestCreateBatch={requestCreateTreinamentoBatch}
                  onRequestUpdate={requestUpdateTreinamento}
                  onRequestToggleSigned={requestToggleSigned}
                  onRequestDelete={requestDeleteTreinamento}
                />
              )}

              {activeModule === 'cipa' && (
                <CipaView
                  data={dataset.cipa}
                  estabilidade={dataset.estabilidade}
                  knownFiliais={knownFiliais}
                  saving={saving}
                  activeTab={cipaActiveTab}
                  onActiveTabChange={setCipaActiveTab}
                  isModalOpen={createModalFor === 'cipa'}
                  onCloseModal={() => setCreateModalFor(null)}
                  onRequestCreateEstabilidade={requestCreateEstabilidade}
                  onRequestUpdateEstabilidade={requestUpdateEstabilidade}
                  onRequestDeleteEstabilidade={requestDeleteEstabilidade}
                />
              )}

              {activeModule === 'acidentes' && (
                <AcidentesView
                  data={dataset.acidentes}
                  saving={saving}
                  isModalOpen={createModalFor === 'acidentes'}
                  onOpenCreate={() => setCreateModalFor('acidentes')}
                  onCloseModal={() => setCreateModalFor(null)}
                  onRequestCreate={requestCreateAcidente}
                />
              )}

              {activeModule === 'epi' && (
                <EpiView
                  data={dataset.epi}
                  saving={saving}
                  isModalOpen={createModalFor === 'epi'}
                  onOpenCreate={() => setCreateModalFor('epi')}
                  onCloseModal={() => setCreateModalFor(null)}
                  onRequestCreate={requestCreateEpi}
                />
              )}

              {activeModule === 'nr23' && (
                <Nr23View
                  records={dataset.extintores}
                  hidrantes={dataset.hidrantes}
                  brigadistas={dataset.brigadistas}
                  knownFiliais={knownFiliais}
                  saving={saving}
                  isModalOpen={createModalFor === 'nr23'}
                  activeTab={nr23ActiveTab}
                  onActiveTabChange={setNr23ActiveTab}
                  onOpenCreate={() => setCreateModalFor('nr23')}
                  onCloseModal={() => setCreateModalFor(null)}
                  onRequestCreate={requestCreateExtintor}
                  onRequestUpdate={requestUpdateExtintor}
                  onRequestDelete={requestDeleteExtintor}
                  onRequestCreateHidrante={requestCreateHidrante}
                  onRequestUpdateHidrante={requestUpdateHidrante}
                  onRequestDeleteHidrante={requestDeleteHidrante}
                  onRequestCreateBrigadista={requestCreateBrigadista}
                  onRequestUpdateBrigadista={requestUpdateBrigadista}
                  onRequestDeleteBrigadista={requestDeleteBrigadista}
                />
              )}

            </>
          )}
        </main>
      </div>

      {/* Explicit Confirmation Dialog for EVERY Spreadsheet Mutation */}
      <ConfirmMutationModal
        confirmation={pendingConfirm}
        busy={saving}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={executeConfirmedMutation}
      />

      {showSplash && <SplashIntro onComplete={handleSplashComplete} />}

      <OfflineIndicator />
    </div>
  );
}
