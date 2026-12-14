import { createFileRoute } from "@tanstack/react-router";
import { ContasView } from "@/components/ContasView";
import { SincronizarPlanilha } from "@/components/SincronizarPlanilha";
import { useEmpresa } from "@/lib/empresa";
import { useClientes, useReceber } from "@/lib/dados";
import { hoje } from "@/lib/format";
import { validarPeriodoContas } from "@/lib/contas-periodo";

export const Route = createFileRoute("/_authenticated/recebimentos")({
  validateSearch: validarPeriodoContas,
  head: () => ({
    meta: [
      { title: "Contas a receber — Fluxo Gestão" },
      { name: "description", content: "Acompanhe recebimentos por cliente, com alerta de títulos vencidos." },
      { property: "og:title", content: "Contas a receber — Fluxo Gestão" },
      { property: "og:description", content: "Gestão de recebimentos com filtros, baixa e exportação em CSV." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RecebimentosPage,
});

function RecebimentosPage() {
  const { escopo, empresa } = useEmpresa();
  const periodo = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: contas = [], isLoading } = useReceber(escopo, {
    ...periodo, campoData: "data_recebimento", statusFinal: "recebido", hoje: hoje(),
  });
  const { data: clientes = [] } = useClientes(escopo);

  return (
    <ContasView
      config={{
        tipo: "receber",
        tabelaNome: "conta_receber",
        titulo: "Contas a receber",
        statusFinal: "recebido",
        campoData: "data_recebimento",
        campoForma: "forma_recebimento",
        campoParceiro: "cliente_id",
        rotuloParceiro: "Cliente",
        tipoCategoria: "receita",
      }}
      contas={contas}
      parceiros={clientes}
      carregando={isLoading}
      periodo={periodo}
      onPeriodoChange={(search) => { void navigate({ search }); }}
      acoes={<SincronizarPlanilha empresaId={empresa?.id ?? null} />}
    />
  );
}