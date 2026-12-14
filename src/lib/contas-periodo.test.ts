import { describe, expect, it } from "vitest";
import { restricoesContas, validarPeriodoContas, type FiltrosContas } from "./contas-periodo";

const pagar: FiltrosContas = {
  campoData: "data_pagamento", statusFinal: "pago", hoje: "2026-12-14",
};

describe("consulta operacional de contas", () => {
  it("mantém vencidas antigas e limita vencimentos ao fim do próximo mês, com pagamentos do mês atual", () => {
    expect(restricoesContas(pagar)).toEqual({
      datas: [{ campo: "data_vencimento", operador: "lte", valor: "2027-01-31" }],
      ou: "status.in.(pendente,vencido),status_cheque.in.(emitido,devolvido),and(status.eq.pago,data_pagamento.gte.2026-12-01,data_pagamento.lte.2026-12-31)",
    });
  });

  it("consulta recebimentos pela data de recebimento, não pelo vencimento", () => {
    const consulta = restricoesContas({ ...pagar, campoData: "data_recebimento", statusFinal: "recebido" });
    expect(consulta.datas).toEqual([{ campo: "data_vencimento", operador: "lte", valor: "2027-01-31" }]);
    expect(consulta.ou).toBe("status.in.(pendente,vencido),status_cheque.in.(emitido,devolvido),and(status.eq.recebido,data_recebimento.gte.2026-12-01,data_recebimento.lte.2026-12-31)");
  });

  it("mantém cheques emitidos e devolvidos entre as pendências mesmo quando baixados", () => {
    expect(restricoesContas(pagar).ou).toContain("status_cheque.in.(emitido,devolvido)");
  });

  it("um período explícito permite consultar quitados antigos sem o corte operacional", () => {
    expect(restricoesContas({ ...pagar, dataDe: "2026-08-01", dataAte: "2026-08-31" })).toEqual({
      ou: null,
      datas: [
        { campo: "data_vencimento", operador: "gte", valor: "2026-08-01" },
        { campo: "data_vencimento", operador: "lte", valor: "2026-08-31" },
      ],
    });
  });

  it("consulta datas de liquidação no banco, inclusive com somente uma extremidade", () => {
    expect(restricoesContas({ ...pagar, pagamentoAte: "2026-08-31" })).toEqual({
      ou: null, datas: [{ campo: "data_pagamento", operador: "lte", valor: "2026-08-31" }],
    });
  });

  it("o histórico completo remove restrições operacionais", () => {
    expect(restricoesContas({ ...pagar, visao: "historico" })).toEqual({ ou: null, datas: [] });
  });

  it("calcula corretamente o fim de fevereiro em ano bissexto", () => {
    expect(restricoesContas({ ...pagar, hoje: "2028-02-10" }).ou).toContain("data_pagamento.lte.2028-02-29");
  });

  it.each([
    ["2026-01-15", "2026-02-28"],
    ["2028-01-15", "2028-02-29"],
    ["2026-10-05", "2026-11-30"],
    ["2026-12-14", "2027-01-31"],
  ])("limita a abertura em %s a %s", (hoje, limite) => {
    expect(restricoesContas({ ...pagar, hoje }).datas).toEqual([
      { campo: "data_vencimento", operador: "lte", valor: limite },
    ]);
  });

  it("permite consultar vencimentos posteriores ao limite ao informar um período", () => {
    expect(restricoesContas({ ...pagar, dataAte: "2027-06-30" })).toEqual({
      ou: null,
      datas: [{ campo: "data_vencimento", operador: "lte", valor: "2027-06-30" }],
    });
  });

  it("ignora parâmetros de consulta inválidos", () => {
    expect(validarPeriodoContas({ dataDe: "2026-08-01),status.eq.pago", visao: "outra", pagamentoDe: 5 })).toEqual({});
  });
});