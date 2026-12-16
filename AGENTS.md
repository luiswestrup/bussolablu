<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Only the Payables and Receivables pages pass period restrictions to usePagar/useReceber; keep other callers unrestricted so dashboards, reconciliation and exports retain their existing scope.
- Apply operational scope and explicit date ranges in the database before pagination; keep period selections in route search and retain deterministic ordering to avoid missing rows above the API limit.
- Default operational queries cap due dates at the last day of the following calendar month without a lower bound; explicit periods and full history bypass this cap so older debts and on-demand future queries stay available.
- Use CampoDataFiltro for account date filters: keep keyboard edits local until blur/Enter and commit complete calendar selections immediately, so partial dates never navigate or refetch.
- Recurring payables: date rules live in src/lib/recorrencia.ts (pure, tested); generation in src/lib/recorrencia-gerar.ts runs in the browser as the signed-in user when Payables or the recurring page opens, and stays idempotent through gerado_ate plus the unique index (conta_recorrente_id, competencia_recorrencia) — no cron, so RLS applies.
- Spreadsheet receipts carry the gross value; per-account operator fees live in src/lib/taxa-conta.ts (pure, tested) and every path that creates or updates a receipt from the spreadsheet spreads camposTaxaDaConta, so the bank ledger and OFX matching use the net value.
