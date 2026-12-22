import { describe, expect, it } from "vitest";
import { camposTaxaDaConta, percentualTaxaDaConta, taxaNaEdicao } from "./taxa-conta";
import { liquidoRecebimento } from "./dados";

describe("taxa dos recebimentos da planilha", () => {
  it("recalcula o recebimento da Jerusa para R$ 1.641,41 líquidos", () => {
    const taxa = taxaNaEdicao("Cappta/Confrapix", "Cappta/Confrapix", 1692, 2.99);
    expect(taxa.valor_taxa_maquininha).toBe(50.59);
    expect(liquidoRecebimento({ valor: 1652, valor_recebido: 1692, ...taxa })).toBeCloseTo(1641.41, 2);
  });

  it("aplica 2,99% ao mover o recebimento para a Confrapix", () => {
    expect(taxaNaEdicao("Cappta/Confrapix", "Itaú", 1692, 0).valor_taxa_maquininha).toBe(50.59);
  });

  it("retira a taxa ao sair da Confrapix, inclusive para DNA", () => {
    expect(taxaNaEdicao("Cappta/DNA", "Cappta/Confrapix", 1692, 2.99)).toEqual({
      percentual_taxa_maquininha: null, valor_taxa_maquininha: null,
    });
  });

  it("preserva o percentual próprio de outra operadora na edição", () => {
    expect(taxaNaEdicao("Outra operadora", "Outra operadora", 200, 3).valor_taxa_maquininha).toBe(6);
  });

  it("Cappta/Confrapix desconta 2,99% de cada lançamento", () => {
    expect(camposTaxaDaConta("Cappta/Confrapix", 100)).toEqual({
      percentual_taxa_maquininha: 2.99,
      valor_taxa_maquininha: 2.99,
    });
    expect(camposTaxaDaConta("Cappta/Confrapix", 376).valor_taxa_maquininha).toBe(11.24);
    expect(camposTaxaDaConta("Cappta/Confrapix", 1500).valor_taxa_maquininha).toBe(44.85);
  });

  it("o valor que entra no banco é o bruto menos a taxa", () => {
    const taxa = camposTaxaDaConta("Cappta/Confrapix", 100);
    expect(liquidoRecebimento({ valor: 100, valor_recebido: 100, ...taxa })).toBeCloseTo(97.01, 2);
  });

  it.each(["Cappta/DNA", "Sicoob", "Itaú", "Caixa Econômica Federal - CEF", "", null])(
    "%s não tem taxa",
    (banco) => {
      expect(percentualTaxaDaConta(banco)).toBe(0);
      expect(camposTaxaDaConta(banco, 100)).toEqual({});
    },
  );
});
