import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOverviewCipaHighlights, buildOverviewMenuCards } from './overviewHelpers';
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
  meta: {
    treinamentosSheetName: 'Base_Treinamentos',
    treinamentosSheetId: 0,
    manutencaoSheetName: 'Base_Manutencao',
    acidentesSheetName: 'Base_Controle_CAT',
    epiSheetName: 'EPI',
    brigadistasSheetName: 'Brigadistas',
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
};

test('buildOverviewMenuCards returns all 6 operational modules with live metrics', () => {
  const cards = buildOverviewMenuCards(SAMPLE_DATASET, SAMPLE_SUMMARY);
  assert.equal(cards.length, 6);
  assert.deepEqual(
    cards.map((c) => c.key),
    ['manutencao', 'treinamentos', 'cipa', 'acidentes', 'epi', 'brigadistas']
  );

  assert.equal(cards[0].primaryMetric, '14 abertos');
  assert.equal(cards[1].primaryMetric, '80% em dia');
  assert.equal(cards[2].primaryMetric, '2 unidades');
  assert.match(cards[2].secondaryMetric, /1 alertas NR-5/);
  assert.equal(cards[3].primaryMetric, '3 registros');
  assert.equal(cards[4].primaryMetric, '2 EPIs');
  assert.equal(cards[5].primaryMetric, '3 brigadistas');
  assert.equal(cards[5].secondaryMetric, '1 válidos · 1 a vencer · 1 vencidos');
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
