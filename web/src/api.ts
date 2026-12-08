import type {
  AdminGlobalIgreja,
  ApiData,
  AuditEvent,
  AuthUser,
  ChurchSettings,
  Congregation,
  Culto,
  Department,
  DepartmentLeader,
  DizimoMembro,
  EscalaCulto,
  EventoIgreja,
  LancamentoFinanceiro,
  Obreiro,
  LoteNotificacaoWhatsapp,
  PainelMembro,
  Person,
} from "./types";

export interface LoginResult {
  accessToken: string;
  expiresAt: string;
  user: AuthUser;
}

export interface LoginMfaChallenge {
  requiresMfa: true;
  challengeId: string;
  expiresAt: string;
  email: string;
  developmentCode?: string;
}

export interface CreatePersonResult {
  person: Person;
  provisionedUser?: {
    email: string;
    temporaryPassword: string;
    role: "membro";
    mfaEnabled: true;
  };
}

const API_BASE = import.meta.env.VITE_API_URL?.trim() || "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const body = (await response.json().catch(() => ({}))) as { error?: string } & Partial<T>;

  if (!response.ok) {
    throw new Error(body.error ?? "Falha ao comunicar com o servidor.");
  }

  return body as T;
}

export async function healthCheck(): Promise<void> {
  const response = await fetch(`${API_BASE}/health`);
  if (!response.ok) {
    throw new Error("API indisponível.");
  }
}

export async function login(email: string, password: string): Promise<LoginResult | LoginMfaChallenge> {
  const result = await request<ApiData<LoginResult | LoginMfaChallenge>>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  return result.data;
}

export async function loginWithMfa(challengeId: string, code: string): Promise<LoginResult> {
  const result = await request<ApiData<LoginResult>>("/api/auth/login/mfa", {
    method: "POST",
    body: JSON.stringify({ challengeId, code }),
  });

  return result.data;
}

export async function getMe(token: string): Promise<AuthUser> {
  const result = await request<ApiData<AuthUser>>("/api/auth/me", {
    headers: { authorization: `Bearer ${token}` },
  });

  return result.data;
}

function withAuth(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

export async function listCongregations(token: string): Promise<Congregation[]> {
  const result = await request<ApiData<Congregation[]>>("/api/congregations", { headers: withAuth(token) });
  return result.data;
}

export async function createCongregation(token: string, payload: { name: string; city: string; state: string; pastorDirigente?: string; endereco?: string }): Promise<Congregation> {
  const result = await request<ApiData<Congregation>>("/api/congregations", {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function listPeople(token: string, search = ""): Promise<Person[]> {
  const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  const result = await request<ApiData<Person[]>>(`/api/people${query}`, { headers: withAuth(token) });
  return result.data;
}

export async function createPerson(token: string, payload: Record<string, unknown>): Promise<CreatePersonResult> {
  const result = await request<ApiData<CreatePersonResult>>("/api/people", {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function updatePerson(token: string, personId: string, payload: Record<string, unknown>): Promise<Person> {
  const result = await request<ApiData<Person>>(`/api/people/${personId}`, {
    method: "PUT",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function listDepartments(token: string): Promise<Department[]> {
  const result = await request<ApiData<Department[]>>("/api/departamentos", {
    headers: withAuth(token),
  });
  return result.data;
}

export async function createDepartment(token: string, payload: Record<string, unknown>): Promise<Department> {
  const result = await request<ApiData<Department>>("/api/departamentos", {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function listDepartmentLeaders(token: string, departmentId: string): Promise<DepartmentLeader[]> {
  const result = await request<ApiData<DepartmentLeader[]>>(`/api/departamentos/${departmentId}/lideres`, {
    headers: withAuth(token),
  });
  return result.data;
}

export async function createDepartmentLeader(token: string, departmentId: string, payload: Record<string, unknown>): Promise<DepartmentLeader> {
  const result = await request<ApiData<DepartmentLeader>>(`/api/departamentos/${departmentId}/lideres`, {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function getChurchSettings(token: string, congregationId: string): Promise<ChurchSettings> {
  const result = await request<ApiData<ChurchSettings>>(`/api/configuracoes/igreja?congregationId=${encodeURIComponent(congregationId)}`, {
    headers: withAuth(token),
  });
  return result.data;
}

export async function updateChurchSettings(token: string, payload: Record<string, unknown>): Promise<ChurchSettings> {
  const result = await request<ApiData<ChurchSettings>>("/api/configuracoes/igreja", {
    method: "PUT",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function listAuditEvents(token: string): Promise<AuditEvent[]> {
  const result = await request<ApiData<AuditEvent[]>>("/api/audit-events?limit=10", { headers: withAuth(token) });
  return result.data;
}

export async function listCultos(token: string): Promise<Culto[]> {
  const result = await request<ApiData<Culto[]>>("/api/cultos", { headers: withAuth(token) });
  return result.data;
}

export async function createCulto(token: string, payload: Record<string, unknown>): Promise<Culto> {
  const result = await request<ApiData<Culto>>("/api/cultos", {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function listEventos(token: string): Promise<EventoIgreja[]> {
  const result = await request<ApiData<EventoIgreja[]>>("/api/eventos", { headers: withAuth(token) });
  return result.data;
}

export async function createEvento(token: string, payload: Record<string, unknown>): Promise<EventoIgreja> {
  const result = await request<ApiData<EventoIgreja>>("/api/eventos", {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function listFinanceiro(token: string): Promise<LancamentoFinanceiro[]> {
  const result = await request<ApiData<LancamentoFinanceiro[]>>("/api/financeiro", { headers: withAuth(token) });
  return result.data;
}

export async function createFinanceiro(token: string, payload: Record<string, unknown>): Promise<LancamentoFinanceiro> {
  const result = await request<ApiData<LancamentoFinanceiro>>("/api/financeiro", {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function listEscalas(token: string): Promise<EscalaCulto[]> {
  const result = await request<ApiData<EscalaCulto[]>>("/api/escalas", { headers: withAuth(token) });
  return result.data;
}

export async function createEscala(token: string, payload: Record<string, unknown>): Promise<EscalaCulto> {
  const result = await request<ApiData<EscalaCulto>>("/api/escalas", {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function listObreiros(token: string): Promise<Obreiro[]> {
  const result = await request<ApiData<Obreiro[]>>("/api/obreiros", { headers: withAuth(token) });
  return result.data;
}

export async function createObreiro(token: string, payload: Record<string, unknown>): Promise<Obreiro> {
  const result = await request<ApiData<Obreiro>>("/api/obreiros", {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function listDizimos(token: string): Promise<DizimoMembro[]> {
  const result = await request<ApiData<DizimoMembro[]>>("/api/dizimos", { headers: withAuth(token) });
  return result.data;
}

export async function createDizimo(token: string, payload: Record<string, unknown>): Promise<DizimoMembro> {
  const result = await request<ApiData<DizimoMembro>>("/api/dizimos", {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function getPainelMembro(token: string): Promise<PainelMembro> {
  const result = await request<ApiData<PainelMembro>>("/api/membro/painel", {
    headers: withAuth(token),
  });
  return result.data;
}

export async function updatePerfilMembro(token: string, payload: Record<string, unknown>): Promise<Person> {
  const result = await request<ApiData<Person>>("/api/membro/perfil", {
    method: "PUT",
    headers: withAuth(token),
    body: JSON.stringify(payload),
  });
  return result.data;
}

export async function listAdminGlobalIgrejas(token: string): Promise<AdminGlobalIgreja[]> {
  const result = await request<ApiData<AdminGlobalIgreja[]>>("/api/admin-global/igrejas", { headers: withAuth(token) });
  return result.data;
}

export async function gerarNotificacoesMensalidade(
  token: string,
  payload?: { referenceMonth?: string; congregationId?: string },
): Promise<LoteNotificacaoWhatsapp> {
  const result = await request<ApiData<LoteNotificacaoWhatsapp>>("/api/admin-global/notificacoes/mensalidade", {
    method: "POST",
    headers: withAuth(token),
    body: JSON.stringify(payload ?? {}),
  });
  return result.data;
}



