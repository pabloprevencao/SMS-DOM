import type {
  AcidentesData,
  BrigadistaRecord,
  CipaData,
  EpiData,
  EstabilidadeRecord,
  ExtintorRecord,
  HidranteRecord,
  ManutencaoRecord,
  SstDataset,
  TrainingStatus,
  TreinamentoRecord,
} from '../types/sst';
import {
  calcularDiasManutencao,
  calcularVencimento,
  formatDateBr,
  formatDateIso,
  isManutencaoConcluida,
  normalizeManutencaoStatus,
} from './sstCalculations.ts';
export {
  DEFAULT_APPS_SCRIPT_URL,
  isValidAppsScriptUrl,
} from './appsScriptConfig.ts';

function asStr(val: unknown): string {
  return val === null || val === undefined ? '' : String(val).trim();
}

function asBool(val: unknown): boolean {
  if (val === true) return true;
  const s = asStr(val).toUpperCase();
  return s === 'TRUE' || s === 'SIM' || s === '1';
}

function normalizeStatus(raw: string): TrainingStatus {
  const lower = raw.toLowerCase();
  if (lower.includes('vencido')) return 'Vencido';
  if (lower.includes('vencer')) return 'A Vencer';
  return 'Em Dia';
}

function extractTableBlock(raw: unknown): {
  headers: string[];
  rows: Record<string, string | number>[];
} {
  if (!raw) return { headers: [], rows: [] };
  if (Array.isArray(raw)) {
    const rows = raw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => {
        const out: Record<string, string | number> = {};
        for (const [k, v] of Object.entries(item)) {
          if (k === '_rowNumber') continue;
          out[k] = typeof v === 'number' ? v : asStr(v);
        }
        return out;
      });
    const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
    return { headers, rows };
  }
  if (typeof raw === 'object') {
    const obj = raw as { headers?: unknown; rows?: unknown; dados?: unknown; registros?: unknown };
    const rawRows = Array.isArray(obj.rows)
      ? obj.rows
      : Array.isArray(obj.dados)
        ? obj.dados
        : Array.isArray(obj.registros)
          ? obj.registros
          : [];
    const rows = rawRows
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => {
        const out: Record<string, string | number> = {};
        for (const [k, v] of Object.entries(item)) {
          if (k === '_rowNumber') continue;
          out[k] = typeof v === 'number' ? v : asStr(v);
        }
        return out;
      });
    const headers = Array.isArray(obj.headers)
      ? obj.headers.map((h) => asStr(h)).filter(Boolean)
      : rows.length > 0
        ? Object.keys(rows[0])
        : [];
    return { headers, rows };
  }
  return { headers: [], rows: [] };
}

function normalizeManutencao(raw: unknown): ManutencaoRecord[] {
  if (!Array.isArray(raw)) return [];
  const results: ManutencaoRecord[] = [];
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const r = entry as Record<string, unknown>;
    const rowNum = Number(r.rowNumber ?? r._row ?? idx + 2);
    const dataIso = formatDateIso(asStr(r.data ?? r.Data));
    const resIso = formatDateIso(asStr(r.dataResolucao ?? r['Data de Resolução']));
    const status = normalizeManutencaoStatus(asStr(r.status ?? r.Status));
    const rawDias = r.tempoDias ?? r['Tempo (Dias)'];
    const parsedDias =
      rawDias !== '' && rawDias !== null && rawDias !== undefined && Number.isFinite(Number(rawDias))
        ? Number(rawDias)
        : calcularDiasManutencao(dataIso, isManutencaoConcluida(status) ? resIso : '');

    results.push({
      _row: Number.isFinite(rowNum) && rowNum >= 2 ? rowNum : idx + 2,
      'ID Chamado': asStr(r.id ?? r['ID Chamado']),
      Data: dataIso,
      Filial: asStr(r.filial ?? r.Filial),
      Solicitante: asStr(r.solicitante ?? r.Solicitante),
      Problema: asStr(r.problema ?? r.Problema),
      Prioridade: asStr(r.prioridade ?? r.Prioridade) || 'Média',
      Status: status,
      'Data de Resolução': resIso,
      'Tempo (Dias)': parsedDias,
      Observações: asStr(r.observacoes ?? r['Observações']),
      Foto: asStr(r.foto ?? r.Foto),
    });
  });
  return results;
}

function normalizeTreinamentos(raw: unknown): TreinamentoRecord[] {
  if (!Array.isArray(raw)) return [];
  const results: TreinamentoRecord[] = [];
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const r = entry as Record<string, unknown>;
    const rowNum = Number(r.rowNumber ?? r.sheetRowNumber ?? r._row ?? idx + 2);
    const dataRealizacao = formatDateBr(asStr(r.dataRealizacao ?? r['Data Realização']));
    const rawVal = r.validadeMeses ?? r['Validade (Meses)'];
    const validadeNum = Number(rawVal);
    const validadeMeses: number | '' =
      rawVal !== '' && rawVal !== null && rawVal !== undefined && Number.isFinite(validadeNum) && validadeNum > 0
        ? validadeNum
        : '';

    const calc = calcularVencimento(dataRealizacao, validadeMeses);
    const dataVencimento = asStr(r.dataVencimento) || calc.dataVencimento;
    const diasRestantes: number | '' =
      r.diasRestantes !== '' &&
      r.diasRestantes !== null &&
      r.diasRestantes !== undefined &&
      Number.isFinite(Number(r.diasRestantes))
        ? Number(r.diasRestantes)
        : calc.diasRestantes;
    const status = asStr(r.status) ? normalizeStatus(asStr(r.status)) : calc.status;

    results.push({
      sheetRowNumber: Number.isFinite(rowNum) && rowNum >= 2 ? rowNum : idx + 2,
      filial: asStr(r.filial ?? r.Filial),
      dataRealizacao,
      treinamento: asStr(r.treinamento ?? r.Treinamento),
      norma: asStr(r.norma ?? r.Norma),
      setor: asStr(r.setor ?? r.Setor),
      cargaHoraria: asStr(r.cargaHoraria ?? r['Carga Horária']),
      chapa: asStr(r.chapa ?? r.Chapa),
      colaborador: asStr(r.colaborador ?? r.Colaborador),
      funcao: asStr(r.funcao ?? r['Função']),
      responsavel: asStr(r.responsavel ?? r['Responsável']),
      assinado: asBool(r.assinado ?? r.Assinado),
      validadeMeses,
      dataVencimento,
      diasRestantes,
      status,
    });
  });
  return results;
}

function normalizeBrigadistas(raw: unknown): BrigadistaRecord[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { rows?: unknown }).rows)
      ? ((raw as { rows: unknown[] }).rows)
      : [];

  return arr
    .map((entry, idx): BrigadistaRecord | null => {
      if (!entry || typeof entry !== 'object') return null;
      const r = entry as Record<string, unknown>;
      const rowNumber = Number(r.rowNumber ?? r._row ?? r._rowNumber ?? idx + 2);
      const filial = asStr(r.filial ?? r['Filial']);
      const nomeCompleto = asStr(
        r.nomeCompleto ?? r['Nome Completo'] ?? r['Nome'] ?? r['Colaborador']
      );
      const setor = asStr(r.setor ?? r['Setor']);
      const funcao = asStr(r.funcao ?? r['Função'] ?? r['Funcao']);
      const dataTreinamento = formatDateBr(
        asStr(r.dataTreinamento ?? r['Data Treinamento'] ?? r['Data de Treinamento'])
      );
      const validade = formatDateBr(asStr(r.validade ?? r['Validade']));
      const statusValidade =
        asStr(r.statusValidade ?? r['Status Validade'] ?? r['Status']) || 'Válido';

      if (!nomeCompleto && !filial) return null;

      return {
        rowNumber,
        filial,
        nomeCompleto,
        setor,
        funcao,
        dataTreinamento,
        validade,
        statusValidade,
      };
    })
    .filter((item): item is BrigadistaRecord => item !== null);
}

function normalizeExtintores(raw: unknown): ExtintorRecord[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { rows?: unknown }).rows)
      ? ((raw as { rows: unknown[] }).rows)
      : [];

  return arr
    .map((entry, idx): ExtintorRecord | null => {
      if (!entry || typeof entry !== 'object') return null;
      const r = entry as Record<string, unknown>;
      const rowNumber = Number(r.rowNumber ?? r._row ?? r._rowNumber ?? idx + 2);
      const idExtintor = asStr(
        r.idExtintor ?? r['ID / Nº'] ?? r['ID Extintor'] ?? r['ID'] ?? r['Nº']
      );
      const filial = asStr(r.filial ?? r['Filial']);
      const localizacao = asStr(
        r.localizacao ?? r['Localização'] ?? r['Localização / Setor'] ?? r['Setor']
      );
      const tipo = asStr(r.tipo ?? r['Tipo']);
      const capacidade = asStr(r.capacidade ?? r['Capacidade']);
      const ultimaRecarga = formatDateBr(
        asStr(r.ultimaRecarga ?? r['Última Recarga'] ?? r['Ultima Recarga'])
      );
      const validadeRecarga = formatDateBr(
        asStr(r.validadeRecarga ?? r['Validade Recarga'])
      );
      const validadeTesteHidrostatico = formatDateBr(
        asStr(
          r.validadeTesteHidrostatico ??
            r['Validade Teste Hidrostático'] ??
            r['Teste Hidrostático']
        )
      );
      const statusInspecao =
        asStr(r.statusInspecao ?? r['Status Inspeção'] ?? r['Status Inspecao']) || 'OK';
      const statusValidade =
        asStr(r.statusValidade ?? r['Status Validade'] ?? r['Status']) || 'Válido';
      const observacoes = asStr(r.observacoes ?? r['Observações'] ?? r['Observacoes']);

      if (!idExtintor && !filial && !localizacao) return null;

      return {
        rowNumber,
        idExtintor,
        filial,
        localizacao,
        tipo,
        capacidade,
        ultimaRecarga,
        validadeRecarga,
        validadeTesteHidrostatico,
        statusInspecao,
        statusValidade,
        observacoes,
      };
    })
    .filter((item): item is ExtintorRecord => item !== null);
}

function normalizeHidrantes(raw: unknown): HidranteRecord[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { rows?: unknown }).rows)
      ? ((raw as { rows: unknown[] }).rows)
      : [];

  return arr
    .map((entry, idx): HidranteRecord | null => {
      if (!entry || typeof entry !== 'object') return null;
      const r = entry as Record<string, unknown>;
      const rowNumber = Number(r.rowNumber ?? r._row ?? r._rowNumber ?? idx + 2);
      const idHidrante = asStr(
        r.idHidrante ?? r['ID / Nº'] ?? r['ID Hidrante'] ?? r['ID'] ?? r['Nº']
      );
      const filial = asStr(r.filial ?? r['Filial']);
      const localizacao = asStr(
        r.localizacao ?? r['Localização'] ?? r['Localização / Setor'] ?? r['Setor']
      );
      const tipoMangueira = asStr(r.tipoMangueira ?? r['Tipo Mangueira'] ?? r['Tipo de Mangueira']);
      const comprimento = asStr(r.comprimento ?? r['Comprimento']);
      const diametro = asStr(r.diametro ?? r['Diâmetro'] ?? r['Diametro']);
      const tipoEsguicho = asStr(r.tipoEsguicho ?? r['Tipo de Esguicho'] ?? r['Tipo Esguicho']);
      const chaveStorz = asStr(r.chaveStorz ?? r['Chave Storz']);
      const ultimoTesteHidrostatico = formatDateBr(
        asStr(
          r.ultimoTesteHidrostatico ??
            r['Último Teste Hidrostático'] ??
            r['Ultimo Teste Hidrostatico']
        )
      );
      const validadeTeste = formatDateBr(
        asStr(r.validadeTeste ?? r['Validade Teste'] ?? r['Validade Teste Hidrostático'])
      );
      const statusInspecao =
        asStr(r.statusInspecao ?? r['Status Inspeção'] ?? r['Status Inspecao']) || 'OK';
      const statusValidade =
        asStr(r.statusValidade ?? r['Status Validade'] ?? r['Status']) || 'Válido';
      const observacoes = asStr(r.observacoes ?? r['Observações'] ?? r['Observacoes']);

      if (!idHidrante && !filial && !localizacao) return null;

      return {
        rowNumber,
        idHidrante,
        filial,
        localizacao,
        tipoMangueira,
        comprimento,
        diametro,
        tipoEsguicho,
        chaveStorz,
        ultimoTesteHidrostatico,
        validadeTeste,
        statusInspecao,
        statusValidade,
        observacoes,
      };
    })
    .filter((item): item is HidranteRecord => item !== null);
}

function normalizeEstabilidade(raw: unknown): EstabilidadeRecord[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { rows?: unknown }).rows)
      ? ((raw as { rows: unknown[] }).rows)
      : [];

  return arr
    .map((entry, idx): EstabilidadeRecord | null => {
      if (!entry || typeof entry !== 'object') return null;
      const r = entry as Record<string, unknown>;
      const rowNumber = Number(r.rowNumber ?? r._row ?? r._rowNumber ?? idx + 2);
      const colaborador = asStr(
        r.colaborador ?? r['Colaborador'] ?? r['Nome'] ?? r['Nome Completo']
      );
      const filial = asStr(r.filial ?? r['Filial'] ?? r['Unidade']);
      const funcao = asStr(r.funcao ?? r['Função'] ?? r['Funcao'] ?? r['Cargo']);
      const setor = asStr(r.setor ?? r['Setor']);
      const posseCipa = formatDateBr(
        asStr(r.posseCipa ?? r['Posse CIPA'] ?? r['Data Posse'] ?? r['Posse'])
      );
      const fimMandato = formatDateBr(
        asStr(r.fimMandato ?? r['Fim Mandato'] ?? r['Fim do Mandato'] ?? r['Término Mandato'])
      );
      const fimEstabilidade = formatDateBr(
        asStr(
          r.fimEstabilidade ??
            r['Fim Estabilidade'] ??
            r['Fim da Estabilidade'] ??
            r['Término Estabilidade']
        )
      );
      const rawDias = r.diasRestantes ?? r['Dias Restantes'] ?? r['Dias'];
      const diasRestantes: number | string =
        typeof rawDias === 'number' && Number.isFinite(rawDias) ? rawDias : asStr(rawDias);
      const statusEstabilidade = asStr(
        r.statusEstabilidade ?? r['Status Estabilidade'] ?? r['Status']
      );
      const reeleicao = asStr(r.reeleicao ?? r['Reeleição'] ?? r['Reeleicao']);

      if (!colaborador && !filial && !setor) return null;

      return {
        rowNumber: Number.isFinite(rowNumber) && rowNumber >= 2 ? rowNumber : idx + 2,
        colaborador,
        filial,
        funcao,
        setor,
        posseCipa,
        fimMandato,
        fimEstabilidade,
        diasRestantes,
        statusEstabilidade,
        reeleicao,
      };
    })
    .filter((item): item is EstabilidadeRecord => item !== null);
}

export function normalizeAppsScriptDataset(payload: unknown): SstDataset {
  const root =
    payload && typeof payload === 'object'
      ? ((payload as { data?: unknown }).data ?? payload)
      : {};
  const obj = (root && typeof root === 'object' ? root : {}) as Record<string, unknown>;

  const cipaRaw = (obj.cipa && typeof obj.cipa === 'object' ? obj.cipa : {}) as Record<string, unknown>;
  const cipa: CipaData = {
    cronograma: extractTableBlock(cipaRaw.cronograma).rows,
    calendario: extractTableBlock(cipaRaw.calendario).rows,
    alertas: extractTableBlock(cipaRaw.alertas).rows,
  };

  const acidRaw = (
    obj.acidentes && typeof obj.acidentes === 'object' ? obj.acidentes : {}
  ) as Record<string, unknown>;
  const controleBlock = extractTableBlock(acidRaw.controle ?? acidRaw.registros);
  const cadastroBlock = extractTableBlock(acidRaw.cadastro ?? acidRaw.opcoesCadastro);
  const dashBlock = extractTableBlock(acidRaw.dashboard ?? acidRaw.calcDashboard);
  const acidentes: AcidentesData = {
    headers: controleBlock.headers,
    registros: controleBlock.rows,
    opcoesCadastro: cadastroBlock.rows,
    calcDashboard: dashBlock.rows,
  };

  const epiBlock = extractTableBlock(obj.epi);
  const epi: EpiData = {
    headers: epiBlock.headers,
    dados: epiBlock.rows,
  };

  const trRaw = obj.treinamentos;
  const trObj =
    trRaw && !Array.isArray(trRaw) && typeof trRaw === 'object'
      ? (trRaw as Record<string, unknown>)
      : null;

  const baseTreinamentosRaw = Array.isArray(trRaw)
    ? trRaw
    : trObj
      ? (trObj.base ?? trObj.rows ?? trObj.dados ?? [])
      : [];

  const extrasRaw =
    obj.treinamentosExtras && typeof obj.treinamentosExtras === 'object'
      ? (obj.treinamentosExtras as Record<string, unknown>)
      : null;

  const hasNestedExtras = Boolean(
    trObj &&
      ('matriz_Obrigatoria' in trObj ||
        'matrizObrigatoria' in trObj ||
        'matriz_colaboradores' in trObj ||
        'matrizColaboradores' in trObj ||
        'relatorio_filial' in trObj ||
        'relatorioFilial' in trObj ||
        'kanban_sst' in trObj ||
        'kanbanSst' in trObj)
  );

  const extractNamedBlock = (raw: unknown, fallbackName: string) => {
    const block = extractTableBlock(raw);
    const sheetName =
      raw && typeof raw === 'object' && typeof (raw as { sheetName?: unknown }).sheetName === 'string'
        ? String((raw as { sheetName: string }).sheetName)
        : fallbackName;
    return { sheetName, headers: block.headers, rows: block.rows };
  };

  const treinamentosExtras = {
    synced: Boolean(hasNestedExtras || extrasRaw),
    error: typeof obj.treinamentosError === 'string' ? obj.treinamentosError : undefined,
    matrizObrigatoria: extractNamedBlock(
      trObj?.matriz_Obrigatoria ??
        trObj?.matrizObrigatoria ??
        extrasRaw?.matriz_Obrigatoria ??
        extrasRaw?.matrizObrigatoria,
      'matriz_Obrigatoria'
    ),
    matrizColaboradores: extractNamedBlock(
      trObj?.matriz_colaboradores ??
        trObj?.matrizColaboradores ??
        extrasRaw?.matriz_colaboradores ??
        extrasRaw?.matrizColaboradores,
      'matriz_colaboradores'
    ),
    relatorioFilial: extractNamedBlock(
      trObj?.relatorio_filial ??
        trObj?.relatorioFilial ??
        extrasRaw?.relatorio_filial ??
        extrasRaw?.relatorioFilial,
      'relatorio_filial'
    ),
    kanbanSst: extractNamedBlock(
      trObj?.kanban_sst ??
        trObj?.kanbanSst ??
        extrasRaw?.kanban_sst ??
        extrasRaw?.kanbanSst,
      'Kanban de Treinamentos de SST'
    ),
  };

  return {
    manutencao: normalizeManutencao(obj.manutencao),
    treinamentos: normalizeTreinamentos(baseTreinamentosRaw),
    treinamentosExtras,
    cipa,
    estabilidade: normalizeEstabilidade(obj.estabilidade ?? cipaRaw.estabilidade),
    acidentes,
    epi,
    brigadistas: normalizeBrigadistas(obj.brigadistas),
    extintores: normalizeExtintores(obj.extintores),
    hidrantes: normalizeHidrantes(obj.hidrantes),
    meta: {
      treinamentosSheetName: 'Base_Treinamentos',
      treinamentosSheetId: null,
      manutencaoSheetName: 'Base_Manutencao',
      acidentesSheetName: 'Base_Controle_CAT',
      epiSheetName: 'EPI_por_Funcao',
      brigadistasSheetName: 'Brigadistas',
      extintoresSheetName: 'Extintores',
      hidrantesSheetName: 'Hidrantes',
      estabilidadeSheetName: 'Estabilidade CIPA',
    },
  };
}
