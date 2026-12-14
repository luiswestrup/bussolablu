import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  descricaoGerada,
  limiteGeracao,
  vencimentosRecorrentes,
  type Frequencia,
} from "@/lib/recorrencia";

export type ContaRecorrente = {
  id: string;
  empresa_id: string;
  descricao: string;
  valor: number;
  categoria_id: string | null;
  fornecedor_id: string | null;
  forma_pagamento: string | null;
  frequencia: Frequencia;
  data_inicio: string;
  data_fim: string | null;
  ativo: boolean;
  observacao: string | null;
  gerado_ate: string | null;
};

export const COLUNAS_RECORRENTE =
  "id, empresa_id, descricao, valor, categoria_id, fornecedor_id, forma_pagamento, frequencia, data_inicio, data_fim, ativo, observacao, gerado_ate";

/**
 * Cria em Contas a Pagar os lançamentos das contas recorrentes ativas que ainda
 * não existem, até o último dia do mês seguinte. Devolve quantos foram criados.
 * O índice único (recorrência + vencimento original) impede duplicidade.
 */
export async function gerarLancamentosRecorrentes(
  empresaIds: string[],
  hojeISO: string,
): Promise<number> {
  if (!empresaIds.length) return 0;
  const ate = limiteGeracao(hojeISO);
  const { data, error } = await supabase
    .from("conta_recorrente")
    .select(COLUNAS_RECORRENTE)
    .in("empresa_id", empresaIds)
    .eq("ativo", true);
  if (error) throw new Error(error.message);
  const recorrentes = (data ?? []) as unknown as ContaRecorrente[];

  let criados = 0;
  for (const r of recorrentes) {
    if (r.gerado_ate && r.gerado_ate >= ate) continue;
    const datas = vencimentosRecorrentes({
      inicio: r.data_inicio,
      frequencia: r.frequencia,
      fim: r.data_fim,
      depoisDe: r.gerado_ate,
      ate,
    });
    if (datas.length) {
      const linhas = datas.map((vencimento) => ({
        empresa_id: r.empresa_id,
        descricao: descricaoGerada(r.descricao, r.frequencia, vencimento),
        valor: Number(r.valor),
        categoria_id: r.categoria_id,
        fornecedor_id: r.fornecedor_id,
        forma_pagamento: r.forma_pagamento,
        data_vencimento: vencimento,
        status: "pendente" as const,
        observacao: r.observacao,
        conta_recorrente_id: r.id,
        competencia_recorrencia: vencimento,
      }));
      const { data: novos, error: erroInsert } = await supabase
        .from("conta_pagar")
        .upsert(linhas, {
          onConflict: "conta_recorrente_id,competencia_recorrencia",
          ignoreDuplicates: true,
        })
        .select("id");
      if (erroInsert) throw new Error(erroInsert.message);
      criados += novos?.length ?? 0;
    }
    const { error: erroMarca } = await supabase
      .from("conta_recorrente")
      .update({ gerado_ate: ate })
      .eq("id", r.id);
    if (erroMarca) throw new Error(erroMarca.message);
  }
  return criados;
}

const emAndamento = new Map<string, Promise<number>>();

/** Gera os lançamentos recorrentes pendentes ao abrir a tela (uma vez por empresa/dia). */
export function useGerarRecorrentes(empresaIds: string[], hojeISO: string) {
  const queryClient = useQueryClient();
  const chave = `${[...empresaIds].sort().join(",")}|${hojeISO}`;
  useEffect(() => {
    if (!empresaIds.length || emAndamento.has(chave)) return;
    const tarefa = gerarLancamentosRecorrentes(empresaIds, hojeISO);
    emAndamento.set(chave, tarefa);
    tarefa
      .then((criados) => {
        if (!criados) return;
        void queryClient.invalidateQueries({ queryKey: ["conta_pagar"] });
        void queryClient.invalidateQueries({ queryKey: ["conta_recorrente"] });
        toast.success(
          `${criados} lançamento(s) de contas recorrentes gerado(s) em Contas a Pagar.`,
        );
      })
      .catch((e: Error) => {
        emAndamento.delete(chave);
        toast.error("Não foi possível gerar as contas recorrentes.", { description: e.message });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
}
