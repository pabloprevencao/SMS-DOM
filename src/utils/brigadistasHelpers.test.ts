import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addOneYearBrDate,
  brToIsoDate,
  computeBrigadistasStats,
  extractBrigadistasFiliais,
  filterBrigadistas,
  isoToBrDate,
  normalizeBrigadistaStatus,
} from './brigadistasHelpers';
import type { BrigadistaRecord } from '../types/sst';

const SAMPLE_BRIGADISTAS: BrigadistaRecord[] = [
  {
    rowNumber: 2,
    filial: 'BANGU',
    nomeCompleto: 'Marcio Vieira Junger',
    setor: 'Estoque',
    funcao: 'Operador de Empilhadeira',
    dataTreinamento: '28/09/2026',
    validade: '28/09/2027',
    statusValidade: 'Válido',
  },
  {
    rowNumber: 3,
    filial: 'NITERÓI',
    nomeCompleto: 'Beatriz Santos de Oliveira',
    setor: 'Perecíveis',
    funcao: 'Auxiliar de Perecíveis',
    dataTreinamento: '10/01/2026',
    validade: '10/01/2027',
    statusValidade: 'A Vencer (30d)',
  },
  {
    rowNumber: 4,
    filial: 'BANGU',
    nomeCompleto: 'Fernando Silva da Conceição',
    setor: 'Açougue',
    funcao: 'Açougueiro',
    dataTreinamento: '01/05/2025',
    validade: '01/05/2026',
    statusValidade: 'Vencido',
  },
];

test('normalizeBrigadistaStatus maps valid, expiring, and expired variants', () => {
  assert.equal(normalizeBrigadistaStatus('Válido'), 'Válido');
  assert.equal(normalizeBrigadistaStatus('valido'), 'Válido');
  assert.equal(normalizeBrigadistaStatus('A Vencer (30d)'), 'A Vencer (30d)');
  assert.equal(normalizeBrigadistaStatus('A vencer'), 'A Vencer (30d)');
  assert.equal(normalizeBrigadistaStatus('Vencido'), 'Vencido');
});

test('computeBrigadistasStats and extractBrigadistasFiliais summarize live records', () => {
  const stats = computeBrigadistasStats(SAMPLE_BRIGADISTAS);
  assert.deepEqual(stats, {
    total: 3,
    validos: 1,
    aVencer: 1,
    vencidos: 1,
    filiaisCount: 2,
  });

  assert.deepEqual(extractBrigadistasFiliais(SAMPLE_BRIGADISTAS), ['BANGU', 'NITERÓI']);
});

test('filterBrigadistas filters by accent-insensitive search, filial, and status', () => {
  assert.equal(
    filterBrigadistas(SAMPLE_BRIGADISTAS, {
      search: 'conceicao',
      filial: 'Todas',
      status: 'Todos',
    }).length,
    1
  );

  assert.equal(
    filterBrigadistas(SAMPLE_BRIGADISTAS, {
      search: 'empilhadeira',
      filial: 'BANGU',
      status: 'Válido',
    }).length,
    1
  );

  assert.equal(
    filterBrigadistas(SAMPLE_BRIGADISTAS, {
      search: '',
      filial: 'Todas',
      status: 'A Vencer (30d)',
    })[0].nomeCompleto,
    'Beatriz Santos de Oliveira'
  );
});

test('date helpers convert between ISO and dd/MM/yyyy and add 1 year', () => {
  assert.equal(isoToBrDate('2026-09-28'), '28/09/2026');
  assert.equal(brToIsoDate('28/09/2026'), '2026-09-28');
  assert.equal(addOneYearBrDate('28/09/2026'), '28/09/2027');
});
