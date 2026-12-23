import type { SheetTableBlock, TrainingStatus, TreinamentoRecord } from '../types/sst';

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function norm(value: unknown): string {
  return stripAccents(String(value ?? '').trim()).toLowerCase();
}

function asText(value: unknown): string {
  return value === null || value === undefined ? '' : String(value).trim();
}

function findHeader(headers: string[], candidates: string[]): string | null {
  for (const c of candidates) {
    const exact = headers.find((h) => norm(h) === c);
    if (exact) return exact;
  }
  for (const c of candidates) {
    const partial = headers.find((h) => norm(h).includes(c));
    if (partial) return partial;
  }
  return null;
}

function extractNrTag(text: string): string {
  const match = text.match(/NR[-\s]?0*(\d+)/i);
  if (!match) return '';
  return `NR-${match[1].padStart(2, '0')}`;
}

function isAffirmativeCell(val: string): boolean {
  const n = norm(val);
  if (!n) return false;
  if (
    n === 'nao' ||
    n === 'n' ||
    n === 'false' ||
    n === '0' ||
    n === '-' ||
    n === 'n/a' ||
    n === 'na' ||
    n === 'nao aplicavel' ||
    n === 'opcional'
  ) {
    return false;
  }
  return (
    n === 'x' ||
    n === 'sim' ||
    n === 's' ||
    n === 'true' ||
    n === 'ok' ||
    n === 'obrigatorio' ||
    n === 'obrigatoria' ||
    n === '1' ||
    n.includes('obrigat') ||
    n.includes('✓') ||
    n.includes('✔') ||
    n.includes('mes') ||
    /^\d+/.test(n)
  );
}

/**
 * Many styled Google Sheets tabs have dashboard title/KPI cards on rows 1..7,
 * causing Apps Script to emit generic headers ["Coluna_1", "Coluna_2", ...] while
 * the real table header row (e.g. "Filial | Chapa | Colaborador | Setor | Função | ...")
 * sits inside `block.rows`. This helper detects and promotes that real header row cleanly.
 */
export function promoteEmbeddedHeaderRow(block: SheetTableBlock): SheetTableBlock {
  if (!block.rows.length) return block;

  const rawHeaders = (block.headers.length > 0 ? block.headers : Object.keys(block.rows[0])).filter(
    (h) => h !== '_row' && h !== '_rowNumber'
  );
  const hasGenericHeaders =
    rawHeaders.length > 0 && rawHeaders.every((h) => /^coluna_\d+$/i.test(norm(h)));

  if (!hasGenericHeaders) {
    return {
      sheetName: block.sheetName,
      headers: rawHeaders,
      rows: block.rows,
    };
  }

  const HEADER_KEYWORDS = [
    'colaborador',
    'filial',
    'chapa',
    'setor',
    'funcao',
    'funcoes',
    'cargo',
    'treinamento',
    'situacao',
    'status',
    'faltantes',
    'conformidade',
  ];

  const scanLimit = Math.min(block.rows.length, 20);
  let headerRowIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < scanLimit; i++) {
    const row = block.rows[i];
    let keywordHits = 0;
    let filledCols = 0;

    for (const colKey of rawHeaders) {
      const val = norm(row[colKey]);
      if (!val) continue;
      filledCols++;
      if (HEADER_KEYWORDS.some((kw) => val === kw || val.includes(kw))) {
        keywordHits++;
      }
    }

    // Must match at least 3 header keywords (e.g., Filial + Colaborador + Função)
    if (keywordHits >= 3) {
      const score = keywordHits * 100 + filledCols;
      if (score > bestScore) {
        bestScore = score;
        headerRowIdx = i;
      }
    }
  }

  if (headerRowIdx < 0) {
    return {
      sheetName: block.sheetName,
      headers: rawHeaders,
      rows: block.rows,
    };
  }

  const headerRow = block.rows[headerRowIdx];
  const colMapping: { rawKey: string; label: string }[] = [];
  const seenLabels = new Map<string, number>();

  for (const rawKey of rawHeaders) {
    let label = asText(headerRow[rawKey]);
    if (!label) continue;
    const count = seenLabels.get(label) ?? 0;
    seenLabels.set(label, count + 1);
    if (count > 0) {
      label = `${label} (${count + 1})`;
    }
    colMapping.push({ rawKey, label });
  }

  const promotedHeaders = colMapping.map((m) => m.label);
  const promotedRows: Record<string, string | number>[] = [];

  for (let i = headerRowIdx + 1; i < block.rows.length; i++) {
    const src = block.rows[i];
    const out: Record<string, string | number> = {};
    let hasAnyValue = false;

    for (const { rawKey, label } of colMapping) {
      const val = src[rawKey];
      const text = asText(val);
      if (text !== '') hasAnyValue = true;
      out[label] = typeof val === 'number' ? val : text;
    }

    if (hasAnyValue) {
      if (src._row !== undefined) out._row = src._row;
      promotedRows.push(out);
    }
  }

  return {
    sheetName: block.sheetName,
    headers: promotedHeaders,
    rows: promotedRows,
  };
}

// =========================================================================
// 1. MATRIZ OBRIGATÓRIA (Treinamentos obrigatórios por cargo e função)
// =========================================================================
export interface MandatoryTrainingItem {
  treinamento: string;
  norma: string;
  validade: string;
  cargaHoraria: string;
  detalhe: string;
}

export interface MandatoryRoleGroup {
  key: string;
  cargo: string;
  setor: string;
  treinamentos: MandatoryTrainingItem[];
}

const META_HEADERS_OBRIGATORIA = [
  'cargo',
  'funcao',
  'funcoes',
  'funcoes aplicaveis',
  'setor',
  'secao',
  'area',
  'filial',
  'unidade',
  'departamento',
  'observacao',
  'observacoes',
  'obs',
  'total',
  'qtd',
  'qtd. obrigatorios',
  'quantidade',
  'status',
];

export function parseMatrizObrigatoria(rawBlock: SheetTableBlock): MandatoryRoleGroup[] {
  const block = promoteEmbeddedHeaderRow(rawBlock);
  if (!block.rows.length) return [];
  const headers = block.headers.length > 0 ? block.headers : Object.keys(block.rows[0]);

  const cargoCol = findHeader(headers, [
    'funcoes aplicaveis',
    'cargo / funcao',
    'cargo/funcao',
    'funcoes',
    'funcao',
    'cargo',
  ]);
  const setorCol = findHeader(headers, ['setor', 'secao', 'area', 'departamento']);
  const trainingCol = findHeader(headers, [
    'treinamentos obrigatorios',
    'treinamento obrigatorio',
    'treinamento',
    'curso',
    'capacitacao',
  ]);
  const normaCol =
    headers.find((h) => {
      const nh = norm(h);
      return (
        nh === 'norma' ||
        nh === 'normas' ||
        nh === 'nr' ||
        nh === 'nrs' ||
        nh === 'norma regulamentadora'
      );
    }) ?? null;
  const validadeCol = findHeader(headers, ['validade', 'periodicidade', 'reciclagem']);
  const cargaCol = findHeader(headers, ['carga horaria', 'carga', 'horas']);
  const obrigCol =
    headers.find((h) => {
      const nh = norm(h);
      return nh === 'obrigatorio' || nh === 'obrigatoria' || nh === 'aplicavel';
    }) ?? null;

  const nrMatrixHeaderCount = headers.filter((h) => /\bnr[-\s]?\d+/i.test(h)).length;

  const groups = new Map<string, MandatoryRoleGroup>();

  const ensureGroup = (cargo: string, setor: string): MandatoryRoleGroup => {
    const cleanCargo = cargo || 'Geral';
    const cleanSetor = setor || '';
    const key = `${norm(cleanSetor)}|${norm(cleanCargo)}`;
    let g = groups.get(key);
    if (!g) {
      g = { key, cargo: cleanCargo, setor: cleanSetor, treinamentos: [] };
      groups.set(key, g);
    }
    return g;
  };

  // Case A: Row-based format (has explicit Treinamento or generic Norma column and is not a multi-NR cross-tab)
  if ((trainingCol || normaCol) && nrMatrixHeaderCount < 2) {
    let lastCargo = '';
    let lastSetor = '';
    for (const row of block.rows) {
      const rawCargo = cargoCol ? asText(row[cargoCol]) : '';
      const rawSetor = setorCol ? asText(row[setorCol]) : '';
      if (rawCargo) lastCargo = rawCargo;
      if (rawSetor) lastSetor = rawSetor;

      if (obrigCol) {
        const obVal = asText(row[obrigCol]);
        if (obVal && !isAffirmativeCell(obVal)) continue;
      }

      const rawTr = trainingCol ? asText(row[trainingCol]) : '';
      const rawNr = normaCol ? asText(row[normaCol]) : '';
      if (!rawTr && !rawNr) continue;

      const sourceStr = rawTr || rawNr;
      const splitItems =
        sourceStr.includes(';') || sourceStr.includes('\n')
          ? sourceStr
              .split(/[;\n]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : sourceStr
              .split(/[,]+/)
              .map((s) => s.trim())
              .filter(Boolean);

      const group = ensureGroup(rawCargo || lastCargo, rawSetor || lastSetor);
      for (const itemName of splitItems) {
        const derivedNorma = rawNr || extractNrTag(itemName);
        const exists = group.treinamentos.some(
          (t) => norm(t.treinamento) === norm(itemName) && norm(t.norma) === norm(derivedNorma)
        );
        if (!exists) {
          group.treinamentos.push({
            treinamento: itemName,
            norma: derivedNorma,
            validade: validadeCol ? asText(row[validadeCol]) : '',
            cargaHoraria: cargaCol ? asText(row[cargaCol]) : '',
            detalhe: '',
          });
        }
      }
    }
  } else {
    // Case B: Cross-tab matrix (rows = Cargo/Função, columns = NRs/Treinamentos)
    const primaryCol = cargoCol || headers[0];
    const matrixCols = headers.filter((h) => {
      if (h === primaryCol || h === setorCol) return false;
      const nh = norm(h);
      if (!nh || nh.startsWith('coluna_')) return false;
      return !META_HEADERS_OBRIGATORIA.some((m) => nh === m);
    });

    for (const row of block.rows) {
      const cargo = asText(row[primaryCol]);
      const setor = setorCol ? asText(row[setorCol]) : '';
      if (!cargo) continue;

      const group = ensureGroup(cargo, setor);
      for (const col of matrixCols) {
        const val = asText(row[col]);
        if (isAffirmativeCell(val)) {
          const validade = /^\d+\s*(mes|ano|m\b|a\b)/i.test(val) ? val : '';
          group.treinamentos.push({
            treinamento: col,
            norma: extractNrTag(col),
            validade,
            cargaHoraria: '',
            detalhe: !validade && !['x', 'sim', 's', 'true', 'ok', '1'].includes(norm(val)) ? val : '',
          });
        }
      }
    }
  }

  return Array.from(groups.values())
    .filter((g) => g.treinamentos.length > 0)
    .sort((a, b) => a.setor.localeCompare(b.setor, 'pt-BR') || a.cargo.localeCompare(b.cargo, 'pt-BR'));
}

// =========================================================================
// 2. MATRIZ COLABORADORES (Nome do colaborador + quais treinamentos faltam)
// =========================================================================
export interface CollaboratorGapItem {
  id: string;
  colaborador: string;
  chapa: string;
  filial: string;
  cargo: string;
  setor: string;
  faltantes: string[];
  aVencer: string[];
  concluidos: string[];
  compliancePct: number;
  statusResumo: 'Em Dia' | 'A Vencer' | 'Pendente';
}

const META_HEADERS_COLAB = [
  'colaborador',
  'nome',
  'funcionario',
  'chapa',
  'matricula',
  'filial',
  'unidade',
  'cargo',
  'funcao',
  'setor',
  'secao',
  'area',
  'admissao',
  'data admissao',
  'situacao',
  'status',
  'status geral',
  'pendencias',
  'faltantes',
  'falta',
  'total',
  'qtd',
  'concluidos',
  'percentual',
  '%',
  '% conformidade',
  'conformidade',
  'observacao',
  'observacoes',
];

function classifyMatrixCell(val: string): 'ok' | 'warn' | 'missing' | 'na' {
  const n = norm(val);
  if (!n || n === '-' || n === 'n/a' || n === 'na' || n === 'nao aplicavel' || n === 'isento') {
    return 'na';
  }
  // "Assinatura Pendente" means training was taken, only signature is pending -> warn (not missing!)
  if (
    n.includes('assinatura') ||
    n.includes('vencer') ||
    n.includes('atencao') ||
    n.includes('proximo') ||
    n.includes('agendad')
  ) {
    return 'warn';
  }
  if (
    n.includes('falta') ||
    n.includes('pendente') ||
    n.includes('vencid') ||
    n.includes('atrasad') ||
    n.includes('treinar') ||
    n.includes('nao realizado') ||
    n === 'nao' ||
    n === 'x' ||
    n === '0' ||
    n === 'false' ||
    n.includes('✖') ||
    n.includes('❌')
  ) {
    return 'missing';
  }
  if (
    n.includes('em dia') ||
    n.includes('ok') ||
    n.includes('realizad') ||
    n.includes('concluid') ||
    n.includes('valid') ||
    n === 'sim' ||
    n === 'true' ||
    n === '1' ||
    n.includes('✓') ||
    n.includes('✔') ||
    n.includes('✅') ||
    /^\d{2}\/\d{2}\/\d{4}$/.test(n)
  ) {
    return 'ok';
  }
  return 'na';
}

export function parseMatrizColaboradores(rawBlock: SheetTableBlock): CollaboratorGapItem[] {
  const block = promoteEmbeddedHeaderRow(rawBlock);
  if (!block.rows.length) return [];
  const headers = block.headers.length > 0 ? block.headers : Object.keys(block.rows[0]);

  const colabCol =
    findHeader(headers, ['colaborador', 'nome do colaborador', 'funcionario', 'nome']) ||
    headers[0];
  const chapaCol = findHeader(headers, ['chapa', 'matricula']);
  const filialCol = findHeader(headers, ['filial', 'unidade', 'loja']);
  const cargoCol = findHeader(headers, ['cargo / funcao', 'funcao', 'cargo']);
  const setorCol = findHeader(headers, ['setor', 'secao', 'area']);
  const missingListCol = findHeader(headers, [
    'treinamentos faltantes',
    'faltantes',
    'falta treinar',
    'pendencias',
    'pendentes',
    'treinamento pendente',
    'falta',
  ]);
  const completedListCol = findHeader(headers, [
    'treinamentos realizados',
    'concluidos',
    'realizados',
    'em dia',
  ]);
  const singleTrainingCol = findHeader(headers, ['treinamento', 'curso', 'norma']);
  const statusCol = findHeader(headers, ['status', 'situacao']);

  // Columns that represent individual NRs / trainings in a cross-tab matrix
  const matrixCols = headers.filter((h) => {
    if (
      h === colabCol ||
      h === chapaCol ||
      h === filialCol ||
      h === cargoCol ||
      h === setorCol ||
      h === missingListCol ||
      h === completedListCol ||
      h === '_row'
    ) {
      return false;
    }
    const nh = norm(h);
    if (!nh || nh.startsWith('coluna_')) return false;
    return !META_HEADERS_COLAB.some((m) => nh === m || nh.startsWith(m + ' '));
  });

  const grouped = new Map<string, CollaboratorGapItem>();

  block.rows.forEach((row, idx) => {
    const colaborador = asText(row[colabCol]);
    if (!colaborador || norm(colaborador) === 'colaborador') return;

    const rawChapa = chapaCol ? asText(row[chapaCol]) : '';
    const chapa = rawChapa && rawChapa !== '-' && rawChapa !== '0' ? rawChapa : '';
    const filial = filialCol ? asText(row[filialCol]) : '';
    const cargo = cargoCol ? asText(row[cargoCol]) : '';
    const setor = setorCol ? asText(row[setorCol]) : '';
    const key = chapa
      ? `chapa:${norm(chapa)}|${norm(setor)}|${norm(colaborador)}`
      : `${norm(filial)}|${norm(setor)}|${norm(colaborador)}`;

    let item = grouped.get(key);
    if (!item) {
      item = {
        id: `${idx}-${key}`,
        colaborador,
        chapa,
        filial,
        cargo,
        setor,
        faltantes: [],
        aVencer: [],
        concluidos: [],
        compliancePct: 100,
        statusResumo: 'Em Dia',
      };
      grouped.set(key, item);
    }

    // 1. Explicit list of missing trainings in a text column (skip purely numeric count columns!)
    if (missingListCol) {
      const rawMissing = asText(row[missingListCol]);
      const nRaw = norm(rawMissing);
      if (
        rawMissing &&
        !/^\d+$/.test(nRaw) &&
        nRaw !== 'nenhum' &&
        nRaw !== 'em dia' &&
        nRaw !== 'ok' &&
        nRaw !== '-'
      ) {
        const parts = rawMissing
          .split(/[;\n,|]+/)
          .map((p) => p.trim())
          .filter(Boolean);
        for (const p of parts) {
          if (!item.faltantes.includes(p)) item.faltantes.push(p);
        }
      }
    }

    if (completedListCol) {
      const rawOk = asText(row[completedListCol]);
      if (rawOk && !/^\d+$/.test(norm(rawOk)) && norm(rawOk) !== '-') {
        const parts = rawOk
          .split(/[;\n,|]+/)
          .map((p) => p.trim())
          .filter(Boolean);
        for (const p of parts) {
          if (!item.concluidos.includes(p)) item.concluidos.push(p);
        }
      }
    }

    // 2. One row per (colaborador, treinamento, status)
    if (!missingListCol && singleTrainingCol && statusCol && matrixCols.length <= 2) {
      const trName = asText(row[singleTrainingCol]);
      const stVal = asText(row[statusCol]);
      if (trName) {
        const cls = classifyMatrixCell(stVal);
        if (cls === 'missing' && !item.faltantes.includes(trName)) item.faltantes.push(trName);
        else if (cls === 'warn' && !item.aVencer.includes(trName)) item.aVencer.push(trName);
        else if (cls === 'ok' && !item.concluidos.includes(trName)) item.concluidos.push(trName);
      }
    } else if (matrixCols.length > 0) {
      // 3. Cross-tab matrix columns (e.g. NR-01, NR-06, NR-11, NR-12, ...)
      for (const col of matrixCols) {
        const val = asText(row[col]);
        const cls = classifyMatrixCell(val);
        if (cls === 'missing' && !item.faltantes.includes(col)) item.faltantes.push(col);
        else if (cls === 'warn' && !item.aVencer.includes(col)) item.aVencer.push(col);
        else if (cls === 'ok' && !item.concluidos.includes(col)) item.concluidos.push(col);
      }
    }
  });

  const results = Array.from(grouped.values()).map((item) => {
    const totalApplicable =
      item.faltantes.length + item.aVencer.length + item.concluidos.length;
    const compliancePct =
      totalApplicable > 0
        ? Math.round((item.concluidos.length / totalApplicable) * 100)
        : item.faltantes.length > 0
          ? 0
          : 100;
    const statusResumo: CollaboratorGapItem['statusResumo'] =
      item.faltantes.length > 0
        ? 'Pendente'
        : item.aVencer.length > 0
          ? 'A Vencer'
          : 'Em Dia';

    return {
      ...item,
      compliancePct,
      statusResumo,
    };
  });

  return results.sort((a, b) => {
    if (b.faltantes.length !== a.faltantes.length) {
      return b.faltantes.length - a.faltantes.length;
    }
    if (b.aVencer.length !== a.aVencer.length) {
      return b.aVencer.length - a.aVencer.length;
    }
    return a.colaborador.localeCompare(b.colaborador, 'pt-BR');
  });
}

export function formatMissingTrainingsCopyList(items: CollaboratorGapItem[]): string {
  const withGaps = items.filter((i) => i.faltantes.length > 0);
  if (withGaps.length === 0) return 'Nenhum colaborador com treinamento faltante.';
  return withGaps
    .map((item) => {
      const meta = [item.filial, item.cargo].filter(Boolean).join(' · ');
      const header = meta ? `${item.colaborador} (${meta})` : item.colaborador;
      return `${header}\n  Falta: ${item.faltantes.join('; ')}`;
    })
    .join('\n\n');
}

// =========================================================================
// 3. KANBAN DE TREINAMENTOS DE SST
//    Faltante -> relatorio_filial (ou matriz_colaboradores / kanban_sst)
//    Pendente -> base (assinado === false)
//    Assinado -> base (assinado === true)
// =========================================================================
export interface KanbanTrainingCard {
  id: string;
  titulo: string;
  subtitulo: string;
  colaborador: string;
  chapa: string;
  treinamento: string;
  norma: string;
  filial: string;
  cargo: string;
  setor: string;
  prazo: string;
  prioridade: string;
  detalhes: string[];
  baseRecord?: TreinamentoRecord;
}

export interface KanbanLane {
  key: string;
  title: string;
  tone: 'danger' | 'warn' | 'info' | 'success';
  cards: KanbanTrainingCard[];
}

function laneTone(title: string): KanbanLane['tone'] {
  const n = norm(title);
  if (
    n.includes('falta') ||
    n.includes('vencid') ||
    n.includes('atras') ||
    n.includes('urgente') ||
    n.includes('a fazer') ||
    n.includes('nao iniciado')
  ) {
    return 'danger';
  }
  if (
    n.includes('pendente') ||
    n.includes('vencer') ||
    n.includes('agendad') ||
    n.includes('turma') ||
    n.includes('planej')
  ) {
    return 'warn';
  }
  if (
    n.includes('assinad') ||
    n.includes('concluid') ||
    n.includes('treinad') ||
    n.includes('em dia') ||
    n.includes('feito')
  ) {
    return 'success';
  }
  return 'info';
}

export function parseKanbanSst(rawBlock: SheetTableBlock): KanbanLane[] {
  const block = promoteEmbeddedHeaderRow(rawBlock);
  if (!block.rows.length) return [];
  const headers = block.headers.length > 0 ? block.headers : Object.keys(block.rows[0]);

  const statusCol = findHeader(headers, [
    'status',
    'etapa',
    'fase',
    'coluna',
    'kanban',
    'situacao',
    'estagio',
  ]);
  const colabCol = findHeader(headers, ['colaborador', 'nome', 'funcionario', 'quem']);
  const chapaCol = findHeader(headers, ['chapa', 'matricula']);
  const trCol = findHeader(headers, ['treinamento', 'curso', 'norma', 'pendente', 'falta']);
  const filialCol = findHeader(headers, ['filial', 'unidade', 'loja']);
  const cargoCol = findHeader(headers, ['cargo', 'funcao']);
  const setorCol = findHeader(headers, ['setor', 'secao', 'area']);
  const prazoCol = findHeader(headers, ['prazo', 'vencimento', 'data', 'previsao']);
  const prioCol = findHeader(headers, ['prioridade', 'urgencia', 'risco']);

  const lanesMap = new Map<string, KanbanLane>();

  const ensureLane = (title: string): KanbanLane => {
    const clean = title.trim() || 'Faltante';
    const key = norm(clean);
    let lane = lanesMap.get(key);
    if (!lane) {
      lane = { key, title: clean, tone: laneTone(clean), cards: [] };
      lanesMap.set(key, lane);
    }
    return lane;
  };

  if (statusCol || (colabCol && trCol)) {
    block.rows.forEach((row, idx) => {
      const laneName = statusCol ? asText(row[statusCol]) || 'Faltante' : 'Faltante';
      const colaborador = colabCol ? asText(row[colabCol]) : '';
      const chapa = chapaCol ? asText(row[chapaCol]) : '';
      const treinamento = trCol ? asText(row[trCol]) : '';
      const filial = filialCol ? asText(row[filialCol]) : '';
      const cargo = cargoCol ? asText(row[cargoCol]) : '';
      const setor = setorCol ? asText(row[setorCol]) : '';
      const prazo = prazoCol ? asText(row[prazoCol]) : '';
      const prioridade = prioCol ? asText(row[prioCol]) : '';

      const titulo = colaborador || treinamento || Object.values(row).map(asText).find(Boolean) || '';
      if (!titulo) return;

      const knownCols = new Set(
        [statusCol, colabCol, chapaCol, trCol, filialCol, cargoCol, setorCol, prazoCol, prioCol].filter(
          Boolean
        )
      );
      const detalhes = headers
        .filter((h) => !knownCols.has(h) && h !== '_row' && asText(row[h]))
        .slice(0, 3)
        .map((h) => `${h}: ${asText(row[h])}`);

      ensureLane(laneName).cards.push({
        id: `k-${idx}-${titulo}`,
        titulo,
        subtitulo: colaborador && treinamento ? treinamento : [cargo, setor].filter(Boolean).join(' · '),
        colaborador,
        chapa,
        treinamento,
        norma: extractNrTag(treinamento),
        filial,
        cargo,
        setor,
        prazo,
        prioridade,
        detalhes,
      });
    });
  } else {
    for (const colHeader of headers) {
      if (!colHeader || colHeader === '_row' || norm(colHeader).startsWith('coluna_')) continue;
      const lane = ensureLane(colHeader);
      block.rows.forEach((row, idx) => {
        const cellVal = asText(row[colHeader]);
        if (!cellVal) return;
        const lines = cellVal
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const titulo = lines[0] || cellVal;
        const subtitulo = lines.slice(1).join(' · ');
        lane.cards.push({
          id: `kc-${colHeader}-${idx}`,
          titulo,
          subtitulo,
          colaborador: titulo,
          chapa: '',
          treinamento: subtitulo,
          norma: extractNrTag(cellVal),
          filial: '',
          cargo: '',
          setor: '',
          prazo: '',
          prioridade: '',
          detalhes: [],
        });
      });
    }
  }

  const orderRank = (tone: KanbanLane['tone']) =>
    tone === 'danger' ? 0 : tone === 'warn' ? 1 : tone === 'info' ? 2 : 3;

  return Array.from(lanesMap.values())
    .filter((l) => l.cards.length > 0 || lanesMap.size <= 5)
    .sort((a, b) => orderRank(a.tone) - orderRank(b.tone));
}

function extractMissingCardsFromRelatorioFilial(rawBlock: SheetTableBlock): KanbanTrainingCard[] {
  const block = promoteEmbeddedHeaderRow(rawBlock);
  if (!block.rows.length) return [];
  const headers = (block.headers.length > 0 ? block.headers : Object.keys(block.rows[0])).filter(
    (h) => h !== '_row'
  );

  const colabCol = findHeader(headers, ['colaborador', 'nome do colaborador', 'funcionario', 'nome']);
  const chapaCol = findHeader(headers, ['chapa', 'matricula']);
  const filialCol = findHeader(headers, ['filial', 'unidade', 'loja']);
  const cargoCol = findHeader(headers, ['cargo / funcao', 'funcao', 'cargo']);
  const setorCol = findHeader(headers, ['setor', 'secao', 'area']);
  const faltanteCol = findHeader(headers, [
    'treinamento / norma',
    'treinamento/norma',
    'treinamentos faltantes',
    'faltantes',
    'faltante',
    'falta treinar',
    'treinamento faltante',
    'treinamento',
    'curso',
    'pendente',
    'falta',
  ]);
  const normaCol =
    headers.find((h) => {
      const nh = norm(h);
      return nh === 'norma' || nh === 'nr' || nh === 'normas';
    }) ?? null;
  const statusCol = findHeader(headers, ['situacao', 'status']);
  const prazoCol = findHeader(headers, ['prazo', 'vencimento', 'data', 'previsao']);
  const prioCol = findHeader(headers, ['prioridade', 'urgencia', 'risco']);
  const qtdCol = findHeader(headers, ['qtd', 'quantidade', 'total', 'faltam']);

  const nrMatrixCols = headers.filter(
    (h) =>
      h !== colabCol &&
      h !== chapaCol &&
      h !== filialCol &&
      h !== cargoCol &&
      h !== setorCol &&
      h !== faltanteCol &&
      h !== normaCol &&
      h !== statusCol &&
      !norm(h).startsWith('coluna_') &&
      !META_HEADERS_COLAB.some((m) => norm(h) === m || norm(h).startsWith(m + ' '))
  );

  const cards: KanbanTrainingCard[] = [];

  block.rows.forEach((row, idx) => {
    const statusVal = statusCol ? asText(row[statusCol]) : '';
    if (statusVal) {
      const cls = classifyMatrixCell(statusVal);
      if (cls === 'ok' || cls === 'na') return;
    }

    const colaborador = colabCol ? asText(row[colabCol]) : '';
    const rawChapa = chapaCol ? asText(row[chapaCol]) : '';
    const chapa = rawChapa && rawChapa !== '-' ? rawChapa : '';
    const filial = filialCol ? asText(row[filialCol]) : '';
    const cargo = cargoCol ? asText(row[cargoCol]) : '';
    const setor = setorCol ? asText(row[setorCol]) : '';
    const norma = normaCol ? asText(row[normaCol]) : '';
    const prazo = prazoCol ? asText(row[prazoCol]) : '';
    const prioridade = prioCol ? asText(row[prioCol]) : '';
    const qtd = qtdCol ? asText(row[qtdCol]) : '';

    if (!faltanteCol && nrMatrixCols.length >= 2) {
      for (const col of nrMatrixCols) {
        const val = asText(row[col]);
        const cls = classifyMatrixCell(val);
        if (cls === 'missing') {
          cards.push({
            id: `rf-mat-${idx}-${col}`,
            titulo: colaborador || filial || col,
            subtitulo: col,
            colaborador,
            chapa,
            treinamento: col,
            norma: extractNrTag(col),
            filial,
            cargo,
            setor,
            prazo,
            prioridade: prioridade || 'Faltante',
            detalhes: chapa ? [`Chapa: #${chapa}`] : [],
          });
        }
      }
      return;
    }

    const rawFaltante = faltanteCol ? asText(row[faltanteCol]) : '';
    const nFalt = norm(rawFaltante);
    if (
      rawFaltante &&
      nFalt !== 'nenhum' &&
      nFalt !== 'em dia' &&
      nFalt !== 'ok' &&
      nFalt !== '-' &&
      nFalt !== '0'
    ) {
      const items =
        rawFaltante.includes(';') || rawFaltante.includes('\n') || rawFaltante.includes('|')
          ? rawFaltante
              .split(/[;\n|]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : [rawFaltante];

      items.forEach((itemTr, subIdx) => {
        const detalhes: string[] = [];
        if (chapa) detalhes.push(`Chapa: #${chapa}`);
        if (qtd && qtd !== '0') detalhes.push(`Qtd: ${qtd}`);
        cards.push({
          id: `rf-row-${idx}-${subIdx}-${itemTr}`,
          titulo: colaborador || filial || itemTr,
          subtitulo: colaborador ? itemTr : [setor, cargo].filter(Boolean).join(' · ') || itemTr,
          colaborador,
          chapa,
          treinamento: itemTr,
          norma: norma || extractNrTag(itemTr),
          filial,
          cargo,
          setor,
          prazo,
          prioridade: prioridade || (statusVal && norm(statusVal) !== 'faltante' ? statusVal : ''),
          detalhes,
        });
      });
      return;
    }
  });

  return cards;
}

export function buildMissingCardsFromCollaboratorGaps(
  gaps: CollaboratorGapItem[]
): KanbanTrainingCard[] {
  const cards: KanbanTrainingCard[] = [];
  gaps.forEach((item) => {
    item.faltantes.forEach((tr, idx) => {
      cards.push({
        id: `gap-${item.id}-${idx}`,
        titulo: item.colaborador,
        subtitulo: tr,
        colaborador: item.colaborador,
        chapa: item.chapa,
        treinamento: tr,
        norma: extractNrTag(tr),
        filial: item.filial,
        cargo: item.cargo,
        setor: item.setor,
        prazo: '',
        prioridade: 'Faltante',
        detalhes: item.chapa ? [`Chapa: #${item.chapa}`] : [],
      });
    });
  });
  return cards;
}

/**
 * Builds the 3-column SST Training Kanban board:
 *  - Faltante: cards from relatorio_filial (or all collaborator gaps when source='matriz')
 *  - Pendente de Assinatura: records from Base_Treinamentos awaiting signature (assinado === false)
 *  - Assinado: records from Base_Treinamentos with signed attendance (assinado === true)
 */
export function buildKanbanSstBoard(
  baseRecords: TreinamentoRecord[],
  relatorioFilial: SheetTableBlock,
  kanbanSst: SheetTableBlock,
  collaboratorGaps?: CollaboratorGapItem[],
  missingSource: 'relatorio_filial' | 'matriz' = 'relatorio_filial'
): KanbanLane[] {
  let faltanteCards: KanbanTrainingCard[] = [];

  if (missingSource === 'matriz' && collaboratorGaps && collaboratorGaps.length > 0) {
    faltanteCards = buildMissingCardsFromCollaboratorGaps(collaboratorGaps);
  } else {
    faltanteCards = extractMissingCardsFromRelatorioFilial(relatorioFilial);
    if (faltanteCards.length === 0 && collaboratorGaps && collaboratorGaps.length > 0) {
      faltanteCards = buildMissingCardsFromCollaboratorGaps(collaboratorGaps);
    }
    if (faltanteCards.length === 0 && kanbanSst.rows.length > 0) {
      const parsedKanban = parseKanbanSst(kanbanSst);
      faltanteCards = parsedKanban
        .filter((l) => l.tone === 'danger')
        .flatMap((l) => l.cards);
    }
  }

  const statusRank = (s: TrainingStatus) => (s === 'Vencido' ? 0 : s === 'A Vencer' ? 1 : 2);

  const toBaseCard = (rec: TreinamentoRecord): KanbanTrainingCard => {
    const detalhes: string[] = [];
    if (rec.chapa && rec.chapa !== '-') detalhes.push(`Chapa: #${rec.chapa}`);
    if (rec.dataRealizacao) detalhes.push(`Realizado: ${rec.dataRealizacao}`);
    if (rec.responsavel) detalhes.push(`Instrutor: ${rec.responsavel}`);

    return {
      id: `base-${rec.sheetRowNumber}`,
      titulo: rec.colaborador || 'Colaborador sem nome',
      subtitulo: rec.treinamento || rec.norma,
      colaborador: rec.colaborador,
      chapa: rec.chapa,
      treinamento: rec.treinamento,
      norma: rec.norma || extractNrTag(rec.treinamento),
      filial: rec.filial,
      cargo: rec.funcao,
      setor: rec.setor,
      prazo: rec.dataVencimento || '',
      prioridade: rec.status,
      detalhes,
      baseRecord: rec,
    };
  };

  const pendenteCards = baseRecords
    .filter((r) => !r.assinado)
    .slice()
    .sort((a, b) => statusRank(a.status) - statusRank(b.status))
    .map(toBaseCard);

  const assinadoCards = baseRecords
    .filter((r) => r.assinado)
    .slice()
    .sort((a, b) => statusRank(a.status) - statusRank(b.status))
    .map(toBaseCard);

  return [
    {
      key: 'faltante',
      title: 'Faltante',
      tone: 'danger',
      cards: faltanteCards,
    },
    {
      key: 'pendente',
      title: 'Pendente de Assinatura',
      tone: 'warn',
      cards: pendenteCards,
    },
    {
      key: 'assinado',
      title: 'Assinado',
      tone: 'success',
      cards: assinadoCards,
    },
  ];
}
