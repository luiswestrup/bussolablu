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
