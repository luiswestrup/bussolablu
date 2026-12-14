export type PeriodoContas = {
  visao?: string;
  dataDe?: string;
  dataAte?: string;
  pagamentoDe?: string;
  pagamentoAte?: string;
};

export function validarPeriodoContas(raw: Record<string, unknown>): PeriodoContas {
  const result: PeriodoContas = {};
  if (raw["visao"] === "historico") result.visao = "historico";
  for (const campo of ["dataDe", "dataAte", "pagamentoDe", "pagamentoAte"] as const) {
    const valor = raw[campo];
    if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) result[campo] = valor;
  }
  return result;
}

export type FiltrosContas = PeriodoContas & {
  campoData: "data_pagamento" | "data_recebimento";
  statusFinal: "pago" | "recebido";
  hoje: string;
};

export function temPeriodo(f: PeriodoContas) {
  return Boolean(f.dataDe || f.dataAte || f.pagamentoDe || f.pagamentoAte);
}

/** Restrições aplicadas no banco, antes de carregar qualquer página. */
export function restricoesContas(f: FiltrosContas) {
  const datas: { campo: string; operador: "gte" | "lte"; valor: string }[] = [];
  if (f.dataDe) datas.push({ campo: "data_vencimento", operador: "gte", valor: f.dataDe });
  if (f.dataAte) datas.push({ campo: "data_vencimento", operador: "lte", valor: f.dataAte });
  if (f.pagamentoDe) datas.push({ campo: f.campoData, operador: "gte", valor: f.pagamentoDe });
  if (f.pagamentoAte) datas.push({ campo: f.campoData, operador: "lte", valor: f.pagamentoAte });
  const mes = f.hoje.slice(0, 7);
  const [ano = "", numeroMes = ""] = mes.split("-");
  const ultimoDia = new Date(Number(ano), Number(numeroMes), 0).getDate();
  const operacional = !temPeriodo(f) && f.visao !== "historico";
  if (operacional) {
    const fimProximoMes = new Date(Number(ano), Number(numeroMes) + 1, 0);
    const limite = `${fimProximoMes.getFullYear()}-${String(fimProximoMes.getMonth() + 1).padStart(2, "0")}-${String(fimProximoMes.getDate()).padStart(2, "0")}`;
    datas.push({ campo: "data_vencimento", operador: "lte", valor: limite });
  }
  return {
    datas,
    // Cheques emitidos/devolvidos continuam pendentes mesmo com o título baixado.
    ou: operacional
      ? `status.in.(pendente,vencido),status_cheque.in.(emitido,devolvido),and(status.eq.${f.statusFinal},${f.campoData}.gte.${mes}-01,${f.campoData}.lte.${mes}-${ultimoDia})`
      : null,
  };
}