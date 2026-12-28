import test from 'node:test';
import assert from 'node:assert/strict';
import type { EstabilidadeRecord } from '../types/sst';
import {
  SEM_FILIAL_FILTER,
  buildEstabilidadeKanban,
  calculateDaysRemainingFromDate,
  computeEstabilidadeStats,
  extractEstabilidadeFiliais,
  filterEstabilidade,
  formatDiasRestantesPtBr,
  normalizeEstabilidadeStatus,
  normalizeReeleicao,
  parseDiasRestantesPtBr,
} from './estabilidadeHelpers';

const FIXED_TODAY = new Date(2026, 11, 27); // 27/12/2026

const SAMPLE_RECORDS: EstabilidadeRecord[] = [
  {
    rowNumber: 2,
    colaborador: 'ANDRÉ JOAO GOMES',
    filial: 'CD Matriz',
    funcao: 'Operador Logístico',
    setor: 'PRODUÇÃO',
    posseCipa: '18/09/2019',
    fimMandato: '17/09/2020',
    fimEstabilidade: '17/09/2021',
    diasRestantes: '-1.927',
    statusEstabilidade: 'VENCIDO',
    reeleicao: 'PODE',
  },
  {
    rowNumber: 3,
    colaborador: 'OSNAR ALMEIDA DA SILVA',
    filial: '',
    funcao: 'Auxiliar de Produção',
    setor: 'PRODUÇÃO',
    posseCipa: '16/02/2019',
    fimMandato: '19/09/2019',
    fimEstabilidade: '19/09/2020',
    diasRestantes: '-2.290',
    statusEstabilidade: 'VENCIDO',
    reeleicao: 'NÃO PODE',
  },
  {
    rowNumber: 4,
    colaborador: 'MARIA CLARA SOUZA',
    filial: 'Loja Bangu',
    funcao: 'Fiscal de Prevenção',
    setor: 'PREVENÇÃO',
    posseCipa: '10/01/2025',
    fimMandato: '10/01/2026',
    fimEstabilidade: '10/01/2027',
    diasRestantes: '14',
    statusEstabilidade: 'A VENCER',
    reeleicao: 'PODE',
  },
  {
    rowNumber: 5,
    colaborador: 'CARLOS HENRIQUE LIMA',
    filial: 'CD Matriz',
    funcao: 'Técnico de Manutenção',
    setor: 'MANUTENÇÃO',
    posseCipa: '01/08/2025',
    fimMandato: '01/08/2026',
    fimEstabilidade: '01/08/2027',
    diasRestantes: 217,
    statusEstabilidade: 'ESTÁVEL',
    reeleicao: 'NÃO PODE',
  },
];

test('parseDiasRestantesPtBr parses Brazilian thousands-formatted integers accurately', () => {
  assert.equal(parseDiasRestantesPtBr('-1.927'), -1927);
  assert.equal(parseDiasRestantesPtBr('-3.009'), -3009);
  assert.equal(parseDiasRestantesPtBr('1.024'), 1024);
  assert.equal(parseDiasRestantesPtBr('14'), 14);
  assert.equal(parseDiasRestantesPtBr(217), 217);
  assert.equal(parseDiasRestantesPtBr(''), null);
});

test('normalizeEstabilidadeStatus normalizes sheet uppercase labels and falls back to days/date', () => {
  assert.equal(normalizeEstabilidadeStatus('VENCIDO'), 'Vencido');
  assert.equal(normalizeEstabilidadeStatus('A VENCER (30D)'), 'A Vencer');
  assert.equal(normalizeEstabilidadeStatus('ESTÁVEL'), 'Estável');
  assert.equal(normalizeEstabilidadeStatus('', '-15'), 'Vencido');
  assert.equal(normalizeEstabilidadeStatus('', '20'), 'A Vencer');
  assert.equal(normalizeEstabilidadeStatus('', '90'), 'Estável');
  assert.equal(
    normalizeEstabilidadeStatus('', '', '10/01/2027', FIXED_TODAY),
    'A Vencer'
  );
});

test('normalizeReeleicao normalizes PODE and NÃO PODE variants', () => {
  assert.equal(normalizeReeleicao('PODE'), 'PODE');
  assert.equal(normalizeReeleicao('NÃO PODE'), 'NÃO PODE');
  assert.equal(normalizeReeleicao('nao pode'), 'NÃO PODE');
});

test('computeEstabilidadeStats counts all 5 KPI metrics accurately', () => {
  const stats = computeEstabilidadeStats(SAMPLE_RECORDS, FIXED_TODAY);
  assert.deepEqual(stats, {
    total: 4,
    estaveis: 1,
    aVencer: 1,
    vencidos: 2,
    aptosReeleicao: 2,
  });
});

test('filterEstabilidade filters by search (colaborador/funcao/setor), filial, status, and reeleicao', () => {
  assert.equal(
    filterEstabilidade(
      SAMPLE_RECORDS,
      { search: 'prevencao', filial: 'Todas', status: 'Todos', reeleicao: 'Todos' },
      FIXED_TODAY
    ).length,
    1
  );

  assert.equal(
    filterEstabilidade(
      SAMPLE_RECORDS,
      { search: 'logistico', filial: 'Todas', status: 'Todos', reeleicao: 'Todos' },
      FIXED_TODAY
    ).length,
    1
  );

  assert.equal(
    filterEstabilidade(
      SAMPLE_RECORDS,
      { search: '', filial: 'CD Matriz', status: 'Todos', reeleicao: 'Todos' },
      FIXED_TODAY
    ).length,
    2
  );

  assert.equal(
    filterEstabilidade(
      SAMPLE_RECORDS,
      { search: '', filial: SEM_FILIAL_FILTER, status: 'Todos', reeleicao: 'Todos' },
      FIXED_TODAY
    ).length,
    1
  );

  assert.equal(
    filterEstabilidade(
      SAMPLE_RECORDS,
      { search: '', filial: 'Todas', status: 'Vencido', reeleicao: 'NÃO PODE' },
      FIXED_TODAY
    ).length,
    1
  );
});

test('buildEstabilidadeKanban groups records automatically into 3 status columns', () => {
  const columns = buildEstabilidadeKanban(SAMPLE_RECORDS, FIXED_TODAY);
  assert.deepEqual(
    columns.map((c) => [c.status, c.cards.length]),
    [
      ['Estável', 1],
      ['A Vencer', 1],
      ['Vencido', 2],
    ]
  );
  // Most recently expired (-1927) comes before older expired (-2290)
  assert.equal(columns[2].cards[0].colaborador, 'ANDRÉ JOAO GOMES');
  assert.equal(columns[2].cards[1].colaborador, 'OSNAR ALMEIDA DA SILVA');
});

test('extractEstabilidadeFiliais returns sorted unique non-empty filiais', () => {
  assert.deepEqual(extractEstabilidadeFiliais(SAMPLE_RECORDS), ['CD Matriz', 'Loja Bangu']);
});

test('calculateDaysRemainingFromDate & formatDiasRestantesPtBr work cleanly', () => {
  assert.equal(calculateDaysRemainingFromDate('10/01/2027', FIXED_TODAY), 14);
  assert.equal(formatDiasRestantesPtBr(-1927), 'Vencido há 1.927 dias');
  assert.equal(formatDiasRestantesPtBr(14), '14 dias restantes');
  assert.equal(formatDiasRestantesPtBr(0), 'Vence hoje');
});
