import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCipaMeetingsKanban,
  buildCipaProcessKanban,
  computeCipaKpis,
  extractCipaUnidades,
  parseCipaCronograma,
  parseCipaMeetings,
} from './cipaHelpers';
import type { CipaData } from '../types/sst';

const SAMPLE_CRONOGRAMA: Record<string, string | number>[] = [
  {
    _row: 2,
    'Unidade / Filial': 'Inhaúma',
    'Término do Mandato Atual': '22/01/2027',
    '1. Convocação & Sindicato (mín. 60d antes - 5.5.1)': '23/11/2026',
    '2. Comissão Eleitoral & Edital (até 55d antes - 5.5.2/5.5.3a)': '28/11/2026',
    '3. Início das Inscrições (mín. 15d corridos - 5.5.3b)': '29/11/2026',
    '4. Encerramento Inscrições & Lista Inscritos (5.5.3e)': '14/12/2026',
    '5. Realização da Eleição & Apuração (mín. 30d - 5.5.3f)': '23/12/2026',
    '6. Prazo Limite Treinamento (Antes da Posse - 5.7.1)': '21/01/2027',
    '7. Posse & Atas (1º dia útil pós-mandato - 5.4.7)': '25/01/2027',
    '8. Envio Docs Sindicato (até 10d se solicitado - 5.4.9)': '04/02/2027',
    'Dias p/ Convocação (Meta 60d)': '-28',
    'Alerta de Prazo Legal (Automático)': 'No Prazo (2d)',
    'Próximo Marco / Prazo (Data Limite)': '23/12/2026',
    'Etapa Atual do Processo (Selecione na Lista)': '3. Inscrições',
    'Checklist / Ação Imediata Recomendada (NR-05)':
      'Acompanhar inscrições até 14/12/2026 e preparar votação para 23/12/2026.',
  },
  {
    _row: 3,
    'Unidade / Filial': 'Bangu',
    'Término do Mandato Atual': '26/02/2027',
    '1. Convocação & Sindicato (mín. 60d antes - 5.5.1)': '28/12/2026',
    'Dias p/ Convocação (Meta 60d)': '7',
    'Alerta de Prazo Legal (Automático)': 'Preparar Edital (7d)',
    'Próximo Marco / Prazo (Data Limite)': '28/12/2026',
    'Etapa Atual do Processo (Selecione na Lista)': '1. Não Iniciado',
    'Checklist / Ação Imediata Recomendada (NR-05)':
      'URGENTE: Emitir convocação (mín. 60d antes), comunicar sindicato e constituir Comissão Eleitoral.',
  },
  {
    _row: 4,
    'Unidade / Filial': 'Realengo',
    'Término do Mandato Atual': '27/03/2027',
    '1. Convocação & Sindicato (mín. 60d antes - 5.5.1)': '26/01/2027',
    'Dias p/ Convocação (Meta 60d)': '36',
    'Alerta de Prazo Legal (Automático)': 'No Prazo (36d)',
    'Próximo Marco / Prazo (Data Limite)': '26/01/2027',
    'Etapa Atual do Processo (Selecione na Lista)': '1. Não Iniciado',
    'Checklist / Ação Imediata Recomendada (NR-05)':
      'Acompanhar calendário; iniciar convocação e aviso ao sindicato até 26/01/2027.',
  },
  {
    _row: 5,
    'Unidade / Filial': 'Resende',
    'Término do Mandato Atual': '30/08/2027',
    'Dias p/ Convocação (Meta 60d)': '192',
    'Alerta de Prazo Legal (Automático)': 'Concluído',
    'Próximo Marco / Prazo (Data Limite)': '30/08/2027',
    'Etapa Atual do Processo (Selecione na Lista)': '7. Posse / Concluído',
    'Checklist / Ação Imediata Recomendada (NR-05)': 'Mandato empossado.',
  },
];

const SAMPLE_ALERTAS: Record<string, string | number>[] = [
  {
    _row: 2,
    Unidade: 'Bangu',
    'Reunião': '1ª',
    'Data da Reunião': '10/01/2026',
    'Horário': '14:00',
    'Dias Restantes': '-300',
    'Status / Alerta': 'Concluída',
    'Realizada?': 'TRUE',
  },
  {
    _row: 3,
    Unidade: 'Bangu',
    'Reunião': '10ª',
    'Data da Reunião': '28/12/2026',
    'Horário': '14:00',
    'Dias Restantes': '7',
    'Status / Alerta': '7 dias antes',
    'Realizada?': 'FALSE',
  },
  {
    _row: 4,
    Unidade: 'Inhaúma',
    'Reunião': '11ª',
    'Data da Reunião': '29/12/2026',
    'Horário': '14:00',
    'Dias Restantes': '8',
    'Status / Alerta': 'No prazo',
    'Realizada?': 'FALSE',
  },
  {
    _row: 5,
    Unidade: 'Realengo',
    'Reunião': '12ª',
    'Data da Reunião': '25/02/2027',
    'Horário': '14:00',
    'Dias Restantes': '66',
    'Status / Alerta': 'No prazo',
    'Realizada?': 'FALSE',
  },
  {
    _row: 6,
    Unidade: 'Taquara',
    'Reunião': '9ª',
    'Data da Reunião': '10/12/2026',
    'Horário': '14:00',
    'Dias Restantes': '-11',
    'Status / Alerta': 'Atrasada',
    'Realizada?': 'FALSE',
  },
];

test('extractCipaUnidades collects unique sorted branches across cronograma, alertas, and calendario', () => {
  const data: CipaData = {
    cronograma: SAMPLE_CRONOGRAMA,
    alertas: SAMPLE_ALERTAS,
    calendario: [
      {
        _row: 2,
        'Reunião': '1ª',
        'Angra 1': '15/01/2026',
        Bangu: '10/01/2026',
      },
    ],
  };

  const unidades = extractCipaUnidades(data);
  assert.deepEqual(unidades, ['Angra 1', 'Bangu', 'Inhaúma', 'Realengo', 'Resende', 'Taquara']);
});

test('parseCipaCronograma classifies urgency, parses all 8 milestones, and cross-references meetings', () => {
  const meetings = parseCipaMeetings(SAMPLE_ALERTAS);
  const cards = parseCipaCronograma(SAMPLE_CRONOGRAMA, meetings);

  assert.equal(cards.length, 4);

  const inhauma = cards.find((c) => c.unidade === 'Inhaúma');
  assert.ok(inhauma);
  assert.equal(inhauma.etapaStep, 3);
  assert.equal(inhauma.isUrgent, false);
  assert.equal(inhauma.urgencyTone, 'warn');
  assert.equal(inhauma.milestones.length, 8);
  assert.equal(inhauma.milestones[0].date, '23/11/2026');
  assert.equal(inhauma.milestones[7].date, '04/02/2027');

  const bangu = cards.find((c) => c.unidade === 'Bangu');
  assert.ok(bangu);
  assert.equal(bangu.isUrgent, true);
  assert.equal(bangu.urgencyTone, 'danger');
  assert.equal(bangu.meetingsDone, 1);
  assert.equal(bangu.meetingsTotal, 2);
  assert.equal(bangu.nextMeeting?.reuniao, '10ª');
});

test('buildCipaProcessKanban groups cards properly in status and etapa modes', () => {
  const meetings = parseCipaMeetings(SAMPLE_ALERTAS);
  const cards = parseCipaCronograma(SAMPLE_CRONOGRAMA, meetings);

  const statusLanes = buildCipaProcessKanban(cards, 'status');
  assert.equal(statusLanes.length, 4);
  assert.deepEqual(
    statusLanes.find((l) => l.id === 'urgente')?.cards.map((c) => c.unidade),
    ['Bangu']
  );
  assert.deepEqual(
    statusLanes.find((l) => l.id === 'aguardando')?.cards.map((c) => c.unidade),
    ['Realengo']
  );
  assert.deepEqual(
    statusLanes.find((l) => l.id === 'em_processo')?.cards.map((c) => c.unidade),
    ['Inhaúma']
  );
  assert.deepEqual(
    statusLanes.find((l) => l.id === 'concluido')?.cards.map((c) => c.unidade),
    ['Resende']
  );

  const etapaLanes = buildCipaProcessKanban(cards, 'etapa');
  assert.equal(etapaLanes.length, 5);
  assert.deepEqual(
    etapaLanes.find((l) => l.id === 'etapa-1')?.cards.map((c) => c.unidade),
    ['Bangu', 'Realengo']
  );
  assert.deepEqual(
    etapaLanes.find((l) => l.id === 'etapa-3')?.cards.map((c) => c.unidade),
    ['Inhaúma']
  );
  assert.deepEqual(
    etapaLanes.find((l) => l.id === 'etapa-7-8')?.cards.map((c) => c.unidade),
    ['Resende']
  );
});

test('buildCipaMeetingsKanban separates atrasadas, proximas, programadas, and concluidas', () => {
  const meetings = parseCipaMeetings(SAMPLE_ALERTAS);
  const lanes = buildCipaMeetingsKanban(meetings);

  assert.equal(lanes.length, 4);
  assert.deepEqual(
    lanes.find((l) => l.id === 'atrasadas')?.cards.map((m) => m.unidade),
    ['Taquara']
  );
  assert.deepEqual(
    lanes.find((l) => l.id === 'proximas')?.cards.map((m) => m.unidade),
    ['Bangu', 'Inhaúma']
  );
  assert.deepEqual(
    lanes.find((l) => l.id === 'programadas')?.cards.map((m) => m.unidade),
    ['Realengo']
  );
  assert.deepEqual(
    lanes.find((l) => l.id === 'concluidas')?.cards.map((m) => m.unidade),
    ['Bangu']
  );

  const kpis = computeCipaKpis(parseCipaCronograma(SAMPLE_CRONOGRAMA, meetings), meetings);
  assert.equal(kpis.unidadesTotal, 4);
  assert.equal(kpis.alertasUrgentes, 1);
  assert.equal(kpis.reunioesAtrasadas, 1);
  assert.equal(kpis.reunioesProximas, 2);
  assert.equal(kpis.reunioesConcluidas, 1);
  assert.equal(kpis.reunioesTotal, 5);
});
