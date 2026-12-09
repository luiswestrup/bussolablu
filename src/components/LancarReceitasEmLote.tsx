import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ListPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { brl, dataBR } from "@/lib/format";
import { SeletorCategoria } from "@/components/SeletorCategoria";
import { inserirVarios, useCategorias, useClientes } from "@/lib/dados";

const FORMAS = ["Pix", "Débito", "Crédito", "Transferência", "Boleto", "Dinheiro", "Cartão", "Cheque"];
const NENHUM = "__nenhum__";
const LOTE = 200;

export type LinhaLote = {
  chave: string;
  data: string;
  valor: number;
  descricao: string | null;
};

/**
 * Cria de uma só vez um recebimento para cada entrada do extrato selecionada,
 * todos com a mesma categoria, cliente e forma de recebimento.
 */
export function LancarReceitasEmLote({
  linhas,
  contaBancariaId,
  empresaId,
  onCriados,
}: {
  linhas: LinhaLote[];
  contaBancariaId: string;
  empresaId: string;
  /** Recebe, para cada linha, o id do recebimento criado. */
  onCriados: (criados: { chave: string; id: string }[]) => Promise<void> | void;
}) {
  const queryClient = useQueryClient();
  const { data: categorias = [] } = useCategorias(empresaId);
  const { data: clientes = [] } = useClientes(empresaId);

  const [aberto, setAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [categoriaId, setCategoriaId] = useState("");
  const [clienteId, setClienteId] = useState(NENHUM);
  const [forma, setForma] = useState(NENHUM);
  const [descricao, setDescricao] = useState("");

  useEffect(() => {
    if (!aberto) return;
    setCategoriaId("");
    setClienteId(NENHUM);
    setForma(NENHUM);
    setDescricao("");
  }, [aberto]);

  const total = linhas.reduce((s, l) => s + Math.abs(Number(l.valor)), 0);

  async function salvar() {
    if (!categoriaId || !linhas.length) return;
    setSalvando(true);
    try {
      const agora = new Date().toISOString();
      const criados: { chave: string; id: string }[] = [];
      for (let i = 0; i < linhas.length; i += LOTE) {
        const bloco = linhas.slice(i, i + LOTE).map((l) => ({ linha: l, id: crypto.randomUUID() }));
        await inserirVarios(
          "conta_receber",
          bloco.map(({ linha, id }) => {
            const valor = Math.abs(Number(linha.valor));
            return {
              id,
              empresa_id: empresaId,
              descricao: descricao.trim() || linha.descricao?.trim() || "Recebimento",
              valor,
              valor_recebido: valor,
              categoria_id: categoriaId,
              cliente_id: clienteId === NENHUM ? null : clienteId,
              forma_recebimento: forma === NENHUM ? null : forma,
              data_vencimento: linha.data,
              data_recebimento: linha.data,
              status: "recebido",
              conta_bancaria_id: contaBancariaId,
              conciliado: true,
              conciliado_em: agora,
            };
          }),
        );
        criados.push(...bloco.map(({ linha, id }) => ({ chave: linha.chave, id })));
        // Liga ao extrato o que já foi criado, mesmo que um bloco seguinte falhe.
        await onCriados(bloco.map(({ linha, id }) => ({ chave: linha.chave, id })));
      }
      await queryClient.invalidateQueries({ queryKey: ["conta_receber"] });
      setAberto(false);
      toast.success(`${criados.length} recebimento(s) lançados e conciliados com o extrato.`);
    } catch (e) {
      await queryClient.invalidateQueries({ queryKey: ["conta_receber"] });
      toast.error(e instanceof Error ? e.message : "Falha ao lançar os recebimentos.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <Button size="sm" disabled={!linhas.length} onClick={() => setAberto(true)}>
        <ListPlus className="mr-1.5 h-4 w-4" /> Lançar receitas selecionadas ({linhas.length})
      </Button>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Lançar receitas em lote</DialogTitle>
          </DialogHeader>

          <p className="text-sm text-muted-foreground">
            {linhas.length} entrada(s) do extrato · total {brl(total)}. Cada uma vira um
            recebimento com a data e o valor do banco, já conciliado.
          </p>

          <div className="min-w-0 space-y-4">
            <div>
              <Label>Categoria *</Label>
              <SeletorCategoria
                categorias={categorias}
                value={categoriaId}
                onChange={setCategoriaId}
                tipo="receita"
                empresaId={empresaId}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Cliente (opcional)</Label>
                <Select value={clienteId} onValueChange={setClienteId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>Sem cliente</SelectItem>
                    {clientes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Forma de recebimento (opcional)</Label>
                <Select value={forma} onValueChange={setForma}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>Não informar</SelectItem>
                    {FORMAS.map((f) => (
                      <SelectItem key={f} value={f}>
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="lote-desc">Descrição (opcional)</Label>
              <Input
                id="lote-desc"
                value={descricao}
                placeholder="Em branco, usa o histórico do banco de cada linha"
                onChange={(e) => setDescricao(e.target.value)}
              />
            </div>

            <ul className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2 text-xs text-muted-foreground">
              {linhas.map((l) => (
                <li key={l.chave} className="flex justify-between gap-3">
                  <span className="truncate">
                    {dataBR(l.data)} · {l.descricao ?? "—"}
                  </span>
                  <span className="shrink-0 tabular-nums">{brl(Math.abs(Number(l.valor)))}</span>
                </li>
              ))}
            </ul>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button disabled={!categoriaId || salvando} onClick={() => void salvar()}>
              {salvando ? "Lançando..." : `Lançar ${linhas.length} receita(s)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
