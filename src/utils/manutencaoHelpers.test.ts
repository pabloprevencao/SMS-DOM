import test from 'node:test';
import assert from 'node:assert/strict';
import type { ManutencaoRecord } from '../types/sst.ts';
import {
  computeMaintenanceStats,
  filterMaintenanceTickets,
  getFilterBranches,
  normalizeFilialKey,
  normalizeManutencaoStatus,
  normalizePrioridade,
} from './manutencaoHelpers.ts';

const SAMPLE: ManutencaoRecord[] = [
  {
    _row: 2,
    'ID Chamado': 'MAN-001',
    Data: '2026-10-30',
    Filial: 'Filial Bangu',
    Solicitante: 'Pablo Santos',
    Problema: 'Cadeiras de frente de loja',
    Prioridade: 'Média',
    Status: 'Pendente',
    'Data de Resolução': '',
    'Tempo (Dias)': 52,
    Observações: '',
    Foto: '',
  },
  {
    _row: 3,
    'ID Chamado': 'MAN-017',
    Data: '2026-12-04',
    Filial: 'Filial Inhaúma',
    Solicitante: 'Pablo Santos',
    Problema: 'Porta Pallet',
    Prioridade: 'Crítica',
    Status: 'Pendente',
    'Data de Resolução': '',
    'Tempo (Dias)': 17,
    Observações: 'Isolar área',
    Foto: '',
  },
  {
    _row: 4,
    'ID Chamado': 'MAN-022',
    Data: '2026-12-14',
    Filial: 'Filial Realengo',
    Solicitante: 'Pablo Santos',
    Problema: 'Empilhadeiras',
    Prioridade: 'Crítica',
    Status: 'Em Andamento',
    'Data de Resolução': '',
    'Tempo (Dias)': 7,
    Observações: 'Realizar adequação',
    Foto: '',
  },
  {
    _row: 5,
    'ID Chamado': 'MAN-024',
    Data: '2026-12-15',
    Filial: 'Filial Inhauma',
    Solicitante: 'Pablo Santos',
    Problema: 'Tampa de esgoto',
    Prioridade: 'Alta',
    Status: 'Concluído',
    'Data de Resolução': '2026-12-20',
    'Tempo (Dias)': 5,
    Observações: 'Concluído',
    Foto: '',
  },
  {
    _row: 6,
    'ID Chamado': 'MAN-025',
    Data: '2026-12-16',
    Filial: 'Filial Bangu',
    Solicitante: 'Pablo Santos',
    Problema: 'Lâmpada queimada',
    Prioridade: 'Baixa',
    Status: 'Resolvido',
    'Data de Resolução': '2026-12-17',
    'Tempo (Dias)': 1,
    Observações: 'Legado resolvido',
    Foto: '',
  },
];

test('normalizeFilialKey, normalizePrioridade, and normalizeManutencaoStatus handle accents and legacy values', () => {
  assert.equal(normalizeFilialKey('Filial Inhaúma'), 'inhauma');
  assert.equal(normalizeFilialKey('Filial Inhauma'), 'inhauma');
  assert.equal(normalizePrioridade('Critica'), 'Crítica');
  assert.equal(normalizePrioridade('Alta'), 'Alta');
  assert.equal(normalizePrioridade('Média'), 'Média');
  assert.equal(normalizeManutencaoStatus('Concluído'), 'Concluído');
  assert.equal(normalizeManutencaoStatus('concluido'), 'Concluído');
  assert.equal(normalizeManutencaoStatus('Resolvido'), 'Concluído');
  assert.equal(normalizeManutencaoStatus('Em Andamento'), 'Em Andamento');
  assert.equal(normalizeManutencaoStatus('Pendente'), 'Pendente');
  assert.equal(normalizeManutencaoStatus(''), 'Pendente');
});

test('computeMaintenanceStats computes KPI counts, merged branch totals, and newest criticals', () => {
  const stats = computeMaintenanceStats(SAMPLE);
  assert.equal(stats.total, 5);
  assert.equal(stats.criticos, 2);
  assert.equal(stats.altaPrioridade, 1);
  assert.equal(stats.pendentes, 2);
  assert.equal(stats.emAndamento, 1);
  assert.equal(stats.concluidos, 2);

  // Inhaúma + Inhauma merged into 1 branch with accented label and 2 tickets (1 critical)
  const inhauma = stats.byBranch.find((b) => b.key === 'inhauma');
  assert.ok(inhauma);
  assert.equal(inhauma.label, 'Inhaúma');
  assert.equal(inhauma.total, 2);
  assert.equal(inhauma.criticos, 1);

  // Latest criticals sorted newest ID first
  assert.deepEqual(
    stats.latestCriticos.map((t) => t['ID Chamado']),
    ['MAN-022', 'MAN-017']
  );
});

test('filterMaintenanceTickets filters by priority, status (grouping Concluído + legacy Resolvido), branch, and search', () => {
  const byCrit = filterMaintenanceTickets(SAMPLE, {
    search: '',
    prioridade: 'Crítica',
    status: 'Todos',
    filialKey: 'Todas',
  });
  assert.equal(byCrit.length, 2);
  assert.equal(byCrit[0]['ID Chamado'], 'MAN-022');

  const byConcluido = filterMaintenanceTickets(SAMPLE, {
    search: '',
    prioridade: 'Todas',
    status: 'Concluído',
    filialKey: 'Todas',
  });
  assert.equal(byConcluido.length, 2);
  assert.deepEqual(
    byConcluido.map((t) => t['ID Chamado']),
    ['MAN-025', 'MAN-024']
  );

  const byBranch = filterMaintenanceTickets(SAMPLE, {
    search: '',
    prioridade: 'Todas',
    status: 'Todos',
    filialKey: 'inhauma',
  });
  assert.equal(byBranch.length, 2);

  const bySearch = filterMaintenanceTickets(SAMPLE, {
    search: 'empilhadeira',
    prioridade: 'Todas',
    status: 'Todos',
    filialKey: 'Todas',
  });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0]['ID Chamado'], 'MAN-022');

  const branches = getFilterBranches(SAMPLE);
  assert.ok(branches.some((b) => b.key === 'inhauma' && b.label === 'Inhaúma'));
});
