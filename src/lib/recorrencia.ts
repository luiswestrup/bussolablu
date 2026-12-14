/** Regras de datas das contas recorrentes (sem acesso ao banco, para poder testar). */

export type Frequencia =
  | "semanal"
  | "quinzenal"
  | "mensal"
  | "bimestral"
  | "trimestral"
  | "semestral"
  | "anual";

export const FREQUENCIAS: { valor: Frequencia; rotulo: string }[] = [
  { valor: "semanal", rotulo: "Semanal" },
  { valor: "quinzenal", rotulo: "Quinzenal (a cada 14 dias)" },
  { valor: "mensal", rotulo: "Mensal" },
  { valor: "bimestral", rotulo: "Bimestral" },
  { valor: "trimestral", rotulo: "Trimestral" },
  { valor: "semestral", rotulo: "Semestral" },
  { valor: "anual", rotulo: "Anual" },
];

export const rotuloFrequencia = (f: string) =>
  FREQUENCIAS.find((x) => x.valor === f)?.rotulo.replace(/ \(.*\)$/, "") ?? f;

const DIAS: Partial<Record<Frequencia, number>> = { semanal: 7, quinzenal: 14 };
const MESES: Partial<Record<Frequencia, number>> = {
  mensal: 1,
  bimestral: 2,
  trimestral: 3,
  semestral: 6,
  anual: 12,
};

const partes = (iso: string): [number, number, number] => {
  const [a = "0", m = "1", d = "1"] = iso.slice(0, 10).split("-");
  return [Number(a), Number(m), Number(d)];
};

const paraISO = (d: Date) =>
  `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

function somarDias(iso: string, n: number): string {
  const [a, m, d] = partes(iso);
  return paraISO(new Date(Date.UTC(a, m - 1, d + n)));
}

/** Soma meses mantendo o dia; em meses mais curtos usa o último dia (31 → 28/29/30). */
function somarMeses(iso: string, n: number): string {
  const [a, m, d] = partes(iso);
  const total = m - 1 + n;
  const ano = a + Math.floor(total / 12);
  const mes = ((total % 12) + 12) % 12;
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return paraISO(new Date(Date.UTC(ano, mes, Math.min(d, ultimo))));
}

/** Vencimento de número `n` (0 = primeiro) de uma recorrência. */
export function vencimentoN(inicio: string, frequencia: Frequencia, n: number): string {
  const dias = DIAS[frequencia];
  if (dias) return somarDias(inicio, dias * n);
  return somarMeses(inicio, (MESES[frequencia] ?? 1) * n);
}

/** Último dia do mês seguinte ao de `hojeISO`: até onde os lançamentos são gerados. */
export function limiteGeracao(hojeISO: string): string {
  const [a, m] = partes(hojeISO);
  return paraISO(new Date(Date.UTC(a, m + 1, 0)));
}

export const ontem = (hojeISO: string) => somarDias(hojeISO, -1);

/**
 * Vencimentos de uma recorrência até `ate` (inclusive), respeitando a data de
 * término e pulando o que já foi gerado (datas até `depoisDe`, inclusive).
 */
export function vencimentosRecorrentes(r: {
  inicio: string;
  frequencia: Frequencia;
  fim?: string | null;
  depoisDe?: string | null;
  ate: string;
  maximo?: number;
}): string[] {
  const teto = r.fim && r.fim < r.ate ? r.fim : r.ate;
  const maximo = r.maximo ?? 400;
  const datas: string[] = [];
  // Limite de voltas evita laço infinito com datas muito antigas.
  for (let n = 0; n < 5000 && datas.length < maximo; n++) {
    const data = vencimentoN(r.inicio, r.frequencia, n);
    if (data > teto) break;
    if (r.depoisDe && data <= r.depoisDe) continue;
    datas.push(data);
  }
  return datas;
}

/** Descrição do lançamento gerado: acrescenta o mês de referência quando mensal ou mais. */
export function descricaoGerada(descricao: string, frequencia: Frequencia, vencimento: string): string {
  if (DIAS[frequencia]) return descricao;
  const [a, m] = partes(vencimento);
  return `${descricao} (${String(m).padStart(2, "0")}/${a})`;
}

/** Valor equivalente por mês, para o resumo da tela. */
export function valorMensal(valor: number, frequencia: Frequencia): number {
  const dias = DIAS[frequencia];
  if (dias) return (valor * 365) / dias / 12;
  return valor / (MESES[frequencia] ?? 1);
}
