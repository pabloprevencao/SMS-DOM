import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOverviewCipaHighlights,
  buildOverviewMenuCards,
  buildSmsPillarPortalCards,
} from './overviewHelpers';
import type { ExecutiveSummary, SstDataset } from '../types/sst';

const SAMPLE_DATASET: SstDataset = {
  manutencao: [],
  treinamentos: [],
  treinamentosExtras: {
    synced: true,
    matrizObrigatoria: { sheetName: 'matriz_Obrigatoria', headers: [], rows: [] },
    matrizColaboradores: { sheetName: 'matriz_colaboradores', headers: [], rows: [] },
    relatorioFilial: { sheetName: 'relatorio_filial', headers: [], rows: [] },
    kanbanSst: { sheetName: 'kanban_sst', headers: [], rows: [] },
  },
  cipa: {
    cronograma: [
      {
        _row: 2,
        'Unidade / Filial': 'Bangu',
        'Término do Mandato Atual': '26/02/2027',
        'Dias p/ Convocação (Meta 60d)': '7',
        'Alerta de Prazo Legal (Automático)': 'Preparar Edital (7d)',
        'Próximo Marco / Prazo (Data Limite)': '28/12/2026',
        'Etapa Atual do Processo (Selecione na Lista)': '1. Não Iniciado',
        'Checklist / Ação Imediata Recomendada (NR-05)': 'URGENTE: Emitir convocação.',
      },
      {
        _row: 3,
        'Unidade / Filial': 'Inhaúma',
        'Término do Mandato Atual': '22/01/2027',
        'Dias p/ Convocação (Meta 60d)': '-28',
        'Alerta de Prazo Legal (Automático)': 'No Prazo (2d)',
        'Próximo Marco / Prazo (Data Limite)': '23/12/2026',
        'Etapa Atual do Processo (Selecione na Lista)': '3. Inscrições',
        'Checklist / Ação Imediata Recomendada (NR-05)': 'Acompanhar inscrições.',
      },
    ],
    calendario: [],
    alertas: [
      {
        _row: 2,
        Unidade: 'Taquara',
        'Reunião': '10ª',
        'Data da Reunião': '28/12/2026',
        'Horário': '14:00',
        'Dias Restantes': '7',
        'Status / Alerta': '7 dias antes',
        'Realizada?': 'FALSE',
      },
    ],
  },
  acidentes: { headers: [], registros: [], opcoesCadastro: [], calcDashboard: [] },
  epi: {
    headers: ['Coluna_1', 'Coluna_2', 'Coluna_3'],
    dados: [
      { _row: 1, Coluna_1: 'SEÇÃO', Coluna_2: 'FUNÇÃO', Coluna_3: 'EPI´S' },
      { _row: 2, Coluna_1: 'AÇOUGUE', Coluna_2: 'AÇOUGUEIRO', Coluna_3: '1 - BOTA PVC' },
      { _row: 3, Coluna_1: '', Coluna_2: '', Coluna_3: '2 - LUVA MALHA' },
    ],
  },
  brigadistas: [
    {
      rowNumber: 2,
      filial: 'BANGU',
      nomeCompleto: 'Maria Silva',
      setor: 'PREVENÇÃO',
      funcao: 'FISCAL',
      dataTreinamento: '10/01/2026',
      validade: '10/01/2027',
      statusValidade: 'Válido',
    },
    {
      rowNumber: 3,
      filial: 'CAXIAS',
      nomeCompleto: 'João Souza',
      setor: 'CAIXA',
      funcao: 'OPERADOR',
      dataTreinamento: '01/05/2025',
      validade: '01/05/2026',
      statusValidade: 'A Vencer (30d)',
    },
    {
      rowNumber: 4,
      filial: 'BANGU',
      nomeCompleto: 'Ana Costa',
      setor: 'LOJA',
      funcao: 'LÍDER',
      dataTreinamento: '01/01/2024',
      validade: '01/01/2025',
      statusValidade: 'Vencido',
    },
  ],
  extintores: [
    {
      rowNumber: 2,
      idExtintor: 'EXT-001',
      filial: 'Campo Grande',
      localizacao: 'Corredor Central',
      tipo: 'PQS ABC',
      capacidade: '6 kg',
      ultimaRecarga: '15/06/2026',
      validadeRecarga: '15/06/2027',
      validadeTesteHidrostatico: '15/06/2031',
      statusInspecao: 'OK',
      statusValidade: 'Válido',
      observacoes: '',
    },
    {
      rowNumber: 3,
      idExtintor: 'EXT-002',
      filial: 'Realengo',
      localizacao: 'Depósito',
      tipo: 'CO2',
      capacidade: '6 kg',
      ultimaRecarga: '15/01/2026',
      validadeRecarga: '15/01/2027',
      validadeTesteHidrostatico: '15/01/2031',
      statusInspecao: 'OK',
      statusValidade: 'A Vencer (30d)',
      observacoes: '',
    },
    {
      rowNumber: 4,
      idExtintor: 'EXT-003',
      filial: 'Bangu',
      localizacao: 'Açougue',
      tipo: 'Água',
      capacidade: '10 L',
      ultimaRecarga: '10/11/2025',
      validadeRecarga: '10/11/2026',
      validadeTesteHidrostatico: '10/11/2030',
      statusInspecao: 'Vencido',
      statusValidade: 'Vencido',
      observacoes: 'Trocar urgente',
    },
  ],
  hidrantes: [],
  estabilidade: [],
  meta: {
    treinamentosSheetName: 'Base_Treinamentos',
    treinamentosSheetId: 0,
    manutencaoSheetName: 'Base_Manutencao',
    acidentesSheetName: 'Base_Controle_CAT',
    epiSheetName: 'EPI',
    brigadistasSheetName: 'Brigadistas',
    extintoresSheetName: 'Extintores',
    hidrantesSheetName: 'Hidrantes',
  },
};

const SAMPLE_SUMMARY: ExecutiveSummary = {
  chamadosAbertos: 14,
  chamadosAltaPrioridade: 4,
  chamadosResolvidos: 28,
  tempoMedioResolucaoDias: 5,
  treinamentosTotal: 100,
  treinamentosVencidos: 12,
  treinamentosAVencer: 8,
  treinamentosEmDia: 80,
  treinamentosPendentesAssinatura: 6,
  acidentesTotal: 3,
  acidentesComAfastamento: 1,
  diasAfastadosTotal: 15,
  cipaAlertasAtivos: 3,
  epiTotal: 2,
  brigadistasTotal: 3,
  brigadistasValidos: 1,
  brigadistasAVencer: 1,
  brigadistasVencidos: 1,
  extintoresTotal: 3,
  extintoresValidos: 1,
  extintoresAVencer: 1,
  extintoresVencidos: 1,
  extintoresAvaria: 1,
};

test('buildSmsPillarPortalCards returns Segurança (active with real metrics), Saúde Ocupacional, and Meio Ambiente', () => {
  const pillars = buildSmsPillarPortalCards(SAMPLE_SUMMARY);
  assert.equal(pillars.length, 3);
  assert.deepEqual(
    pillars.map((p) => p.key),
    ['seguranca', 'saude', 'meio_ambiente']
  );

  // Segurança active card with live metrics
  assert.equal(pillars[0].title, 'Segurança do Trabalho');
  assert.equal(pillars[0].status, 'ativo');
  assert.equal(pillars[0].actionLabel, 'Acessar Segurança');
  assert.equal(pillars[0].metrics?.activeModules, 6);
  // 4 high-priority + 12 overdue trainings + 1 overdue brigadista + 1 overdue extinguisher = 18
  assert.equal(pillars[0].metrics?.criticalPendings, 18);
  assert.equal(pillars[0].metrics?.complianceRate, 80);
  assert.equal(
    pillars[0].summaryLine,
    '6 módulos ativos · 18 pendências críticas · 80% conformidade NR'
  );

  // Saúde Ocupacional under construction
  assert.equal(pillars[1].title, 'Saúde Ocupacional');
  assert.equal(pillars[1].status, 'em_construcao');
  assert.equal(pillars[1].actionLabel, 'Acessar Saúde');
  assert.equal(
    pillars[1].description,
    'Atestados médicos, PCMSO / ASO e indicadores de saúde'
  );

  // Meio Ambiente under construction
  assert.equal(pillars[2].title, 'Meio Ambiente');
  assert.equal(pillars[2].status, 'em_construcao');
  assert.equal(pillars[2].actionLabel, 'Acessar Meio Ambiente');
  assert.equal(
    pillars[2].description,
    'Gestão de resíduos, consumo de água/energia e licenças'
  );
});

test('buildOverviewMenuCards returns the 6 alphabetical Segurança modules with live metrics', () => {
  const cards = buildOverviewMenuCards(SAMPLE_DATASET, SAMPLE_SUMMARY);
  assert.equal(cards.length, 6);
  assert.deepEqual(
    cards.map((c) => c.key),
    ['acidentes', 'cipa', 'epi', 'manutencao', 'nr23', 'treinamentos']
  );

  assert.equal(cards[0].primaryMetric, '3 registros');
  assert.equal(cards[0].pillar, 'seguranca');
  assert.equal(cards[0].pillarLabel, 'Segurança');
  assert.equal(cards[1].primaryMetric, '2 unidades');
  assert.match(cards[1].secondaryMetric, /1 alertas NR-5/);
  assert.equal(cards[1].secondaryActionLabel, 'Estabilidade');
  assert.equal(cards[2].primaryMetric, '2 EPIs');
  assert.equal(cards[3].primaryMetric, '14 abertos');
  assert.equal(cards[4].title, 'NR-23 / Incêndio');
  assert.equal(cards[4].subtitle, 'Extintores, Hidrantes e Brigadistas');
  assert.equal(cards[4].primaryMetric, '3 ext. · 0 hid. · 3 brig.');
  assert.equal(cards[4].secondaryMetric, '2 válidos · 2 a vencer · 2 vencidos');
  assert.equal(cards[5].primaryMetric, '80% em dia');
});

test('buildOverviewCipaHighlights surfaces urgent NR-5 processes and upcoming meetings', () => {
  const highlights = buildOverviewCipaHighlights(SAMPLE_DATASET);
  assert.equal(highlights.length, 3);
  assert.equal(highlights[0].unidade, 'Bangu');
  assert.equal(highlights[0].tone, 'danger');
  assert.equal(highlights[1].unidade, 'Inhaúma');
  assert.equal(highlights[2].unidade, 'Taquara');
  assert.match(highlights[2].title, /10ª Reunião CIPA/);
});
