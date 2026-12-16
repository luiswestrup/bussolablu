import { describe, expect, it } from "vitest";
import { camposTaxaDaConta, percentualTaxaDaConta } from "./taxa-conta";
import { liquidoRecebimento } from "./dados";

describe("taxa dos recebimentos da planilha", () => {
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
