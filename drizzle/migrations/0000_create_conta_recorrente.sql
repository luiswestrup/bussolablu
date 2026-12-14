CREATE TABLE public.conta_recorrente (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  descricao text NOT NULL,
  valor numeric NOT NULL,
  categoria_id uuid REFERENCES public.categoria(id) ON DELETE SET NULL,
  fornecedor_id uuid REFERENCES public.fornecedor(id) ON DELETE SET NULL,
  forma_pagamento text,
  frequencia text NOT NULL DEFAULT 'mensal',
  data_inicio date NOT NULL,
  data_fim date,
  ativo boolean NOT NULL DEFAULT true,
  observacao text,
  gerado_ate date,
  criado_em timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conta_recorrente_frequencia_valida CHECK (
    frequencia IN ('semanal','quinzenal','mensal','bimestral','trimestral','semestral','anual')
  ),
  CONSTRAINT conta_recorrente_valor_positivo CHECK (valor > 0)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.conta_recorrente TO authenticated;
GRANT ALL ON public.conta_recorrente TO service_role;

ALTER TABLE public.conta_recorrente ENABLE ROW LEVEL SECURITY;

CREATE POLICY "conta_recorrente por empresa" ON public.conta_recorrente
  FOR ALL TO authenticated
  USING (public.pertence_empresa(empresa_id))
  WITH CHECK (public.pertence_empresa(empresa_id));

CREATE INDEX conta_recorrente_empresa_idx ON public.conta_recorrente (empresa_id);
CREATE INDEX conta_recorrente_categoria_idx ON public.conta_recorrente (categoria_id);
CREATE INDEX conta_recorrente_fornecedor_idx ON public.conta_recorrente (fornecedor_id);

CREATE TRIGGER trg_conta_recorrente_updated
  BEFORE UPDATE ON public.conta_recorrente
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.conta_pagar
  ADD COLUMN conta_recorrente_id uuid REFERENCES public.conta_recorrente(id) ON DELETE SET NULL,
  ADD COLUMN competencia_recorrencia date;

CREATE UNIQUE INDEX uniq_conta_pagar_recorrencia
  ON public.conta_pagar (conta_recorrente_id, competencia_recorrencia);