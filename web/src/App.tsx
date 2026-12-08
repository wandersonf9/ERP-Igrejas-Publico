import { type ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import {
  createCongregation,
  createCulto,
  createDepartment,
  createDepartmentLeader,
  createDizimo,
  createEscala,
  createEvento,
  createFinanceiro,
  createObreiro,
  createPerson,
  getChurchSettings,
  getMe,
  gerarNotificacoesMensalidade,
  getPainelMembro,
  healthCheck,
  listAdminGlobalIgrejas,
  listAuditEvents,
  listCongregations,
  listCultos,
  listDepartments,
  listDepartmentLeaders,
  listDizimos,
  listEscalas,
  listEventos,
  listFinanceiro,
  listObreiros,
  listPeople,
  login,
  loginWithMfa,
  updateChurchSettings,
  updatePerfilMembro,
  updatePerson,
} from "./api";
import type {
  AdminGlobalIgreja,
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
  LoteNotificacaoWhatsapp,
  Obreiro,
  PainelMembro,
  Person,
} from "./types";
const brandLogo = "/imagens/logo-sistema.svg";

const TOKEN_KEY = "erp_igrejas_token";
const SAMPLE_ADMIN = "admin@igreja.org";
const SAMPLE_PASSWORD = "Admin@123456";
const SAMPLE_MEMBER = "demo.membro@igreja.org";
const SAMPLE_MEMBER_PASSWORD = "Demo@123456";
const APP_TITLE = "Painel de Gestão da Igreja";
const APP_TITLE_LANDING = "ERP Igrejas • Gestão Inteligente";
const APP_TITLE_BASE = "Painel de Gestão da";
const INSTAGRAM_URL = "https://instagram.com/suaigreja";
const DEVELOPER_NAME = "SemeiaTech";

type Modulo = "visao" | "membros" | "obreiros" | "departamentos" | "congregacoes" | "cultos" | "escalas" | "financeiro" | "configuracoes" | "admin_global";

type EscalaFuncao = "portaria" | "som" | "limpeza" | "dirigente" | "pregador" | "louvor";

type MfaChallengeState = {
  challengeId: string;
  expiresAt: string;
  email: string;
  developmentCode?: string;
};

type TipoFinanceiro = "dizimo" | "oferta" | "despesa";
type CategoriaDespesaFinanceira =
  | "produtos_limpeza"
  | "materiais_construcao"
  | "equipamento_som"
  | "equipamento_informatica"
  | "combustiveis"
  | "passagens_membros"
  | "cestas_basicas"
  | "outro";

const OPCOES_CATEGORIA_DESPESA: Array<{ value: CategoriaDespesaFinanceira; label: string }> = [
  { value: "produtos_limpeza", label: "Produtos de limpeza" },
  { value: "materiais_construcao", label: "Materiais de construção" },
  { value: "equipamento_som", label: "Equipamento de som" },
  { value: "equipamento_informatica", label: "Equipamento de informática" },
  { value: "combustiveis", label: "Combustíveis" },
  { value: "passagens_membros", label: "Passagens de membros" },
  { value: "cestas_basicas", label: "Cestas básicas" },
  { value: "outro", label: "Outro" },
];

function formatCurrency(value: number) {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  });
}

function formatDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleDateString("pt-BR");
}

function buildQrCodeUrl(payload: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(payload)}`;
}

function buildWhatsAppLink(phone: string | null | undefined, text?: string): string | null {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const normalized = digits.startsWith("55") ? digits : `55${digits}`;
  const base = `https://wa.me/${normalized}`;
  if (!text) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
}
function formatExpenseCategory(value?: CategoriaDespesaFinanceira): string {
  const option = OPCOES_CATEGORIA_DESPESA.find((item) => item.value === value);
  return option?.label ?? "Não informada";
}

function normalizeHexColor(value: string | null | undefined, fallback: string): string {
  const raw = String(value ?? "").trim();
  if (!raw) return fallback;

  const normalized = raw.startsWith("#") ? raw : `#${raw}`;
  if (!/^#[0-9a-fA-F]{6}$/.test(normalized)) {
    return fallback;
  }

  return normalized.toUpperCase();
}

function toHexColor(red: number, green: number, blue: number): string {
  const clamp = (value: number) => Math.max(0, Math.min(255, Math.round(value)));
  const channelToHex = (value: number) => clamp(value).toString(16).padStart(2, "0");
  return `#${channelToHex(red)}${channelToHex(green)}${channelToHex(blue)}`.toUpperCase();
}

async function extractThemeColorsFromLogo(imageSource: string): Promise<{ temaPrimaria: string; temaSecundaria: string; temaDestaque: string } | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";

    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) {
          resolve(null);
          return;
        }

        canvas.width = 120;
        canvas.height = 120;
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();

        for (let index = 0; index < pixels.length; index += 4) {
          const alpha = pixels[index + 3] ?? 0;
          if (alpha < 110) continue;

          const red = pixels[index] ?? 0;
          const green = pixels[index + 1] ?? 0;
          const blue = pixels[index + 2] ?? 0;

          const lightness = (Math.max(red, green, blue) + Math.min(red, green, blue)) / 2;
          if (lightness < 20 || lightness > 245) continue;

          const bucketR = Math.floor(red / 24) * 24;
          const bucketG = Math.floor(green / 24) * 24;
          const bucketB = Math.floor(blue / 24) * 24;
          const key = `${bucketR}-${bucketG}-${bucketB}`;

          const current = buckets.get(key);
          if (current) {
            current.count += 1;
            current.r += red;
            current.g += green;
            current.b += blue;
          } else {
            buckets.set(key, { count: 1, r: red, g: green, b: blue });
          }
        }

        const palette = [...buckets.values()]
          .sort((left, right) => right.count - left.count)
          .slice(0, 3)
          .map((item) => toHexColor(item.r / item.count, item.g / item.count, item.b / item.count));

        if (palette.length === 0) {
          resolve(null);
          return;
        }

        resolve({
          temaPrimaria: palette[0],
          temaSecundaria: palette[1] ?? palette[0],
          temaDestaque: palette[2] ?? palette[1] ?? palette[0],
        });
      } catch {
        resolve(null);
      }
    };

    image.onerror = () => resolve(null);
    image.src = imageSource;
  });
}

export function App() {
  const currentYear = new Date().getFullYear();
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [token, setToken] = useState<string>(() => localStorage.getItem(TOKEN_KEY) ?? "");
  const [me, setMe] = useState<AuthUser | null>(null);
  const [painelMembro, setPainelMembro] = useState<PainelMembro | null>(null);
  const [congregations, setCongregations] = useState<Congregation[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentLeaders, setDepartmentLeaders] = useState<Record<string, DepartmentLeader[]>>({});
  const [churchSettings, setChurchSettings] = useState<Record<string, ChurchSettings>>({});
  const [cultos, setCultos] = useState<Culto[]>([]);
  const [eventos, setEventos] = useState<EventoIgreja[]>([]);
  const [escalas, setEscalas] = useState<EscalaCulto[]>([]);
  const [obreiros, setObreiros] = useState<Obreiro[]>([]);
  const [financeiro, setFinanceiro] = useState<LancamentoFinanceiro[]>([]);
  const [dizimos, setDizimos] = useState<DizimoMembro[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [selectedPersonId, setSelectedPersonId] = useState("");
  const [search, setSearch] = useState("");
  const [moduloAtivo, setModuloAtivo] = useState<Modulo>("visao");
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallengeState | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [escalaCongregationId, setEscalaCongregationId] = useState("");
  const [escalaSelecionados, setEscalaSelecionados] = useState<Record<EscalaFuncao, string[]>>({
    portaria: [],
    som: [],
    limpeza: [],
    dirigente: [],
    pregador: [],
    louvor: [],
  });
  const [preletorOutros, setPreletorOutros] = useState("");
  const [louvorOutros, setLouvorOutros] = useState("");
  const [tipoLancamentoFinanceiro, setTipoLancamentoFinanceiro] = useState<TipoFinanceiro>("dizimo");
  const [configCongregationId, setConfigCongregationId] = useState("");
  const [churchSettingsDraft, setChurchSettingsDraft] = useState<ChurchSettings | null>(null);
  const [themeRecommendation, setThemeRecommendation] = useState<{ temaPrimaria: string; temaSecundaria: string; temaDestaque: string } | null>(null);
  const [adminGlobalIgrejas, setAdminGlobalIgrejas] = useState<AdminGlobalIgreja[]>([]);
  const [ultimoLoteWhatsapp, setUltimoLoteWhatsapp] = useState<LoteNotificacaoWhatsapp | null>(null);


  const isMembro = me?.role === "membro";
  const isAdmin = me?.role === "admin";

  useEffect(() => {
    void healthCheck().then(() => setApiOnline(true)).catch(() => setApiOnline(false));
  }, []);

  useEffect(() => {
    if (!token) {
      setMe(null);
      setPainelMembro(null);
      setCongregations([]);
      setPeople([]);
      setDepartments([]);
      setDepartmentLeaders({});
      setChurchSettings({});
      setCultos([]);
      setEventos([]);
      setEscalas([]);
      setObreiros([]);
      setFinanceiro([]);
      setDizimos([]);
      setAuditEvents([]);
      setSelectedPersonId("");
      setEscalaCongregationId("");
      setConfigCongregationId("");
      setChurchSettingsDraft(null);
      setThemeRecommendation(null);
        setAdminGlobalIgrejas([]);
        setUltimoLoteWhatsapp(null);
      setEscalaSelecionados({
        portaria: [],
        som: [],
        limpeza: [],
        dirigente: [],
        pregador: [],
        louvor: [],
      });
      setPreletorOutros("");
      setLouvorOutros("");
      localStorage.removeItem(TOKEN_KEY);
      return;
    }

    localStorage.setItem(TOKEN_KEY, token);
    setMfaChallenge(null);
    setMfaCode("");
    void refreshDashboard(token);
  }, [token]);

  useEffect(() => {
    if (!escalaCongregationId && congregations.length > 0) {
      setEscalaCongregationId(congregations[0].id);
    }
  }, [escalaCongregationId, congregations]);

  useEffect(() => {
    if (!configCongregationId && congregations.length > 0) {
      setConfigCongregationId(congregations[0].id);
    }
  }, [configCongregationId, congregations]);

  useEffect(() => {
    if (!configCongregationId) {
      setChurchSettingsDraft(null);
      setThemeRecommendation(null);
        setAdminGlobalIgrejas([]);
        setUltimoLoteWhatsapp(null);
      return;
    }

    const setting = churchSettings[configCongregationId];
    const congregation = congregations.find((item) => item.id === configCongregationId);
    const fallbackName = congregation?.name ?? "Igreja";

    setChurchSettingsDraft({
      congregationId: configCongregationId,
      churchName: setting?.churchName ?? fallbackName,
      sigla: setting?.sigla ?? null,
      logoUrl: setting?.logoUrl ?? brandLogo,
      cnpj: setting?.cnpj ?? null,
      emailContato: setting?.emailContato ?? null,
      telefoneContato: setting?.telefoneContato ?? null,
      whatsappContato: setting?.whatsappContato ?? null,
      endereco: setting?.endereco ?? null,
      bairro: setting?.bairro ?? null,
      cidade: setting?.cidade ?? null,
      estado: setting?.estado ?? null,
      cep: setting?.cep ?? null,
      pastorPresidenteNome: setting?.pastorPresidenteNome ?? null,
      chavePix: setting?.chavePix ?? null,
      temaPrimaria: setting?.temaPrimaria ?? "#304FFE",
      temaSecundaria: setting?.temaSecundaria ?? "#00B8D4",
      temaDestaque: setting?.temaDestaque ?? "#7B3FF2",
      updatedAt: setting?.updatedAt ?? new Date().toISOString(),
    });
    setThemeRecommendation(null);
  }, [configCongregationId, churchSettings, congregations]);

  const congregationEmFocoId = isMembro
    ? (painelMembro?.membro.congregationId ?? "")
    : (escalaCongregationId || congregations[0]?.id || "");
  const configuracaoEmFoco = congregationEmFocoId ? churchSettings[congregationEmFocoId] : undefined;
  const siglaEmFoco = configuracaoEmFoco?.sigla?.trim();
  const nomePainelAdmin = siglaEmFoco ? `${APP_TITLE_BASE} ${siglaEmFoco}` : APP_TITLE;

  useEffect(() => {
    document.title = isMembro ? APP_TITLE : nomePainelAdmin;
  }, [isMembro, nomePainelAdmin]);

  useEffect(() => {
    const root = document.documentElement;
    const primaria = normalizeHexColor(configuracaoEmFoco?.temaPrimaria, "#304FFE");
    const secundaria = normalizeHexColor(configuracaoEmFoco?.temaSecundaria, "#00B8D4");
    const destaque = normalizeHexColor(configuracaoEmFoco?.temaDestaque, "#7B3FF2");

    root.style.setProperty("--brand-primary", primaria);
    root.style.setProperty("--brand-secondary", secundaria);
    root.style.setProperty("--brand-accent", destaque);
  }, [configuracaoEmFoco?.temaPrimaria, configuracaoEmFoco?.temaSecundaria, configuracaoEmFoco?.temaDestaque]);

  async function withFallback<T>(promise: Promise<T>, fallback: T): Promise<T> {
    try {
      return await promise;
    } catch {
      return fallback;
    }
  }

  async function refreshDashboard(accessToken: string): Promise<void> {
    try {
      setLoading(true);
      const nextMe = await getMe(accessToken);

      if (nextMe.role === "membro") {
        const painel = await getPainelMembro(accessToken);
        setMe(nextMe);
        setPainelMembro(painel);
        setCongregations([]);
        setPeople([]);
        setDepartments([]);
        setDepartmentLeaders({});
        setChurchSettings({});
        setCultos([]);
        setEventos([]);
        setEscalas([]);
        setObreiros([]);
        setFinanceiro([]);
        setDizimos([]);
        setAuditEvents([]);
        setSelectedPersonId("");
        setConfigCongregationId("");
        setChurchSettingsDraft(null);
        setThemeRecommendation(null);
        setAdminGlobalIgrejas([]);
        setUltimoLoteWhatsapp(null);
        return;
      }

      const [nextCongregations, nextPeople, nextDepartments, nextCultos, nextEventos, nextEscalas, nextObreiros, nextFinanceiro, nextDizimos, nextAudit, nextAdminGlobal] = await Promise.all([
        withFallback(listCongregations(accessToken), [] as Congregation[]),
        withFallback(listPeople(accessToken), [] as Person[]),
        withFallback(listDepartments(accessToken), [] as Department[]),
        withFallback(listCultos(accessToken), [] as Culto[]),
        withFallback(listEventos(accessToken), [] as EventoIgreja[]),
        withFallback(listEscalas(accessToken), [] as EscalaCulto[]),
        withFallback(listObreiros(accessToken), [] as Obreiro[]),
        withFallback(listFinanceiro(accessToken), [] as LancamentoFinanceiro[]),
        withFallback(listDizimos(accessToken), [] as DizimoMembro[]),
        withFallback(listAuditEvents(accessToken), [] as AuditEvent[]),
        nextMe.role === "admin"
          ? withFallback(listAdminGlobalIgrejas(accessToken), [] as AdminGlobalIgreja[])
          : Promise.resolve([] as AdminGlobalIgreja[]),
      ]);

      const leadersEntries = await Promise.all(
        nextDepartments.map(async (department) => {
          const leaders = await withFallback(listDepartmentLeaders(accessToken, department.id), [] as DepartmentLeader[]);
          return [department.id, leaders] as const;
        }),
      );

      const settingsEntries = await Promise.all(
        nextCongregations.map(async (congregation) => {
          const settings = await withFallback(getChurchSettings(accessToken, congregation.id), {
            congregationId: congregation.id,
            churchName: congregation.name,
            logoUrl: "/imagens/logo-sistema.svg",
            updatedAt: new Date().toISOString(),
          } as ChurchSettings);
          return [congregation.id, settings] as const;
        }),
      );

      setMe(nextMe);
      setPainelMembro(null);
      setCongregations(nextCongregations);
      setPeople(nextPeople);
      setDepartments(nextDepartments);
      setDepartmentLeaders(Object.fromEntries(leadersEntries));
      setChurchSettings(Object.fromEntries(settingsEntries));
      setCultos(nextCultos);
      setEventos(nextEventos);
      setEscalas(nextEscalas);
      setObreiros(nextObreiros);
      setFinanceiro(nextFinanceiro);
      setDizimos(nextDizimos);
      setAuditEvents(nextAudit);
      setAdminGlobalIgrejas(nextAdminGlobal);
      setSelectedPersonId((current) => (nextPeople.some((item) => item.id === current) ? current : (nextPeople[0]?.id ?? "")));
    } catch (cause) {
      setError((cause as Error).message);
      setToken("");
    } finally {
      setLoading(false);
    }
  }

  async function runAction(action: () => Promise<void>, successMessage: string) {
    if (!token) {
      return;
    }

    try {
      setActionLoading(true);
      setError(null);
      await action();
      await refreshDashboard(token);
      setSuccess(successMessage);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setActionLoading(false);
    }
  }

  const filteredPeople = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return people;
    }

    return people.filter((person) =>
      [person.fullName, person.displayName, person.email ?? "", person.phone ?? "", person.whatsapp ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [people, search]);

  const referenciaFamiliarPorCodigo = useMemo(() => {
    const pessoasPorFamilia = new Map<string, Person[]>();

    people.forEach((person) => {
      const familyCode = person.familyCode?.trim();
      if (!familyCode) {
        return;
      }

      const familyMembers = pessoasPorFamilia.get(familyCode) ?? [];
      familyMembers.push(person);
      pessoasPorFamilia.set(familyCode, familyMembers);
    });

    const referenciaPorCodigo = new Map<string, string>();

    pessoasPorFamilia.forEach((familyMembers, familyCode) => {
      const referenciaMasculina = familyMembers.find((familyMember) => familyMember.gender === "masculino");
      const referenciaFeminina = familyMembers.find((familyMember) => familyMember.gender === "feminino");
      const referencia = referenciaMasculina ?? referenciaFeminina;

      if (referencia) {
        referenciaPorCodigo.set(familyCode, referencia.displayName || referencia.fullName);
      }
    });

    return referenciaPorCodigo;
  }, [people]);

  function getNomeMembroComReferenciaFamiliar(person: Person) {
    const familyCode = person.familyCode?.trim();
    if (!familyCode) {
      return person.displayName;
    }

    const referenciaFamiliar = referenciaFamiliarPorCodigo.get(familyCode);
    if (!referenciaFamiliar) {
      return person.displayName;
    }

    if (referenciaFamiliar === person.displayName || referenciaFamiliar === person.fullName) {
      return person.displayName;
    }

    return `${person.displayName} (${referenciaFamiliar})`;
  }

  const selectedPerson = useMemo(
    () => people.find((item) => item.id === selectedPersonId) ?? null,
    [people, selectedPersonId],
  );

  const membrosEscala = useMemo(() => {
    const congregationId = escalaCongregationId || congregations[0]?.id || "";
    if (!congregationId) return [] as Person[];
    return people.filter((person) => person.congregationId === congregationId);
  }, [people, congregations, escalaCongregationId]);

  const allMemberCards = useMemo(() => {
    return people.map((person) => {
      const congregationName = congregations.find((item) => item.id === person.congregationId)?.name ?? "Congregação";
      const logoUrl = churchSettings[person.congregationId]?.logoUrl || brandLogo;
      const qrPayload = [
        `membro:${person.id}`,
        `nome:${person.fullName}`,
        `Congregação:${congregationName}`,
        `status:${person.participationStatus}`,
        `cpf:${person.cpf ?? ""}`,
      ].join("|");

      return {
        person,
        congregationName,
        logoUrl,
        qrPayload,
        qrUrl: buildQrCodeUrl(qrPayload),
      };
    });
  }, [people, congregations, churchSettings]);

  const totalDizimos = useMemo(
    () => financeiro.filter((item) => item.tipo === "dizimo").reduce((acc, item) => acc + item.valor, 0),
    [financeiro],
  );
  const totalOfertasMembros = useMemo(
    () => financeiro
      .filter((item) => item.tipo === "oferta" && item.origemOferta !== "terceiros")
      .reduce((acc, item) => acc + item.valor, 0),
    [financeiro],
  );
  const totalOfertasTerceiros = useMemo(
    () => financeiro
      .filter((item) => item.tipo === "oferta" && item.origemOferta === "terceiros")
      .reduce((acc, item) => acc + item.valor, 0),
    [financeiro],
  );
  const totalOfertas = totalOfertasMembros + totalOfertasTerceiros;
  const totalDespesas = useMemo(
    () => financeiro.filter((item) => item.tipo === "despesa").reduce((acc, item) => acc + item.valor, 0),
    [financeiro],
  );

  const saldoAtual = totalDizimos + totalOfertas - totalDespesas;

  const fatiasFinanceiras = useMemo(() => {
    const itens = [
      { nome: "Dízimos", valor: totalDizimos, cor: "#1b7f4b" },
      { nome: "Ofertas de membros", valor: totalOfertasMembros, cor: "#2f7ef7" },
      { nome: "Ofertas de terceiros", valor: totalOfertasTerceiros, cor: "#00b8d4" },
      { nome: "Despesas da igreja", valor: totalDespesas, cor: "#b3261e" },
      { nome: "Saldo total", valor: saldoAtual, cor: "#7b3ff2" },
    ];

    const normalizados = itens.map((item) => ({
      ...item,
      valorGrafico: item.valor > 0 ? item.valor : 0,
    }));

    const totalGrafico = normalizados.reduce((acc, item) => acc + item.valorGrafico, 0);
    let acumulado = 0;

    const segmentos = normalizados.map((item) => {
      const inicio = totalGrafico > 0 ? (acumulado / totalGrafico) * 360 : 0;
      acumulado += item.valorGrafico;
      const fim = totalGrafico > 0 ? (acumulado / totalGrafico) * 360 : 0;
      return { ...item, inicio, fim };
    });

    return {
      segmentos,
      gradiente: totalGrafico > 0
        ? `conic-gradient(${segmentos.map((item) => `${item.cor} ${item.inicio}deg ${item.fim}deg`).join(", ")})`
        : "#edf1ff",
    };
  }, [totalDizimos, totalOfertasMembros, totalOfertasTerceiros, totalDespesas, saldoAtual]);

  const despesasOrdenadas = useMemo(
    () => financeiro
      .filter((item) => item.tipo === "despesa")
      .sort((a, b) => new Date(b.dataLancamento).getTime() - new Date(a.dataLancamento).getTime()),
    [financeiro],
  );

  const proximaEscala = useMemo(() => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return [...escalas]
      .sort((a, b) => new Date(a.dataEscala).getTime() - new Date(b.dataEscala).getTime())
      .find((item) => {
        const data = new Date(item.dataEscala);
        data.setHours(0, 0, 0, 0);
        return data.getTime() >= hoje.getTime();
      }) ?? null;
  }, [escalas]);

  const proximasEscalasPainel = useMemo(() => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return [...escalas]
      .filter((item) => {
        const data = new Date(item.dataEscala);
        data.setHours(0, 0, 0, 0);
        return data.getTime() >= hoje.getTime();
      })
      .sort((a, b) => {
        const dataA = new Date(`${a.dataEscala}T${a.horario || "00:00"}`).getTime();
        const dataB = new Date(`${b.dataEscala}T${b.horario || "00:00"}`).getTime();
        return dataA - dataB;
      })
      .slice(0, 8)
      .map((item) => ({
        ...item,
        congregationName: congregations.find((congregation) => congregation.id === item.congregationId)?.name ?? "Congregação",
      }));
  }, [escalas, congregations]);

  const proximoCulto = useMemo(() => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return [...cultos]
      .sort((a, b) => new Date(a.dataCulto).getTime() - new Date(b.dataCulto).getTime())
      .find((item) => {
        const data = new Date(item.dataCulto);
        data.setHours(0, 0, 0, 0);
        return data.getTime() >= hoje.getTime();
      }) ?? null;
  }, [cultos]);

  const agendaMensal = useMemo(() => {
    const hoje = new Date();
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59, 999);

    const agenda = [
      ...cultos.map((item) => ({
        id: `culto-${item.id}`,
        categoria: "Culto",
        titulo: item.nome,
        data: item.dataCulto,
        horario: item.horario,
        detalhe: `Responsável: ${item.responsavel}`,
      })),
      ...escalas.map((item) => ({
        id: `escala-${item.id}`,
        categoria: "Escala",
        titulo: item.culto,
        data: item.dataEscala,
        horario: item.horario,
        detalhe: `Dirigente: ${item.dirigente} • Pregador: ${item.pregador}`,
      })),
      ...eventos.map((item) => ({
        id: `evento-${item.id}`,
        categoria: "Evento",
        titulo: item.nome,
        data: item.dataEvento,
        horario: item.horario ?? "--:--",
        detalhe: item.local,
      })),
    ]
      .filter((item) => {
        const dataItem = new Date(item.data);
        return dataItem.getTime() >= inicioMes.getTime() && dataItem.getTime() <= fimMes.getTime();
      })
      .sort((a, b) => {
        const dataA = new Date(a.data).getTime();
        const dataB = new Date(b.data).getTime();
        if (dataA !== dataB) {
          return dataA - dataB;
        }
        return a.horario.localeCompare(b.horario);
      });

    return agenda;
  }, [cultos, escalas, eventos]);

  const selectedMemberCard = useMemo(
    () => allMemberCards.find((card) => card.person.id === selectedPersonId) ?? null,
    [allMemberCards, selectedPersonId],
  );

  const totalPagoMembro = useMemo(
    () => (painelMembro?.pagamentos ?? []).filter((item) => item.status === "confirmado").reduce((acc, item) => acc + item.valor, 0),
    [painelMembro],
  );

  function onLogout() {
    setToken("");
  }

  function baixarCarteirinhaDeMembro(card: { person: Person; congregationName: string; logoUrl: string; qrUrl: string }) {
    const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Carteirinha - ${card.person.displayName}</title>
</head>
 <body style="font-family:Arial,sans-serif;background:#f3f6ff;padding:24px;">
   <div style="max-width:460px;margin:0 auto;border-radius:24px;border:1px solid #dce3f2;background:linear-gradient(160deg, #ffffff 0%, #f6f9ff 100%);padding:18px;position:relative;overflow:hidden;box-shadow:0 14px 34px rgba(17,30,61,0.12);">
     <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
       <p style="font-size:12px;color:#304ffe;font-weight:700;letter-spacing:0.08em;margin:0;">MEMBRO DA IGREJA</p>
       <img style="max-height:56px;max-width:180px;object-fit:contain;" src="${card.logoUrl}" alt="Logo" />
     </div>
     <div style="display:grid;grid-template-columns:108px 1fr;gap:12px;">
       <div style="width:108px;height:134px;border-radius:16px;border:1px solid #d7e1fb;background:linear-gradient(180deg, #f8fbff 0%, #edf3ff 100%);display:flex;align-items:center;justify-content:center;text-align:center;color:#52607a;font-size:12px;font-weight:700;">FOTO 3x4</div>
       <div>
         <h1 style="font-size:19px;margin:0 0 8px;color:#1c2335;">${card.person.fullName}</h1>
         <p style="margin:3px 0;"><strong>Código:</strong> MEM-${card.person.id.slice(-6).toUpperCase()}</p>
         <p style="margin:3px 0;"><strong>CPF:</strong> ${card.person.cpf ?? "Não informado"}</p>
         <p style="margin:3px 0;"><strong>Congregação:</strong> ${card.congregationName}</p>
         <p style="margin:3px 0;"><strong>Status:</strong> ${card.person.participationStatus}</p>
       </div>
     </div>
     <div style="margin-top:12px;display:flex;justify-content:space-between;align-items:flex-end;gap:12px;">
       <div style="font-size:12px;color:#52607a;">
         <div><strong>E-mail:</strong> ${card.person.email ?? "Não informado"}</div>
       </div>
       <img style="width:124px;height:124px;border:1px solid #dce3f2;border-radius:12px;background:#fff;padding:6px;" src="${card.qrUrl}" alt="QR Code" />
     </div>
   </div>
 </body>
</html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `carteirinha-${card.person.displayName.toLowerCase().replace(/\s+/g, "-")}.html`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  function baixarCarteirinha() {
    if (!painelMembro) {
      return;
    }

    const qrUrl = buildQrCodeUrl(`membro:${painelMembro.membro.id}|codigo:${painelMembro.carteirinha.codigo}|cpf:${painelMembro.carteirinha.cpf ?? ""}`);

    const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Carteirinha - ${painelMembro.carteirinha.nomeExibicao}</title>
  <style>
    body { font-family: Arial, sans-serif; background:#f3f6ff; padding: 24px; }
    .card { max-width: 460px; margin:0 auto; border-radius: 24px; border: 1px solid #dce3f2; background: linear-gradient(160deg, #ffffff 0%, #f6f9ff 100%); padding:18px; position: relative; overflow: hidden; box-shadow: 0 14px 34px rgba(17,30,61,0.12); }
    .topo { display:flex; align-items:center; justify-content:space-between; margin-bottom: 14px; }
    .head { font-size: 12px; color:#304ffe; font-weight:700; letter-spacing: 0.08em; }
    .logo { max-height: 56px; max-width: 180px; object-fit: contain; }
    .conteudo { display:grid; grid-template-columns: 108px 1fr; gap: 12px; }
    .foto { width: 108px; height: 134px; border-radius: 16px; border: 1px solid #d7e1fb; background: linear-gradient(180deg, #f8fbff 0%, #edf3ff 100%); display:flex; align-items:center; justify-content:center; text-align:center; color:#52607a; font-size:12px; font-weight:700; }
    .nome { font-size: 19px; margin: 0 0 8px; color:#1c2335; }
    .info { margin: 3px 0; color:#1b2233; font-size: 14px; }
    .info strong { color:#1d2b4d; }
    .rodape { margin-top: 12px; display:flex; justify-content:space-between; align-items:flex-end; gap: 12px; }
    .meta { font-size: 12px; color:#52607a; }
    .qr { width: 124px; height: 124px; border: 1px solid #dce3f2; border-radius: 12px; background: #fff; padding: 6px; }
    .code { margin-top: 10px; font-size: 12px; color:#52607a; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="topo">
      <div class="head">MEMBRO DA IGREJA</div>
      <img class="logo" src="${painelMembro.carteirinha.logoUrl || brandLogo}" alt="Logo da igreja" />
    </div>
    <div class="conteudo">
      <div class="foto">FOTO<br/>3x4</div>
      <div>
        <h1 class="nome">${painelMembro.carteirinha.nomeCompleto}</h1>
        <p class="info"><strong>Código:</strong> ${painelMembro.carteirinha.codigo}</p>
        <p class="info"><strong>CPF:</strong> ${painelMembro.carteirinha.cpf || "Não informado"}</p>
        <p class="info"><strong>Congregação:</strong> ${painelMembro.carteirinha.congregacao}</p>
        <p class="info"><strong>Status:</strong> ${painelMembro.carteirinha.status}</p>
        <p class="info"><strong>Validade:</strong> ${formatDate(painelMembro.carteirinha.validade)}</p>
      </div>
    </div>
    <div class="rodape">
      <div class="meta">
        <div><strong>Email:</strong> ${painelMembro.carteirinha.email || "Não informado"}</div>
        <div><strong>Telefone:</strong> ${painelMembro.carteirinha.telefone || "Não informado"}</div>
      </div>
      <img class="qr" src="${qrUrl}" alt="QR Code da carteirinha" />
    </div>
    <p class="code">Documento gerado pelo ERP Igrejas</p>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `carteirinha-${painelMembro.carteirinha.codigo.toLowerCase()}.html`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function onLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = new FormData(form).get("email");
    const password = new FormData(form).get("password");

    if (typeof email !== "string" || typeof password !== "string") {
      setError("Informe e-mail e senha.");
      return;
    }

    try {
      setActionLoading(true);
      setError(null);
      const result = await login(email, password);

      if ("requiresMfa" in result && result.requiresMfa) {
        setMfaChallenge({
          challengeId: result.challengeId,
          expiresAt: result.expiresAt,
          email: result.email,
          ...(result.developmentCode ? { developmentCode: result.developmentCode } : {}),
        });
        setMfaCode("");
        setSuccess("Código de verificação enviado. Informe o MFA para continuar.");
        return;
      }

      if (!("accessToken" in result)) {
        setError("Resposta de autenticação inválida.");
        return;
      }

      setToken(result.accessToken);
      setSuccess("Acesso realizado com sucesso.");
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setActionLoading(false);
    }
  }

  async function onMfaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mfaChallenge) {
      setError("Desafio MFA não encontrado. Faça login novamente.");
      return;
    }

    try {
      setActionLoading(true);
      setError(null);
      const result = await loginWithMfa(mfaChallenge.challengeId, mfaCode);
      if (!("accessToken" in result)) {
        setError("Resposta de autenticação inválida.");
        return;
      }

      setToken(result.accessToken);
      setSuccess("Acesso realizado com sucesso.");
      setMfaChallenge(null);
      setMfaCode("");
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setActionLoading(false);
    }
  }

  function onCancelMfa(): void {
    setMfaChallenge(null);
    setMfaCode("");
    setSuccess(null);
  }

  async function onUpdatePerfilMembroSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    await runAction(
      async () => {
        await updatePerfilMembro(token, {
          fullName: data.get("fullName"),
          displayName: data.get("displayName"),
          birthDate: data.get("birthDate"),
          gender: data.get("gender"),
          estadoCivil: data.get("estadoCivil"),
          cpf: data.get("cpf"),
          email: data.get("email"),
          phone: data.get("phone"),
          whatsapp: data.get("whatsapp"),
          addressLine: data.get("addressLine"),
          district: data.get("district"),
          city: data.get("city"),
          state: data.get("state"),
          zipCode: data.get("zipCode"),
          familyCode: data.get("familyCode"),
          lembreteDizimoAtivo: data.get("lembreteDizimoAtivo") === "on",
        });
      },
      "Perfil atualizado com sucesso.",
    );
  }

  async function onCreatePersonSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    try {
      setActionLoading(true);
      setError(null);

      const result = await createPerson(token, {
        fullName: data.get("fullName"),
        displayName: data.get("displayName"),
        congregationId: data.get("congregationId"),
        participationStatus: data.get("participationStatus"),
        birthDate: data.get("birthDate"),
        gender: data.get("gender"),
          estadoCivil: data.get("estadoCivil"),
          cpf: data.get("cpf"),
        phone: data.get("phone"),
        whatsapp: data.get("whatsapp"),
        email: data.get("email"),
        addressLine: data.get("addressLine"),
        district: data.get("district"),
        city: data.get("city"),
        state: data.get("state"),
        zipCode: data.get("zipCode"),
        familyCode: data.get("familyCode"),
        departmentId: data.get("departmentId"),
        ministerioEntradaEm: data.get("ministerioEntradaEm"),
        ministerioDesligamentoEm: data.get("ministerioDesligamentoEm"),
        statusPublico: data.get("statusPublico") === "on",
        lembreteDizimoAtivo: data.get("lembreteDizimoAtivo") === "on",
      });

      await refreshDashboard(token);

      const provisionedMessage = result.provisionedUser
        ? ` Usuário criado automaticamente: ${result.provisionedUser.email} / ${result.provisionedUser.temporaryPassword}`
        : "";

      setSuccess(`Membro cadastrado com sucesso.${provisionedMessage}`);
      form.reset();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setActionLoading(false);
    }
  }

  async function onUpdatePersonSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !selectedPerson) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    await runAction(
      async () => {
        await updatePerson(token, selectedPerson.id, {
          fullName: data.get("fullName"),
          displayName: data.get("displayName"),
          participationStatus: data.get("participationStatus"),
          birthDate: data.get("birthDate"),
          gender: data.get("gender"),
          estadoCivil: data.get("estadoCivil"),
          cpf: data.get("cpf"),
          email: data.get("email"),
          phone: data.get("phone"),
          whatsapp: data.get("whatsapp"),
          addressLine: data.get("addressLine"),
          district: data.get("district"),
          city: data.get("city"),
          state: data.get("state"),
          zipCode: data.get("zipCode"),
          familyCode: data.get("familyCode"),
          departmentId: data.get("departmentId"),
        ministerioEntradaEm: data.get("ministerioEntradaEm"),
        ministerioDesligamentoEm: data.get("ministerioDesligamentoEm"),
        statusPublico: data.get("statusPublico") === "on",
        lembreteDizimoAtivo: data.get("lembreteDizimoAtivo") === "on",
          userActive: data.get("userActive") === "" ? undefined : data.get("userActive") === "true",
        });
      },
      "Membro atualizado com sucesso.",
    );
  }

  async function onCreateObreiroSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const familiaresPersonIds = data.getAll("familiaresPersonIds").map(String).filter(Boolean);

    const novoFamiliarFullName = String(data.get("novoFamiliarFullName") ?? "").trim();
    const novoFamiliarDisplayName = String(data.get("novoFamiliarDisplayName") ?? "").trim();
    const novosFamiliares: Record<string, unknown>[] = [];

    if (novoFamiliarFullName && novoFamiliarDisplayName) {
      novosFamiliares.push({
        fullName: novoFamiliarFullName,
        displayName: novoFamiliarDisplayName,
        participationStatus: data.get("novoFamiliarStatus") || "ativo",
        birthDate: data.get("novoFamiliarBirthDate"),
        gender: data.get("novoFamiliarGender") || "nao_informado",
        estadoCivil: data.get("novoFamiliarEstadoCivil") || "nao_informado",
        cpf: data.get("novoFamiliarCpf"),
        phone: data.get("novoFamiliarPhone"),
        whatsapp: data.get("novoFamiliarWhatsapp"),
        email: data.get("novoFamiliarEmail"),
        addressLine: data.get("novoFamiliarAddressLine"),
        district: data.get("novoFamiliarDistrict"),
        city: data.get("novoFamiliarCity"),
        state: data.get("novoFamiliarState"),
        zipCode: data.get("novoFamiliarZipCode"),
        familyCode: data.get("novoFamiliarFamilyCode"),
      });
    }

    await runAction(
      async () => {
        await createObreiro(token, {
          personId: data.get("personId"),
          cargoEclesiastico: data.get("cargoEclesiastico"),
          familiaresPersonIds,
          novosFamiliares,
        });
      },
      "Obreiro cadastrado com sucesso.",
    );

    form.reset();
  }

  async function onCreatecongregationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    await runAction(
      async () => {
        await createCongregation(token, {
          name: String(data.get("name") ?? ""),
          city: String(data.get("city") ?? ""),
          state: String(data.get("state") ?? ""),
          pastorDirigente: String(data.get("pastorDirigente") ?? ""),
          endereco: String(data.get("endereco") ?? ""),
        });
      },
      "Congregação cadastrada.",
    );

    form.reset();
  }
  async function onCreateCultoSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    await runAction(
      async () => {
        await createCulto(token, {
          congregationId: data.get("congregationId"),
          nome: data.get("nome"),
          dataCulto: data.get("dataCulto"),
          horario: data.get("horario"),
          responsavel: data.get("responsavel"),
          observacao: data.get("observacao"),
        });
      },
      "Culto cadastrado.",
    );

    form.reset();
  }

  async function onCreateEventoSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    await runAction(
      async () => {
        await createEvento(token, {
          congregationId: data.get("congregationId"),
          nome: data.get("nome"),
          dataEvento: data.get("dataEvento"),
          horario: data.get("horario"),
          local: data.get("local"),
          descricao: data.get("descricao"),
        });
      },
      "Evento cadastrado.",
    );

    form.reset();
  }

  function resetEscalaSelecoes() {
    setEscalaSelecionados({
      portaria: [],
      som: [],
      limpeza: [],
      dirigente: [],
      pregador: [],
      louvor: [],
    });
    setPreletorOutros("");
    setLouvorOutros("");
  }

  function onEscalaCongregationChange(nextCongregationId: string) {
    setEscalaCongregationId(nextCongregationId);
    resetEscalaSelecoes();
  }

  function toggleEscalaMembro(funcao: EscalaFuncao, personId: string) {
    setEscalaSelecionados((current) => {
      const listaAtual = current[funcao];
      const proximaLista = listaAtual.includes(personId)
        ? listaAtual.filter((item) => item !== personId)
        : [...listaAtual, personId];

      return {
        ...current,
        [funcao]: proximaLista,
      };
    });
  }

  function membersLookup(personId: string): string | undefined {
    return people.find((person) => person.id === personId)?.displayName;
  }

  function nomesEscalados(personIds: string[]): string {
    return personIds
      .map((personId) => membersLookup(personId))
      .filter((name): name is string => Boolean(name))
      .join(", ");
  }

  function comporEscalaComOutros(personIds: string[], outros: string): string {
    const base = nomesEscalados(personIds);
    const textoOutros = outros.trim();

    if (base && textoOutros) return base + "; Outros: " + textoOutros;
    if (base) return base;
    return textoOutros;
  }

  async function onCreateEscalaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    const congregationId = escalaCongregationId || String(data.get("congregationId") ?? "");
    const portaria = nomesEscalados(escalaSelecionados.portaria);
    const som = nomesEscalados(escalaSelecionados.som);
    const limpeza = nomesEscalados(escalaSelecionados.limpeza);
    const dirigente = nomesEscalados(escalaSelecionados.dirigente);
    const pregador = comporEscalaComOutros(escalaSelecionados.pregador, preletorOutros);
    const louvor = comporEscalaComOutros(escalaSelecionados.louvor, louvorOutros);

    if (!congregationId || !portaria || !som || !limpeza || !dirigente || !pregador || !louvor) {
      setError("Preencha todas as fun��es da escala. Em Preletor e Louvor, selecione membros e/ou informe Outros.");
      return;
    }

    await runAction(
      async () => {
        await createEscala(token, {
          congregationId,
          culto: data.get("culto"),
          dataEscala: data.get("dataEscala"),
          horario: data.get("horario"),
          portaria,
          som,
          limpeza,
          dirigente,
          pregador,
          louvor,
          observacao: data.get("observacao"),
        });
      },
      "Escala cadastrada.",
    );

    form.reset();
    resetEscalaSelecoes();
  }

  async function onCreateFinanceiroSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    const tipo = (data.get("tipo") ?? "dizimo") as TipoFinanceiro;

    await runAction(
      async () => {
        await createFinanceiro(token, {
          congregationId: data.get("congregationId"),
          tipo,
          origemOferta: tipo === "oferta" ? data.get("origemOferta") : undefined,
          categoriaDespesa: tipo === "despesa" ? data.get("categoriaDespesa") : undefined,
          descricao: data.get("descricao"),
          valor: Number(data.get("valor") ?? "0"),
          dataLancamento: data.get("dataLancamento"),
        });
      },
      "Lançamento financeiro cadastrado.",
    );

    form.reset();
    setTipoLancamentoFinanceiro("dizimo");
  }

  async function onCreateDizimoSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    await runAction(
      async () => {
        await createDizimo(token, {
          personId: data.get("personId"),
          valor: Number(data.get("valor") ?? "0"),
          competencia: data.get("competencia"),
          status: data.get("status"),
          pixCopiaECola: data.get("pixCopiaECola"),
          comprovante: data.get("comprovante"),
          lembreteAtivo: data.get("lembreteAtivo") === "on",
          pagoEm: data.get("pagoEm"),
        });
      },
      "Dízimo registrado com sucesso.",
    );

    form.reset();
  }

  async function onCreateDepartmentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    await runAction(
      async () => {
        await createDepartment(token, {
          congregationId: data.get("congregationId"),
          nome: data.get("nome"),
          tipo: data.get("tipo"),
          descricao: data.get("descricao"),
        });
      },
      "Departamento cadastrado com sucesso.",
    );

    form.reset();
  }

  async function onCreateDepartmentLeaderSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const departmentId = String(data.get("departmentId") ?? "");
    if (!departmentId) {
      setError("Selecione um departamento.");
      return;
    }

    await runAction(
      async () => {
        await createDepartmentLeader(token, departmentId, {
          personId: data.get("personId"),
          cargo: data.get("cargo"),
          inicioVigencia: data.get("inicioVigencia"),
          fimVigencia: data.get("fimVigencia"),
        });
      },
      "Liderança de departamento registrada.",
    );

    form.reset();
  }

  function onChurchSettingsFieldChange(field: keyof ChurchSettings, value: string) {
    setChurchSettingsDraft((current) => {
      if (!current) return current;
      return { ...current, [field]: value || null };
    });
  }

  async function onChurchLogoFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const logoDataUrl = String(reader.result ?? "");
      if (!logoDataUrl) return;

      setChurchSettingsDraft((current) => {
        if (!current) return current;
        return { ...current, logoUrl: logoDataUrl };
      });

      const suggested = await extractThemeColorsFromLogo(logoDataUrl);
      if (!suggested) return;

      setThemeRecommendation(suggested);
      setChurchSettingsDraft((current) => {
        if (!current) return current;
        return {
          ...current,
          temaPrimaria: suggested.temaPrimaria,
          temaSecundaria: suggested.temaSecundaria,
          temaDestaque: suggested.temaDestaque,
        };
      });
    };

    reader.readAsDataURL(file);
  }

  async function onUpdateChurchSettingsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !churchSettingsDraft) return;

    await runAction(
      async () => {
        await updateChurchSettings(token, {
          congregationId: churchSettingsDraft.congregationId,
          churchName: churchSettingsDraft.churchName,
          sigla: churchSettingsDraft.sigla,
          logoUrl: churchSettingsDraft.logoUrl,
          cnpj: churchSettingsDraft.cnpj,
          emailContato: churchSettingsDraft.emailContato,
          telefoneContato: churchSettingsDraft.telefoneContato,
          whatsappContato: churchSettingsDraft.whatsappContato,
          endereco: churchSettingsDraft.endereco,
          bairro: churchSettingsDraft.bairro,
          cidade: churchSettingsDraft.cidade,
          estado: churchSettingsDraft.estado,
          cep: churchSettingsDraft.cep,
          pastorPresidenteNome: churchSettingsDraft.pastorPresidenteNome,
          chavePix: churchSettingsDraft.chavePix,
          temaPrimaria: churchSettingsDraft.temaPrimaria,
          temaSecundaria: churchSettingsDraft.temaSecundaria,
          temaDestaque: churchSettingsDraft.temaDestaque,
        });
      },
      "Configuração da igreja atualizada.",
    );
  }


  async function onGerarLembretesMensalidade() {
    if (!token) return;

    await runAction(
      async () => {
        const lote = await gerarNotificacoesMensalidade(token, {
          referenceMonth: new Date().toISOString().slice(0, 7),
        });
        setUltimoLoteWhatsapp(lote);
      },
      "Lembretes de WhatsApp gerados com sucesso (modo simulação).",
    );
  }
  if (!token || !me) {
    return (
      <main className="app-shell app-shell-landing">
        <section className="card topbar landing-topbar">
          <div className="brand-block">
            <img className="brand-logo" src={brandLogo} alt="ERP Igrejas" />
            <div>
              <h1>{APP_TITLE_LANDING}</h1>
              <p className="brand-subtitle">Plataforma completa para gestão de igrejas, membros, escalas, cultos e finanças.</p>
            </div>
          </div>
          <a className="landing-cta" href="#acesso-sistema">Acessar sistema</a>
        </section>

        <section className="card landing-hero">
          <div>
            <p className="hero-kicker">Sistema web para igrejas</p>
            <h2>Organize ministérios, cultos e comunicação em um só lugar</h2>
            <p>Tenha uma visão estratégica da sua igreja com cadastros, carteirinhas com QR Code, escala pública, financeiro e painel administrativo por perfil.</p>
            <div className="landing-badges">
              <span>Gestão de Membros</span>
              <span>Escalas Inteligentes</span>
              <span>Financeiro e Dízimos</span>
              <span>Painel Global</span>
            </div>
          </div>
        </section>

        <section className="grid-2 landing-features">
          <article className="card">
            <h3>Para pastores e líderes</h3>
            <ul className="list compact-list">
              <li><strong>Visão geral estratégica</strong><span>Próximos cultos, cronograma mensal e escalas principais.</span></li>
              <li><strong>Painel de membros</strong><span>Status ministerial, contatos e árvore familiar.</span></li>
              <li><strong>Administração financeira</strong><span>Dízimos, ofertas, despesas e indicadores em gráfico.</span></li>
            </ul>
          </article>
          <article className="card">
            <h3>Para os membros</h3>
            <ul className="list compact-list">
              <li><strong>Perfil pessoal</strong><span>Atualização de dados cadastrais e contato.</span></li>
              <li><strong>Carteirinha digital</strong><span>Com logo da igreja, validade e QR Code.</span></li>
              <li><strong>Acompanhamento</strong><span>Próximos cultos, cartazes e pagamentos de dízimos.</span></li>
            </ul>
          </article>
        </section>

        <section id="acesso-sistema" className="card login-card">
          <h2>{mfaChallenge ? "Confirmação por e-mail" : "Entrar"}</h2>

          {!mfaChallenge && (
            <form className="form-grid" onSubmit={onLoginSubmit}>
              <label>
                E-mail
                <input name="email" defaultValue={SAMPLE_ADMIN} required />
              </label>
              <label>
                Senha
                <input type="password" name="password" defaultValue={SAMPLE_PASSWORD} required />
              </label>
              <button type="submit" disabled={actionLoading}>{actionLoading ? "Entrando..." : "Acessar painel"}</button>
            </form>
          )}

          {mfaChallenge && (
            <form className="form-grid" onSubmit={onMfaSubmit}>
              <p className="hint">Conta: {mfaChallenge.email}</p>
              <label>
                Código MFA
                <input
                  name="mfaCode"
                  value={mfaCode}
                  onChange={(event) => setMfaCode(event.target.value)}
                  inputMode="numeric"
                  maxLength={6}
                  required
                />
              </label>
              {mfaChallenge.developmentCode && (
                <p className="hint">Código de teste: {mfaChallenge.developmentCode}</p>
              )}
              <div className="actions">
                <button type="submit" disabled={actionLoading}>{actionLoading ? "Validando..." : "Validar código"}</button>
                <button type="button" className="danger" onClick={onCancelMfa} disabled={actionLoading}>Voltar</button>
              </div>
            </form>
          )}

          <p className="hint">Admin demo: {SAMPLE_ADMIN} / {SAMPLE_PASSWORD}</p>
          <p className="hint">Membro demo: {SAMPLE_MEMBER} / {SAMPLE_MEMBER_PASSWORD}</p>
          {error && <p className="error-banner">{error}</p>}
        </section>

        <a
          className="whatsapp-float"
          href={buildWhatsAppLink("619911222654", "Olá! Quero saber mais sobre o sistema ERP Igrejas.") ?? "https://wa.me/55619911222654"}
          target="_blank"
          rel="noreferrer"
          aria-label="Falar no WhatsApp"
        >
          WhatsApp
        </a>

        <footer className="site-footer">
          <p>© {currentYear} Igreja • Todos os direitos reservados.</p>
          <p><a href={INSTAGRAM_URL} target="_blank" rel="noreferrer">Instagram da Igreja</a></p>
          <p>Desenvolvido por {DEVELOPER_NAME}</p>
        </footer>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <section className="card topbar">
        <div className="brand-block">
          <img className="brand-logo" src={brandLogo} alt="ERP Igrejas" />
          <div>
            <h1>{isMembro ? APP_TITLE : nomePainelAdmin}</h1>
            <p className="brand-subtitle">{me.name} • {me.role}</p>
          </div>
        </div>
        <div className="actions">
          {!isMembro && congregations.length > 0 && (
            <label className="focus-congregation">
              <span>Igreja em foco</span>
              <select value={escalaCongregationId || congregations[0].id} onChange={(event) => setEscalaCongregationId(event.target.value)}>
                {congregations.map((item) => {
                  const sigla = churchSettings[item.id]?.sigla?.trim();
                  return <option key={item.id} value={item.id}>{sigla ? `${sigla} - ${item.name}` : item.name}</option>;
                })}
              </select>
            </label>
          )}
          {me.role === "admin" && <span className={`status ${apiOnline ? "online" : "offline"}`}>{apiOnline ? "API online" : "API offline"}</span>}
          <button type="button" className="danger" onClick={onLogout}>Sair</button>
        </div>
      </section>

      {!isMembro && (
        <section className="card modules-card">
          <div className="tabs-wrap">
            <button type="button" className={moduloAtivo === "visao" ? "tab active" : "tab"} onClick={() => setModuloAtivo("visao")}>Visão geral</button>
            <button type="button" className={moduloAtivo === "membros" ? "tab active" : "tab"} onClick={() => setModuloAtivo("membros")}>Membros</button>
            <button type="button" className={moduloAtivo === "obreiros" ? "tab active" : "tab"} onClick={() => setModuloAtivo("obreiros")}>Obreiros</button>
            <button type="button" className={moduloAtivo === "departamentos" ? "tab active" : "tab"} onClick={() => setModuloAtivo("departamentos")}>Departamentos</button>
            <button type="button" className={moduloAtivo === "congregacoes" ? "tab active" : "tab"} onClick={() => setModuloAtivo("congregacoes")}>Congregações</button>
            <button type="button" className={moduloAtivo === "cultos" ? "tab active" : "tab"} onClick={() => setModuloAtivo("cultos")}>Cultos e eventos</button>
            <button type="button" className={moduloAtivo === "escalas" ? "tab active" : "tab"} onClick={() => setModuloAtivo("escalas")}>Escalas</button>
            <button type="button" className={moduloAtivo === "financeiro" ? "tab active" : "tab"} onClick={() => setModuloAtivo("financeiro")}>Financeiro e dízimos</button>
            <button type="button" className={moduloAtivo === "configuracoes" ? "tab active" : "tab"} onClick={() => setModuloAtivo("configuracoes")}>Configurações do sistema</button>
          </div>
        </section>
      )}

      {loading ? <section className="card">Carregando dados...</section> : (
        <>
          {isMembro && painelMembro && (
            <>
              <section className="grid-4">
                <article className="card stat-card"><span>Próximos cultos</span><strong>{painelMembro.proximosCultos.length}</strong></article>
                <article className="card stat-card"><span>Eventos</span><strong>{painelMembro.eventos.length}</strong></article>
                <article className="card stat-card"><span>Dízimos pagos</span><strong>{formatCurrency(totalPagoMembro)}</strong></article>
                <article className="card stat-card"><span>Status</span><strong>{painelMembro.membro.participationStatus}</strong></article>
              </section>

              <section className="grid-2">
                <article className="card">
                  <h2>Cartazes da igreja</h2>
                  <ul className="list compact-list">
                    {painelMembro.cartazes.map((cartaz) => (
                      <li key={cartaz.id}>
                        <img className="poster-thumb" src={cartaz.imagemUrl} alt={cartaz.titulo} />
                        <strong>{cartaz.titulo}</strong>
                        <span>{cartaz.descricao}</span>
                      </li>
                    ))}
                  </ul>
                </article>

                <article className="card">
                  <h2>Próximos cultos</h2>
                  <ul className="list compact-list">
                    {painelMembro.proximosCultos.map((item) => (
                      <li key={item.id}>
                        <strong>{item.nome}</strong>
                        <span>{formatDate(item.dataCulto)} às {item.horario}  •  {item.responsavel}</span>
                      </li>
                    ))}
                    {painelMembro.proximosCultos.length === 0 && <li>Nenhum culto programado.</li>}
                  </ul>

                  <h2>Eventos</h2>
                  <ul className="list compact-list">
                    {painelMembro.eventos.map((item) => (
                      <li key={item.id}>
                        <strong>{item.nome}</strong>
                        <span>{formatDate(item.dataEvento)}  •  {item.local}</span>
                      </li>
                    ))}
                    {painelMembro.eventos.length === 0 && <li>Nenhum evento programado.</li>}
                  </ul>
                </article>
              </section>

              <section className="grid-2">
                <article className="card">
                  <h2>Meus dados pessoais</h2>
                  <form className="form-grid" onSubmit={onUpdatePerfilMembroSubmit}>
                    <label>Nome completo<input name="fullName" defaultValue={painelMembro.membro.fullName} required /></label>
                    <label>Nome de exibição<input name="displayName" defaultValue={painelMembro.membro.displayName} required /></label>
                    <label>Data de nascimento<input type="date" name="birthDate" defaultValue={painelMembro.membro.birthDate ?? ""} /></label>
                    <label>Gênero
                      <select name="gender" defaultValue={painelMembro.membro.gender ?? "nao_informado"}>
                        <option value="nao_informado">Não informado</option>
                        <option value="masculino">Masculino</option>
                        <option value="feminino">Feminino</option>
                      </select>
                    </label>
                                        <label>Estado civil
                      <select name="estadoCivil" defaultValue={painelMembro.membro.estadoCivil ?? "nao_informado"}>
                        <option value="nao_informado">Não informado</option>
                        <option value="solteiro">Solteiro(a)</option>
                        <option value="casado">Casado(a)</option>
                        <option value="divorciado">Divorciado(a)</option>
                        <option value="viuvo">Viúvo(a)</option>
                      </select>
                    </label>
                    <label>CPF<input name="cpf" defaultValue={painelMembro.membro.cpf ?? ""} /></label>
                    <label>E-mail<input type="email" name="email" defaultValue={painelMembro.membro.email ?? ""} /></label>
                    <label>Telefone<input name="phone" defaultValue={painelMembro.membro.phone ?? ""} /></label>
                    <label>WhatsApp<input name="whatsapp" defaultValue={painelMembro.membro.whatsapp ?? ""} /></label>
                    <label>Endereço<input name="addressLine" defaultValue={painelMembro.membro.addressLine ?? ""} /></label>
                    <label>Bairro<input name="district" defaultValue={painelMembro.membro.district ?? ""} /></label>
                    <label>Cidade<input name="city" defaultValue={painelMembro.membro.city ?? ""} /></label>
                    <label>UF<input name="state" maxLength={2} defaultValue={painelMembro.membro.state ?? ""} /></label>
                    <label>CEP<input name="zipCode" defaultValue={painelMembro.membro.zipCode ?? ""} /></label>
                    <label>Código família<input name="familyCode" defaultValue={painelMembro.membro.familyCode ?? ""} /></label>
                    <label><input type="checkbox" name="lembreteDizimoAtivo" defaultChecked={painelMembro.membro.lembreteDizimoAtivo ?? false} /> Lembrete de dízimo ativo</label>
                    <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Salvar meus dados"}</button>
                  </form>
                </article>

                <article className="card">
                  <h2>Minha carteirinha</h2>
                  <div className="member-card">
                    <div className="member-card-top">
                      <p className="member-card-label">MEMBRO DA IGREJA</p>
                      <img className="member-logo" src={painelMembro.carteirinha.logoUrl || brandLogo} alt="Logo da igreja" />
                    </div>
                    <div className="member-card-main">
                      <div className="member-photo-placeholder">FOTO 3x4</div>
                      <div className="member-card-info">
                        <h3>{painelMembro.carteirinha.nomeCompleto}</h3>
                        <p><strong>Código:</strong> {painelMembro.carteirinha.codigo}</p>
                        <p><strong>CPF:</strong> {painelMembro.carteirinha.cpf || "Não informado"}</p>
                        <p><strong>Congregação:</strong> {painelMembro.carteirinha.congregacao}</p>
                        <p><strong>Validade:</strong> {formatDate(painelMembro.carteirinha.validade)}</p>
                        <p><strong>Status:</strong> {painelMembro.carteirinha.status}</p>
                      </div>
                    </div>
                    <div className="member-card-footer">
                      <div className="member-card-meta">
                        <p><strong>Email:</strong> {painelMembro.carteirinha.email || "Não informado"}</p>
                        <p><strong>Telefone:</strong> {painelMembro.carteirinha.telefone || "Não informado"}</p>
                      </div>
                      <img
                        className="member-qr"
                        src={buildQrCodeUrl(`membro:${painelMembro.membro.id}|codigo:${painelMembro.carteirinha.codigo}|cpf:${painelMembro.carteirinha.cpf ?? ""}`)}
                        alt="QR Code da carteirinha"
                      />
                    </div>
                  </div>
                  <button type="button" onClick={baixarCarteirinha}>Baixar carteirinha</button>

                  <h2>Pagamentos de dízimos e ofertas</h2>
                  <ul className="list compact-list">
                    {painelMembro.pagamentos.map((item) => (
                      <li key={item.id}>
                        <strong>{item.competencia}</strong>
                        <span>{formatCurrency(item.valor)}  •  {item.status}</span>
                        <span>PIX: {item.pixCopiaECola}</span>
                      </li>
                    ))}
                    {painelMembro.pagamentos.length === 0 && <li>Nenhum pagamento registrado até o momento.</li>}
                  </ul>
                </article>
              </section>
            </>
          )}

          {!isMembro && (
            <>
              {moduloAtivo === "visao" && (
                <>
                  <section className="grid-4">
                    <article className="card stat-card">
                      <span>Próximo culto</span>
                      <strong>{proximoCulto ? formatDate(proximoCulto.dataCulto) : "Não cadastrado"}</strong>
                    </article>
                    <article className="card stat-card">
                      <span>Próxima escala</span>
                      <strong>{proximaEscala ? formatDate(proximaEscala.dataEscala) : "Não cadastrada"}</strong>
                    </article>
                    <article className="card stat-card">
                      <span>Dirigente / Pregador</span>
                      <strong>{proximaEscala ? `${proximaEscala.dirigente} / ${proximaEscala.pregador}` : "Definir escala"}</strong>
                    </article>
                    <article className="card stat-card">
                      <span>Agenda do mês</span>
                      <strong>{agendaMensal.length}</strong>
                    </article>
                  </section>

                  <section className="grid-2">
                    <article className="card">
                      <h2>Próximo culto e liderança</h2>
                      {!proximoCulto && !proximaEscala && <p className="hint">Cadastre cultos e escalas para visualizar o planejamento estratégico.</p>}
                      {proximoCulto && (
                        <ul className="list compact-list">
                          <li>
                            <strong>{proximoCulto.nome}</strong>
                            <span>{formatDate(proximoCulto.dataCulto)} • {proximoCulto.horario} • Responsável: {proximoCulto.responsavel}</span>
                          </li>
                        </ul>
                      )}
                      {proximaEscala && (
                        <ul className="list compact-list">
                          <li>
                            <strong>{proximaEscala.culto}</strong>
                            <span>{formatDate(proximaEscala.dataEscala)} • {proximaEscala.horario}</span>
                            <span>Dirigente: {proximaEscala.dirigente}</span>
                            <span>Pregador: {proximaEscala.pregador}</span>
                            <span>Louvor: {proximaEscala.louvor}</span>
                          </li>
                        </ul>
                      )}

                      <h3>Painel estratégico de escalas</h3>
                      <div className="table-wrap">
                        <table className="finance-table">
                          <thead>
                            <tr>
                              <th>Data</th>
                              <th>Culto</th>
                              <th>Congregação</th>
                              <th>Portaria</th>
                              <th>Limpeza</th>
                              <th>Dirigência</th>
                            </tr>
                          </thead>
                          <tbody>
                            {proximasEscalasPainel.map((item) => (
                              <tr key={`visao-escala-${item.id}`}>
                                <td>{formatDate(item.dataEscala)} {item.horario}</td>
                                <td>{item.culto}</td>
                                <td>{item.congregationName}</td>
                                <td>{item.portaria}</td>
                                <td>{item.limpeza}</td>
                                <td>{item.dirigente}</td>
                              </tr>
                            ))}
                            {proximasEscalasPainel.length === 0 && (
                              <tr>
                                <td colSpan={6}>Nenhuma escala futura cadastrada.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </article>

                    <article className="card">
                      <h2>Agenda mensal da igreja</h2>
                      <ul className="list compact-list">
                        {agendaMensal.map((item) => (
                          <li key={item.id}>
                            <strong>{item.titulo}</strong>
                            <span>{formatDate(item.data)} • {item.horario} • {item.categoria}</span>
                            <span>{item.detalhe}</span>
                          </li>
                        ))}
                        {agendaMensal.length === 0 && <li>Nenhum cronograma cadastrado para este mês.</li>}
                      </ul>
                    </article>
                  </section>
                </>
              )}
          {moduloAtivo === "membros" && (
            <section className="grid-2">
              <article className="card">
                <div className="section-header">
                  <h2>Lista de membros</h2>
                  <input placeholder="Buscar membro" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <ul className="list compact-list selectable-list">
                  {filteredPeople.map((person) => (
                    <li key={person.id} className={selectedPersonId === person.id ? "selected" : ""} onClick={() => setSelectedPersonId(person.id)}>
                      <strong>{getNomeMembroComReferenciaFamiliar(person)}</strong> • {person.participationStatus}
                      <span>{person.email ?? "Sem e-mail"} • {person.whatsapp ?? person.phone ?? "Sem telefone"}</span>
                    </li>
                  ))}
                </ul>
              </article>

              <article className="card">
                <h2>Carteirinha do membro selecionado</h2>
                {!selectedPerson && <p className="hint">Selecione um membro na lista para visualizar a carteirinha.</p>}
                {selectedPerson && selectedMemberCard && (
                  <div className="member-card">
                    <div className="member-card-top">
                      <p className="member-card-label">MEMBRO DA IGREJA</p>
                      <img className="member-logo" src={selectedMemberCard.logoUrl} alt="Logo da igreja" />
                    </div>
                    <div className="member-card-main">
                      <div className="member-photo-placeholder">FOTO 3x4</div>
                      <div className="member-card-info">
                        <h3>{selectedMemberCard.person.fullName}</h3>
                        <p><strong>Código:</strong> MEM-{selectedMemberCard.person.id.slice(-6).toUpperCase()}</p>
                        <p><strong>CPF:</strong> {selectedMemberCard.person.cpf ?? "Não informado"}</p>
                        <p><strong>Congregação:</strong> {selectedMemberCard.congregationName}</p>
                        <p><strong>Status:</strong> {selectedMemberCard.person.participationStatus}</p>
                      </div>
                    </div>
                    <div className="member-card-footer">
                      <div className="member-card-meta">
                        <p><strong>E-mail:</strong> {selectedMemberCard.person.email ?? "Não informado"}</p>
                      </div>
                      <img className="member-qr" src={selectedMemberCard.qrUrl} alt={`QR do membro ${selectedMemberCard.person.displayName}`} />
                    </div>
                    <button type="button" onClick={() => baixarCarteirinhaDeMembro(selectedMemberCard)}>
                      Baixar carteirinha
                    </button>
                  </div>
                )}
              </article>

              <article className="card">
                <h2>Editar membro selecionado</h2>
                {!selectedPerson && <p className="hint">Selecione um membro na lista para editar status e dados.</p>}
                {selectedPerson && (
                  <form key={selectedPerson.id} className="form-grid" onSubmit={onUpdatePersonSubmit}>
                    <label>Nome completo<input name="fullName" defaultValue={selectedPerson.fullName} required /></label>
                    <label>Nome de exibição<input name="displayName" defaultValue={selectedPerson.displayName} required /></label>
                    <label>Status<select name="participationStatus" defaultValue={selectedPerson.participationStatus}><option value="ativo">Ativo</option><option value="inativo">Inativo</option><option value="visitante">Visitante</option></select></label>
                    <label>Data de nascimento<input type="date" name="birthDate" defaultValue={selectedPerson.birthDate ?? ""} /></label>
                    <label>Gênero
                      <select name="gender" defaultValue={selectedPerson.gender ?? "nao_informado"}>
                        <option value="nao_informado">Não informado</option>
                        <option value="masculino">Masculino</option>
                        <option value="feminino">Feminino</option>
                      </select>
                    </label>
                                        <label>Estado civil
                      <select name="estadoCivil" defaultValue={selectedPerson.estadoCivil ?? "nao_informado"}>
                        <option value="nao_informado">Não informado</option>
                        <option value="solteiro">Solteiro(a)</option>
                        <option value="casado">Casado(a)</option>
                        <option value="divorciado">Divorciado(a)</option>
                        <option value="viuvo">Viúvo(a)</option>
                      </select>
                    </label>
                    <label>CPF<input name="cpf" defaultValue={selectedPerson.cpf ?? ""} /></label>
                    <label>E-mail<input type="email" name="email" defaultValue={selectedPerson.email ?? ""} /></label>
                    <label>Telefone<input name="phone" defaultValue={selectedPerson.phone ?? ""} /></label>
                    <label>WhatsApp<input name="whatsapp" defaultValue={selectedPerson.whatsapp ?? ""} /></label>
                    <label>Endereço<input name="addressLine" defaultValue={selectedPerson.addressLine ?? ""} /></label>
                    <label>Bairro<input name="district" defaultValue={selectedPerson.district ?? ""} /></label>
                    <label>Cidade<input name="city" defaultValue={selectedPerson.city ?? ""} /></label>
                    <label>UF<input name="state" maxLength={2} defaultValue={selectedPerson.state ?? ""} /></label>
                    <label>CEP<input name="zipCode" defaultValue={selectedPerson.zipCode ?? ""} /></label>
                    <label>Código família<input name="familyCode" defaultValue={selectedPerson.familyCode ?? ""} /></label>
                    <label>Departamento<select name="departmentId" defaultValue={selectedPerson.departmentId ?? ""}><option value="">Sem departamento</option>{departments.filter((department) => department.congregationId === selectedPerson.congregationId).map((department) => <option key={department.id} value={department.id}>{department.nome}</option>)}</select></label>
                    <label>Entrada no ministério<input type="date" name="ministerioEntradaEm" defaultValue={selectedPerson.ministerioEntradaEm ?? ""} /></label>
                    <label>Desligamento do ministério<input type="date" name="ministerioDesligamentoEm" defaultValue={selectedPerson.ministerioDesligamentoEm ?? ""} /></label>
                    <label><input type="checkbox" name="statusPublico" defaultChecked={selectedPerson.statusPublico ?? true} /> Permitir consulta pública de status</label>
                    <label><input type="checkbox" name="lembreteDizimoAtivo" defaultChecked={selectedPerson.lembreteDizimoAtivo ?? false} /> Lembrete de dízimo ativo</label>
                    {selectedPerson.linkedUserEmail && isAdmin && (
                      <label>Acesso ao sistema
                        <select name="userActive" defaultValue={selectedPerson.linkedUserActive === undefined ? "" : String(selectedPerson.linkedUserActive)}>
                          <option value="">Manter como está</option>
                          <option value="true">Ativar usuário</option>
                          <option value="false">Desativar usuário</option>
                        </select>
                      </label>
                    )}
                    <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Salvar alterações"}</button>
                  </form>
                )}
              </article>

              <article className="card">
                <h2>Novo membro</h2>
                <form className="form-grid" onSubmit={onCreatePersonSubmit}>
                  <label>Nome completo<input name="fullName" required /></label>
                  <label>Nome de exibição<input name="displayName" required /></label>
                  <label>Congregação<select name="congregationId" required>{congregations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                  <label>Status<select name="participationStatus" defaultValue="ativo"><option value="ativo">Ativo</option><option value="inativo">Inativo</option><option value="visitante">Visitante</option></select></label>
                  <label>Data de nascimento<input type="date" name="birthDate" /></label>
                  <label>Gênero
                    <select name="gender" defaultValue="nao_informado">
                      <option value="nao_informado">Não informado</option>
                      <option value="masculino">Masculino</option>
                      <option value="feminino">Feminino</option>
                    </select>
                  </label>
                                    <label>Estado civil
                    <select name="estadoCivil" defaultValue="nao_informado">
                      <option value="nao_informado">Não informado</option>
                      <option value="solteiro">Solteiro(a)</option>
                      <option value="casado">Casado(a)</option>
                      <option value="divorciado">Divorciado(a)</option>
                      <option value="viuvo">Viúvo(a)</option>
                    </select>
                  </label>
                  <label>CPF<input name="cpf" /></label>
                  <label>Departamento<select name="departmentId" defaultValue=""><option value="">Sem departamento</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.nome}</option>)}</select></label>
                  <label>Entrada no ministério<input type="date" name="ministerioEntradaEm" /></label>
                  <label>Desligamento do ministério<input type="date" name="ministerioDesligamentoEm" /></label>
                  <label><input type="checkbox" name="statusPublico" defaultChecked /> Permitir consulta pública de status</label>
                  <label>E-mail<input type="email" name="email" /></label>
                  <label>Telefone<input name="phone" required /></label>
                  <label>WhatsApp<input name="whatsapp" required /></label>
                  <label>Endereço<input name="addressLine" required /></label>
                  <label>Bairro<input name="district" required /></label>
                  <label>Cidade<input name="city" required /></label>
                  <label>UF<input name="state" maxLength={2} required /></label>
                  <label>CEP<input name="zipCode" required /></label>
                  <label>Código família<input name="familyCode" /></label>
                  <label><input type="checkbox" name="lembreteDizimoAtivo" defaultChecked /> Lembrete de dízimo ativo</label>
                  <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Cadastrar membro"}</button>
                </form>
              </article>
            </section>
          )}

          {moduloAtivo === "obreiros" && (
            <section className="grid-2">
              <article className="card">
                <h2>Lista de obreiros</h2>
                <ul className="list compact-list">
                  {obreiros.map((obreiro) => (
                    <li key={obreiro.id}>
                      <strong>{obreiro.nome}</strong>  •  {obreiro.cargoEclesiastico}
                      <span>Familiares: {obreiro.familiares.map((item) => item.nome).join(", ") || "Nenhum"}</span>
                    </li>
                  ))}
                </ul>
              </article>
              <article className="card">
                <h2>Novo obreiro</h2>
                <form className="form-grid" onSubmit={onCreateObreiroSubmit}>
                  <label>Membro base<select name="personId" required>{people.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}</select></label>
                  <label>Cargo eclesiástico<input name="cargoEclesiastico" placeholder="Ex.: Diácono, Presbítero" required /></label>
                  <label>Familiares já cadastrados (multi-seleção)
                    <select name="familiaresPersonIds" multiple size={5}>{people.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}</select>
                  </label>
                  <h3>Novo familiar (opcional)</h3>
                  <label>Nome completo<input name="novoFamiliarFullName" /></label>
                  <label>Nome de exibição<input name="novoFamiliarDisplayName" /></label>
                  <label>Status<select name="novoFamiliarStatus" defaultValue="ativo"><option value="ativo">Ativo</option><option value="inativo">Inativo</option><option value="visitante">Visitante</option></select></label>
                  <label>Data de nascimento<input type="date" name="novoFamiliarBirthDate" /></label>
                  <label>Gênero
                    <select name="novoFamiliarGender" defaultValue="nao_informado">
                      <option value="nao_informado">Não informado</option>
                      <option value="masculino">Masculino</option>
                      <option value="feminino">Feminino</option>
                    </select>
                  </label>
                                    <label>Estado civil
                    <select name="novoFamiliarEstadoCivil" defaultValue="nao_informado">
                      <option value="nao_informado">Não informado</option>
                      <option value="solteiro">Solteiro(a)</option>
                      <option value="casado">Casado(a)</option>
                      <option value="divorciado">Divorciado(a)</option>
                      <option value="viuvo">Viúvo(a)</option>
                    </select>
                  </label>
                  <label>CPF<input name="novoFamiliarCpf" /></label>
                  <label>E-mail<input type="email" name="novoFamiliarEmail" /></label>
                  <label>Telefone<input name="novoFamiliarPhone" /></label>
                  <label>WhatsApp<input name="novoFamiliarWhatsapp" /></label>
                  <label>Endereço<input name="novoFamiliarAddressLine" /></label>
                  <label>Bairro<input name="novoFamiliarDistrict" /></label>
                  <label>Cidade<input name="novoFamiliarCity" /></label>
                  <label>UF<input name="novoFamiliarState" maxLength={2} /></label>
                  <label>CEP<input name="novoFamiliarZipCode" /></label>
                  <label>Código família<input name="novoFamiliarFamilyCode" /></label>
                  <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Cadastrar obreiro"}</button>
                </form>
              </article>
            </section>
          )}

          {moduloAtivo === "departamentos" && (
            <section className="grid-2">
              <article className="card">
                <h2>Departamentos cadastrados</h2>
                <ul className="list compact-list">
                  {departments.map((department) => {
                    const congregation = congregations.find((item) => item.id === department.congregationId);
                    const leaders = departmentLeaders[department.id] ?? [];
                    return (
                      <li key={department.id}>
                        <strong>{department.nome}</strong>
                        <span>{department.tipo}  •  {congregation?.name ?? "Congregação"}</span>
                        {department.descricao && <span>{department.descricao}</span>}
                        <span>Lideranças: {leaders.length}</span>
                      </li>
                    );
                  })}
                </ul>

                <h2>Novo departamento</h2>
                <form className="form-grid" onSubmit={onCreateDepartmentSubmit}>
                  <label>Congregação<select name="congregationId" required>{congregations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                  <label>Nome<input name="nome" required /></label>
                  <label>Tipo<select name="tipo" defaultValue="outros"><option value="criancas">Crianças</option><option value="jovens">Jovens</option><option value="senhoras">Senhoras</option><option value="varoes">Varões</option><option value="missoes">Missões</option><option value="louvor">Louvor</option><option value="outros">Outros</option></select></label>
                  <label>Descrição<input name="descricao" /></label>
                  <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Cadastrar departamento"}</button>
                </form>
              </article>

              <article className="card">
                <h2>Definir líder de departamento</h2>
                <form className="form-grid" onSubmit={onCreateDepartmentLeaderSubmit}>
                  <label>Departamento<select name="departmentId" required>{departments.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</select></label>
                  <label>Líder (membro)<select name="personId" required>{people.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}</select></label>
                  <label>Cargo<input name="cargo" placeholder="Ex.: Líder, Vice-líder" required /></label>
                  <label>Início da vigência<input type="date" name="inicioVigencia" required /></label>
                  <label>Fim da vigência<input type="date" name="fimVigencia" /></label>
                  <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Salvar liderança"}</button>
                </form>              </article>
            </section>
          )}

          {moduloAtivo === "configuracoes" && (
            <section className="grid-2">
              <article className="card">
                <h2>Configurações do sistema</h2>
                <form className="form-grid" onSubmit={onUpdateChurchSettingsSubmit}>
                  <label>Congregação
                    <select
                      name="configCongregationId"
                      value={configCongregationId}
                      onChange={(event) => setConfigCongregationId(event.target.value)}
                      required
                    >
                      {congregations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                  <label>Nome da igreja
                    <input
                      name="churchName"
                      value={churchSettingsDraft?.churchName ?? ""}
                      onChange={(event) => void onChurchSettingsFieldChange("churchName", event.target.value)}
                      placeholder="Ex.: Igreja Assembleia Vida"
                    />
                  </label>
                  <label>Sigla da igreja
                    <input
                      name="sigla"
                      value={churchSettingsDraft?.sigla ?? ""}
                      onChange={(event) => void onChurchSettingsFieldChange("sigla", event.target.value.toUpperCase())}
                      placeholder="Ex.: ADV"
                    />
                  </label>
                  <label>CNPJ
                    <input name="cnpj" value={churchSettingsDraft?.cnpj ?? ""} onChange={(event) => void onChurchSettingsFieldChange("cnpj", event.target.value)} />
                  </label>
                  <label>E-mail de contato
                    <input type="email" name="emailContato" value={churchSettingsDraft?.emailContato ?? ""} onChange={(event) => void onChurchSettingsFieldChange("emailContato", event.target.value)} />
                  </label>
                  <label>Telefone
                    <input name="telefoneContato" value={churchSettingsDraft?.telefoneContato ?? ""} onChange={(event) => void onChurchSettingsFieldChange("telefoneContato", event.target.value)} />
                  </label>
                  <label>WhatsApp
                    <input name="whatsappContato" value={churchSettingsDraft?.whatsappContato ?? ""} onChange={(event) => void onChurchSettingsFieldChange("whatsappContato", event.target.value)} />
                  </label>
                  <label>Pastor presidente
                    <input name="pastorPresidenteNome" value={churchSettingsDraft?.pastorPresidenteNome ?? ""} onChange={(event) => void onChurchSettingsFieldChange("pastorPresidenteNome", event.target.value)} />
                  </label>
                  <label>Chave PIX da igreja
                    <input name="chavePix" value={churchSettingsDraft?.chavePix ?? ""} onChange={(event) => void onChurchSettingsFieldChange("chavePix", event.target.value)} />
                  </label>
                  <label>Endereço
                    <input name="endereco" value={churchSettingsDraft?.endereco ?? ""} onChange={(event) => void onChurchSettingsFieldChange("endereco", event.target.value)} />
                  </label>
                  <label>Bairro
                    <input name="bairro" value={churchSettingsDraft?.bairro ?? ""} onChange={(event) => void onChurchSettingsFieldChange("bairro", event.target.value)} />
                  </label>
                  <label>Cidade
                    <input name="cidade" value={churchSettingsDraft?.cidade ?? ""} onChange={(event) => void onChurchSettingsFieldChange("cidade", event.target.value)} />
                  </label>
                  <label>UF
                    <input name="estado" maxLength={2} value={churchSettingsDraft?.estado ?? ""} onChange={(event) => void onChurchSettingsFieldChange("estado", event.target.value.toUpperCase())} />
                  </label>
                  <label>CEP
                    <input name="cep" value={churchSettingsDraft?.cep ?? ""} onChange={(event) => void onChurchSettingsFieldChange("cep", event.target.value)} />
                  </label>
                  <label>Inserir logo
                    <input type="file" accept="image/*" onChange={onChurchLogoFileChange} />
                  </label>
                  <label>URL/Base64 da logo
                    <input name="logoUrl" value={churchSettingsDraft?.logoUrl ?? ""} onChange={(event) => void onChurchSettingsFieldChange("logoUrl", event.target.value)} placeholder="/imagens/logo-sistema.svg" />
                  </label>
                  <label>Cor primária
                    <input type="color" value={normalizeHexColor(churchSettingsDraft?.temaPrimaria, "#304FFE")} onChange={(event) => void onChurchSettingsFieldChange("temaPrimaria", event.target.value)} />
                  </label>
                  <label>Cor secundária
                    <input type="color" value={normalizeHexColor(churchSettingsDraft?.temaSecundaria, "#00B8D4")} onChange={(event) => void onChurchSettingsFieldChange("temaSecundaria", event.target.value)} />
                  </label>
                  <label>Cor destaque
                    <input type="color" value={normalizeHexColor(churchSettingsDraft?.temaDestaque, "#7B3FF2")} onChange={(event) => void onChurchSettingsFieldChange("temaDestaque", event.target.value)} />
                  </label>

                  {themeRecommendation && (
                    <p className="hint">
                      Cores sugeridas automaticamente pela logo: {themeRecommendation.temaPrimaria}, {themeRecommendation.temaSecundaria} e {themeRecommendation.temaDestaque}.
                    </p>
                  )}

                  <button type="submit" disabled={actionLoading || !churchSettingsDraft}>{actionLoading ? "Salvando..." : "Salvar configurações"}</button>
                </form>
              </article>

              <article className="card">
                <h2>Pré-visualização da identidade visual</h2>
                <div className="identity-preview">
                  <img className="brand-logo" src={churchSettingsDraft?.logoUrl || brandLogo} alt="Logo da igreja" />
                  <div className="theme-palette">
                    <span><i style={{ background: normalizeHexColor(churchSettingsDraft?.temaPrimaria, "#304FFE") }} />Primária: {normalizeHexColor(churchSettingsDraft?.temaPrimaria, "#304FFE")}</span>
                    <span><i style={{ background: normalizeHexColor(churchSettingsDraft?.temaSecundaria, "#00B8D4") }} />Secundária: {normalizeHexColor(churchSettingsDraft?.temaSecundaria, "#00B8D4")}</span>
                    <span><i style={{ background: normalizeHexColor(churchSettingsDraft?.temaDestaque, "#7B3FF2") }} />Destaque: {normalizeHexColor(churchSettingsDraft?.temaDestaque, "#7B3FF2")}</span>
                  </div>
                </div>

                <h2>Configurações cadastradas</h2>
                <ul className="list compact-list">
                  {Object.values(churchSettings).map((setting) => {
                    const congregation = congregations.find((item) => item.id === setting.congregationId);
                    return (
                      <li key={setting.congregationId}>
                        <strong>{congregation?.name ?? setting.congregationId}</strong>
                        <span>Sigla: {setting.sigla ?? "(não definida)"}</span>
                        <span>Pastor presidente: {setting.pastorPresidenteNome ?? "(não informado)"}</span>
                        <span>Tema: {setting.temaPrimaria ?? "-"} / {setting.temaSecundaria ?? "-"} / {setting.temaDestaque ?? "-"}</span>
                      </li>
                    );
                  })}
                </ul>
              </article>
            </section>
          )}
          {moduloAtivo === "congregacoes" && (
            <section className="grid-2">
              <article className="card">
                <h2>Congregações</h2>
                <ul className="list compact-list">
                  {congregations.map((congregation) => (
                    <li key={congregation.id}>
                      <strong>{congregation.name}</strong>
                      <span>{congregation.city}/{congregation.state}</span>
                      <span>Pastor dirigente: {congregation.pastorDirigente || "Não informado"}</span>
                      <span>Endereço: {congregation.endereco || "Não informado"}</span>
                    </li>
                  ))}
                </ul>
              </article>
              <article className="card">
                <h2>Nova congregação</h2>
                <form className="form-grid" onSubmit={onCreatecongregationSubmit}>
                  <label>Nome<input name="name" required /></label>
                  <label>Cidade<input name="city" required /></label>
                  <label>Estado<input name="state" maxLength={2} required /></label>
                  <label>Pastor dirigente<input name="pastorDirigente" required /></label>
                  <label>Endereço<input name="endereco" required /></label>
                  <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Cadastrar"}</button>
                </form>
              </article>
            </section>
          )}

          {moduloAtivo === "cultos" && (
            <section className="grid-2">
              <article className="card">
                <h2>Cultos</h2>
                <ul className="list compact-list">
                  {cultos.map((item) => <li key={item.id}><strong>{item.nome}</strong><span>{new Date(item.dataCulto).toLocaleDateString("pt-BR")} às {item.horario}  •  {item.responsavel}</span></li>)}
                </ul>
                <h2>Eventos</h2>
                <ul className="list compact-list">
                  {eventos.map((item) => <li key={item.id}><strong>{item.nome}</strong><span>{new Date(item.dataEvento).toLocaleDateString("pt-BR")}  •  {item.local}</span></li>)}
                </ul>
              </article>
              <article className="card">
                <h2>Novo culto</h2>
                <form className="form-grid" onSubmit={onCreateCultoSubmit}>
                  <label>Congregação<select name="congregationId" required>{congregations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                  <label>Nome do culto<input name="nome" required /></label>
                  <label>Data<input type="date" name="dataCulto" required /></label>
                  <label>Horário<input type="time" name="horario" required /></label>
                  <label>Responsável<input name="responsavel" required /></label>
                  <label>Observação<input name="observacao" /></label>
                  <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Cadastrar culto"}</button>
                </form>
                <h2>Novo evento</h2>
                <form className="form-grid" onSubmit={onCreateEventoSubmit}>
                  <label>Congregação<select name="congregationId" required>{congregations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                  <label>Nome do evento<input name="nome" required /></label>
                  <label>Data<input type="date" name="dataEvento" required /></label>
                  <label>Horário<input type="time" name="horario" /></label>
                  <label>Local<input name="local" required /></label>
                  <label>Descrição<input name="descricao" /></label>
                  <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Cadastrar evento"}</button>
                </form>
              </article>
            </section>
          )}

          {moduloAtivo === "escalas" && (
            <section className="grid-2">
              <article className="card">
                <h2>Escalas de culto</h2>
                <ul className="list compact-list">
                  {escalas.map((item) => <li key={item.id}><strong>{item.culto}</strong><span>{new Date(item.dataEscala).toLocaleDateString("pt-BR")}  •  Dirigente: {item.dirigente}  •  Pregador: {item.pregador}  •  Louvor: {item.louvor}</span></li>)}
                </ul>

                <h3>Painel de escala (limpeza, portaria e dirigência)</h3>
                <div className="table-wrap">
                  <table className="finance-table">
                    <thead>
                      <tr>
                        <th>Data</th>
                        <th>Culto</th>
                        <th>Portaria</th>
                        <th>Limpeza</th>
                        <th>Dirigência</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...escalas]
                        .sort((a, b) => new Date(`${a.dataEscala}T${a.horario || "00:00"}`).getTime() - new Date(`${b.dataEscala}T${b.horario || "00:00"}`).getTime())
                        .map((item) => (
                          <tr key={`escala-painel-${item.id}`}>
                            <td>{formatDate(item.dataEscala)} {item.horario}</td>
                            <td>{item.culto}</td>
                            <td>{item.portaria}</td>
                            <td>{item.limpeza}</td>
                            <td>{item.dirigente}</td>
                          </tr>
                        ))}
                      {escalas.length === 0 && (
                        <tr>
                          <td colSpan={5}>Nenhuma escala cadastrada.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </article>
              <article className="card">
                <h2>Nova escala</h2>
                <form className="form-grid" onSubmit={onCreateEscalaSubmit}>
                  <label>Congrega��o<select name="congregationId" value={escalaCongregationId} onChange={(event) => onEscalaCongregationChange(event.target.value)} required>{congregations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                  <label>Culto<input name="culto" required /></label>
                  <label>Data<input type="date" name="dataEscala" required /></label>
                  <label>Hor�rio<input type="time" name="horario" required /></label>

                  <div className="escala-role-card">
                    <p className="escala-role-title">Portaria</p>
                    <div className="escala-members-grid">
                      {membrosEscala.map((person) => (
                        <label key={"portaria-" + person.id} className="escala-member-item">
                          <input type="checkbox" checked={escalaSelecionados.portaria.includes(person.id)} onChange={() => toggleEscalaMembro("portaria", person.id)} />
                          <span>{person.displayName}</span>
                        </label>
                      ))}
                    </div>
                    <p className="escala-selected">Escalados: {nomesEscalados(escalaSelecionados.portaria) || "Nenhum selecionado"}</p>
                  </div>

                  <div className="escala-role-card">
                    <p className="escala-role-title">Som</p>
                    <div className="escala-members-grid">
                      {membrosEscala.map((person) => (
                        <label key={"som-" + person.id} className="escala-member-item">
                          <input type="checkbox" checked={escalaSelecionados.som.includes(person.id)} onChange={() => toggleEscalaMembro("som", person.id)} />
                          <span>{person.displayName}</span>
                        </label>
                      ))}
                    </div>
                    <p className="escala-selected">Escalados: {nomesEscalados(escalaSelecionados.som) || "Nenhum selecionado"}</p>
                  </div>

                  <div className="escala-role-card">
                    <p className="escala-role-title">Limpeza</p>
                    <div className="escala-members-grid">
                      {membrosEscala.map((person) => (
                        <label key={"limpeza-" + person.id} className="escala-member-item">
                          <input type="checkbox" checked={escalaSelecionados.limpeza.includes(person.id)} onChange={() => toggleEscalaMembro("limpeza", person.id)} />
                          <span>{person.displayName}</span>
                        </label>
                      ))}
                    </div>
                    <p className="escala-selected">Escalados: {nomesEscalados(escalaSelecionados.limpeza) || "Nenhum selecionado"}</p>
                  </div>

                  <div className="escala-role-card">
                    <p className="escala-role-title">Dirigente</p>
                    <div className="escala-members-grid">
                      {membrosEscala.map((person) => (
                        <label key={"dirigente-" + person.id} className="escala-member-item">
                          <input type="checkbox" checked={escalaSelecionados.dirigente.includes(person.id)} onChange={() => toggleEscalaMembro("dirigente", person.id)} />
                          <span>{person.displayName}</span>
                        </label>
                      ))}
                    </div>
                    <p className="escala-selected">Escalados: {nomesEscalados(escalaSelecionados.dirigente) || "Nenhum selecionado"}</p>
                  </div>

                  <div className="escala-role-card">
                    <p className="escala-role-title">Preletor</p>
                    <div className="escala-members-grid">
                      {membrosEscala.map((person) => (
                        <label key={"pregador-" + person.id} className="escala-member-item">
                          <input type="checkbox" checked={escalaSelecionados.pregador.includes(person.id)} onChange={() => toggleEscalaMembro("pregador", person.id)} />
                          <span>{person.displayName}</span>
                        </label>
                      ))}
                    </div>
                    <label>
                      Outros (nome e cargo eclesi�stico)
                      <input value={preletorOutros} onChange={(event) => setPreletorOutros(event.target.value)} placeholder="Ex.: Ev. Jo�o Silva - Evangelista" />
                    </label>
                    <p className="escala-selected">Escalados: {comporEscalaComOutros(escalaSelecionados.pregador, preletorOutros) || "Nenhum selecionado"}</p>
                  </div>

                  <div className="escala-role-card">
                    <p className="escala-role-title">Louvor</p>
                    <div className="escala-members-grid">
                      {membrosEscala.map((person) => (
                        <label key={"louvor-" + person.id} className="escala-member-item">
                          <input type="checkbox" checked={escalaSelecionados.louvor.includes(person.id)} onChange={() => toggleEscalaMembro("louvor", person.id)} />
                          <span>{person.displayName}</span>
                        </label>
                      ))}
                    </div>
                    <label>
                      Outros (nome e cargo eclesi�stico)
                      <input value={louvorOutros} onChange={(event) => setLouvorOutros(event.target.value)} placeholder="Ex.: Irm� Ana - L�der de Louvor" />
                    </label>
                    <p className="escala-selected">Escalados: {comporEscalaComOutros(escalaSelecionados.louvor, louvorOutros) || "Nenhum selecionado"}</p>
                  </div>

                  <label>Observa��o<input name="observacao" /></label>
                  <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Cadastrar escala"}</button>
                </form>
              </article>
            </section>
          )}

          {moduloAtivo === "financeiro" && (
            <section className="grid-2">
              <article className="card">
                <h2>Painel financeiro</h2>
                <div className="finance-grid">
                  <div><span>Dízimos</span><strong>{formatCurrency(totalDizimos)}</strong></div>
                  <div><span>Ofertas de membros</span><strong>{formatCurrency(totalOfertasMembros)}</strong></div>
                  <div><span>Ofertas de terceiros</span><strong>{formatCurrency(totalOfertasTerceiros)}</strong></div>
                  <div><span>Despesas</span><strong>{formatCurrency(totalDespesas)}</strong></div>
                  <div><span>Saldo total</span><strong>{formatCurrency(saldoAtual)}</strong></div>
                </div>

                <div className="finance-chart-wrap">
                  <div className="finance-pie" style={{ background: fatiasFinanceiras.gradiente }} aria-label="Distribuição financeira" />
                  <ul className="finance-legend">
                    {fatiasFinanceiras.segmentos.map((item) => (
                      <li key={item.nome}>
                        <span className="legend-dot" style={{ background: item.cor }} />
                        <span>{item.nome}</span>
                        <strong>{formatCurrency(item.valor)}</strong>
                      </li>
                    ))}
                  </ul>
                </div>

                <h2>Lançamentos recentes</h2>
                <ul className="list compact-list">
                  {financeiro.map((item) => (
                    <li key={item.id}>
                      <strong>{item.descricao}</strong>
                      <span>
                        {item.tipo}
                        {item.tipo === "oferta" && item.origemOferta ? ` • origem: ${item.origemOferta}` : ""}
                        {item.tipo === "despesa" ? ` • ${formatExpenseCategory(item.categoriaDespesa)}` : ""}
                        {` • ${formatCurrency(item.valor)}`}
                      </span>
                    </li>
                  ))}
                </ul>

                <h2>Tabela de despesas</h2>
                <div className="table-wrap">
                  <table className="finance-table">
                    <thead>
                      <tr>
                        <th>Data</th>
                        <th>Descrição</th>
                        <th>Categoria</th>
                        <th>Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {despesasOrdenadas.map((item) => (
                        <tr key={item.id}>
                          <td>{formatDate(item.dataLancamento)}</td>
                          <td>{item.descricao}</td>
                          <td>{formatExpenseCategory(item.categoriaDespesa)}</td>
                          <td>{formatCurrency(item.valor)}</td>
                        </tr>
                      ))}
                      {despesasOrdenadas.length === 0 && (
                        <tr>
                          <td colSpan={4}>Nenhuma despesa cadastrada até o momento.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <h2>Dízimos via PIX</h2>
                <ul className="list compact-list">
                  {dizimos.map((item) => <li key={item.id}><strong>{item.competencia}</strong><span>{formatCurrency(item.valor)}  •  {item.status}  •  lembrete: {item.lembreteAtivo ? "ativo" : "inativo"}</span></li>)}
                </ul>
              </article>
              <article className="card">
                <h2>Novo lançamento</h2>
                <form className="form-grid" onSubmit={onCreateFinanceiroSubmit}>
                  <label>Congregação<select name="congregationId" required>{congregations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                  <label>
                    Tipo
                    <select
                      name="tipo"
                      value={tipoLancamentoFinanceiro}
                      onChange={(event) => setTipoLancamentoFinanceiro(event.target.value as TipoFinanceiro)}
                    >
                      <option value="dizimo">Dízimo</option>
                      <option value="oferta">Oferta</option>
                      <option value="despesa">Despesa</option>
                    </select>
                  </label>
                  {tipoLancamentoFinanceiro === "oferta" && (
                    <label>
                      Origem da oferta
                      <select name="origemOferta" required>
                        <option value="membro">Oferta de membro</option>
                        <option value="terceiros">Oferta de terceiros</option>
                      </select>
                    </label>
                  )}
                  {tipoLancamentoFinanceiro === "despesa" && (
                    <label>
                      Categoria da despesa
                      <select name="categoriaDespesa" required>
                        {OPCOES_CATEGORIA_DESPESA.map((opcao) => (
                          <option key={opcao.value} value={opcao.value}>{opcao.label}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>Descrição<input name="descricao" required /></label>
                  <label>Valor<input name="valor" type="number" step="0.01" required /></label>
                  <label>Data<input name="dataLancamento" type="date" required /></label>
                  <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Cadastrar lançamento"}</button>
                </form>
                <h2>Dízimo via PIX</h2>
                <form className="form-grid" onSubmit={onCreateDizimoSubmit}>
                  <label>Membro<select name="personId" required>{people.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}</select></label>
                  <label>Competência (mês)<input name="competencia" placeholder="2026-12" required /></label>
                  <label>Valor<input name="valor" type="number" step="0.01" required /></label>
                  <label>Status<select name="status" defaultValue="pendente"><option value="pendente">Pendente</option><option value="confirmado">Confirmado</option></select></label>
                  <label>PIX copia e cola<input name="pixCopiaECola" required /></label>
                  <label>Comprovante (URL ou código)<input name="comprovante" /></label>
                  <label>Pago em<input type="datetime-local" name="pagoEm" /></label>
                  <label><input type="checkbox" name="lembreteAtivo" defaultChecked /> Lembrete ativo</label>
                  <button type="submit" disabled={actionLoading}>{actionLoading ? "Salvando..." : "Registrar dízimo"}</button>
                </form>
              </article>
            </section>
          )}

          <section className="card">
            <h2>Últimos eventos de auditoria</h2>
            <ul className="list compact-list">
              {auditEvents.map((event) => <li key={event.id}><strong>{event.eventType}</strong><span>{new Date(event.createdAt).toLocaleString("pt-BR")}</span></li>)}
              {auditEvents.length === 0 && <li>Sem eventos ou sem permissão para visualizar.</li>}
            </ul>
          </section>

            </>
          )}
        </>
      )}

      {success && <p className="success-banner">{success}</p>}
      {error && <p className="error-banner">{error}</p>}

      <footer className="site-footer">
        <p>© {currentYear} Igreja  •  Todos os direitos reservados.</p>
        <p><a href={INSTAGRAM_URL} target="_blank" rel="noreferrer">Instagram da Igreja</a></p>
        <p>Desenvolvido por {DEVELOPER_NAME}</p>
      </footer>
    </main>
  );
}



















































