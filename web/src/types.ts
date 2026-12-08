export interface AuthUser {
  userId: string;
  name: string;
  email: string;
  role: "admin" | "pastor_presidente" | "lider_obreiros" | "secretaria" | "pastoral" | "financeiro" | "membro";
  scope: "global" | "congregation";
  congregationIds: string[];
  personId?: string;
}

export interface Congregation {
  id: string;
  name: string;
  city: string;
  state: string;
  pastorDirigente?: string;
  endereco?: string;
  createdAt: string;
}

export interface Person {
  id: string;
  fullName: string;
  displayName: string;
  congregationId: string;
  participationStatus: "ativo" | "inativo" | "visitante";
  createdAt: string;
  updatedAt: string;
  birthDate?: string;
  estadoCivil?: "solteiro" | "casado" | "divorciado" | "viuvo" | "nao_informado";
  gender?: "masculino" | "feminino" | "nao_informado";
  cpf?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  addressLine?: string;
  district?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  familyCode?: string;
  departmentId?: string;
  ministerioEntradaEm?: string;
  ministerioDesligamentoEm?: string;
  statusPublico?: boolean;
  linkedUserId?: string;
  linkedUserEmail?: string;
  linkedUserActive?: boolean;
  lembreteDizimoAtivo?: boolean;
}

export interface Department {
  id: string;
  congregationId: string;
  nome: string;
  tipo: "criancas" | "jovens" | "senhoras" | "varoes" | "missoes" | "louvor" | "outros";
  descricao?: string;
  createdByUserId: string;
  createdAt: string;
}

export interface DepartmentLeader {
  id: string;
  departmentId: string;
  personId: string;
  nomeLider: string;
  cargo: string;
  inicioVigencia: string;
  fimVigencia?: string;
  createdByUserId: string;
  createdAt: string;
}

export interface ChurchSettings {
  congregationId: string;
  churchName?: string | null;
  sigla?: string | null;
  logoUrl?: string | null;
  cnpj?: string | null;
  emailContato?: string | null;
  telefoneContato?: string | null;
  whatsappContato?: string | null;
  endereco?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
  cep?: string | null;
  pastorPresidenteNome?: string | null;
  chavePix?: string | null;
  temaPrimaria?: string | null;
  temaSecundaria?: string | null;
  temaDestaque?: string | null;
  updatedAt: string;
}

export interface AuditEvent {
  id: string;
  eventType: string;
  createdAt: string;
  actorUserId?: string;
  targetType?: string;
  targetId?: string;
}

export interface Culto {
  id: string;
  congregationId: string;
  nome: string;
  dataCulto: string;
  horario: string;
  responsavel: string;
  observacao?: string;
}

export interface EventoIgreja {
  id: string;
  congregationId: string;
  nome: string;
  dataEvento: string;
  horario?: string;
  local: string;
  descricao?: string;
}

export interface LancamentoFinanceiro {
  id: string;
  congregationId: string;
  tipo: "dizimo" | "oferta" | "despesa";
  origemOferta?: "membro" | "terceiros";
  categoriaDespesa?: "produtos_limpeza" | "materiais_construcao" | "equipamento_som" | "equipamento_informatica" | "combustiveis" | "passagens_membros" | "cestas_basicas" | "outro";
  descricao: string;
  valor: number;
  dataLancamento: string;
}

export interface EscalaCulto {
  id: string;
  congregationId: string;
  culto: string;
  dataEscala: string;
  horario: string;
  portaria: string;
  som: string;
  limpeza: string;
  dirigente: string;
  pregador: string;
  louvor: string;
  observacao?: string;
}

export interface Obreiro {
  id: string;
  personId: string;
  cargoEclesiastico: string;
  congregationId: string;
  nome: string;
  familiares: Array<{ personId: string; nome: string; congregationId: string }>;
}

export interface DizimoMembro {
  id: string;
  personId: string;
  congregationId: string;
  valor: number;
  competencia: string;
  status: "pendente" | "confirmado";
  pixCopiaECola: string;
  comprovante?: string;
  lembreteAtivo: boolean;
  pagoEm?: string;
}

export interface ApiData<T> {
  data: T;
}

export interface CartazIgreja {
  id: string;
  titulo: string;
  descricao: string;
  imagemUrl: string;
}

export interface CarteirinhaMembro {
  codigo: string;
  nomeCompleto: string;
  nomeExibicao: string;
  congregacao: string;
  status: string;
  cpf: string;
  email: string;
  telefone: string;
  logoUrl: string;
  validade: string;
}

export interface PainelMembro {
  membro: Person;
  congregacao: Congregation | null;
  cartazes: CartazIgreja[];
  proximosCultos: Culto[];
  eventos: EventoIgreja[];
  pagamentos: Array<Omit<DizimoMembro, "personId" | "congregationId">>;
  carteirinha: CarteirinhaMembro;
}


