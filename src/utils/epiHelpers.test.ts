import test from 'node:test';
import assert from 'node:assert/strict';
import type { EpiData } from '../types/sst.ts';
import {
  computeEpiStats,
  filterEpiBySetorCargo,
  formatEpiCopyList,
  getCargosForSetor,
  mapEpiFormToSheetPayload,
  normalizeEpiRows,
  searchEpiCatalog,
} from './epiHelpers.ts';

const SAMPLE_EPI: EpiData = {
  headers: ['Setor', 'Função', 'Nº EPI', 'EPI', 'CA', 'Fabricante'],
  dados: [
    {
      Setor: 'AÇOUGUE',
      Função: 'Açougueiro',
      'Nº EPI': '9',
      EPI: 'Japona térmica',
      CA: '10975 / 37721',
      Fabricante: 'MAICOL / PAMCOLD',
    },
    {
      Setor: 'AÇOUGUE',
      Função: 'Açougueiro',
      'Nº EPI': '2',
      EPI: 'Bota branca de segurança de PVC',
      CA: '43017 / 44003',
      Fabricante: 'BSB / KADESH',
    },
    {
      Setor: 'MANUTENÇÃO',
      Função: 'Técnico de manutenção',
      'Nº EPI': '29',
      EPI: 'Balaclava antichama risco 2',
      CA: '51292',
      Fabricante: 'PROTENGE',
    },
  ],
};

test('normalizeEpiRows and computeEpiStats derive unique setores, cargos, and EPIs', () => {
  const items = normalizeEpiRows(SAMPLE_EPI);
  assert.equal(items.length, 3);
  assert.equal(items[0].setor, 'AÇOUGUE');
  assert.equal(items[0].numeroEpi, '9');

  const stats = computeEpiStats(items);
  assert.equal(stats.totalRegistros, 3);
  assert.deepEqual(stats.setores, ['AÇOUGUE', 'MANUTENÇÃO']);
  assert.deepEqual(stats.cargos, ['Açougueiro', 'Técnico de manutenção']);
  assert.equal(stats.uniqueEpis.length, 3);
});

test('getCargosForSetor and filterEpiBySetorCargo filter and sort by numeric Nº EPI', () => {
  const items = normalizeEpiRows(SAMPLE_EPI);
  assert.deepEqual(getCargosForSetor(items, 'AÇOUGUE'), ['Açougueiro']);

  // Empty selection returns empty list
  assert.equal(filterEpiBySetorCargo(items, '', '').length, 0);

  // Selected sector + cargo returns sorted by Nº EPI (2 before 9)
  const results = filterEpiBySetorCargo(items, 'AÇOUGUE', 'Açougueiro');
  assert.equal(results.length, 2);
  assert.equal(results[0].numeroEpi, '2');
  assert.equal(results[1].numeroEpi, '9');
});

test('searchEpiCatalog, formatEpiCopyList, and mapEpiFormToSheetPayload work accurately', () => {
  const items = normalizeEpiRows(SAMPLE_EPI);
  const byCa = searchEpiCatalog(items, '51292');
  assert.equal(byCa.length, 1);
  assert.equal(byCa[0].epi, 'Balaclava antichama risco 2');

  const text = formatEpiCopyList('AÇOUGUE · Açougueiro', filterEpiBySetorCargo(items, 'AÇOUGUE', 'Açougueiro'));
  assert.ok(text.includes('[Nº 2] Bota branca de segurança de PVC'));
  assert.ok(text.includes('CA: 43017 / 44003'));

  const mapped = mapEpiFormToSheetPayload(['Seção', 'Cargo', 'Nº EPI', 'EPI', 'C.A.', 'Fabricante'], {
    setor: 'ESTOQUE',
    cargo: 'Conferente',
    numeroEpi: '1',
    epi: 'Botina composite',
    ca: '38753',
    fabricante: 'MARLUVAS',
  });
  assert.equal(mapped['Seção'], 'ESTOQUE');
  assert.equal(mapped['Cargo'], 'Conferente');
  assert.equal(mapped['C.A.'], '38753');
});

test('normalizeEpiRows parses 3-column merged SEÇÃO/FUNÇÃO/EPI´S rows and multi-line cargos', () => {
  const mergedData: EpiData = {
    headers: ['Coluna_1', 'Coluna_2', 'Coluna_3'],
    dados: [
      { Coluna_1: "LISTAGEM DE EPI'S X FUNÇÃO", Coluna_2: '', Coluna_3: '' },
      { Coluna_1: 'SEÇÃO', Coluna_2: 'FUNÇÃO', Coluna_3: 'EPI´S' },
      { Coluna_1: 'LANCHONETE/PADARIA', Coluna_2: 'Auxiliar de Padaria', Coluna_3: '13 - Luva térmica' },
      { Coluna_1: '', Coluna_2: '', Coluna_3: '4 - Bota branca de PVC' },
      { Coluna_1: '', Coluna_2: 'Atendente de padaria\nAssistente de operações', Coluna_3: '1 - Botina composite' },
    ],
  };

  const items = normalizeEpiRows(mergedData);
  assert.equal(items.length, 4);
  assert.equal(items[0].setor, 'LANCHONETE/PADARIA');
  assert.equal(items[0].numeroEpi, '13');
  assert.equal(items[0].epi, 'Luva térmica');
  assert.equal(items[1].cargo, 'Auxiliar de Padaria');
  assert.equal(items[2].cargo, 'Atendente de padaria');
  assert.equal(items[3].cargo, 'Assistente de operações');
});
