import test from 'node:test';
import assert from 'node:assert/strict';
import type { SstDataset } from '../types/sst';
import {
  buildDiretoriaData,
  extractUnifiedFiliais,
  filterDatasetByFilial,
  isDiretoriaModeFromSearch,
} from './diretoriaHelpers';

const SAMPLE_DATASET: SstDataset = {
  manutencao: [
    {
      _row: 2,
      'ID Chamado': 'MAN-001',
      Data: '2026-12-01',
      Filial: 'Filial Bangu',
      Solicitante: 'Carlos',
      Problema: 'Extintor despressurizado',
      Prioridade: 'Crítica',
      Status: 'Pendente',
      'Data de Resolução': '',
      'Tempo (Dias)': 12,
      Observações: '',
      Foto: '',
    },
    {
      _row: 3,
      'ID Chamado': 'MAN-002',
      Data: '2026-11-20',
      Filial: 'NOVA IGUAÇU',
      Solicitante: 'Paula',
      Problema: 'Corrimão solto',
      Prioridade: 'Alta',
      Status: 'Em Andamento',
      'Data de Resolução': '',
      'Tempo (Dias)': 6,
      Observações: '',
      Foto: '',
    },
    {
      _row: 4,
      'ID Chamado': 'MAN-003',
      Data: '2026-11-01',
      Filial: 'BANGU',
      Solicitante: 'Marcos',
      Problema: 'Lâmpada emergência',
      Prioridade: 'Baixa',
      Status: 'Concluído',
      'Data de Resolução': '2026-11-05',
      'Tempo (Dias)': 4,
      Observações: '',
      Foto: '',
    },
    {
      _row: 5,
      'ID Chamado': 'MAN-004',
      Data: '2026-11-02',
      Filial: 'NOVA IGUAÇU',
      Solicitante: 'Ana',
      Problema: 'Porta estoque',
      Prioridade: 'Média',
      Status: 'Resolvido',
      'Data de Resolução': '2026-11-06',
      'Tempo (Dias)': 4,
      Observações: '',
      Foto: '',
    },
  ],
  treinamentos: [
    {
      sheetRowNumber: 2,
      filial: 'BANGU',
      dataRealizacao: '10/01/2026',
      treinamento: 'NR-35 Trabalho em Altura',
      norma: 'NR-35',
      setor: 'Manutenção',
      cargaHoraria: '8h',
      chapa: '101',
      colaborador: 'João Pedro',
      funcao: 'Técnico',
      responsavel: 'SESMT',
      assinado: true,
      validadeMeses: 12,
      dataVencimento: '10/01/2027',
      diasRestantes: 14,
      status: 'A Vencer',
    },
    {
      sheetRowNumber: 3,
      filial: 'BANGU',
      dataRealizacao: '01/02/2025',
      treinamento: 'NR-10 Básico',
      norma: 'NR-10',
      setor: 'Manutenção',
      cargaHoraria: '40h',
      chapa: '102',
      colaborador: 'Rafael Lima',
      funcao: 'Eletricista',
      responsavel: 'SESMT',
      assinado: true,
      validadeMeses: 12,
      dataVencimento: '01/02/2026',
      diasRestantes: -20,
      status: 'Vencido',
    },
    {
      sheetRowNumber: 4,
      filial: 'Nova Iguaçu',
      dataRealizacao: '01/09/2026',
      treinamento: 'NR-11 Empilhadeira',
      norma: 'NR-11',
      setor: 'Estoque',
      cargaHoraria: '16h',
      chapa: '203',
      colaborador: 'Lucas Silva',
      funcao: 'Operador',
      responsavel: 'SESMT',
      assinado: true,
      validadeMeses: 12,
      dataVencimento: '01/09/2027',
      diasRestantes: 240,
      status: 'Em Dia',
    },
  ],
  treinamentosExtras: {
    synced: true,
    matrizObrigatoria: { sheetName: 'matriz_Obrigatoria', headers: [], rows: [] },
    matrizColaboradores: { sheetName: 'matriz_colaboradores', headers: [], rows: [] },
    relatorioFilial: { sheetName: 'relatorio_filial', headers: [], rows: [] },
    kanbanSst: { sheetName: 'kanban_sst', headers: [], rows: [] },
  },
  cipa: { cronograma: [], calendario: [], alertas: [] },
  acidentes: {
    headers: ['Data', 'Filial', 'Setor', 'Afastamento', 'Dias Afastados'],
    registros: [
      {
        _row: 2,
        Data: '15/09/2026',
        Filial: 'BANGU',
        Setor: 'Açougue',
        Afastamento: 'Sim',
        'Dias Afastados': 10,
      },
      {
        _row: 3,
        Data: '20/10/2026',
        Filial: 'NOVA IGUAÇU',
        Setor: 'Estoque',
        Afastamento: 'Não',
        'Dias Afastados': 0,
      },
    ],
    opcoesCadastro: [],
    calcDashboard: [],
  },
  epi: { headers: [], dados: [] },
  brigadistas: [
    {
      rowNumber: 2,
      filial: 'BANGU',
      nomeCompleto: 'Maria Souza',
      setor: 'Frente de Loja',
      funcao: 'Operadora',
      dataTreinamento: '28/09/2026',
      validade: '28/09/2027',
      statusValidade: 'Válido',
    },
    {
      rowNumber: 3,
      filial: 'NOVA IGUAÇU',
      nomeCompleto: 'Pedro Costa',
      setor: 'Estoque',
      funcao: 'Conferente',
      dataTreinamento: '21/01/2026',
      validade: '21/01/2027',
      statusValidade: 'A Vencer (30d)',
    },
    {
      rowNumber: 4,
      filial: 'BANGU',
      nomeCompleto: 'Ana Paula',
      setor: 'Padaria',
      funcao: 'Padeira',
      dataTreinamento: '01/01/2024',
      validade: '01/01/2025',
      statusValidade: 'Vencido',
    },
  ],
  extintores: [],
  hidrantes: [],
  estabilidade: [],
  meta: {
    treinamentosSheetName: 'Base_Treinamentos',
    treinamentosSheetId: 0,
    manutencaoSheetName: 'Base_Manutencao',
    acidentesSheetName: 'Base_Controle_CAT',
    epiSheetName: 'EPI_por_Funcao',
    brigadistasSheetName: 'Brigadistas',
    extintoresSheetName: 'Extintores',
    hidrantesSheetName: 'Hidrantes',
  },
};

test('isDiretoriaModeFromSearch detects ?modo=diretoria case-insensitively', () => {
  assert.equal(isDiretoriaModeFromSearch('?modo=diretoria'), true);
  assert.equal(isDiretoriaModeFromSearch('?foo=1&modo=DIRETORIA'), true);
  assert.equal(isDiretoriaModeFromSearch('?modo=operacao'), false);
  assert.equal(isDiretoriaModeFromSearch(''), false);
});

test('extractUnifiedFiliais merges branch variants across all modules', () => {
  const filiais = extractUnifiedFiliais(SAMPLE_DATASET);
  assert.deepEqual(
    filiais.map((f) => f.key),
    ['bangu', 'nova iguacu']
  );
  assert.equal(filiais[1].label, 'Nova Iguaçu');
});

test('buildDiretoriaData computes global KPIs, chart series, and attention points', () => {
  const data = buildDiretoriaData(SAMPLE_DATASET, 'Todas');

  assert.equal(data.kpis.treinamentosTotal, 3);
  assert.equal(data.kpis.treinamentosEmDia, 1);
  assert.equal(data.kpis.treinamentosAVencer, 1);
  assert.equal(data.kpis.treinamentosVencidos, 1);
  assert.equal(data.kpis.treinamentosCompliancePct, 33);

  assert.equal(data.kpis.brigadistasTotal, 3);
  assert.equal(data.kpis.brigadistasValidos, 1);
  assert.equal(data.kpis.brigadistasAVencer, 1);
  assert.equal(data.kpis.brigadistasVencidos, 1);

  assert.equal(data.kpis.manutencaoAbertos, 2);
  assert.equal(data.kpis.manutencaoResolvidos, 2);
  assert.equal(data.kpis.manutencaoTempoMedioDias, 4);

  assert.equal(data.kpis.acidentesTotal, 2);
  assert.equal(data.kpis.acidentesComAfastamento, 1);
  assert.equal(data.kpis.acidentesDiasAfastados, 10);

  assert.equal(data.acidentesPorMes.length, 2);
  assert.equal(data.acidentesPorMes[0].label, '09/26');
  assert.equal(data.acidentesPorMes[1].label, '10/26');

  // Attention points: 2 trainings (vencido + a vencer) + 2 critical/high maintenance + 2 brigadistas (vencido + a vencer)
  assert.equal(data.pontosAtencaoCounts.total, 6);
  assert.equal(data.pontosAtencao[0].severity, 'critico');
});

test('filterDatasetByFilial scopes all KPIs and charts to selected branch', () => {
  const banguOnly = filterDatasetByFilial(SAMPLE_DATASET, 'bangu');
  assert.equal(banguOnly.treinamentos.length, 2);
  assert.equal(banguOnly.brigadistas.length, 2);
  assert.equal(banguOnly.manutencao.length, 2);
  assert.equal(banguOnly.acidentes.registros.length, 1);

  const data = buildDiretoriaData(SAMPLE_DATASET, 'bangu');
  assert.equal(data.kpis.manutencaoAbertos, 1);
  assert.equal(data.kpis.brigadistasTotal, 2);
  assert.equal(data.kpis.acidentesTotal, 1);
  assert.equal(data.kpis.acidentesDiasAfastados, 10);
});
