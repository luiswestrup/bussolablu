import { describe, expect, it } from "vitest";
import { gerarPdfCalendario, nomeArquivoCalendarioPdf, type DadosCalendarioPdf } from "./calendario-pdf";

const base: DadosCalendarioPdf = {
  ano: 2026,
  mes: 11,
  mesNome: "dezembro",
  visao: "pagar",
  empresaLabel: "Príncipe de Joinville",
  hojeISO: "2026-12-16",
  emitidoEm: new Date(2026, 11, 16, 12, 30),
  lancadoMes: 125430.5,
  pagoMes: 80000,
  pendenteMes: 45430.5,
  aPagarMes: 125430.5,
  aReceberMes: 98200.1,
  celulas: [
    null,
    null,
    { dia: 1, data: "2026-12-01", lancado: 5000, pago: 5000, pendente: 0, quitado: true, aPagar: 5000, aReceber: 1200 },
    { dia: 2, data: "2026-12-02", lancado: 18430.5, pago: 5000, pendente: 13430.5, quitado: false, aPagar: 18430.5, aReceber: 0 },
    null,
    null,
    null,
  ],
};

describe("calendario-pdf", () => {
  it("gera PDF válido na visão de contas a pagar (lançado x pago)", async () => {
    const bytes = await gerarPdfCalendario(base);
    expect(bytes.byteLength).toBeGreaterThan(1000);
    const cabecalho = new TextDecoder().decode(bytes.slice(0, 5));
    expect(cabecalho).toBe("%PDF-");
  });

  it("gera PDF válido na visão geral e consolidada", async () => {
    const bytes = await gerarPdfCalendario({
      ...base,
      visao: "geral",
      empresaLabel: "Todas as empresas — Consolidado (Príncipe de Joinville + Lagoa Pescados)",
    });
    expect(bytes.byteLength).toBeGreaterThan(1000);
    const cabecalho = new TextDecoder().decode(bytes.slice(0, 5));
    expect(cabecalho).toBe("%PDF-");
  });

  it("formata o nome do arquivo sem acentos", () => {
    expect(nomeArquivoCalendarioPdf(2026, 11, "Príncipe de Joinville")).toBe(
      "calendario-2026-12-principe-de-joinville.pdf",
    );
    expect(nomeArquivoCalendarioPdf(2026, 2, "Todas as empresas")).toBe(
      "calendario-2026-03-todas-as-empresas.pdf",
    );
  });
});