import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_APPS_SCRIPT_URL,
  isValidAppsScriptUrl,
  normalizeAppsScriptDataset,
} from './appsScriptParser.ts';
import { resolveClientAppsScriptUrl } from './appsScriptConfig.ts';

test('isValidAppsScriptUrl validates Google Apps Script Web App URLs only', () => {
  assert.equal(isValidAppsScriptUrl(DEFAULT_APPS_SCRIPT_URL), true);
  assert.equal(isValidAppsScriptUrl('https://evil.example.com/macros/s/abc/exec'), false);
  assert.equal(isValidAppsScriptUrl('http://script.google.com/macros/s/abc/exec'), false);
  assert.equal(isValidAppsScriptUrl('javascript:alert(1)'), false);
});

test('resolveClientAppsScriptUrl uses valid VITE_APPS_SCRIPT_URL or falls back to default', () => {
  const custom = 'https://script.google.com/macros/s/AKfycbCustom123/exec';
  assert.equal(resolveClientAppsScriptUrl(custom), custom);
  assert.equal(resolveClientAppsScriptUrl(''), DEFAULT_APPS_SCRIPT_URL);
  assert.equal(resolveClientAppsScriptUrl('https://evil.example.com/exec'), DEFAULT_APPS_SCRIPT_URL);
});

test('normalizeAppsScriptDataset normalizes full Código.gs doGet payload', () => {
  const payload = {
    ok: true,
    data: {
      manutencao: [
        {
          rowNumber: 2,
          id: 'MAN-0001',
          data: '2026-01-10',
          filial: 'Matriz',
          solicitante: 'Carlos',
          problema: 'Guarda-corpo frouxo',
          prioridade: 'Alta',
          status: 'Pendente',
          dataResolucao: '',
          tempoDias: 5,
          observacoes: 'Urgente',
          foto: '',
        },
      ],
      treinamentos: [
        {
          rowNumber: 3,
          filial: 'Matriz',
          dataRealizacao: '15/01/2026',
          treinamento: 'NR-35 Trabalho em Altura',
          norma: 'NR-35',
          setor: 'Operações',
          cargaHoraria: '8h',
          chapa: '1002',
          colaborador: 'Ana Paula',
          funcao: 'Técnica',
          responsavel: 'Pablo',
          assinado: true,
          validadeMeses: 24,
          dataVencimento: '15/01/2028',
          diasRestantes: 390,
          status: 'Em Dia',
        },
      ],
      cipa: {
        cronograma: { headers: ['Etapa', 'Status'], rows: [{ _rowNumber: 2, Etapa: 'Edital', Status: 'Concluído' }] },
        calendario: { headers: ['Data', 'Pauta'], rows: [] },
        alertas: { headers: ['Alerta', 'Status'], rows: [{ _rowNumber: 2, Alerta: 'Posse', Status: 'Atenção' }] },
      },
      acidentes: {
        controle: {
          headers: ['Data', 'Filial', 'Colaborador', 'Tipo de Acidente', 'Dias Afastados'],
          rows: [
            {
              _rowNumber: 2,
              Data: '10/02/2026',
              Filial: 'Matriz',
              Colaborador: 'João',
              'Tipo de Acidente': 'Típico',
              'Dias Afastados': '3',
            },
          ],
        },
        cadastro: { headers: ['Filial'], rows: [{ Filial: 'Matriz' }] },
        dashboard: { headers: [], rows: [] },
      },
      epi: {
        headers: ['Função', 'EPI', 'CA'],
        rows: [{ _rowNumber: 2, Função: 'Eletricista', EPI: 'Luva Isolante', CA: '12345' }],
      },
    },
  };

  const ds = normalizeAppsScriptDataset(payload);
  assert.equal(ds.manutencao.length, 1);
  assert.equal(ds.manutencao[0]['ID Chamado'], 'MAN-0001');
  assert.equal(ds.manutencao[0]._row, 2);
  assert.equal(ds.treinamentos.length, 1);
  assert.equal(ds.treinamentos[0].sheetRowNumber, 3);
  assert.equal(ds.treinamentos[0].assinado, true);
  assert.equal(ds.cipa.cronograma.length, 1);
  assert.equal(ds.cipa.alertas.length, 1);
  assert.equal(ds.acidentes.registros.length, 1);
  assert.deepEqual(ds.acidentes.headers, ['Data', 'Filial', 'Colaborador', 'Tipo de Acidente', 'Dias Afastados']);
  assert.equal(ds.epi.dados.length, 1);
  assert.deepEqual(ds.epi.headers, ['Função', 'EPI', 'CA']);
});

test('normalizeAppsScriptDataset parses nested data.treinamentos with all 5 sub-blocks', () => {
  const payload = {
    ok: true,
    data: {
      manutencao: [],
      treinamentos: {
        base: [
          {
            rowNumber: 2,
            filial: 'Filial Bangu',
            dataRealizacao: '10/03/2026',
            treinamento: 'NR-12 Máquinas',
            norma: 'NR-12',
            setor: 'Açougue',
            cargaHoraria: '4h',
            chapa: '501',
            colaborador: 'Lucas Pereira',
            funcao: 'Açougueiro',
            responsavel: 'SESMT',
            assinado: false,
            validadeMeses: 12,
          },
        ],
        matriz_Obrigatoria: {
          headers: ['Cargo', 'Setor', 'NR-12'],
          rows: [{ Cargo: 'Açougueiro', Setor: 'Açougue', 'NR-12': 'Sim' }],
        },
        matriz_colaboradores: {
          headers: ['Colaborador', 'Cargo', 'NR-12'],
          rows: [{ Colaborador: 'Lucas Pereira', Cargo: 'Açougueiro', 'NR-12': 'Falta' }],
        },
        relatorio_filial: {
          headers: ['Filial', 'Colaborador', 'Faltante'],
          rows: [{ Filial: 'Filial Bangu', Colaborador: 'Maria Costa', Faltante: 'NR-35 Altura' }],
        },
        kanban_sst: {
          headers: ['Status', 'Colaborador'],
          rows: [],
        },
      },
      cipa: {},
      acidentes: {},
      epi: { headers: [], rows: [] },
    },
  };

  const ds = normalizeAppsScriptDataset(payload);
  assert.equal(ds.treinamentos.length, 1);
  assert.equal(ds.treinamentos[0].colaborador, 'Lucas Pereira');
  assert.equal(ds.treinamentos[0].assinado, false);
  assert.equal(ds.treinamentosExtras.synced, true);
  assert.equal(ds.treinamentosExtras.matrizObrigatoria.rows.length, 1);
  assert.equal(ds.treinamentosExtras.matrizColaboradores.rows.length, 1);
  assert.equal(ds.treinamentosExtras.relatorioFilial.rows.length, 1);
  assert.equal(ds.treinamentosExtras.kanbanSst.rows.length, 0);
});

test('normalizeAppsScriptDataset parses top-level estabilidade array from modulo=all', () => {
  const payload = {
    ok: true,
    data: {
      cipa: { cronograma: [], calendario: [], alertas: [] },
      estabilidade: [
        {
          rowNumber: 2,
          colaborador: 'ANDRÉ JOAO GOMES',
          filial: '',
          funcao: '',
          setor: 'PRODUÇÃO',
          posseCipa: '18/09/2019',
          fimMandato: '17/09/2020',
          fimEstabilidade: '17/09/2021',
          diasRestantes: '-1.927',
          statusEstabilidade: 'VENCIDO',
          reeleicao: 'PODE',
        },
        {
          rowNumber: 11,
          colaborador: 'OSNAR ALMEIDA DA SILVA',
          filial: 'CD Matriz',
          funcao: 'Operador',
          setor: 'PRODUÇÃO',
          posseCipa: '16/02/2019',
          fimMandato: '19/09/2019',
          fimEstabilidade: '19/09/2020',
          diasRestantes: '-2.290',
          statusEstabilidade: 'VENCIDO',
          reeleicao: 'NÃO PODE',
        },
      ],
    },
  };

  const ds = normalizeAppsScriptDataset(payload);
  assert.equal(ds.estabilidade.length, 2);
  assert.equal(ds.estabilidade[0].rowNumber, 2);
  assert.equal(ds.estabilidade[0].colaborador, 'ANDRÉ JOAO GOMES');
  assert.equal(ds.estabilidade[0].diasRestantes, '-1.927');
  assert.equal(ds.estabilidade[0].reeleicao, 'PODE');
  assert.equal(ds.estabilidade[1].reeleicao, 'NÃO PODE');
  assert.equal(ds.estabilidade[1].filial, 'CD Matriz');
});

