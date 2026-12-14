import { describe, expect, it } from "vitest";
import { dataFiltroCompleta } from "./data-filtro";

describe("confirmação dos filtros de data", () => {
  it("aceita uma data completa", () => {
    expect(dataFiltroCompleta("2026-12-14")).toBe(true);
  });
  it("não confirma o ano enquanto ainda está sendo digitado", () => {
    for (const valor of ["0002-12-14", "0020-12-14", "0202-12-14", "2026-12-"]) {
      expect(dataFiltroCompleta(valor)).toBe(false);
    }
  });
  it("permite limpar o filtro", () => {
    expect(dataFiltroCompleta("")).toBe(true);
  });
  it("não confirma datas inexistentes", () => {
    expect(dataFiltroCompleta("2026-02-30")).toBe(false);
    expect(dataFiltroCompleta("2026-13-14")).toBe(false);
  });
});