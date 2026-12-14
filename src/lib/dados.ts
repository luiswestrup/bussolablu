import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { restricoesContas, type FiltrosContas } from "@/lib/contas-periodo";
import { COLUNAS_RECORRENTE, type ContaRecorrente } from "@/lib/recorrencia-gerar";

export type StatusCheque = "emitido" | "compensado" | "devolvido" | "cancelado";

export type ContaPagar = {
  id: string;
  empresa_id: string;
  descricao: string;
  valor: number;
  categoria_id: string | null;
  fornecedor_id: string | null;
  forma_pagamento: string | null;
  data_vencimento: string;
  data_pagamento: string | null;
  status: "pendente" | "pago" | "vencido";
  conta_bancaria_id: string | null;
  conciliado: boolean;
  conciliado_em: string | null;
  numero_documento: string | null;
  parcela: string | null;
  valor_pago: number | null;
  valor_desconto: number;
  valor_multa_juros: number;
  numero_cheque: string | null;
  banco_emissor: string | null;
  cheque_conta_bancaria_id: string | null;
  status_cheque: StatusCheque | null;
  grupo_parcelamento_id: string | null;
  criado_em?: string | null;
};

export type NotaFiscalImportada = {
  id: string;
  empresa_id: string;
  chave_acesso: string;
  fornecedor_id: string | null;
  numero_nota: string | null;
  data_emissao: string | null;
  valor_total: number;
  status: string;
  criado_em: string;
};

export type ContaReceber = {
  id: string;
  empresa_id: string;
  descricao: string;
  valor: number;
  categoria_id: string | null;
  cliente_id: string | null;
  forma_recebimento: string | null;
  data_vencimento: string;
  data_recebimento: string | null;
  status: "pendente" | "recebido" | "vencido";
  conta_bancaria_id: string | null;
  conciliado: boolean;
  conciliado_em: string | null;
  numero_documento: string | null;
  parcela: string | null;
  valor_recebido: number | null;
  valor_desconto: number;
  valor_multa_juros: number;
  numero_cheque: string | null;
  banco_emissor: string | null;
  status_cheque: StatusCheque | null;
  grupo_parcelamento_id: string | null;
  percentual_taxa_maquininha: number | null;
  valor_taxa_maquininha: number | null;
};

export type Produto = {
  id: string;
  empresa_id: string;
  nome: string;
  sku: string | null;
  categoria_id: string | null;
  custo: number;
  preco_venda: number;
  quantidade: number;
  estoque_minimo: number;
  ativo: boolean;
};

export type Categoria = {
  id: string;
  empresa_id: string;
  nome: string;
  tipo: "despesa" | "receita" | "produto";
  natureza_id: string | null;
};

export type Natureza = {
  id: string;
  empresa_id: string;
  nome: string;
};

export type ContaBancaria = {
  id: string;
  empresa_id: string;
  banco: string;
  agencia: string | null;
  conta: string | null;
  tipo: string;
  saldo_inicial: number;
  /** Conta empréstimo espelho na outra empresa (mútuo entre empresas). */
  conta_espelho_id: string | null;
};

export type TransferenciaBancaria = {
  id: string;
  empresa_id: string;
  conta_origem_id: string;
  conta_destino_id: string;
  valor: number;
  data: string;
  observacao: string | null;
  /** Título da outra empresa que originou esta transferência espelho. */
  conta_pagar_id: string | null;
  /** Agrupa as duas pontas de um repasse entre empresas. */
  grupo_intercompany: string | null;
  /** Conciliada no extrato da conta de origem (saída). */
  conciliado_origem: boolean;
  conciliado_origem_em: string | null;
  /** Conciliada no extrato da conta de destino (entrada). */
  conciliado_destino: boolean;
  conciliado_destino_em: string | null;
};


/** Nome da natureza a partir da lista cadastrada. */
export const nomeNatureza = (
  naturezas: Natureza[],
  id: string | null | undefined,
) => naturezas.find((n) => n.id === id)?.nome ?? "Sem natureza";

export type Parceiro = {
  id: string;
  empresa_id: string;
  nome: string;
  contato: string | null;
  documento: string | null;
};

export type Movimento = {
  id: string;
  empresa_id: string;
  produto_id: string;
  tipo: "entrada" | "saida";
  quantidade: number;
  custo_unitario: number | null;
  observacao: string | null;
  data: string;
};

/** Escopo de consulta: uma empresa ou várias (visão consolidada). */
export type Escopo = string | string[] | undefined;

const ids = (escopo: Escopo): string[] =>
  escopo === undefined ? [] : Array.isArray(escopo) ? escopo : [escopo];

function useTabela<T>(tabela: string, escopo: Escopo, colunas: string, ordem: string, filtros?: FiltrosContas) {
  type Loose = {
    select: (c: string) => Loose;
    in: (k: string, v: string[]) => Loose;
    gte: (k: string, v: string) => Loose;
    lte: (k: string, v: string) => Loose;
    or: (v: string) => Loose;
    order: (c: string, o: { ascending: boolean }) => Loose;
    range: (de: number, ate: number) => Promise<{ data: unknown; error: { message: string } | null }>;
  };
  const alvo = ids(escopo);
  const query = useQuery({
    queryKey: filtros ? [tabela, alvo.join(","), filtros] : [tabela, alvo.join(",")],
    enabled: alvo.length > 0,
    queryFn: async () => {
      // O servidor devolve no máximo 1000 linhas por consulta: busca em blocos.
      const LOTE = 1000;
      const todos: unknown[] = [];
      for (let de = 0; ; de += LOTE) {
        let consulta = (supabase.from(tabela as never) as unknown as Loose)
          .select(colunas.includes("empresa_id") ? colunas : `empresa_id, ${colunas}`)
          .in("empresa_id", alvo);
        if (filtros) {
          const restricoes = restricoesContas(filtros);
          if (restricoes.ou) consulta = consulta.or(restricoes.ou);
          for (const { campo, operador, valor } of restricoes.datas) {
            consulta = consulta[operador](campo, valor);
          }
        }
        const { data, error } = await consulta
          .order(ordem, { ascending: false })
          .order("id", { ascending: true })
          .range(de, de + LOTE - 1);
        if (error) throw new Error(error.message);
        const bloco = (data ?? []) as unknown[];
        todos.push(...bloco);
        if (bloco.length < LOTE) break;
      }
      return todos as T[];
    },
  });

  useEffect(() => {
    if (query.error) {
      toast.error(`Erro ao carregar ${tabela}`, {
        description: query.error.message,
      });
    }
  }, [query.error, tabela]);

  return query;
}

export const usePagar = (escopo?: Escopo, filtros?: FiltrosContas) =>
  useTabela<ContaPagar>(
    "conta_pagar",
    escopo,
    "id, descricao, valor, categoria_id, categoria_sugerida, fornecedor_id, forma_pagamento, data_vencimento, data_pagamento, status, conta_bancaria_id, conciliado, conciliado_em, numero_documento, parcela, valor_pago, valor_desconto, valor_multa_juros, numero_cheque, banco_emissor, cheque_conta_bancaria_id, status_cheque, grupo_parcelamento_id, criado_em",
    "data_vencimento",
    filtros,
  );

export const useNotasImportadas = (escopo?: Escopo) =>
  useTabela<NotaFiscalImportada>(
    "nota_fiscal_importada",
    escopo,
    "id, chave_acesso, fornecedor_id, numero_nota, data_emissao, valor_total, status, criado_em",
    "data_emissao",
  );

export const useReceber = (escopo?: Escopo, filtros?: FiltrosContas) =>
  useTabela<ContaReceber>(
    "conta_receber",
    escopo,
    "id, descricao, valor, categoria_id, cliente_id, forma_recebimento, data_vencimento, data_recebimento, status, conta_bancaria_id, conciliado, conciliado_em, numero_documento, parcela, valor_recebido, valor_desconto, valor_multa_juros, numero_cheque, banco_emissor, status_cheque, grupo_parcelamento_id, percentual_taxa_maquininha, valor_taxa_maquininha",
    "data_vencimento",
    filtros,
  );

export const useProdutos = (escopo?: Escopo) =>
  useTabela<Produto>(
    "produto",
    escopo,
    "id, nome, sku, categoria_id, custo, preco_venda, quantidade, estoque_minimo, ativo",
    "nome",
  );

export const useCategorias = (escopo?: Escopo) =>
  useTabela<Categoria>("categoria", escopo, "id, nome, tipo, natureza_id", "nome");

export const useNaturezas = (escopo?: Escopo) =>
  useTabela<Natureza>("natureza", escopo, "id, nome", "nome");

export const useContasBancarias = (escopo?: Escopo) =>
  useTabela<ContaBancaria>(
    "conta_bancaria",
    escopo,
    "id, banco, agencia, conta, tipo, saldo_inicial, conta_espelho_id",
    "banco",
  );

export const useContasRecorrentes = (escopo?: Escopo) =>
  useTabela<ContaRecorrente>("conta_recorrente", escopo, COLUNAS_RECORRENTE, "descricao");

export const useFornecedores = (escopo?: Escopo) =>
  useTabela<Parceiro>("fornecedor", escopo, "id, nome, contato, documento", "nome");

export const useTransferencias = (escopo?: Escopo) =>
  useTabela<TransferenciaBancaria>(
    "transferencia_bancaria",
    escopo,
    "id, conta_origem_id, conta_destino_id, valor, data, observacao, conta_pagar_id, grupo_intercompany, conciliado_origem, conciliado_origem_em, conciliado_destino, conciliado_destino_em",
    "data",
  );

export type ExtratoSaldoDiario = {
  id: string;
  empresa_id: string;
  conta_bancaria_id: string;
  data: string;
  saldo_extrato: number;
  observacao: string | null;
  revisado: boolean;
  revisado_em: string | null;
};

export const useExtratosSaldo = (escopo?: Escopo) =>
  useTabela<ExtratoSaldoDiario>(
    "extrato_saldo_diario",
    escopo,
    "id, conta_bancaria_id, data, saldo_extrato, observacao, revisado, revisado_em",
    "data",
  );

export type ExtratoLinha = {
  id: string;
  empresa_id: string;
  conta_bancaria_id: string;
  data: string;
  valor: number;
  descricao: string | null;
  fitid: string | null;
  hash: string;
  status: "pendente" | "conciliado" | "ignorado";
  conta_pagar_id: string | null;
  conta_receber_id: string | null;
  transferencia_bancaria_id: string | null;
};

export const useExtratoLinhas = (escopo?: Escopo) =>
  useTabela<ExtratoLinha>(
    "extrato_bancario_linha",
    escopo,
    "id, conta_bancaria_id, data, valor, descricao, fitid, hash, status, conta_pagar_id, conta_receber_id, transferencia_bancaria_id",
    "data",
  );

/** INSERT de vários registros de uma vez. */
export async function inserirVarios(
  nome: string,
  valores: Record<string, unknown>[],
): Promise<void> {
  if (!valores.length) return;
  const alvo = supabase.from(nome as never) as unknown as {
    insert: (v: Record<string, unknown>[]) => PromiseLike<{ error: { message: string } | null }>;
  };
  const { error } = await alvo.insert(valores);
  if (error) throw new Error(error.message);
}

/** INSERT em lote ignorando registros que já existem na chave única informada. */
export async function inserirIgnorandoDuplicados(
  nome: string,
  valores: Record<string, unknown>[],
  chave: string,
): Promise<void> {
  if (!valores.length) return;
  const alvo = supabase.from(nome as never) as unknown as {
    upsert: (
      v: Record<string, unknown>[],
      o: { onConflict: string; ignoreDuplicates: boolean },
    ) => PromiseLike<{ error: { message: string } | null }>;
  };
  const { error } = await alvo.upsert(valores, { onConflict: chave, ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}



/** Cheque só afeta o caixa quando compensado; cancelado nunca entra. */
const chequeEmCaixa = (c: { status_cheque?: string | null }) =>
  !c.status_cheque || c.status_cheque === "compensado";

/**
 * Saldo do sistema de uma conta bancária até uma data (inclusive):
 * saldo inicial + recebimentos − pagamentos + transferências recebidas − enviadas.
 */
export function saldoContaAte(
  contaId: string,
  ate: string | undefined,
  dados: {
    contas: ContaBancaria[];
    receber: ContaReceber[];
    pagar: ContaPagar[];
    transferencias: TransferenciaBancaria[];
  },
): number {
  const dentro = (d: string | null | undefined) => !!d && (!ate || d <= ate);
  const conta = dados.contas.find((c) => c.id === contaId);
  const entradas = dados.receber
    .filter(
      (c) =>
        c.conta_bancaria_id === contaId &&
        c.status === "recebido" &&
        chequeEmCaixa(c) &&
        dentro(c.data_recebimento),
    )
    .reduce((s, c) => s + liquidoRecebimento(c), 0);
  const saidas = dados.pagar
    .filter(
      (c) =>
        c.conta_bancaria_id === contaId &&
        c.status === "pago" &&
        chequeEmCaixa(c) &&
        dentro(c.data_pagamento),
    )
    .reduce((s, c) => s + Number(c.valor_pago ?? c.valor), 0);
  const recebidasTr = dados.transferencias
    .filter((t) => t.conta_destino_id === contaId && dentro(t.data))
    .reduce((s, t) => s + Number(t.valor), 0);
  const enviadasTr = dados.transferencias
    .filter((t) => t.conta_origem_id === contaId && dentro(t.data))
    .reduce((s, t) => s + Number(t.valor), 0);
  return Number(conta?.saldo_inicial ?? 0) + entradas - saidas + recebidasTr - enviadasTr;
}

export type DivergenciaExtrato = {
  conta: ContaBancaria;
  data: string;
  diferenca: number;
};

/** Saldo considerando apenas lançamentos já conciliados (transferências sempre entram). */
export function saldoConciliadoAte(
  contaId: string,
  ate: string | undefined,
  dados: {
    contas: ContaBancaria[];
    receber: ContaReceber[];
    pagar: ContaPagar[];
    transferencias: TransferenciaBancaria[];
  },
): number {
  const dentro = (d: string | null | undefined) => !!d && (!ate || d <= ate);
  const conta = dados.contas.find((c) => c.id === contaId);
  const entradas = dados.receber
    .filter(
      (c) =>
        c.conta_bancaria_id === contaId &&
        c.status === "recebido" &&
        c.conciliado &&
        chequeEmCaixa(c) &&
        dentro(c.data_recebimento),
    )
    .reduce((s, c) => s + liquidoRecebimento(c), 0);
  const saidas = dados.pagar
    .filter(
      (c) =>
        c.conta_bancaria_id === contaId &&
        c.status === "pago" &&
        c.conciliado &&
        chequeEmCaixa(c) &&
        dentro(c.data_pagamento),
    )
    .reduce((s, c) => s + Number(c.valor_pago ?? c.valor), 0);
  const recebidasTr = dados.transferencias
    .filter((t) => t.conta_destino_id === contaId && dentro(t.data))
    .reduce((s, t) => s + Number(t.valor), 0);
  const enviadasTr = dados.transferencias
    .filter((t) => t.conta_origem_id === contaId && dentro(t.data))
    .reduce((s, t) => s + Number(t.valor), 0);
  return Number(conta?.saldo_inicial ?? 0) + entradas - saidas + recebidasTr - enviadasTr;
}

/**
 * Contas cuja verificação de extrato mais recente ainda diverge do sistema
 * e não foi marcada como revisada.
 */
export function divergenciasExtrato(dados: {
  contas: ContaBancaria[];
  receber: ContaReceber[];
  pagar: ContaPagar[];
  transferencias: TransferenciaBancaria[];
  extratos: ExtratoSaldoDiario[];
}): DivergenciaExtrato[] {
  const saida: DivergenciaExtrato[] = [];
  for (const conta of dados.contas) {
    const ultimo = dados.extratos
      .filter((e) => e.conta_bancaria_id === conta.id)
      .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0))[0];
    if (!ultimo || ultimo.revisado) continue;
    const diferenca = Number(ultimo.saldo_extrato) - saldoContaAte(conta.id, ultimo.data, dados);
    if (Math.abs(diferenca) >= 0.01) saida.push({ conta, data: ultimo.data, diferenca });
  }
  return saida;
}

export const useClientes = (escopo?: Escopo) =>
  useTabela<Parceiro>("cliente", escopo, "id, nome, contato, documento", "nome");

export type PlanilhaAba = {
  id: string;
  empresa_id: string;
  nome: string;
  gid: string;
  ativo: boolean;
};

export const usePlanilhaAbas = (escopo?: Escopo) =>
  useTabela<PlanilhaAba>("planilha_aba_config", escopo, "id, nome, gid, ativo", "nome");

export type TaxaRecebimento = {
  id: string;
  empresa_id: string;
  forma_recebimento: string;
  percentual: number;
  ativo: boolean;
};

export const useTaxasRecebimento = (escopo?: Escopo) =>
  useTabela<TaxaRecebimento>(
    "taxa_recebimento",
    escopo,
    "id, forma_recebimento, percentual, ativo",
    "forma_recebimento",
  );

/** Percentual padrão configurado para um meio de pagamento (0 quando não há). */
export const percentualTaxaPadrao = (
  taxas: TaxaRecebimento[],
  forma: string | null | undefined,
): number => {
  const t = taxas.find((x) => x.ativo && x.forma_recebimento === forma);
  return t ? Number(t.percentual) : 0;
};

export const useMovimentos = (escopo?: Escopo) =>
  useTabela<Movimento>(
    "movimento_estoque",
    escopo,
    "id, produto_id, tipo, quantidade, custo_unitario, observacao, data",
    "data",
  );

/** Situação real considerando vencimento (contas vencidas destacadas). */

/** Recebimento com taxa entra no caixa já descontado o valor da taxa. */
export const ehCartao = (forma: unknown) => forma === "Cartão";

export function liquidoRecebimento(c: {
  valor: number | string;
  valor_recebido?: number | string | null;
  forma_recebimento?: string | null;
  valor_taxa_maquininha?: number | string | null;
}): number {
  const bruto = Number(c.valor_recebido ?? c.valor);
  return bruto - Number(c.valor_taxa_maquininha ?? 0);
}
type Erro = { message: string } | null;
type LooseTable = {
  insert: (v: Record<string, unknown>) => Promise<{ error: Erro }>;
  update: (v: Record<string, unknown>) => { eq: (k: string, val: string) => Promise<{ error: Erro }> };
  delete: () => { eq: (k: string, val: string) => Promise<{ error: Erro }> };
};

/** Acesso simples de escrita a uma tabela da empresa ativa. */
export const tabela = (nome: string) => supabase.from(nome as never) as unknown as LooseTable;

/** UPDATE em lote por lista de ids. */
export async function atualizarEmLote(
  nome: string,
  ids: string[],
  valores: Record<string, unknown>,
): Promise<void> {
  if (!ids.length) return;
  const alvo = supabase.from(nome as never) as unknown as {
    update: (v: Record<string, unknown>) => {
      in: (k: string, v: string[]) => PromiseLike<{ error: Erro }>;
    };
  };
  const { error } = await alvo.update(valores).in("id", ids);
  if (error) throw new Error(error.message);
}

type Resultado = { data: unknown; error: Erro };
type Filtravel = { eq: (coluna: string, valor: string) => Filtravel } & PromiseLike<Resultado>;

/** SELECT genérico com filtros de igualdade. */
export async function selecionar<T>(
  nome: string,
  colunas: string,
  filtros: Record<string, string>,
): Promise<T[]> {
  let consulta = (
    supabase.from(nome as never) as unknown as { select: (c: string) => Filtravel }
  ).select(colunas);
  for (const [coluna, valor] of Object.entries(filtros)) consulta = consulta.eq(coluna, valor);
  const { data, error } = await consulta;
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

/** INSERT retornando o registro criado. */
export async function inserirRetornando<T>(
  nome: string,
  valores: Record<string, unknown>,
  colunas = "id",
): Promise<T> {
  const alvo = supabase.from(nome as never) as unknown as {
    insert: (v: Record<string, unknown>) => {
      select: (c: string) => { single: () => PromiseLike<Resultado> };
    };
  };
  const { data, error } = await alvo.insert(valores).select(colunas).single();
  if (error) throw new Error(error.message);
  return data as T;
}

export function situacao(
  status: string,
  vencimento: string,
  hojeISO: string,
  statusCheque?: StatusCheque | null,
): "pago" | "recebido" | "pendente" | "vencido" | "cancelado" {
  // Cheque cancelado saiu de circulação: não entra em caixa nem em aberto.
  if (statusCheque === "cancelado") return "cancelado";
  // Cheque ainda não compensado não conta como pago/recebido, mesmo vencido.
  if (statusCheque === "emitido" || statusCheque === "devolvido") {
    return vencimento < hojeISO ? "vencido" : "pendente";
  }
  if (status === "pago" || status === "recebido") return status;
  return vencimento < hojeISO ? "vencido" : "pendente";
}

/** Datas de cheques a partir da primeira data e do intervalo escolhido. */
export function datasParcelas(
  primeira: string,
  quantidade: number,
  intervalo: "mensal" | "quinzenal" | "semanal",
): string[] {
  return Array.from({ length: Math.max(1, quantidade) }, (_, i) => {
    const d = new Date(`${primeira}T12:00:00`);
    if (intervalo === "mensal") d.setMonth(d.getMonth() + i);
    else d.setDate(d.getDate() + i * (intervalo === "quinzenal" ? 15 : 7));
    return d.toISOString().slice(0, 10);
  });
}