import { describe, expect, it } from "vitest";
import {
  descricaoGerada,
  limiteGeracao,
  vencimentosRecorrentes,
} from "./recorrencia";

describe("contas recorrentes", () => {
  it("gera até o último dia do mês seguinte ao atual", () => {
    expect(limiteGeracao("2026-12-14")).toBe("2027-01-31");
    expect(limiteGeracao("2027-01-05")).toBe("2027-02-28");
  });

  it("mensal repete no mesmo dia de cada mês", () => {
    expect(
      vencimentosRecorrentes({ inicio: "2026-12-10", frequencia: "mensal", ate: "2027-02-28" }),
    ).toEqual(["2026-12-10", "2027-01-10", "2027-02-10"]);
  });

  it("mensal no dia 31 usa o último dia dos meses mais curtos", () => {
    expect(
      vencimentosRecorrentes({ inicio: "2027-01-31", frequencia: "mensal", ate: "2027-04-30" }),
    ).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  });

  it("semanal e quinzenal contam 7 e 14 dias", () => {
    expect(
      vencimentosRecorrentes({ inicio: "2026-12-28", frequencia: "semanal", ate: "2027-01-12" }),
    ).toEqual(["2026-12-28", "2027-01-04", "2027-01-11"]);
    expect(
      vencimentosRecorrentes({ inicio: "2026-12-28", frequencia: "quinzenal", ate: "2027-01-31" }),
    ).toEqual(["2026-12-28", "2027-01-11", "2027-01-25"]);
  });

  it("trimestral e anual pulam os meses corretos", () => {
    expect(
      vencimentosRecorrentes({ inicio: "2026-11-15", frequencia: "trimestral", ate: "2027-06-30" }),
    ).toEqual(["2026-11-15", "2027-02-15", "2027-05-15"]);
    expect(
      vencimentosRecorrentes({ inicio: "2024-02-29", frequencia: "anual", ate: "2026-12-31" }),
    ).toEqual(["2024-02-29", "2025-02-28", "2026-02-28"]);
  });

  it("não repete o que já foi gerado", () => {
    expect(
      vencimentosRecorrentes({
        inicio: "2026-10-10",
        frequencia: "mensal",
        depoisDe: "2026-12-31",
        ate: "2027-02-28",
      }),
    ).toEqual(["2027-01-10", "2027-02-10"]);
  });

  it("para na data de término", () => {
    expect(
      vencimentosRecorrentes({
        inicio: "2026-12-10",
        frequencia: "mensal",
        fim: "2027-01-10",
        ate: "2027-06-30",
      }),
    ).toEqual(["2026-12-10", "2027-01-10"]);
  });

  it("identifica o mês de referência na descrição", () => {
    expect(descricaoGerada("Aluguel", "mensal", "2027-01-10")).toBe("Aluguel (01/2027)");
    expect(descricaoGerada("Diarista", "semanal", "2027-01-10")).toBe("Diarista");
  });
});
