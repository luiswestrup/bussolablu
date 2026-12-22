/**
 * Taxa descontada pela operadora em recebimentos que chegam pela planilha.
 * A conta é reconhecida por uma palavra do nome cadastrado em Contas bancárias.
 * Contas cujos recebimentos entram pelo extrato já chegam líquidas e ficam fora daqui.
 */
export const TAXAS_POR_CONTA: { termo: string; percentual: number }[] = [
  { termo: "confrapix", percentual: 2.99 },
];

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Percentual de taxa da conta (0 quando a conta não tem taxa). */
export function percentualTaxaDaConta(banco: string | null | undefined): number {
  const nome = semAcento(banco ?? "");
  return TAXAS_POR_CONTA.find((t) => nome.includes(t.termo))?.percentual ?? 0;
}

/** Valor da taxa em reais, arredondado para centavos. */
export function valorTaxa(bruto: number, percentual: number): number {
  return Math.round(bruto * percentual + 1e-6) / 100;
}

/** Campos de taxa gravados no recebimento; vazio quando a conta não tem taxa. */
export function camposTaxaDaConta(
  banco: string | null | undefined,
  bruto: number,
): { percentual_taxa_maquininha?: number; valor_taxa_maquininha?: number } {
  const percentual = percentualTaxaDaConta(banco);
  if (!(percentual > 0)) return {};
  return {
    percentual_taxa_maquininha: percentual,
    valor_taxa_maquininha: valorTaxa(bruto, percentual),
  };
}

/** Recalcula a taxa na edição, sem retirar taxas próprias de outras operadoras. */
export function taxaNaEdicao(
  banco: string | null | undefined,
  bancoAnterior: string | null | undefined,
  bruto: number,
  percentualAnterior: number,
): { percentual_taxa_maquininha: number | null; valor_taxa_maquininha: number | null } {
  const percentual = percentualTaxaDaConta(banco) ||
    (percentualTaxaDaConta(bancoAnterior) > 0 ? 0 : percentualAnterior);
  return {
    percentual_taxa_maquininha: percentual > 0 ? percentual : null,
    valor_taxa_maquininha: percentual > 0 ? valorTaxa(bruto, percentual) : null,
  };
}
