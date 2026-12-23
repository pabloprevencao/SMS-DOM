import type { CipaData } from '../types/sst';

export type CipaTone = 'danger' | 'warn' | 'info' | 'success';
export type CipaProcessGroupMode = 'status' | 'etapa';

export interface CipaMilestone {
  stepNumber: number;
  code: string;
  label: string;
  date: string;
}

export interface CipaMeetingCard {
  id: string;
  rowNumber: number;
  unidade: string;
  reuniao: string;
  reuniaoNum: number;
  data: string;
  horario: string;
  diasRestantes: number | null;
  statusAlerta: string;
  realizada: boolean;
  laneId: 'atrasadas' | 'proximas' | 'programadas' | 'concluidas';
  tone: CipaTone;
}

export interface CipaProcessCard {
  id: string;
  rowNumber: number;
  unidade: string;
  terminoMandato: string;
  diasConvocacao: number | null;
  alertaPrazo: string;
  proximoMarco: string;
  etapaAtual: string;
  etapaStep: number;
  checklistAcao: string;
  urgencyTone: CipaTone;
  isUrgent: boolean;
  milestones: CipaMilestone[];
  meetingsDone: number;
  meetingsTotal: number;
  nextMeeting: CipaMeetingCard | null;
}

export interface CipaKanbanLane<T> {
  id: string;
  title: string;
  subtitle: string;
  tone: CipaTone;
  cards: T[];
}

export interface CipaKpiSummary {
  unidadesTotal: number;
  alertasUrgentes: number;
  emProcessoEleitoral: number;
  reunioesProximas: number;
  reunioesAtrasadas: number;
  reunioesConcluidas: number;
  reunioesTotal: number;
}

const MILESTONE_DEFINITIONS: {
  stepNumber: number;
  code: string;
  label: string;
  keyFragments: string[];
}[] = [
  {
    stepNumber: 1,
    code: '5.5.1',
    label: 'Convocação & Sindicato (mín. 60d)',
    keyFragments: ['1. convocação', '1. convocacao', '5.5.1'],
  },
  {
    stepNumber: 2,
    code: '5.5.2 / 5.5.3a',
    label: 'Comissão Eleitoral & Edital (até 55d)',
    keyFragments: ['2. comissão', '2. comissao', '5.5.2'],
  },
  {
    stepNumber: 3,
    code: '5.5.3b',
    label: 'Início das Inscrições (mín. 15d)',
    keyFragments: ['3. início', '3. inicio', '5.5.3b'],
  },
  {
    stepNumber: 4,
    code: '5.5.3e',
    label: 'Encerramento Inscrições & Lista',
    keyFragments: ['4. encerramento', '5.5.3e'],
  },
  {
    stepNumber: 5,
    code: '5.5.3f',
    label: 'Eleição & Apuração (mín. 30d)',
    keyFragments: ['5. realização', '5. realizacao', '5.5.3f'],
  },
  {
    stepNumber: 6,
    code: '5.7.1',
    label: 'Prazo Limite Treinamento',
    keyFragments: ['6. prazo limite', '5.7.1'],
  },
  {
    stepNumber: 7,
    code: '5.4.7',
    label: 'Posse & Atas (1º dia útil)',
    keyFragments: ['7. posse', '5.4.7'],
  },
  {
    stepNumber: 8,
    code: '5.4.9',
    label: 'Envio Docs Sindicato (até 10d)',
    keyFragments: ['8. envio', '5.4.9'],
  },
];

function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function findFieldValue(
  row: Record<string, string | number>,
  candidates: string[]
): string {
  const entries = Object.entries(row);
  for (const candidate of candidates) {
    if (row[candidate] !== undefined && String(row[candidate]).trim() !== '') {
      return String(row[candidate]).trim();
    }
  }

  const normalizedCandidates = candidates.map(normalizeKey);
  for (const [key, val] of entries) {
    if (key.startsWith('_')) continue;
    const nk = normalizeKey(key);
    if (
      normalizedCandidates.some((cand) => nk === cand || nk.includes(cand)) &&
      String(val ?? '').trim() !== ''
    ) {
      return String(val).trim();
    }
  }
  return '';
}

function parseOptionalNumber(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^\d-]/g, '');
  if (!cleaned || cleaned === '-') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseLeadingStep(text: string): number {
  const match = text.trim().match(/^(\d+)/);
  if (match) return Number(match[1]);
  const lower = normalizeKey(text);
  if (lower.includes('nao iniciado')) return 1;
  if (lower.includes('convoc') || lower.includes('edital')) return 2;
  if (lower.includes('inscri')) return 3;
  if (lower.includes('eleic') || lower.includes('apurac')) return 4;
  if (lower.includes('trein')) return 5;
  if (lower.includes('posse') || lower.includes('conclu') || lower.includes('sindicato')) return 7;
  return 1;
}

function parseReuniaoNumber(reuniao: string): number {
  const match = reuniao.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

function parseBooleanFlag(raw: string): boolean {
  const lower = normalizeKey(raw);
  return (
    lower === 'true' ||
    lower === 'sim' ||
    lower === 's' ||
    lower === 'ok' ||
    lower === '1' ||
    lower.includes('conclu') ||
    lower.includes('realiz')
  );
}

export function extractCipaUnidades(data: CipaData): string[] {
  const set = new Set<string>();

  data.cronograma.forEach((row) => {
    const u = findFieldValue(row, ['Unidade / Filial', 'Unidade', 'Filial']);
    if (u) set.add(u);
  });

  data.alertas.forEach((row) => {
    const u = findFieldValue(row, ['Unidade', 'Unidade / Filial', 'Filial']);
    if (u) set.add(u);
  });

  if (data.calendario.length > 0) {
    Object.keys(data.calendario[0]).forEach((key) => {
      const nk = normalizeKey(key);
      if (
        !key.startsWith('_') &&
        nk !== 'reuniao' &&
        nk !== 'mes' &&
        nk !== 'item' &&
        nk !== 'pauta'
      ) {
        set.add(key.trim());
      }
    });
  }

  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function parseCipaMeetings(
  rows: Record<string, string | number>[]
): CipaMeetingCard[] {
  return rows
    .map((row, idx): CipaMeetingCard | null => {
      const unidade = findFieldValue(row, ['Unidade', 'Unidade / Filial', 'Filial']);
      const reuniao = findFieldValue(row, ['Reunião', 'Reuniao', 'Encontro']);
      if (!unidade && !reuniao) return null;

      const data = findFieldValue(row, ['Data da Reunião', 'Data da Reuniao', 'Data']);
      const horario = findFieldValue(row, ['Horário', 'Horario', 'Hora']);
      const diasRaw = findFieldValue(row, ['Dias Restantes', 'Dias']);
      const diasRestantes = parseOptionalNumber(diasRaw);
      const statusAlerta = findFieldValue(row, ['Status / Alerta', 'Status', 'Alerta']);
      const realizadaRaw = findFieldValue(row, ['Realizada?', 'Realizada']);

      const lowerStatus = normalizeKey(statusAlerta);
      const realizada =
        parseBooleanFlag(realizadaRaw) ||
        lowerStatus.includes('conclu') ||
        lowerStatus.includes('realiz');

      let laneId: CipaMeetingCard['laneId'];
      let tone: CipaTone;

      if (realizada) {
        laneId = 'concluidas';
        tone = 'success';
      } else if (
        lowerStatus.includes('atras') ||
        lowerStatus.includes('venc') ||
        lowerStatus.includes('urgente') ||
        (diasRestantes !== null && diasRestantes < 0)
      ) {
        laneId = 'atrasadas';
        tone = 'danger';
      } else if (
        lowerStatus.includes('7 dias') ||
        lowerStatus.includes('hoje') ||
        lowerStatus.includes('amanha') ||
        lowerStatus.includes('proximo') ||
        lowerStatus.includes('alerta') ||
        (diasRestantes !== null && diasRestantes <= 15)
      ) {
        laneId = 'proximas';
        tone = 'warn';
      } else {
        laneId = 'programadas';
        tone = 'info';
      }

      const rowNumber = Number(row._row ?? row._rowNumber ?? idx + 2);
      return {
        id: `${unidade}-${reuniao}-${rowNumber}`,
        rowNumber,
        unidade: unidade || 'Sem unidade',
        reuniao: reuniao || 'Reunião',
        reuniaoNum: parseReuniaoNumber(reuniao),
        data,
        horario,
        diasRestantes,
        statusAlerta: statusAlerta || (realizada ? 'Concluída' : 'Programada'),
        realizada,
        laneId,
        tone,
      };
    })
    .filter((item): item is CipaMeetingCard => item !== null);
}

export function parseCipaCronograma(
  rows: Record<string, string | number>[],
  meetings: CipaMeetingCard[] = []
): CipaProcessCard[] {
  const meetingsByUnit = new Map<string, CipaMeetingCard[]>();
  meetings.forEach((m) => {
    const key = normalizeKey(m.unidade);
    const list = meetingsByUnit.get(key) || [];
    list.push(m);
    meetingsByUnit.set(key, list);
  });

  return rows
    .map((row, idx): CipaProcessCard | null => {
      const unidade = findFieldValue(row, ['Unidade / Filial', 'Unidade', 'Filial']);
      if (!unidade) return null;

      const terminoMandato = findFieldValue(row, [
        'Término do Mandato Atual',
        'Termino do Mandato Atual',
        'Término do Mandato',
        'Mandato',
      ]);
      const diasConvocacaoRaw = findFieldValue(row, [
        'Dias p/ Convocação (Meta 60d)',
        'Dias p/ Convocacao',
        'Dias p/',
      ]);
      const diasConvocacao = parseOptionalNumber(diasConvocacaoRaw);
      const alertaPrazo = findFieldValue(row, [
        'Alerta de Prazo Legal (Automático)',
        'Alerta de Prazo Legal',
        'Alerta',
      ]);
      const proximoMarco = findFieldValue(row, [
        'Próximo Marco / Prazo (Data Limite)',
        'Proximo Marco',
        'Data Limite',
      ]);
      const etapaAtual =
        findFieldValue(row, [
          'Etapa Atual do Processo (Selecione na Lista)',
          'Etapa Atual do Processo',
          'Etapa Atual',
          'Etapa',
        ]) || '1. Não Iniciado';
      const checklistAcao = findFieldValue(row, [
        'Checklist / Ação Imediata Recomendada (NR-05)',
        'Checklist / Acao Imediata',
        'Ação Imediata',
        'Checklist',
      ]);

      const etapaStep = parseLeadingStep(etapaAtual);
      const lowerAlerta = normalizeKey(alertaPrazo);
      const lowerAcao = normalizeKey(checklistAcao);
      const lowerEtapa = normalizeKey(etapaAtual);

      const isCompleted =
        etapaStep >= 7 ||
        lowerEtapa.includes('conclu') ||
        lowerEtapa.includes('posse') ||
        lowerAlerta.includes('conclu');

      const isUrgent =
        !isCompleted &&
        (lowerAlerta.includes('atras') ||
          lowerAlerta.includes('venc') ||
          lowerAlerta.includes('urgente') ||
          lowerAlerta.includes('preparar edital') ||
          lowerAcao.includes('urgente') ||
          (etapaStep <= 1 && diasConvocacao !== null && diasConvocacao <= 15));

      let urgencyTone: CipaTone;
      if (isCompleted) {
        urgencyTone = 'success';
      } else if (isUrgent) {
        urgencyTone = 'danger';
      } else if (etapaStep >= 2 && etapaStep <= 6) {
        urgencyTone = 'warn';
      } else {
        urgencyTone = 'info';
      }

      const milestones: CipaMilestone[] = MILESTONE_DEFINITIONS.map((def) => {
        const date = findFieldValue(row, def.keyFragments);
        return {
          stepNumber: def.stepNumber,
          code: def.code,
          label: def.label,
          date,
        };
      });

      const unitMeetings = meetingsByUnit.get(normalizeKey(unidade)) || [];
      const meetingsDone = unitMeetings.filter((m) => m.realizada).length;
      const upcomingMeetings = unitMeetings
        .filter((m) => !m.realizada)
        .sort((a, b) => (a.diasRestantes ?? 9999) - (b.diasRestantes ?? 9999));

      const rowNumber = Number(row._row ?? row._rowNumber ?? idx + 2);
      return {
        id: `${normalizeKey(unidade)}-${rowNumber}`,
        rowNumber,
        unidade,
        terminoMandato,
        diasConvocacao,
        alertaPrazo: alertaPrazo || 'Sem alerta',
        proximoMarco,
        etapaAtual,
        etapaStep,
        checklistAcao,
        urgencyTone,
        isUrgent,
        milestones,
        meetingsDone,
        meetingsTotal: unitMeetings.length,
        nextMeeting: upcomingMeetings[0] || null,
      };
    })
    .filter((card): card is CipaProcessCard => card !== null);
}

function sortProcessCards(cards: CipaProcessCard[]): CipaProcessCard[] {
  return [...cards].sort((a, b) => {
    const da = a.diasConvocacao ?? 9999;
    const db = b.diasConvocacao ?? 9999;
    if (da !== db) return da - db;
    return a.unidade.localeCompare(b.unidade, 'pt-BR');
  });
}

export function buildCipaProcessKanban(
  cards: CipaProcessCard[],
  mode: CipaProcessGroupMode = 'status'
): CipaKanbanLane<CipaProcessCard>[] {
  if (mode === 'etapa') {
    const lanes: CipaKanbanLane<CipaProcessCard>[] = [
      {
        id: 'etapa-1',
        title: '1. Não Iniciado',
        subtitle: 'Aguardando abertura do edital NR-5',
        tone: 'info',
        cards: [],
      },
      {
        id: 'etapa-2',
        title: '2. Convocação & Edital',
        subtitle: 'Aviso ao sindicato e comissão eleitoral',
        tone: 'warn',
        cards: [],
      },
      {
        id: 'etapa-3',
        title: '3. Inscrições',
        subtitle: 'Candidaturas abertas (mín. 15 dias)',
        tone: 'warn',
        cards: [],
      },
      {
        id: 'etapa-4-6',
        title: '4. Eleição & Treinamento',
        subtitle: 'Votação, apuração e curso NR-5',
        tone: 'info',
        cards: [],
      },
      {
        id: 'etapa-7-8',
        title: '5. Posse & Concluído',
        subtitle: 'Atas assinadas e envio ao sindicato',
        tone: 'success',
        cards: [],
      },
    ];

    cards.forEach((card) => {
      if (card.urgencyTone === 'success' || card.etapaStep >= 7) {
        lanes[4].cards.push(card);
      } else if (card.etapaStep >= 4) {
        lanes[3].cards.push(card);
      } else if (card.etapaStep === 3) {
        lanes[2].cards.push(card);
      } else if (card.etapaStep === 2) {
        lanes[1].cards.push(card);
      } else {
        lanes[0].cards.push(card);
      }
    });

    return lanes.map((lane) => ({
      ...lane,
      cards: sortProcessCards(lane.cards),
    }));
  }

  const urgentLane: CipaKanbanLane<CipaProcessCard> = {
    id: 'urgente',
    title: 'Atenção / Preparar Edital',
    subtitle: 'Prazo legal imediato ou convocação ≤ 15d',
    tone: 'danger',
    cards: [],
  };
  const waitingLane: CipaKanbanLane<CipaProcessCard> = {
    id: 'aguardando',
    title: 'Aguardando Início',
    subtitle: 'Mandato no prazo (etapa não iniciada)',
    tone: 'info',
    cards: [],
  };
  const activeLane: CipaKanbanLane<CipaProcessCard> = {
    id: 'em_processo',
    title: 'Em Processo NR-5',
    subtitle: 'Convocação, inscrições, eleição ou curso',
    tone: 'warn',
    cards: [],
  };
  const doneLane: CipaKanbanLane<CipaProcessCard> = {
    id: 'concluido',
    title: 'Posse / Concluído',
    subtitle: 'Nova gestão empossada e documentada',
    tone: 'success',
    cards: [],
  };

  cards.forEach((card) => {
    if (card.urgencyTone === 'success') {
      doneLane.cards.push(card);
    } else if (card.isUrgent) {
      urgentLane.cards.push(card);
    } else if (card.etapaStep >= 2 && card.etapaStep <= 6) {
      activeLane.cards.push(card);
    } else {
      waitingLane.cards.push(card);
    }
  });

  return [urgentLane, waitingLane, activeLane, doneLane].map((lane) => ({
    ...lane,
    cards: sortProcessCards(lane.cards),
  }));
}

export function buildCipaMeetingsKanban(
  meetings: CipaMeetingCard[]
): CipaKanbanLane<CipaMeetingCard>[] {
  const atrasadas: CipaMeetingCard[] = [];
  const proximas: CipaMeetingCard[] = [];
  const programadas: CipaMeetingCard[] = [];
  const concluidas: CipaMeetingCard[] = [];

  meetings.forEach((m) => {
    if (m.laneId === 'atrasadas') atrasadas.push(m);
    else if (m.laneId === 'proximas') proximas.push(m);
    else if (m.laneId === 'programadas') programadas.push(m);
    else concluidas.push(m);
  });

  const byDaysAsc = (a: CipaMeetingCard, b: CipaMeetingCard) => {
    const da = a.diasRestantes ?? 9999;
    const db = b.diasRestantes ?? 9999;
    if (da !== db) return da - db;
    return a.unidade.localeCompare(b.unidade, 'pt-BR');
  };

  const byDaysDesc = (a: CipaMeetingCard, b: CipaMeetingCard) => {
    const da = a.diasRestantes ?? -9999;
    const db = b.diasRestantes ?? -9999;
    if (da !== db) return db - da;
    return a.unidade.localeCompare(b.unidade, 'pt-BR');
  };

  return [
    {
      id: 'atrasadas',
      title: 'Atrasadas / Pendentes',
      subtitle: 'Reuniões sem registro após a data',
      tone: 'danger',
      cards: atrasadas.sort(byDaysAsc),
    },
    {
      id: 'proximas',
      title: 'Próximas (≤ 15 dias)',
      subtitle: 'Reuniões em alerta ou janela imediata',
      tone: 'warn',
      cards: proximas.sort(byDaysAsc),
    },
    {
      id: 'programadas',
      title: 'Programadas',
      subtitle: 'Calendário futuro no prazo',
      tone: 'info',
      cards: programadas.sort(byDaysAsc),
    },
    {
      id: 'concluidas',
      title: 'Concluídas',
      subtitle: 'Reuniões realizadas e registradas',
      tone: 'success',
      cards: concluidas.sort(byDaysDesc),
    },
  ];
}

export function computeCipaKpis(
  processCards: CipaProcessCard[],
  meetings: CipaMeetingCard[]
): CipaKpiSummary {
  const alertasUrgentes = processCards.filter((c) => c.isUrgent).length;
  const emProcessoEleitoral = processCards.filter(
    (c) => !c.isUrgent && c.etapaStep >= 2 && c.etapaStep <= 6
  ).length;
  const reunioesAtrasadas = meetings.filter((m) => m.laneId === 'atrasadas').length;
  const reunioesProximas = meetings.filter((m) => m.laneId === 'proximas').length;
  const reunioesConcluidas = meetings.filter((m) => m.laneId === 'concluidas').length;

  return {
    unidadesTotal: processCards.length,
    alertasUrgentes,
    emProcessoEleitoral,
    reunioesProximas,
    reunioesAtrasadas,
    reunioesConcluidas,
    reunioesTotal: meetings.length,
  };
}
