import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseKanbanSst,
  parseMatrizColaboradores,
  parseMatrizObrigatoria,
} from './treinamentoMatrixHelpers.ts';

test('parseMatrizObrigatoria handles both row-based and cross-tab matrix sheets', () => {
  const crossTab = parseMatrizObrigatoria({
    sheetName: 'matriz_Obrigatoria',
    headers: ['Setor', 'Cargo', 'NR-01 Integração', 'NR-11 Empilhadeira', 'NR-35 Altura'],
    rows: [
      {
        Setor: 'Logística',
        Cargo: 'Operador de Empilhadeira',
        'NR-01 Integração': 'X',
        'NR-11 Empilhadeira': 'Obrigatório',
        'NR-35 Altura': 'Não',
      },
      {
        Setor: 'Manutenção',
        Cargo: 'Técnico de Manutenção',
        'NR-01 Integração': 'Sim',
        'NR-11 Empilhadeira': '',
        'NR-35 Altura': '24 meses',
      },
    ],
  });

  assert.equal(crossTab.length, 2);
  const op = crossTab.find((g) => g.cargo === 'Operador de Empilhadeira');
  assert.ok(op);
  assert.equal(op.treinamentos.length, 2);
  assert.equal(op.treinamentos[0].norma, 'NR-01');

  const rowBased = parseMatrizObrigatoria({
    sheetName: 'matriz_Obrigatoria',
    headers: ['Cargo', 'Setor', 'Treinamento', 'Norma', 'Validade'],
    rows: [
      { Cargo: 'Açougueiro', Setor: 'Açougue', Treinamento: 'Integração SST', Norma: 'NR-01', Validade: '12 meses' },
      { Cargo: 'Açougueiro', Setor: 'Açougue', Treinamento: 'Segurança em Máquinas', Norma: 'NR-12', Validade: '24 meses' },
    ],
  });
  assert.equal(rowBased.length, 1);
  assert.equal(rowBased[0].treinamentos.length, 2);
});

test('parseMatrizColaboradores detects missing, expiring, and completed trainings per employee', () => {
  const gaps = parseMatrizColaboradores({
    sheetName: 'matriz_colaboradores',
    headers: ['Filial', 'Chapa', 'Colaborador', 'Cargo', 'NR-01', 'NR-12', 'NR-35'],
    rows: [
      {
        Filial: 'Filial Bangu',
        Chapa: '101',
        Colaborador: 'João Silva',
        Cargo: 'Açougueiro',
        'NR-01': 'Em Dia',
        'NR-12': 'Falta',
        'NR-35': 'N/A',
      },
      {
        Filial: 'Filial Resende',
        Chapa: '102',
        Colaborador: 'Maria Souza',
        Cargo: 'Técnica',
        'NR-01': 'OK',
        'NR-12': 'OK',
        'NR-35': 'A Vencer',
      },
    ],
  });

  assert.equal(gaps.length, 2);
  assert.equal(gaps[0].colaborador, 'João Silva');
  assert.deepEqual(gaps[0].faltantes, ['NR-12']);
  assert.equal(gaps[0].compliancePct, 50);
  assert.equal(gaps[0].statusResumo, 'Pendente');

  assert.equal(gaps[1].colaborador, 'Maria Souza');
  assert.deepEqual(gaps[1].aVencer, ['NR-35']);
  assert.equal(gaps[1].statusResumo, 'A Vencer');
});

test('parseKanbanSst supports tabular status Kanban and column-lane Kanban', () => {
  const tabular = parseKanbanSst({
    sheetName: 'Kanban de Treinamentos de SST',
    headers: ['Colaborador', 'Filial', 'Cargo', 'Treinamento', 'Status'],
    rows: [
      { Colaborador: 'Carlos Lima', Filial: 'Filial Realengo', Cargo: 'Operador', Treinamento: 'NR-11', Status: 'Falta Treinar' },
      { Colaborador: 'Ana Alves', Filial: 'Filial Bangu', Cargo: 'Auxiliar', Treinamento: 'NR-01', Status: 'Agendado' },
      { Colaborador: 'Pedro Dias', Filial: 'Filial Bangu', Cargo: 'Fiscal', Treinamento: 'NR-06', Status: 'Concluído' },
    ],
  });
  assert.equal(tabular.length, 3);
  assert.equal(tabular[0].title, 'Falta Treinar');
  assert.equal(tabular[0].tone, 'danger');
  assert.equal(tabular[0].cards[0].colaborador, 'Carlos Lima');

  const columnLanes = parseKanbanSst({
    sheetName: 'Kanban de Treinamentos de SST',
    headers: ['Falta Treinar', 'Em Andamento', 'Treinados'],
    rows: [
      { 'Falta Treinar': 'Lucas Mendes\nNR-12', 'Em Andamento': 'Fernanda Costa\nNR-35', Treinados: 'Paulo\nNR-01' },
    ],
  });
  assert.equal(columnLanes.length, 3);
  assert.equal(columnLanes[0].cards[0].titulo, 'Lucas Mendes');
  assert.equal(columnLanes[0].cards[0].subtitulo, 'NR-12');
});

test('buildKanbanSstBoard assembles Faltante from relatorio_filial and Pendente/Assinado from base', async () => {
  const { buildKanbanSstBoard } = await import('./treinamentoMatrixHelpers.ts');
  const baseRecords = [
    {
      sheetRowNumber: 2,
      filial: 'Filial Bangu',
      dataRealizacao: '10/01/2026',
      treinamento: 'NR-12 Máquinas',
      norma: 'NR-12',
      setor: 'Açougue',
      cargaHoraria: '4h',
      chapa: '101',
      colaborador: 'João Silva',
      funcao: 'Açougueiro',
      responsavel: 'SESMT',
      assinado: false,
      validadeMeses: 12 as const,
      dataVencimento: '10/01/2027',
      diasRestantes: 20,
      status: 'A Vencer' as const,
    },
    {
      sheetRowNumber: 3,
      filial: 'Filial Resende',
      dataRealizacao: '15/06/2026',
      treinamento: 'NR-01 Integração',
      norma: 'NR-01',
      setor: 'Caixa',
      cargaHoraria: '2h',
      chapa: '102',
      colaborador: 'Maria Souza',
      funcao: 'Operadora',
      responsavel: 'SESMT',
      assinado: true,
      validadeMeses: 12 as const,
      dataVencimento: '15/06/2027',
      diasRestantes: 180,
      status: 'Em Dia' as const,
    },
  ];

  const relatorioFilial = {
    sheetName: 'relatorio_filial',
    headers: ['Filial', 'Chapa', 'Colaborador', 'Cargo', 'Treinamentos Faltantes'],
    rows: [
      {
        Filial: 'Filial Realengo',
        Chapa: '305',
        Colaborador: 'Carlos Lima',
        Cargo: 'Operador',
        'Treinamentos Faltantes': 'NR-11 Empilhadeira; NR-35 Altura',
      },
    ],
  };

  const lanes = buildKanbanSstBoard(baseRecords, relatorioFilial, {
    sheetName: 'kanban_sst',
    headers: [],
    rows: [],
  });

  assert.equal(lanes.length, 3);
  assert.equal(lanes[0].key, 'faltante');
  assert.equal(lanes[0].cards.length, 2);
  assert.equal(lanes[0].cards[0].colaborador, 'Carlos Lima');
  assert.equal(lanes[0].cards[0].norma, 'NR-11');
  assert.equal(lanes[0].cards[1].norma, 'NR-35');

  assert.equal(lanes[1].key, 'pendente');
  assert.equal(lanes[1].cards.length, 1);
  assert.equal(lanes[1].cards[0].colaborador, 'João Silva');
  assert.ok(lanes[1].cards[0].baseRecord);

  assert.equal(lanes[2].key, 'assinado');
  assert.equal(lanes[2].cards.length, 1);
  assert.equal(lanes[2].cards[0].colaborador, 'Maria Souza');
});

test('handles real live spreadsheet embedded headers (row 8), chapa "-", Assinatura Pendente, and Funções Aplicáveis', async () => {
  const {
    buildKanbanSstBoard,
    formatMissingTrainingsCopyList,
    parseMatrizColaboradores: parseColabs,
    parseMatrizObrigatoria: parseObrig,
  } = await import('./treinamentoMatrixHelpers.ts');

  const realObrig = parseObrig({
    sheetName: 'matriz_Obrigatoria',
    headers: ['Setor', 'Funções Aplicáveis', 'Treinamentos Obrigatórios', 'Qtd. Obrigatórios'],
    rows: [
      {
        Setor: 'AÇOUGUE',
        'Funções Aplicáveis': 'AÇOUGUEIRO, AUXILIAR DE AÇOUGUE',
        'Treinamentos Obrigatórios':
          'Integração de Segurança (NR-01); Uso e Conservação de EPI (NR-06); NR-12 Açougue (Serra/Moedor)',
        'Qtd. Obrigatórios': '3',
      },
    ],
  });
  assert.equal(realObrig.length, 1);
  assert.equal(realObrig[0].cargo, 'AÇOUGUEIRO, AUXILIAR DE AÇOUGUE');
  assert.equal(realObrig[0].treinamentos.length, 3);
  assert.equal(realObrig[0].treinamentos[2].norma, 'NR-12');

  const realColabs = parseColabs({
    sheetName: 'matriz_colaboradores',
    headers: ['Coluna_1', 'Coluna_2', 'Coluna_3', 'Coluna_4', 'Coluna_5', 'Coluna_6', 'Coluna_7', 'Coluna_8', 'Coluna_9', 'Coluna_10', 'Coluna_11'],
    rows: [
      { Coluna_2: 'MATRIZ CONSOLIDADA DE TREINAMENTOS SST POR COLABORADOR' },
      { Coluna_2: 'TOTAL DE COLABORADORES', Coluna_8: 'TREINAMENTOS FALTANTES' },
      {
        Coluna_2: 'Filial',
        Coluna_3: 'Chapa',
        Coluna_4: 'Colaborador',
        Coluna_5: 'Setor',
        Coluna_6: 'Função',
        Coluna_7: '% Conformidade',
        Coluna_8: 'Faltantes',
        Coluna_9: 'Integração de Segurança (NR-01)',
        Coluna_10: 'Uso e Conservação de EPI (NR-06)',
        Coluna_11: 'NR-12 Padaria (Forno)',
      },
      {
        Coluna_2: 'Filial Angra 1',
        Coluna_3: '22206',
        Coluna_4: 'ARISTOTELES FLORINDO DE FREITAS',
        Coluna_5: 'Mercearia',
        Coluna_6: 'OPERADOR DE LOJA',
        Coluna_7: '33,3%',
        Coluna_8: '1',
        Coluna_9: 'Assinatura Pendente',
        Coluna_10: 'Em Dia',
        Coluna_11: 'Faltante',
      },
      {
        Coluna_2: 'Filial Taquara',
        Coluna_3: '-',
        Coluna_4: 'KAUA GALVAO DE ALMEIDA',
        Coluna_5: 'Mercearia',
        Coluna_6: 'OPERADOR DE LOJA',
        Coluna_7: '50,0%',
        Coluna_8: '1',
        Coluna_9: 'Em Dia',
        Coluna_10: 'Faltante',
        Coluna_11: 'N/A',
      },
      {
        Coluna_2: 'Filial Taquara',
        Coluna_3: '-',
        Coluna_4: 'RHUAN PABLO GOMES DA SILVA',
        Coluna_5: 'Mercearia',
        Coluna_6: 'OPERADOR DE LOJA',
        Coluna_7: '50,0%',
        Coluna_8: '1',
        Coluna_9: 'Em Dia',
        Coluna_10: 'Faltante',
        Coluna_11: 'N/A',
      },
    ],
  });

  // Both '-' chapa employees stay distinct; numeric '1' in Faltantes is NOT pushed as a training name
  assert.equal(realColabs.length, 3);
  const arist = realColabs.find((c) => c.colaborador === 'ARISTOTELES FLORINDO DE FREITAS');
  assert.ok(arist);
  assert.deepEqual(arist.faltantes, ['NR-12 Padaria (Forno)']);
  assert.deepEqual(arist.aVencer, ['Integração de Segurança (NR-01)']);
  assert.deepEqual(arist.concluidos, ['Uso e Conservação de EPI (NR-06)']);

  const copyText = formatMissingTrainingsCopyList(realColabs);
  assert.ok(copyText.includes('ARISTOTELES FLORINDO DE FREITAS'));
  assert.ok(copyText.includes('NR-12 Padaria (Forno)'));

  const realRelatorio: import('../types/sst').SheetTableBlock = {
    sheetName: 'relatorio_filial',
    headers: ['Coluna_1', 'Coluna_2', 'Coluna_3', 'Coluna_4', 'Coluna_5', 'Coluna_6', 'Coluna_7', 'Coluna_8'],
    rows: [
      { Coluna_2: 'RELATÓRIO DE TREINAMENTOS CRÍTICOS POR FILIAL' },
      {
        Coluna_2: 'Filial',
        Coluna_3: 'Chapa',
        Coluna_4: 'Colaborador',
        Coluna_5: 'Setor',
        Coluna_6: 'Função',
        Coluna_7: 'Treinamento / Norma',
        Coluna_8: 'Situação',
      },
      {
        Coluna_2: 'Filial Bangu',
        Coluna_3: '22573',
        Coluna_4: 'ALESSANDRA DOS SANTOS MEDEIROS',
        Coluna_5: 'Novos Colaboradores',
        Coluna_6: 'OPERADOR DE CAIXA',
        Coluna_7: 'Uso e Conservação de EPI (NR-06)',
        Coluna_8: 'Faltante',
      },
    ],
  };

  const kanban = buildKanbanSstBoard([], realRelatorio, { sheetName: 'kanban_sst', headers: [], rows: [] });
  assert.equal(kanban[0].cards.length, 1);
  assert.equal(kanban[0].cards[0].colaborador, 'ALESSANDRA DOS SANTOS MEDEIROS');
  assert.equal(kanban[0].cards[0].treinamento, 'Uso e Conservação de EPI (NR-06)');
  assert.equal(kanban[0].cards[0].norma, 'NR-06');
});


