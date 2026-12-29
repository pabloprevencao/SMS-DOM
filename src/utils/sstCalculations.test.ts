import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLANILHAS_IDS,
  calcularDiasManutencao,
  calcularVencimento,
  computeExecutiveSummary,
  exportToCsv,
  findNextWriteRowFromValues,
  formatDateBr,
  gerarProximoIdManutencao,
  isBlankOrCheckboxOnlyRow,
  isManutencaoConcluida,
  isSafeHttpUrl,
  normalizeManutencaoStatus,
  parseDateBr,
  parseManutencaoValues,
  parseSheetValuesToObjects,
  parseTreinamentoValues,
} from './sstCalculations';
import type { SstDataset } from '../types/sst';

test('PLANILHAS_IDS contains all 5 configured spreadsheet IDs', () => {
  assert.equal(PLANILHAS_IDS.CIPA, '14TYGzzM5tjpk2oiws_o31Tfu-MgJ3o87YFutFIWv5bk');
  assert.equal(PLANILHAS_IDS.MANUTENCAO, '1KFId8qllK56Nb7dHLk-DybHjTD8H-64SXMIzSPFzXak');
  assert.equal(PLANILHAS_IDS.ACIDENTES, '1i3VU9ub3Phk11Y9jVEzr5x--gKQu3qekCCTJkOIRUBs');
  assert.equal(PLANILHAS_IDS.TREINAMENTOS, '15oMA1BgRXEJWY9prpGnrU-dhmEXlalcfD9xsAbCuYso');
  assert.equal(PLANILHAS_IDS.EPI, '1ucGVB4Aa9I2yVvlQhb-ngGi_km17H4H_lQK37G4Kxdc');
});

test('parseDateBr and calcularVencimento match Apps Script rules', () => {
  const ref = new Date(2026, 11, 21);
  assert.equal(formatDateBr(parseDateBr('2026-12-01')), '01/12/2026');
  assert.equal(parseDateBr('31/02/2026'), null);

  const vencido = calcularVencimento('01/11/2025', 12, ref);
  assert.equal(vencido.status, 'Vencido');

  const aVencer = calcularVencimento('10/01/2026', 12, ref);
  assert.equal(aVencer.status, 'A Vencer');
  assert.equal(aVencer.diasRestantes, 20);

  const emDia = calcularVencimento('15/06/2026', 12, ref);
  assert.equal(emDia.status, 'Em Dia');
});

test('isBlankOrCheckboxOnlyRow and findNextWriteRowFromValues skip trailing FALSE checkbox rows', () => {
  assert.equal(isBlankOrCheckboxOnlyRow(['', '', 'FALSE', '']), true);
  assert.equal(isBlankOrCheckboxOnlyRow(['Matriz', '', 'FALSE']), false);

  const values = [
    ['Filial', 'Data', 'Treinamento', '', '', '', '', '', '', '', 'Assinado'],
    ['Matriz', '10/01/2026', 'NR-35', '', '', '', '', '', '', '', 'TRUE'],
    ['', '', '', '', '', '', '', '', '', '', 'FALSE'],
    ['', '', '', '', '', '', '', '', '', '', 'FALSE'],
  ];
  assert.equal(findNextWriteRowFromValues(values), 3);
});

test('parseManutencaoValues and gerarProximoIdManutencao parse sheet rows and increment IDs', () => {
  const ref = new Date(2026, 11, 21);
  const values = [
    [
      'ID Chamado',
      'Data',
      'Filial',
      'Solicitante',
      'Problema',
      'Prioridade',
      'Status',
      'Data de Resolução',
      'Tempo (Dias)',
      'Observações',
      'Foto',
    ],
    ['MAN-003', '11/12/2026', 'Matriz', 'João', 'Guarda-corpo', 'Alta', 'Pendente', '', '', 'Obs', ''],
    ['MAN-004', '10/12/2026', 'Matriz', 'Ana', 'Piso solto', 'Média', 'Concluído', '14/12/2026', '', 'Feito', ''],
    ['MAN-005', '12/12/2026', 'Matriz', 'Pedro', 'Lâmpada', 'Baixa', 'Resolvido', '14/12/2026', '', 'Legado', ''],
  ];
  const parsed = parseManutencaoValues(values, ref);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0]._row, 2);
  assert.equal(parsed[0].Data, '2026-12-11');
  assert.equal(parsed[0]['Tempo (Dias)'], 10);
  assert.equal(parsed[1].Status, 'Concluído');
  assert.equal(parsed[1]['Tempo (Dias)'], 4);
  assert.equal(parsed[2].Status, 'Concluído');
  assert.equal(parsed[2]['Tempo (Dias)'], 2);
  assert.equal(normalizeManutencaoStatus('Resolvido'), 'Concluído');
  assert.equal(isManutencaoConcluida('Concluído'), true);
  assert.equal(isManutencaoConcluida('Pendente'), false);
  assert.equal(gerarProximoIdManutencao(parsed.map((p) => p['ID Chamado'])), 'MAN-006');
  assert.equal(calcularDiasManutencao('2026-12-10', '2026-12-15', ref), 5);
});

test('parseTreinamentoValues skips checkbox-only rows and computes status', () => {
  const ref = new Date(2026, 11, 21);
  const values = [
    ['Filial', 'Data', 'Treinamento', 'Norma', 'Setor', 'CH', 'Chapa', 'Colaborador', 'Funcao', 'Resp', 'Assinado', 'Validade', 'Venc', 'Dias', 'Status'],
    ['Matriz', '10/01/2026', 'NR-35', 'NR-35', 'Manut', '8h', '101', 'Ana', 'Tec', 'SESMT', 'TRUE', '12', '', '', ''],
    ['', '', '', '', '', '', '', '', '', '', 'FALSE', '', '', '', ''],
  ];
  const parsed = parseTreinamentoValues(values, ref);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].sheetRowNumber, 2);
  assert.equal(parsed[0].status, 'A Vencer');
  assert.equal(parsed[0].assinado, true);
});

test('parseSheetValuesToObjects parses dynamic sheet tabs', () => {
  const { headers, rows } = parseSheetValuesToObjects([
    ['Função', 'EPI', 'CA'],
    ['Eletricista', 'Luva Isolante', 'CA 31425'],
    ['', '', ''],
  ]);
  assert.deepEqual(headers, ['Função', 'EPI', 'CA']);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]._row, 2);
  assert.equal(rows[0]['CA'], 'CA 31425');
});

test('computeExecutiveSummary, isSafeHttpUrl, and exportToCsv work safely', () => {
  const dataset: SstDataset = {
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
      treinamentosSheetId: 0,
      manutencaoSheetName: 'Base_Manutencao',
      acidentesSheetName: 'Base_Controle_CAT',
      epiSheetName: 'EPI_por_Funcao',
      brigadistasSheetName: 'Brigadistas',
      extintoresSheetName: 'Extintores',
      hidrantesSheetName: 'Hidrantes',
    },
  };
  const summary = computeExecutiveSummary(dataset);
  assert.equal(summary.chamadosAbertos, 0);
  assert.equal(summary.brigadistasTotal, 0);
  assert.equal(summary.extintoresTotal, 0);
  assert.equal(summary.hidrantesTotal, 0);
  assert.equal(isSafeHttpUrl('https://drive.google.com/img.png'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  const csv = exportToCsv(['A', 'B'], [['=1+1', -5]]);
  assert.ok(csv.includes("'=1+1"));
  assert.ok(csv.includes(';-5'));
});
