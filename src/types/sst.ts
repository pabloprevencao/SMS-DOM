export type ModuleKey =
  | 'overview'
  | 'diretoria'
  | 'manutencao'
  | 'treinamentos'
  | 'cipa'
  | 'acidentes'
  | 'epi'
  | 'brigadistas'
  | 'nr23'
  | 'saude'
  | 'meio_ambiente';

export type SheetKey = 'CIPA' | 'MANUTENCAO' | 'ACIDENTES' | 'TREINAMENTOS' | 'EPI';

export type ManutencaoPrioridade = 'Crítica' | 'Alta' | 'Média' | 'Baixa';
export type ManutencaoStatus = 'Pendente' | 'Em Andamento' | 'Concluído';

export interface ManutencaoRecord {
  _row: number;
  'ID Chamado': string;
  Data: string; // yyyy-MM-dd
  Filial: string;
  Solicitante: string;
  Problema: string;
  Prioridade: ManutencaoPrioridade | string;
  Status: ManutencaoStatus | string;
  'Data de Resolução': string;
  'Tempo (Dias)': number;
  Observações: string;
  Foto: string;
}

export type TrainingStatus = 'Em Dia' | 'A Vencer' | 'Vencido';

export interface TreinamentoRecord {
  sheetRowNumber: number;
  filial: string;
  dataRealizacao: string; // dd/MM/yyyy
  treinamento: string;
  norma: string;
  setor: string;
  cargaHoraria: string;
  chapa: string;
  colaborador: string;
  funcao: string;
  responsavel: string;
  assinado: boolean;
  validadeMeses: number | '';
  dataVencimento: string;
  diasRestantes: number | '';
  status: TrainingStatus;
}

export interface TreinamentoFormInput {
  filial: string;
  dataRealizacao: string;
  treinamento: string;
  norma: string;
  setor: string;
  cargaHoraria: string;
  chapa: string;
  colaborador: string;
  funcao: string;
  responsavel: string;
  assinado: boolean;
  validadeMeses: number | '';
}

export interface CipaData {
  cronograma: Record<string, string | number>[];
  calendario: Record<string, string | number>[];
  alertas: Record<string, string | number>[];
}

export interface AcidentesData {
  headers: string[];
  registros: Record<string, string | number>[];
  opcoesCadastro: Record<string, string | number>[];
  calcDashboard: Record<string, string | number>[];
}

export interface EpiData {
  headers: string[];
  dados: Record<string, string | number>[];
}

export type BrigadistaStatus = 'Válido' | 'A Vencer (30d)' | 'Vencido';

export interface BrigadistaRecord {
  rowNumber: number;
  filial: string;
  nomeCompleto: string;
  setor: string;
  funcao: string;
  dataTreinamento: string;
  validade: string;
  statusValidade: string;
}

export interface BrigadistaFormInput {
  filial: string;
  nomeCompleto: string;
  setor: string;
  funcao: string;
  dataTreinamento: string;
  validade: string;
  statusValidade: string;
}

export type ExtintorValidadeStatus = 'Válido' | 'A Vencer (30d)' | 'Vencido';

export type ExtintorInspecaoStatus =
  | 'OK'
  | 'Despressurizado'
  | 'Obstruído'
  | 'Sem Lacre'
  | 'Mangueira Danificada'
  | 'Vencido'
  | 'Em Recarga';

export interface ExtintorRecord {
  rowNumber: number;
  idExtintor: string;
  filial: string;
  localizacao: string;
  tipo: string;
  capacidade: string;
  ultimaRecarga: string;
  validadeRecarga: string;
  validadeTesteHidrostatico: string;
  statusInspecao: string;
  statusValidade: string;
  observacoes: string;
}

export interface ExtintorFormInput {
  idExtintor: string;
  filial: string;
  localizacao: string;
  tipo: string;
  capacidade: string;
  ultimaRecarga: string;
  validadeRecarga: string;
  validadeTesteHidrostatico: string;
  statusInspecao: string;
  statusValidade?: string;
  observacoes: string;
}

export type HidranteValidadeStatus = 'Válido' | 'A Vencer (30d)' | 'Vencido';

export type HidranteInspecaoStatus =
  | 'OK'
  | 'Sem Esguicho'
  | 'Sem Chave Storz'
  | 'Mangueira Danificada'
  | 'Obstruído'
  | 'Sem Lacre'
  | 'Vazamento'
  | 'Vencido'
  | 'Em Manutenção';

export interface HidranteRecord {
  rowNumber: number;
  idHidrante: string;
  filial: string;
  localizacao: string;
  tipoMangueira: string;
  comprimento: string;
  diametro: string;
  tipoEsguicho: string;
  chaveStorz: string;
  ultimoTesteHidrostatico: string;
  validadeTeste: string;
  statusInspecao: string;
  statusValidade: string;
  observacoes: string;
}

export interface HidranteFormInput {
  idHidrante: string;
  filial: string;
  localizacao: string;
  tipoMangueira: string;
  comprimento: string;
  diametro: string;
  tipoEsguicho: string;
  chaveStorz: string;
  ultimoTesteHidrostatico: string;
  validadeTeste: string;
  statusInspecao: string;
  statusValidade?: string;
  observacoes: string;
}

export type EstabilidadeStatus = 'Estável' | 'A Vencer' | 'Vencido';
export type EstabilidadeReeleicao = 'PODE' | 'NÃO PODE';

export interface EstabilidadeRecord {
  rowNumber: number;
  colaborador: string;
  filial: string;
  funcao: string;
  setor: string;
  posseCipa: string;
  fimMandato: string;
  fimEstabilidade: string;
  diasRestantes: number | string;
  statusEstabilidade: string;
  reeleicao: string;
}

export interface EstabilidadeFormInput {
  colaborador: string;
  filial: string;
  funcao: string;
  setor: string;
  posseCipa: string;
  fimMandato: string;
  fimEstabilidade: string;
  diasRestantes?: number | string;
  statusEstabilidade?: string;
  reeleicao: string;
}

export interface SheetTableBlock {
  sheetName: string;
  headers: string[];
  rows: Record<string, string | number>[];
}

export interface TreinamentosExtrasData {
  synced: boolean;
  error?: string;
  matrizObrigatoria: SheetTableBlock;
  matrizColaboradores: SheetTableBlock;
  relatorioFilial: SheetTableBlock;
  kanbanSst: SheetTableBlock;
}

export interface SheetMetadataMap {
  treinamentosSheetName: string;
  treinamentosSheetId: number | null;
  manutencaoSheetName: string;
  acidentesSheetName: string;
  epiSheetName: string;
  brigadistasSheetName?: string;
  extintoresSheetName?: string;
  hidrantesSheetName?: string;
  estabilidadeSheetName?: string;
}

export interface SstDataset {
  manutencao: ManutencaoRecord[];
  treinamentos: TreinamentoRecord[];
  treinamentosExtras: TreinamentosExtrasData;
  cipa: CipaData;
  estabilidade: EstabilidadeRecord[];
  acidentes: AcidentesData;
  epi: EpiData;
  brigadistas: BrigadistaRecord[];
  extintores: ExtintorRecord[];
  hidrantes: HidranteRecord[];
  meta: SheetMetadataMap;
}

export interface ExecutiveSummary {
  chamadosAbertos: number;
  chamadosAltaPrioridade: number;
  chamadosResolvidos: number;
  tempoMedioResolucaoDias: number;
  treinamentosTotal: number;
  treinamentosVencidos: number;
  treinamentosAVencer: number;
  treinamentosEmDia: number;
  treinamentosPendentesAssinatura: number;
  acidentesTotal: number;
  acidentesComAfastamento: number;
  diasAfastadosTotal: number;
  cipaAlertasAtivos: number;
  epiTotal: number;
  brigadistasTotal: number;
  brigadistasValidos: number;
  brigadistasAVencer: number;
  brigadistasVencidos: number;
  extintoresTotal: number;
  extintoresValidos: number;
  extintoresAVencer: number;
  extintoresVencidos: number;
  extintoresAvaria: number;
  hidrantesTotal?: number;
  hidrantesValidos?: number;
  hidrantesAVencer?: number;
  hidrantesVencidos?: number;
  hidrantesAvaria?: number;
}

export interface PendingConfirmation {
  title: string;
  description: string;
  targetSheet: string;
  details: string[];
  destructive?: boolean;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
}
