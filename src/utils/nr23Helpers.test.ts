import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExtintorRecord, HidranteRecord } from '../types/sst';
import {
  addYearsBrDate,
  computeExtintoresStats,
  computeHidrantesStats,
  deriveExtintorStatusValidade,
  deriveHidranteStatusValidade,
  extractExtintoresFiliais,
  extractHidrantesChavesStorz,
  extractHidrantesEsguichos,
  extractHidrantesFiliais,
  filterExtintores,
  filterHidrantes,
  isChaveStorzMissing,
  isExtintorAvaria,
  isHidranteAvaria,
  normalizeExtintorValidadeStatus,
} from './nr23Helpers';

const SAMPLE_EXTINTORES: ExtintorRecord[] = [
  {
    rowNumber: 2,
    idExtintor: 'EXT-001',
    filial: 'Campo Grande',
    localizacao: 'Corredor Central - Frente de Caixa',
    tipo: 'PQS ABC',
    capacidade: '6 kg',
    ultimaRecarga: '15/06/2026',
    validadeRecarga: '15/06/2027',
    validadeTesteHidrostatico: '15/06/2031',
    statusInspecao: 'OK',
    statusValidade: 'Válido',
    observacoes: 'Lacre intacto, manômetro na faixa verde',
  },
  {
    rowNumber: 3,
    idExtintor: 'EXT-002',
    filial: 'Realengo',
    localizacao: 'Depósito / Docas de Recebimento',
    tipo: 'CO2',
    capacidade: '6 kg',
    ultimaRecarga: '15/01/2026',
    validadeRecarga: '15/01/2027',
    validadeTesteHidrostatico: '15/01/2031',
    statusInspecao: 'OK',
    statusValidade: 'A Vencer (30d)',
    observacoes: 'Programar recarga preventiva em janeiro',
  },
  {
    rowNumber: 4,
    idExtintor: 'EXT-003',
    filial: 'Bangu',
    localizacao: 'Câmara Fria / Açougue',
    tipo: 'Água',
    capacidade: '10 L',
    ultimaRecarga: '10/11/2025',
    validadeRecarga: '10/11/2026',
    validadeTesteHidrostatico: '10/11/2030',
    statusInspecao: 'Despressurizado',
    statusValidade: 'Vencido',
    observacoes: 'Substituir imediatamente e enviar para recarga',
  },
];

test('normalizeExtintorValidadeStatus and isExtintorAvaria classify statuses accurately', () => {
  assert.equal(normalizeExtintorValidadeStatus('Válido'), 'Válido');
  assert.equal(normalizeExtintorValidadeStatus('A Vencer (30d)'), 'A Vencer (30d)');
  assert.equal(normalizeExtintorValidadeStatus('Vencido'), 'Vencido');

  assert.equal(isExtintorAvaria('OK'), false);
  assert.equal(isExtintorAvaria('Despressurizado'), true);
  assert.equal(isExtintorAvaria('Sem Lacre'), true);
  assert.equal(isExtintorAvaria('Vencido'), true);
});

test('computeExtintoresStats and extractExtintoresFiliais summarize live records', () => {
  const stats = computeExtintoresStats(SAMPLE_EXTINTORES);
  assert.equal(stats.total, 3);
  assert.equal(stats.validos, 1);
  assert.equal(stats.aVencer, 1);
  assert.equal(stats.vencidos, 1);
  assert.equal(stats.comAvaria, 1);
  assert.equal(stats.filiaisCount, 3);

  assert.deepEqual(extractExtintoresFiliais(SAMPLE_EXTINTORES), [
    'Bangu',
    'Campo Grande',
    'Realengo',
  ]);
});

test('filterExtintores filters by search, filial, tipo, statusValidade, and statusInspecao', () => {
  assert.equal(
    filterExtintores(SAMPLE_EXTINTORES, {
      search: 'camara fria',
      filial: 'Todas',
      tipo: 'Todos',
      statusValidade: 'Todos',
      statusInspecao: 'Todos',
    }).length,
    1
  );

  assert.equal(
    filterExtintores(SAMPLE_EXTINTORES, {
      search: 'EXT-002',
      filial: 'Realengo',
      tipo: 'CO2',
      statusValidade: 'A Vencer (30d)',
      statusInspecao: 'OK',
    }).length,
    1
  );

  assert.equal(
    filterExtintores(SAMPLE_EXTINTORES, {
      search: '',
      filial: 'Todas',
      tipo: 'Todos',
      statusValidade: 'Todos',
      statusInspecao: 'Com Avaria',
    }).length,
    1
  );
});

test('addYearsBrDate and deriveExtintorStatusValidade compute recharge and hydro test dates', () => {
  assert.equal(addYearsBrDate('15/06/2026', 1), '15/06/2027');
  assert.equal(addYearsBrDate('15/06/2026', 5), '15/06/2031');

  const ref = new Date(2026, 11, 27); // 27/12/2026
  assert.equal(deriveExtintorStatusValidade('10/11/2026', ref), 'Vencido');
  assert.equal(deriveExtintorStatusValidade('15/01/2027', ref), 'A Vencer (30d)');
  assert.equal(deriveExtintorStatusValidade('15/06/2027', ref), 'Válido');
});

const SAMPLE_HIDRANTES: HidranteRecord[] = [
  {
    rowNumber: 2,
    idHidrante: 'HID-001',
    filial: 'Campo Grande',
    localizacao: 'Corredor Central - Frente de Caixa',
    tipoMangueira: 'Tipo 2 (Comercial)',
    comprimento: '15 m',
    diametro: '1.1/2"',
    tipoEsguicho: 'Regulável',
    chaveStorz: 'Presente (OK)',
    ultimoTesteHidrostatico: '15/06/2026',
    validadeTeste: '15/06/2027',
    statusInspecao: 'OK',
    statusValidade: 'Válido',
    observacoes: 'Abrigo lacrado, mangueira e esguicho em perfeito estado',
  },
  {
    rowNumber: 3,
    idHidrante: 'HID-002',
    filial: 'Realengo',
    localizacao: 'Depósito / Docas de Recebimento',
    tipoMangueira: 'Tipo 2 (Comercial)',
    comprimento: '30 m',
    diametro: '2.1/2"',
    tipoEsguicho: 'Jato Sólido',
    chaveStorz: 'Presente (OK)',
    ultimoTesteHidrostatico: '15/01/2026',
    validadeTeste: '15/01/2027',
    statusInspecao: 'OK',
    statusValidade: 'A Vencer (30d)',
    observacoes: 'Programar teste hidrostático preventivo em janeiro',
  },
  {
    rowNumber: 4,
    idHidrante: 'HID-003',
    filial: 'Bangu',
    localizacao: 'Câmara Fria / Açougue',
    tipoMangueira: 'Tipo 1',
    comprimento: '15 m',
    diametro: '1.1/2"',
    tipoEsguicho: 'Não Possui',
    chaveStorz: 'Faltando',
    ultimoTesteHidrostatico: '10/11/2025',
    validadeTeste: '10/11/2026',
    statusInspecao: 'Sem Esguicho',
    statusValidade: 'Vencido',
    observacoes: 'Substituir mangueira vencida e repor esguicho e chave Storz',
  },
];

test('computeHidrantesStats and extractors summarize live hydrant records', () => {
  const stats = computeHidrantesStats(SAMPLE_HIDRANTES);
  assert.equal(stats.total, 3);
  assert.equal(stats.validos, 1);
  assert.equal(stats.aVencer, 1);
  assert.equal(stats.vencidos, 1);
  assert.equal(stats.comAvaria, 1);
  assert.equal(stats.filiaisCount, 3);

  assert.deepEqual(extractHidrantesFiliais(SAMPLE_HIDRANTES), [
    'Bangu',
    'Campo Grande',
    'Realengo',
  ]);

  const esguichos = extractHidrantesEsguichos(SAMPLE_HIDRANTES);
  assert.ok(esguichos.includes('Regulável'));
  assert.ok(esguichos.includes('Agulheta (Jato Sólido)'));
  assert.ok(esguichos.includes('Sem Esguicho'));

  const chaves = extractHidrantesChavesStorz(SAMPLE_HIDRANTES);
  assert.ok(chaves.includes('Sim (1.1/2" e 2.1/2")'));
  assert.ok(chaves.includes('Sim (2 unidades)'));
  assert.ok(chaves.includes('Não / Faltando'));
  assert.ok(chaves.includes('Presente (OK)'));

  assert.equal(isHidranteAvaria('OK'), false);
  assert.equal(isHidranteAvaria('Sem Esguicho'), true);
  assert.equal(isChaveStorzMissing('Presente (OK)'), false);
  assert.equal(isChaveStorzMissing('Faltando'), true);
  assert.equal(isChaveStorzMissing('Não / Faltando'), true);
});

test('filterHidrantes supports semantic nozzle/Storz matching and all filter combinations', () => {
  const jatoSolido = filterHidrantes(SAMPLE_HIDRANTES, {
    search: '',
    filial: 'Todas',
    tipoEsguicho: 'Agulheta (Jato Sólido)',
    chaveStorz: 'Todos',
    statusValidade: 'Todos',
    statusInspecao: 'Todos',
  });
  assert.equal(jatoSolido.length, 1);
  assert.equal(jatoSolido[0].idHidrante, 'HID-002');

  const semEsguicho = filterHidrantes(SAMPLE_HIDRANTES, {
    search: '',
    filial: 'Todas',
    tipoEsguicho: 'Sem Esguicho',
    chaveStorz: 'Não / Faltando',
    statusValidade: 'Vencido',
    statusInspecao: 'Com Avaria',
  });
  assert.equal(semEsguicho.length, 1);
  assert.equal(semEsguicho[0].idHidrante, 'HID-003');

  const bySearch = filterHidrantes(SAMPLE_HIDRANTES, {
    search: 'abrigo lacrado',
    filial: 'Campo Grande',
    tipoEsguicho: 'Regulável',
    chaveStorz: 'Presente (OK)',
    statusValidade: 'Válido',
    statusInspecao: 'OK',
  });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].idHidrante, 'HID-001');

  const ref = new Date(2026, 11, 27);
  assert.equal(deriveHidranteStatusValidade('10/11/2026', ref), 'Vencido');
  assert.equal(deriveHidranteStatusValidade('15/01/2027', ref), 'A Vencer (30d)');
  assert.equal(deriveHidranteStatusValidade('15/06/2027', ref), 'Válido');
});

