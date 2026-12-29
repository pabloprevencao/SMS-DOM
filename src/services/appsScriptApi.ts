import type {
  BrigadistaFormInput,
  EstabilidadeFormInput,
  ExtintorFormInput,
  HidranteFormInput,
  ManutencaoRecord,
  SstDataset,
  TreinamentoFormInput,
} from '../types/sst';
import { resolveClientAppsScriptUrl } from '../utils/appsScriptConfig';
import { normalizeAppsScriptDataset } from '../utils/appsScriptParser';
import { normalizeManutencaoStatus } from '../utils/sstCalculations';

export class AppsScriptPermissionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppsScriptPermissionError';
  }
}

const PERMISSION_MESSAGE =
  'O Google Apps Script retornou Acesso Negado (403). No editor do Apps Script, vá em Implantar > Gerenciar implantações > Editar, defina "Executar como: Eu" e "Quem pode acessar: Qualquer pessoa", clique em Implantar e depois em Testar conexão novamente.';

function getAppsScriptUrl(): string {
  const envUrl = import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined;
  return resolveClientAppsScriptUrl(envUrl);
}

function createTimeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms);
  }
  return undefined;
}

async function parseDirectAppsScriptResponse(
  res: Response
): Promise<Record<string, unknown>> {
  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  const trimmed = text.trimStart();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html');

  if (res.status === 401 || res.status === 403 || looksLikeHtml) {
    throw new AppsScriptPermissionError(PERMISSION_MESSAGE);
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(
      `Resposta inesperada do Google Apps Script (HTTP ${res.status}).`
    );
  }

  if (parsed.code === 'APPS_SCRIPT_FORBIDDEN') {
    throw new AppsScriptPermissionError(
      typeof parsed.error === 'string' && parsed.error
        ? parsed.error
        : PERMISSION_MESSAGE
    );
  }

  if (!res.ok || parsed.ok === false) {
    const errMsg =
      typeof parsed.error === 'string' && parsed.error.trim()
        ? parsed.error
        : `Erro HTTP ${res.status} ao comunicar com o Google Apps Script.`;
    throw new Error(errMsg);
  }

  return parsed;
}

async function postAppsScript(
  body: Record<string, unknown>
): Promise<Record<string, unknown>> {
  // Use text/plain;charset=utf-8 so the browser sends a CORS simple request
  // without an OPTIONS preflight (which Google Apps Script Web Apps do not serve).
  const res = await fetch(getAppsScriptUrl(), {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
    signal: createTimeoutSignal(55000),
  });
  return parseDirectAppsScriptResponse(res);
}

async function fetchSingleModule(modulo: string): Promise<unknown> {
  const url = `${getAppsScriptUrl()}?modulo=${encodeURIComponent(modulo)}`;
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    signal: createTimeoutSignal(55000),
  });
  const json = await parseDirectAppsScriptResponse(res);
  return 'data' in json ? json.data : json;
}

export async function fetchAllViaAppsScript(): Promise<SstDataset> {
  try {
    const url = `${getAppsScriptUrl()}?modulo=all`;
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: createTimeoutSignal(55000),
    });
    const json = await parseDirectAppsScriptResponse(res);
    return normalizeAppsScriptDataset(json);
  } catch (err) {
    if (err instanceof AppsScriptPermissionError) {
      throw err;
    }

    // Resilient fallback: load each module independently so a single sheet error
    // doesn't block the other 4 spreadsheets.
    const keys = [
      'manutencao',
      'treinamentos',
      'cipa',
      'estabilidade',
      'acidentes',
      'epi',
      'brigadistas',
      'extintores',
      'hidrantes',
    ] as const;
    const settled = await Promise.allSettled(keys.map((k) => fetchSingleModule(k)));

    let anySucceeded = false;
    const combined: Record<string, unknown> = {};
    keys.forEach((key, idx) => {
      const outcome = settled[idx];
      if (outcome.status === 'fulfilled') {
        anySucceeded = true;
        combined[key] = outcome.value;
      } else if (key === 'treinamentos') {
        combined.treinamentosError =
          outcome.reason instanceof Error
            ? outcome.reason.message
            : 'Erro ao carregar módulo de Treinamentos.';
      }
    });

    if (!anySucceeded) {
      throw err;
    }

    return normalizeAppsScriptDataset({ ok: true, data: combined });
  }
}

export async function addManutencaoViaAppsScript(
  dados: Omit<ManutencaoRecord, '_row' | 'ID Chamado' | 'Tempo (Dias)'>
): Promise<string> {
  const res = await postAppsScript({
    action: 'addManutencao',
    payload: {
      data: dados.Data,
      filial: dados.Filial,
      solicitante: dados.Solicitante,
      problema: dados.Problema,
      prioridade: dados.Prioridade,
      status: normalizeManutencaoStatus(dados.Status),
      dataResolucao: dados['Data de Resolução'],
      observacoes: dados.Observações,
      foto: dados.Foto,
    },
  });
  return typeof res.id === 'string' ? res.id : 'Novo chamado';
}

export async function updateManutencaoViaAppsScript(
  rowNumber: number,
  idChamado: string,
  dados: Omit<ManutencaoRecord, '_row' | 'ID Chamado' | 'Tempo (Dias)'>
): Promise<void> {
  await postAppsScript({
    action: 'updateManutencao',
    payload: {
      rowNumber,
      id: idChamado,
      data: dados.Data,
      filial: dados.Filial,
      solicitante: dados.Solicitante,
      problema: dados.Problema,
      prioridade: dados.Prioridade,
      status: normalizeManutencaoStatus(dados.Status),
      dataResolucao: dados['Data de Resolução'],
      observacoes: dados.Observações,
      foto: dados.Foto,
    },
  });
}

export async function createTreinamentosViaAppsScript(
  items: TreinamentoFormInput[]
): Promise<void> {
  await postAppsScript({
    action: 'createTreinamentos',
    payload: items,
  });
}

export async function updateTreinamentoViaAppsScript(
  rowNumber: number,
  data: TreinamentoFormInput
): Promise<void> {
  await postAppsScript({
    action: 'updateTreinamento',
    payload: {
      rowNumber,
      ...data,
    },
  });
}

export async function toggleSignedViaAppsScript(
  rowNumber: number,
  assinado: boolean
): Promise<void> {
  await postAppsScript({
    action: 'toggleAssinado',
    rowNumber,
    assinado,
  });
}

export async function deleteTreinamentoViaAppsScript(rowNumber: number): Promise<void> {
  await postAppsScript({
    action: 'deleteTreinamento',
    rowNumber,
  });
}

export async function addAcidenteViaAppsScript(
  registro: Record<string, string>
): Promise<void> {
  await postAppsScript({
    action: 'addAcidente',
    payload: registro,
  });
}

export async function addEpiViaAppsScript(registro: Record<string, string>): Promise<void> {
  await postAppsScript({
    action: 'addEpi',
    payload: registro,
  });
}

export async function recalcularTreinamentosViaAppsScript(): Promise<void> {
  await postAppsScript({
    action: 'recalcularTreinamentos',
  });
}

export async function addBrigadistaViaAppsScript(
  dados: BrigadistaFormInput
): Promise<void> {
  await postAppsScript({
    action: 'addBrigadista',
    payload: {
      filial: dados.filial,
      nomeCompleto: dados.nomeCompleto,
      setor: dados.setor,
      funcao: dados.funcao,
      dataTreinamento: dados.dataTreinamento,
      validade: dados.validade,
      statusValidade: dados.statusValidade,
    },
  });
}

export async function updateBrigadistaViaAppsScript(
  rowNumber: number,
  dados: BrigadistaFormInput
): Promise<void> {
  await postAppsScript({
    action: 'updateBrigadista',
    payload: {
      rowNumber,
      filial: dados.filial,
      nomeCompleto: dados.nomeCompleto,
      setor: dados.setor,
      funcao: dados.funcao,
      dataTreinamento: dados.dataTreinamento,
      validade: dados.validade,
      statusValidade: dados.statusValidade,
    },
  });
}

export async function deleteBrigadistaViaAppsScript(rowNumber: number): Promise<void> {
  await postAppsScript({
    action: 'deleteBrigadista',
    rowNumber,
  });
}

export async function addExtintorViaAppsScript(dados: ExtintorFormInput): Promise<string> {
  const res = await postAppsScript({
    action: 'addExtintor',
    payload: {
      idExtintor: dados.idExtintor,
      filial: dados.filial,
      localizacao: dados.localizacao,
      tipo: dados.tipo,
      capacidade: dados.capacidade,
      ultimaRecarga: dados.ultimaRecarga,
      validadeRecarga: dados.validadeRecarga,
      validadeTesteHidrostatico: dados.validadeTesteHidrostatico,
      statusInspecao: dados.statusInspecao,
      statusValidade: dados.statusValidade || '',
      observacoes: dados.observacoes,
    },
  });
  return typeof res.id === 'string' && res.id
    ? res.id
    : typeof res.idExtintor === 'string' && res.idExtintor
      ? res.idExtintor
      : dados.idExtintor || 'Novo extintor';
}

export async function updateExtintorViaAppsScript(
  rowNumber: number,
  dados: ExtintorFormInput
): Promise<void> {
  await postAppsScript({
    action: 'updateExtintor',
    payload: {
      rowNumber,
      idExtintor: dados.idExtintor,
      filial: dados.filial,
      localizacao: dados.localizacao,
      tipo: dados.tipo,
      capacidade: dados.capacidade,
      ultimaRecarga: dados.ultimaRecarga,
      validadeRecarga: dados.validadeRecarga,
      validadeTesteHidrostatico: dados.validadeTesteHidrostatico,
      statusInspecao: dados.statusInspecao,
      statusValidade: dados.statusValidade || '',
      observacoes: dados.observacoes,
    },
  });
}

export async function deleteExtintorViaAppsScript(rowNumber: number): Promise<void> {
  await postAppsScript({
    action: 'deleteExtintor',
    rowNumber,
  });
}

export async function addHidranteViaAppsScript(dados: HidranteFormInput): Promise<string> {
  const res = await postAppsScript({
    action: 'addHidrante',
    payload: {
      idHidrante: dados.idHidrante,
      filial: dados.filial,
      localizacao: dados.localizacao,
      tipoMangueira: dados.tipoMangueira,
      comprimento: dados.comprimento,
      diametro: dados.diametro,
      tipoEsguicho: dados.tipoEsguicho,
      chaveStorz: dados.chaveStorz,
      ultimoTesteHidrostatico: dados.ultimoTesteHidrostatico,
      validadeTeste: dados.validadeTeste,
      statusInspecao: dados.statusInspecao,
      statusValidade: dados.statusValidade || '',
      observacoes: dados.observacoes,
    },
  });
  return typeof res.id === 'string' && res.id
    ? res.id
    : typeof res.idHidrante === 'string' && res.idHidrante
      ? res.idHidrante
      : dados.idHidrante || 'Novo hidrante';
}

export async function updateHidranteViaAppsScript(
  rowNumber: number,
  dados: HidranteFormInput
): Promise<void> {
  await postAppsScript({
    action: 'updateHidrante',
    payload: {
      rowNumber,
      idHidrante: dados.idHidrante,
      filial: dados.filial,
      localizacao: dados.localizacao,
      tipoMangueira: dados.tipoMangueira,
      comprimento: dados.comprimento,
      diametro: dados.diametro,
      tipoEsguicho: dados.tipoEsguicho,
      chaveStorz: dados.chaveStorz,
      ultimoTesteHidrostatico: dados.ultimoTesteHidrostatico,
      validadeTeste: dados.validadeTeste,
      statusInspecao: dados.statusInspecao,
      statusValidade: dados.statusValidade || '',
      observacoes: dados.observacoes,
    },
  });
}

export async function deleteHidranteViaAppsScript(rowNumber: number): Promise<void> {
  await postAppsScript({
    action: 'deleteHidrante',
    rowNumber,
  });
}

export async function addEstabilidadeViaAppsScript(
  dados: EstabilidadeFormInput
): Promise<void> {
  await postAppsScript({
    action: 'addEstabilidade',
    payload: {
      colaborador: dados.colaborador,
      filial: dados.filial,
      funcao: dados.funcao,
      setor: dados.setor,
      posseCipa: dados.posseCipa,
      fimMandato: dados.fimMandato,
      fimEstabilidade: dados.fimEstabilidade,
      diasRestantes: dados.diasRestantes ?? '',
      statusEstabilidade: dados.statusEstabilidade ?? '',
      reeleicao: dados.reeleicao,
    },
  });
}

export async function updateEstabilidadeViaAppsScript(
  rowNumber: number,
  dados: EstabilidadeFormInput
): Promise<void> {
  await postAppsScript({
    action: 'updateEstabilidade',
    payload: {
      rowNumber,
      colaborador: dados.colaborador,
      filial: dados.filial,
      funcao: dados.funcao,
      setor: dados.setor,
      posseCipa: dados.posseCipa,
      fimMandato: dados.fimMandato,
      fimEstabilidade: dados.fimEstabilidade,
      diasRestantes: dados.diasRestantes ?? '',
      statusEstabilidade: dados.statusEstabilidade ?? '',
      reeleicao: dados.reeleicao,
    },
  });
}

export async function deleteEstabilidadeViaAppsScript(rowNumber: number): Promise<void> {
  await postAppsScript({
    action: 'deleteEstabilidade',
    rowNumber,
  });
}

