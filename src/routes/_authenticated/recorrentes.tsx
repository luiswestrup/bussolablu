import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Kpi, SecaoVazia } from "@/components/ui-kit";
import { SeletorCategoria } from "@/components/SeletorCategoria";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useEmpresa } from "@/lib/empresa";
import { brl, dataBR, hoje } from "@/lib/format";
import {
  tabela,
  useCategorias,
  useContasRecorrentes,
  useFornecedores,
} from "@/lib/dados";
import {
  FREQUENCIAS,
  limiteGeracao,
  ontem,
  rotuloFrequencia,
  valorMensal,
  vencimentosRecorrentes,
  type Frequencia,
} from "@/lib/recorrencia";
import {
  gerarLancamentosRecorrentes,
  useGerarRecorrentes,
  type ContaRecorrente,
} from "@/lib/recorrencia-gerar";

export const Route = createFileRoute("/_authenticated/recorrentes")({
  head: () => ({
    meta: [
      { title: "Contas recorrentes — Bussola Blu" },
      {
        name: "description",
        content: "Cadastre despesas que se repetem e gere os lançamentos em Contas a Pagar automaticamente.",
      },
      { property: "og:title", content: "Contas recorrentes — Bussola Blu" },
      {
        property: "og:description",
        content: "Despesas fixas com frequência definida, lançadas automaticamente em Contas a Pagar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RecorrentesPage,
});

const NENHUM = "__nenhum__";
const FORMAS = ["Pix", "Débito", "Crédito", "Transferência", "Boleto", "Dinheiro", "Cartão", "Cheque"];

const formVazio = () => ({
  empresa_id: "",
  descricao: "",
  valor: "",
  categoria_id: "",
  fornecedor_id: NENHUM,
  forma_pagamento: NENHUM,
  frequencia: "mensal" as Frequencia,
  data_inicio: hoje(),
  data_fim: "",
  observacao: "",
});

/** Próximo vencimento ainda não lançado em Contas a Pagar. */
function proximoVencimento(r: ContaRecorrente): string | null {
  const [ano = "2000"] = hoje().split("-");
  const [data] = vencimentosRecorrentes({
    inicio: r.data_inicio,
    frequencia: r.frequencia,
    fim: r.data_fim,
    depoisDe: r.gerado_ate,
    ate: `${Number(ano) + 3}-12-31`,
    maximo: 1,
  });
  return data ?? null;
}

function RecorrentesPage() {
  const { escopo, empresa, empresas, consolidado, nomeEmpresa } = useEmpresa();
  const queryClient = useQueryClient();
  const { data: recorrentes = [], isLoading } = useContasRecorrentes(escopo);
  const { data: categorias = [] } = useCategorias(escopo);
  const { data: fornecedores = [] } = useFornecedores(escopo);
  useGerarRecorrentes(escopo, hoje());

  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<ContaRecorrente | null>(null);
  const [form, setForm] = useState(formVazio);

  const lista = useMemo(
    () =>
      [...recorrentes].sort(
        (a, b) => Number(b.ativo) - Number(a.ativo) || a.descricao.localeCompare(b.descricao, "pt-BR"),
      ),
    [recorrentes],
  );
  const ativas = lista.filter((r) => r.ativo);
  const totalMensal = ativas.reduce((s, r) => s + valorMensal(Number(r.valor), r.frequencia), 0);
  const limite = limiteGeracao(hoje());

  const nomeCategoria = (id: string | null) => categorias.find((c) => c.id === id)?.nome ?? "—";
  const nomeFornecedor = (id: string | null) => fornecedores.find((f) => f.id === id)?.nome ?? "—";

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: ["conta_recorrente"] });
    void queryClient.invalidateQueries({ queryKey: ["conta_pagar"] });
  };

  const abrirNova = () => {
    setEditando(null);
    setForm({ ...formVazio(), empresa_id: empresa?.id ?? "" });
    setAberto(true);
  };

  const abrirEdicao = (r: ContaRecorrente) => {
    setEditando(r);
    setForm({
      empresa_id: r.empresa_id,
      descricao: r.descricao,
      valor: String(Number(r.valor)),
      categoria_id: r.categoria_id ?? "",
      fornecedor_id: r.fornecedor_id ?? NENHUM,
      forma_pagamento: r.forma_pagamento ?? NENHUM,
      frequencia: r.frequencia,
      data_inicio: r.data_inicio,
      data_fim: r.data_fim ?? "",
      observacao: r.observacao ?? "",
    });
    setAberto(true);
  };

  const valido =
    !!form.empresa_id &&
    !!form.descricao.trim() &&
    Number(form.valor) > 0 &&
    !!form.categoria_id &&
    !!form.data_inicio &&
    (!form.data_fim || form.data_fim >= form.data_inicio);

  const salvar = useMutation({
    mutationFn: async () => {
      if (!valido) throw new Error("Preencha descrição, valor, categoria e primeiro vencimento.");
      const dados = {
        empresa_id: form.empresa_id,
        descricao: form.descricao.trim(),
        valor: Number(form.valor),
        categoria_id: form.categoria_id,
        fornecedor_id: form.fornecedor_id === NENHUM ? null : form.fornecedor_id,
        forma_pagamento: form.forma_pagamento === NENHUM ? null : form.forma_pagamento,
        frequencia: form.frequencia,
        data_inicio: form.data_inicio,
        data_fim: form.data_fim || null,
        observacao: form.observacao.trim() || null,
      };
      const { error } = editando
        ? await tabela("conta_recorrente").update(dados).eq("id", editando.id)
        : await tabela("conta_recorrente").insert(dados);
      if (error) throw new Error(error.message);
      return gerarLancamentosRecorrentes([form.empresa_id], hoje());
    },
    onSuccess: (criados) => {
      const eraEdicao = !!editando;
      setAberto(false);
      invalidar();
      toast.success(
        eraEdicao ? "Conta recorrente atualizada." : "Conta recorrente cadastrada.",
        criados
          ? { description: `${criados} lançamento(s) gerado(s) em Contas a Pagar.` }
          : undefined,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const alternar = useMutation({
    mutationFn: async (r: ContaRecorrente) => {
      const ativar = !r.ativo;
      const dados: Record<string, unknown> = { ativo: ativar };
      // Ao reativar, não lança os vencimentos do período em que ficou pausada.
      if (ativar && r.gerado_ate && r.gerado_ate < ontem(hoje())) dados["gerado_ate"] = ontem(hoje());
      const { error } = await tabela("conta_recorrente").update(dados).eq("id", r.id);
      if (error) throw new Error(error.message);
      return ativar ? gerarLancamentosRecorrentes([r.empresa_id], hoje()) : 0;
    },
    onSuccess: (criados, r) => {
      invalidar();
      toast.success(
        r.ativo ? "Conta recorrente pausada." : "Conta recorrente reativada.",
        criados
          ? { description: `${criados} lançamento(s) gerado(s) em Contas a Pagar.` }
          : undefined,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await tabela("conta_recorrente").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      invalidar();
      toast.success("Conta recorrente excluída. Os lançamentos já gerados foram mantidos.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const gerar = useMutation({
    mutationFn: () => gerarLancamentosRecorrentes(escopo, hoje()),
    onSuccess: (criados) => {
      invalidar();
      toast.success(
        criados
          ? `${criados} lançamento(s) gerado(s) em Contas a Pagar.`
          : "Nenhum lançamento novo: tudo já está gerado.",
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const categoriasForm = categorias.filter((c) => c.empresa_id === form.empresa_id);
  const fornecedoresForm = fornecedores.filter((f) => f.empresa_id === form.empresa_id);

  return (
    <AppShell titulo="Contas recorrentes">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Kpi
            titulo="Contas recorrentes ativas"
            valor={String(ativas.length)}
            detalhe={`${lista.length - ativas.length} pausada(s)`}
          />
          <Kpi titulo="Custo mensal estimado" valor={brl(totalMensal)} detalhe="Soma das ativas, por mês" />
          <Kpi
            titulo="Lançamentos gerados até"
            valor={dataBR(limite)}
            detalhe="Fim do próximo mês"
          />
        </div>

        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-2xl text-sm text-muted-foreground">
                Os lançamentos são criados em{" "}
                <Link to="/pagamentos" className="font-medium text-primary underline-offset-4 hover:underline">
                  Contas a Pagar
                </Link>{" "}
                sempre que você abre aquela tela ou esta, sem repetir o que já foi gerado. Depois de
                criado, cada lançamento pode ser ajustado ou excluído normalmente.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => gerar.mutate()} disabled={gerar.isPending}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Gerar lançamentos agora
                </Button>
                <Button onClick={abrirNova}>
                  <Plus className="mr-2 h-4 w-4" />
                  Nova conta recorrente
                </Button>
              </div>
            </div>

            {isLoading ? (
              <SecaoVazia texto="Carregando…" />
            ) : lista.length === 0 ? (
              <SecaoVazia texto="Nenhuma conta recorrente cadastrada. Cadastre aluguel, internet, contabilidade e outras despesas fixas para que sejam lançadas sozinhas." />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Descrição</TableHead>
                      {consolidado && <TableHead>Empresa</TableHead>}
                      <TableHead>Fornecedor</TableHead>
                      <TableHead>Categoria</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                      <TableHead>Frequência</TableHead>
                      <TableHead>Próximo a gerar</TableHead>
                      <TableHead>Término</TableHead>
                      <TableHead>Ativa</TableHead>
                      <TableHead className="w-24" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lista.map((r) => {
                      const proximo = proximoVencimento(r);
                      return (
                        <TableRow key={r.id} className={r.ativo ? undefined : "text-muted-foreground"}>
                          <TableCell className="font-medium">{r.descricao}</TableCell>
                          {consolidado && <TableCell>{nomeEmpresa(r.empresa_id)}</TableCell>}
                          <TableCell>{nomeFornecedor(r.fornecedor_id)}</TableCell>
                          <TableCell>{nomeCategoria(r.categoria_id)}</TableCell>
                          <TableCell className="text-right tabular-nums">{brl(Number(r.valor))}</TableCell>
                          <TableCell>{rotuloFrequencia(r.frequencia)}</TableCell>
                          <TableCell>
                            {!r.ativo ? "Pausada" : proximo ? dataBR(proximo) : "Encerrada"}
                          </TableCell>
                          <TableCell>{r.data_fim ? dataBR(r.data_fim) : "Sem término"}</TableCell>
                          <TableCell>
                            <Switch
                              checked={r.ativo}
                              disabled={alternar.isPending}
                              onCheckedChange={() => alternar.mutate(r)}
                              aria-label={`${r.ativo ? "Pausar" : "Reativar"} ${r.descricao}`}
                            />
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Editar ${r.descricao}`}
                                onClick={() => abrirEdicao(r)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Excluir ${r.descricao}`}
                                onClick={() => {
                                  if (
                                    confirm(
                                      "Excluir esta conta recorrente? Os lançamentos já gerados em Contas a Pagar serão mantidos.",
                                    )
                                  )
                                    excluir.mutate(r.id);
                                }}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar conta recorrente" : "Nova conta recorrente"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            {consolidado && !editando && (
              <div className="min-w-0 sm:col-span-2">
                <Label>Empresa *</Label>
                <Select
                  value={form.empresa_id}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, empresa_id: v, categoria_id: "", fornecedor_id: NENHUM }))
                  }
                >
                  <SelectTrigger aria-label="Empresa">
                    <SelectValue placeholder="Escolha a empresa" />
                  </SelectTrigger>
                  <SelectContent>
                    {empresas.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="min-w-0 sm:col-span-2">
              <Label htmlFor="rec-descricao">Descrição *</Label>
              <Input
                id="rec-descricao"
                value={form.descricao}
                onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
                placeholder="Ex.: Aluguel do galpão"
              />
            </div>
            <div className="min-w-0">
              <Label htmlFor="rec-valor">Valor *</Label>
              <Input
                id="rec-valor"
                type="number"
                min="0"
                step="0.01"
                value={form.valor}
                onChange={(e) => setForm((f) => ({ ...f, valor: e.target.value }))}
              />
            </div>
            <div className="min-w-0">
              <Label>Categoria *</Label>
              <SeletorCategoria
                categorias={categoriasForm}
                value={form.categoria_id}
                onChange={(id) => setForm((f) => ({ ...f, categoria_id: id }))}
                tipo="despesa"
                empresaId={form.empresa_id || undefined}
                disabled={!form.empresa_id}
              />
            </div>
            <div className="min-w-0">
              <Label>Fornecedor</Label>
              <Select
                value={form.fornecedor_id}
                onValueChange={(v) => setForm((f) => ({ ...f, fornecedor_id: v }))}
                disabled={!form.empresa_id}
              >
                <SelectTrigger aria-label="Fornecedor">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NENHUM}>Sem fornecedor</SelectItem>
                  {fornecedoresForm.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0">
              <Label>Forma de pagamento</Label>
              <Select
                value={form.forma_pagamento}
                onValueChange={(v) => setForm((f) => ({ ...f, forma_pagamento: v }))}
              >
                <SelectTrigger aria-label="Forma de pagamento">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NENHUM}>Definir no pagamento</SelectItem>
                  {FORMAS.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0">
              <Label>Frequência *</Label>
              <Select
                value={form.frequencia}
                onValueChange={(v) => setForm((f) => ({ ...f, frequencia: v as Frequencia }))}
              >
                <SelectTrigger aria-label="Frequência">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCIAS.map((f) => (
                    <SelectItem key={f.valor} value={f.valor}>
                      {f.rotulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0">
              <Label htmlFor="rec-inicio">Primeiro vencimento *</Label>
              <Input
                id="rec-inicio"
                type="date"
                value={form.data_inicio}
                onChange={(e) => setForm((f) => ({ ...f, data_inicio: e.target.value }))}
              />
            </div>
            <div className="min-w-0">
              <Label htmlFor="rec-fim">Término (opcional)</Label>
              <Input
                id="rec-fim"
                type="date"
                value={form.data_fim}
                onChange={(e) => setForm((f) => ({ ...f, data_fim: e.target.value }))}
              />
            </div>
            <div className="min-w-0">
              <Label htmlFor="rec-obs">Observação</Label>
              <Input
                id="rec-obs"
                value={form.observacao}
                onChange={(e) => setForm((f) => ({ ...f, observacao: e.target.value }))}
              />
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Os vencimentos seguem o dia do primeiro vencimento (em meses mais curtos, o último dia
              do mês). São lançados em Contas a Pagar até {dataBR(limite)} e, a cada mês, o período
              seguinte é incluído.
              {editando && " Alterações valem para os próximos lançamentos; os já gerados não mudam."}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button onClick={() => salvar.mutate()} disabled={!valido || salvar.isPending}>
              {editando ? "Salvar alterações" : "Cadastrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
