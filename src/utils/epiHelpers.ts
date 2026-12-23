import type { EpiData } from '../types/sst';

export interface NormalizedEpiItem {
  id: string;
  setor: string;
  cargo: string;
  numeroEpi: string;
  epi: string;
  ca: string;
  fabricante: string;
  raw: Record<string, string | number>;
}

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function findFieldValue(
  row: Record<string, string | number>,
  matchers: string[]
): string {
  const entries = Object.entries(row);
  for (const matcher of matchers) {
    const found = entries.find(([k]) => stripAccents(k).toLowerCase().trim() === matcher);
    if (found && String(found[1] ?? '').trim() !== '') {
      return String(found[1]).trim();
    }
  }
  for (const matcher of matchers) {
    const found = entries.find(([k]) => stripAccents(k).toLowerCase().includes(matcher));
    if (found && String(found[1] ?? '').trim() !== '') {
      return String(found[1]).trim();
    }
  }
  return '';
}

function parseEpiNumberAndName(raw: string): { numeroEpi: string; epi: string } {
  const trimmed = String(raw || '').trim();
  const match = trimmed.match(/^(\d+)\s*[-–—]\s*(.+)$/);
  if (match) {
    return { numeroEpi: match[1].trim(), epi: match[2].trim() };
  }
  return { numeroEpi: '', epi: trimmed };
}

export function normalizeEpiRows(data: EpiData): NormalizedEpiItem[] {
  // Detect 3-column merged-cell layout (e.g. Coluna_1/Coluna_2/Coluna_3 with row "SEÇÃO | FUNÇÃO | EPI´S")
  const headerRowIdx = data.dados.findIndex((row) => {
    const vals = Object.values(row).map((v) => stripAccents(String(v ?? '')).toLowerCase().trim());
    return vals.some((v) => v === 'secao' || v === 'setor') &&
      vals.some((v) => v === 'funcao' || v === 'cargo') &&
      vals.some((v) => v.includes('epi'));
  });

  if (headerRowIdx >= 0) {
    const headerRow = data.dados[headerRowIdx];
    const entries = Object.entries(headerRow);
    const setorCol =
      entries.find(([, v]) => {
        const s = stripAccents(String(v ?? '')).toLowerCase().trim();
        return s === 'secao' || s === 'setor';
      })?.[0] || data.headers[0];
    const cargoCol =
      entries.find(([, v]) => {
        const s = stripAccents(String(v ?? '')).toLowerCase().trim();
        return s === 'funcao' || s === 'cargo';
      })?.[0] || data.headers[1];
    const epiCol =
      entries.find(([, v]) => stripAccents(String(v ?? '')).toLowerCase().includes('epi'))?.[0] ||
      data.headers[2];
    const caCol = entries.find(([, v]) => {
      const s = stripAccents(String(v ?? '')).toLowerCase().trim();
      return s === 'ca' || s === 'c.a.' || s.includes('aprovacao');
    })?.[0];
    const fabCol = entries.find(([, v]) => {
      const s = stripAccents(String(v ?? '')).toLowerCase().trim();
      return s.includes('fabricante') || s.includes('marca');
    })?.[0];

    const items: NormalizedEpiItem[] = [];
    let currentSetor = '';
    let currentCargos: string[] = [];

    for (let i = headerRowIdx + 1; i < data.dados.length; i++) {
      const row = data.dados[i];
      const rawSetor = String(row[setorCol] ?? '').trim();
      const rawCargo = String(row[cargoCol] ?? '').trim();
      const rawEpi = String(row[epiCol] ?? '').trim();
      const rawCa = caCol ? String(row[caCol] ?? '').trim() : '';
      const rawFab = fabCol ? String(row[fabCol] ?? '').trim() : '';

      if (rawSetor) {
        currentSetor = rawSetor;
      }
      if (rawCargo) {
        currentCargos = rawCargo
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean);
      }

      if (!rawEpi) continue;
      const { numeroEpi, epi } = parseEpiNumberAndName(rawEpi);
      const cargosToEmit = currentCargos.length > 0 ? currentCargos : ['Geral'];

      cargosToEmit.forEach((cargo, cIdx) => {
        items.push({
          id: `${i}-${cIdx}-${numeroEpi}-${epi}`,
          setor: currentSetor,
          cargo,
          numeroEpi,
          epi,
          ca: rawCa,
          fabricante: rawFab,
          raw: {
            Setor: currentSetor,
            'Função': cargo,
            'Nº EPI': numeroEpi,
            EPI: epi,
            CA: rawCa,
            Fabricante: rawFab,
          },
        });
      });
    }
    return items;
  }

  return data.dados.map((row, idx) => {
    const setor = findFieldValue(row, [
      'setor (secao)',
      'setor',
      'secao',
      'area',
      'departamento',
    ]);
    const cargo = findFieldValue(row, [
      'cargo (funcao)',
      'funcao',
      'cargo',
    ]);
    const numeroEpiRaw = findFieldValue(row, [
      'nº epi',
      'n° epi',
      'no epi',
      'numero epi',
      'num epi',
      'nº',
      'n°',
      'codigo',
    ]);
    const epiRaw = findFieldValue(row, [
      'epi',
      'equipamento',
      'descricao',
      'nome do epi',
    ]);
    const parsedEpi = numeroEpiRaw ? { numeroEpi: numeroEpiRaw, epi: epiRaw } : parseEpiNumberAndName(epiRaw);
    const ca = findFieldValue(row, [
      'ca (certificado de aprovacao)',
      'ca',
      'c.a.',
      'c.a',
      'certificado de aprovacao',
    ]);
    const fabricante = findFieldValue(row, [
      'fabricante',
      'marca',
      'fornecedor',
    ]);

    return {
      id: `${idx}-${parsedEpi.numeroEpi}-${parsedEpi.epi}`,
      setor,
      cargo,
      numeroEpi: parsedEpi.numeroEpi,
      epi: parsedEpi.epi,
      ca,
      fabricante,
      raw: row,
    };
  });
}

export interface EpiStats {
  totalRegistros: number;
  setores: string[];
  cargos: string[];
  uniqueEpis: {
    epi: string;
    numeroEpi: string;
    ca: string;
    fabricante: string;
  }[];
}

export function computeEpiStats(items: NormalizedEpiItem[]): EpiStats {
  const setoresSet = new Set<string>();
  const cargosSet = new Set<string>();
  const epiMap = new Map<
    string,
    { epi: string; numeroEpi: string; ca: string; fabricante: string }
  >();

  for (const item of items) {
    if (item.setor) setoresSet.add(item.setor);
    if (item.cargo) cargosSet.add(item.cargo);
    if (item.epi) {
      const key = stripAccents(item.epi).toLowerCase();
      if (!epiMap.has(key)) {
        epiMap.set(key, {
          epi: item.epi,
          numeroEpi: item.numeroEpi,
          ca: item.ca,
          fabricante: item.fabricante,
        });
      }
    }
  }

  return {
    totalRegistros: items.length,
    setores: Array.from(setoresSet).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    cargos: Array.from(cargosSet).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    uniqueEpis: Array.from(epiMap.values()).sort((a, b) =>
      a.epi.localeCompare(b.epi, 'pt-BR')
    ),
  };
}

export function getCargosForSetor(
  items: NormalizedEpiItem[],
  selectedSetor: string
): string[] {
  const set = new Set<string>();
  for (const item of items) {
    if (!item.cargo) continue;
    if (selectedSetor && selectedSetor !== '__ALL__' && item.setor !== selectedSetor) {
      continue;
    }
    set.add(item.cargo);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function filterEpiBySetorCargo(
  items: NormalizedEpiItem[],
  selectedSetor: string,
  selectedCargo: string
): NormalizedEpiItem[] {
  if (!selectedSetor && !selectedCargo) return [];
  const filtered = items.filter((item) => {
    if (selectedSetor && selectedSetor !== '__ALL__' && item.setor !== selectedSetor) {
      return false;
    }
    if (selectedCargo && item.cargo !== selectedCargo) {
      return false;
    }
    return true;
  });

  // Sort by numeric Nº EPI ascending when present, then alphabetically by EPI name
  return filtered.sort((a, b) => {
    const na = Number(a.numeroEpi.replace(/\D/g, '')) || Number.MAX_SAFE_INTEGER;
    const nb = Number(b.numeroEpi.replace(/\D/g, '')) || Number.MAX_SAFE_INTEGER;
    if (na !== nb) return na - nb;
    return a.epi.localeCompare(b.epi, 'pt-BR');
  });
}

export function searchEpiCatalog(
  items: NormalizedEpiItem[],
  query: string
): NormalizedEpiItem[] {
  const q = stripAccents(query.trim()).toLowerCase();
  const base = !q
    ? [...items]
    : items.filter((item) => {
        const hay = stripAccents(
          `${item.setor} ${item.cargo} ${item.numeroEpi} ${item.epi} ${item.ca} ${item.fabricante}`
        ).toLowerCase();
        return hay.includes(q);
      });

  return base.sort((a, b) => {
    const epiCmp = a.epi.localeCompare(b.epi, 'pt-BR');
    if (epiCmp !== 0) return epiCmp;
    return a.cargo.localeCompare(b.cargo, 'pt-BR');
  });
}

export function formatEpiCopyList(
  headerLabel: string,
  items: NormalizedEpiItem[]
): string {
  const lines = [`EPIs Obrigatórios — ${headerLabel} (${items.length}):`, ''];
  for (const item of items) {
    const num = item.numeroEpi ? `[Nº ${item.numeroEpi}] ` : '';
    const ca = item.ca ? ` | CA: ${item.ca}` : '';
    const fab = item.fabricante ? ` | Fabricante: ${item.fabricante}` : '';
    lines.push(`- ${num}${item.epi}${ca}${fab}`);
  }
  return lines.join('\n');
}

export interface NewEpiFormValues {
  setor: string;
  cargo: string;
  epi: string;
  numeroEpi: string;
  ca: string;
  fabricante: string;
}

export function mapEpiFormToSheetPayload(
  headers: string[],
  form: NewEpiFormValues
): Record<string, string> {
  if (headers.length === 0) {
    return {
      Setor: form.setor,
      'Função': form.cargo,
      'Nº EPI': form.numeroEpi,
      EPI: form.epi,
      CA: form.ca,
      Fabricante: form.fabricante,
    };
  }

  const payload: Record<string, string> = {};
  for (const h of headers) {
    const low = stripAccents(h).toLowerCase().trim();
    if (low.includes('setor') || low.includes('secao') || low.includes('area')) {
      payload[h] = form.setor;
    } else if (low.includes('cargo') || low.includes('funcao')) {
      payload[h] = form.cargo;
    } else if (
      low.includes('nº') ||
      low.includes('n°') ||
      low.includes('numero') ||
      low.includes('num') ||
      low === 'codigo'
    ) {
      payload[h] = form.numeroEpi;
    } else if (low === 'epi' || low.includes('equipamento') || low.includes('descricao')) {
      payload[h] = form.epi;
    } else if (low === 'ca' || low.includes('c.a') || low.includes('aprovacao')) {
      payload[h] = form.ca;
    } else if (low.includes('fabricante') || low.includes('marca')) {
      payload[h] = form.fabricante;
    } else {
      payload[h] = '';
    }
  }
  return payload;
}
