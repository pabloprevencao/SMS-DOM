import type {
  ExecutiveSummary,
  ManutencaoRecord,
  ManutencaoStatus,
  SheetKey,
  SstDataset,
  TrainingStatus,
  TreinamentoRecord,
} from '../types/sst';

export const PLANILHAS_IDS: Record<SheetKey, string> = {
  CIPA: '14TYGzzM5tjpk2oiws_o31Tfu-MgJ3o87YFutFIWv5bk',
  MANUTENCAO: '1KFId8qllK56Nb7dHLk-DybHjTD8H-64SXMIzSPFzXak',
  ACIDENTES: '1i3VU9ub3Phk11Y9jVEzr5x--gKQu3qekCCTJkOIRUBs',
  TREINAMENTOS: '15oMA1BgRXEJWY9prpGnrU-dhmEXlalcfD9xsAbCuYso',
  EPI: '1ucGVB4Aa9I2yVvlQhb-ngGi_km17H4H_lQK37G4Kxdc',
};

export const DAYS_TO_WARN = 30;

export const CABECALHOS_MANUTENCAO = [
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
] as const;

export function normalizeManutencaoStatus(raw: string | null | undefined): ManutencaoStatus {
  const norm = String(raw || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (norm === 'concluido' || norm === 'concluida' || norm === 'resolvido' || norm === 'resolvida') {
    return 'Concluído';
  }
  if (norm === 'em andamento' || norm === 'andamento') {
    return 'Em Andamento';
  }
  return 'Pendente';
}

export function isManutencaoConcluida(raw: string | null | undefined): boolean {
  return normalizeManutencaoStatus(raw) === 'Concluído';
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function parseDateBr(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  const str = String(value).trim();
  const matchBr = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (matchBr) {
    const day = Number(matchBr[1]);
    const month = Number(matchBr[2]);
    const year = Number(matchBr[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
      return date;
    }
    return null;
  }
  const matchIso = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (matchIso) {
    const year = Number(matchIso[1]);
    const month = Number(matchIso[2]);
    const day = Number(matchIso[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
      return date;
    }
    return null;
  }
  return null;
}

export function formatDateBr(value: string | Date | null | undefined): string {
  const date = parseDateBr(value);
  if (!date) return typeof value === 'string' ? value.trim() : '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateIso(value: string | Date | null | undefined): string {
  const date = parseDateBr(value);
  if (!date) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${yyyy}-${mm}-${dd}`;
}

export function calcularVencimento(
  dataRealizacaoRaw: string,
  validadeMesesRaw: number | string,
  referenceDate: Date = new Date()
): {
  dataVencimento: string;
  dataVencimentoIso: string;
  diasRestantes: number | '';
  status: TrainingStatus;
} {
  const baseDate = parseDateBr(dataRealizacaoRaw);
  const months = Number(validadeMesesRaw);
  if (!baseDate || !Number.isFinite(months) || months <= 0) {
    return {
      dataVencimento: '',
      dataVencimentoIso: '',
      diasRestantes: '',
      status: 'Em Dia',
    };
  }

  const exp = new Date(baseDate.getFullYear(), baseDate.getMonth() + months, baseDate.getDate());
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const diffDays = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  let status: TrainingStatus = 'Em Dia';
  if (diffDays < 0) status = 'Vencido';
  else if (diffDays <= DAYS_TO_WARN) status = 'A Vencer';

  return {
    dataVencimento: formatDateBr(exp),
    dataVencimentoIso: formatDateIso(exp),
    diasRestantes: diffDays,
    status,
  };
}

export function calcularDiasManutencao(
  dataIsoOrBr: string,
  dataResolucaoIsoOrBr?: string,
  referenceDate: Date = new Date()
): number {
  const inicio = parseDateBr(dataIsoOrBr);
  if (!inicio) return 0;
  const fim = dataResolucaoIsoOrBr
    ? parseDateBr(dataResolucaoIsoOrBr)
    : new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  if (!fim) return 0;
  const diff = Math.floor((fim.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

export function gerarProximoIdManutencao(existingIds: string[]): string {
  let maior = 0;
  for (const rawId of existingIds) {
    const match = String(rawId || '').match(/(\d+)$/);
    if (match) {
      maior = Math.max(maior, Number(match[1]));
    }
  }
  return `MAN-${String(maior + 1).padStart(3, '0')}`;
}

export function isBlankOrCheckboxOnlyRow(cells: unknown[]): boolean {
  const nonEmpty = cells
    .map((c) => String(c ?? '').trim())
    .filter((c) => c.length > 0);
  if (nonEmpty.length === 0) return true;
  if (nonEmpty.length === 1 && nonEmpty[0].toUpperCase() === 'FALSE') return true;
  return false;
}

export function findNextWriteRowFromValues(values: unknown[][]): number {
  if (values.length <= 1) return 2;
  for (let i = values.length - 1; i >= 1; i--) {
    if (!isBlankOrCheckboxOnlyRow(values[i] || [])) {
      return i + 2; // 1-indexed row number after i (which is 0-indexed)
    }
  }
  return 2;
}

export function parseSheetValuesToObjects(values: unknown[][]): {
  headers: string[];
  rows: Record<string, string | number>[];
} {
  if (!values || values.length === 0) return { headers: [], rows: [] };
  const headers = (values[0] || []).map((h) => String(h ?? '').trim());
  const rows: Record<string, string | number>[] = [];

  for (let i = 1; i < values.length; i++) {
    const linha = values[i] || [];
    if (linha.every((c) => String(c ?? '').trim() === '')) continue;
    const item: Record<string, string | number> = { _row: i + 1 };
    for (let c = 0; c < headers.length; c++) {
      if (headers[c]) {
        item[headers[c]] = String(linha[c] ?? '').trim();
      }
    }
    rows.push(item);
  }
  return { headers: headers.filter(Boolean), rows };
}

export function parseManutencaoValues(
  values: unknown[][],
  referenceDate: Date = new Date()
): ManutencaoRecord[] {
  if (!values || values.length < 2) return [];
  const headers = (values[0] || []).map((h) => String(h ?? '').trim());
  const records: ManutencaoRecord[] = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i] || [];
    if (row.every((c) => String(c ?? '').trim() === '')) continue;

    const map: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      if (headers[c]) map[headers[c]] = String(row[c] ?? '').trim();
    }

    const dataIso = formatDateIso(map['Data'] || '') || map['Data'] || '';
    const dataResIso =
      formatDateIso(map['Data de Resolução'] || '') || map['Data de Resolução'] || '';
    const status = normalizeManutencaoStatus(map['Status']);
    const rawTempo = map['Tempo (Dias)'];
    const tempoDias =
      rawTempo !== undefined && rawTempo !== '' && Number.isFinite(Number(rawTempo))
        ? Number(rawTempo)
        : calcularDiasManutencao(
            dataIso,
            isManutencaoConcluida(status) ? dataResIso : '',
            referenceDate
          );

    records.push({
      _row: i + 1,
      'ID Chamado': map['ID Chamado'] || '',
      Data: dataIso,
      Filial: map['Filial'] || '',
      Solicitante: map['Solicitante'] || '',
      Problema: map['Problema'] || '',
      Prioridade: map['Prioridade'] || 'Média',
      Status: status,
      'Data de Resolução': dataResIso,
      'Tempo (Dias)': tempoDias,
      Observações: map['Observações'] || '',
      Foto: map['Foto'] || '',
    });
  }

  return records;
}

export function parseTreinamentoValues(
  values: unknown[][],
  referenceDate: Date = new Date()
): TreinamentoRecord[] {
  if (!values || values.length < 2) return [];
  const records: TreinamentoRecord[] = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i] || [];
    if (isBlankOrCheckboxOnlyRow(row)) continue;

    const c = (idx: number) => String(row[idx] ?? '').trim();
    const dataRealizacao = formatDateBr(c(1)) || c(1);
    const validadeRaw = c(11);
    const validadeMeses: number | '' =
      validadeRaw !== '' && Number.isFinite(Number(validadeRaw)) ? Number(validadeRaw) : '';
    const calc = calcularVencimento(dataRealizacao, validadeMeses, referenceDate);

    const rawStatus = c(14);
    const status: TrainingStatus =
      rawStatus === 'Vencido' || rawStatus === 'A Vencer' || rawStatus === 'Em Dia'
        ? rawStatus
        : calc.status;

    const rawDias = c(13);
    const diasRestantes: number | '' =
      rawDias !== '' && Number.isFinite(Number(rawDias)) ? Number(rawDias) : calc.diasRestantes;

    records.push({
      sheetRowNumber: i + 1,
      filial: c(0),
      dataRealizacao,
      treinamento: c(2),
      norma: c(3),
      setor: c(4),
      cargaHoraria: c(5),
      chapa: c(6),
      colaborador: c(7),
      funcao: c(8),
      responsavel: c(9),
      assinado: c(10).toUpperCase() === 'TRUE' || c(10).toUpperCase() === 'SIM',
      validadeMeses,
      dataVencimento: c(12) || calc.dataVencimento,
      diasRestantes,
      status,
    });
  }

  return records;
}

export function computeExecutiveSummary(data: SstDataset): ExecutiveSummary {
  const abertos = data.manutencao.filter((m) => !isManutencaoConcluida(m.Status));
  const concluidos = data.manutencao.filter((m) => isManutencaoConcluida(m.Status));
  const altaPrioridade = abertos.filter(
    (m) => m.Prioridade === 'Alta' || m.Prioridade === 'Crítica' || m.Prioridade === 'Critica'
  );

  const tempoMedioResolucaoDias =
    concluidos.length > 0
      ? Math.round(
          (concluidos.reduce((acc, item) => acc + (Number(item['Tempo (Dias)']) || 0), 0) /
            concluidos.length) *
            10
        ) / 10
      : 0;

  let treinamentosVencidos = 0;
  let treinamentosAVencer = 0;
  let treinamentosEmDia = 0;
  let treinamentosPendentesAssinatura = 0;

  for (const tr of data.treinamentos) {
    if (tr.status === 'Vencido') treinamentosVencidos++;
    else if (tr.status === 'A Vencer') treinamentosAVencer++;
    else treinamentosEmDia++;
    if (!tr.assinado) treinamentosPendentesAssinatura++;
  }

  let acidentesComAfastamento = 0;
  let diasAfastadosTotal = 0;
  for (const reg of data.acidentes.registros) {
    const afast = String(reg['Afastamento'] || reg['Com Afastamento'] || '')
      .trim()
      .toLowerCase();
    const dias = Number(reg['Dias Afastados'] || reg['Dias de Afastamento'] || 0);
    if (afast === 'sim' || afast === 'true' || dias > 0) {
      acidentesComAfastamento++;
    }
    if (Number.isFinite(dias) && dias > 0) {
      diasAfastadosTotal += dias;
    }
  }

  const cipaAlertasAtivos = data.cipa.alertas.filter((a) => {
    const status = String(a['Status'] || '').toLowerCase();
    return status !== 'concluído' && status !== 'concluido' && status !== 'resolvido';
  }).length;

  let brigadistasValidos = 0;
  let brigadistasAVencer = 0;
  let brigadistasVencidos = 0;
  for (const b of data.brigadistas || []) {
    const st = String(b.statusValidade || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (st.includes('vencid') || st.includes('expirad')) brigadistasVencidos++;
    else if (st.includes('vencer') || st.includes('30d')) brigadistasAVencer++;
    else brigadistasValidos++;
  }

  let extintoresValidos = 0;
  let extintoresAVencer = 0;
  let extintoresVencidos = 0;
  let extintoresAvaria = 0;
  for (const ext of data.extintores || []) {
    const stVal = String(ext.statusValidade || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (stVal.includes('vencid') || stVal.includes('expirad')) extintoresVencidos++;
    else if (stVal.includes('vencer') || stVal.includes('30d')) extintoresAVencer++;
    else extintoresValidos++;

    const stInsp = String(ext.statusInspecao || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
    if (stInsp && stInsp !== 'ok' && stInsp !== 'conforme' && stInsp !== 'normal') {
      extintoresAvaria++;
    }
  }

  let hidrantesValidos = 0;
  let hidrantesAVencer = 0;
  let hidrantesVencidos = 0;
  let hidrantesAvaria = 0;
  for (const hid of data.hidrantes || []) {
    const stVal = String(hid.statusValidade || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (stVal.includes('vencid') || stVal.includes('expirad')) hidrantesVencidos++;
    else if (stVal.includes('vencer') || stVal.includes('30d')) hidrantesAVencer++;
    else hidrantesValidos++;

    const stInsp = String(hid.statusInspecao || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
    if (stInsp && stInsp !== 'ok' && stInsp !== 'conforme' && stInsp !== 'normal') {
      hidrantesAvaria++;
    }
  }

  return {
    chamadosAbertos: abertos.length,
    chamadosAltaPrioridade: altaPrioridade.length,
    chamadosResolvidos: concluidos.length,
    tempoMedioResolucaoDias,
    treinamentosTotal: data.treinamentos.length,
    treinamentosVencidos,
    treinamentosAVencer,
    treinamentosEmDia,
    treinamentosPendentesAssinatura,
    acidentesTotal: data.acidentes.registros.length,
    acidentesComAfastamento,
    diasAfastadosTotal,
    cipaAlertasAtivos,
    epiTotal: data.epi.dados.length,
    brigadistasTotal: (data.brigadistas || []).length,
    brigadistasValidos,
    brigadistasAVencer,
    brigadistasVencidos,
    extintoresTotal: (data.extintores || []).length,
    extintoresValidos,
    extintoresAVencer,
    extintoresVencidos,
    extintoresAvaria,
    hidrantesTotal: (data.hidrantes || []).length,
    hidrantesValidos,
    hidrantesAVencer,
    hidrantesVencidos,
    hidrantesAvaria,
  };
}

function escapeCsvCell(value: string | number | boolean): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str) && !/^-\d+(\.\d+)?$/.test(str)) {
    str = `'${str}`;
  }
  if (/[;"\n\r,]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCsv(headers: string[], rows: (string | number | boolean)[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((row) => row.map(escapeCsvCell).join(';')),
  ];
  return '\uFEFF' + lines.join('\r\n');
}
