import { useEffect, useState } from "react";
import financialAccountsServices from "../../../services/financial/financialAccountsServices.js";
import { resolveFinancialAccountSelection, validateFinancialAccounts } from "../utils/financialAccountSelection.js";

/* EN: The form owns the selection. Pass undefined for a new settlement and the stored ID for an edit.
   Submit selectedAccountId only when canSubmit is true; do not fall back to an omitted ID.
   PT: O formulário controla a seleção. Use undefined para um novo lançamento e o ID gravado na edição.
   Envie selectedAccountId somente quando canSubmit for verdadeiro; não omita o ID como alternativa. */
export default function useFinancialAccountSelection(value, { enabled = true, refreshKey = 0 } = {}) {
  const [retryCount, setRetryCount] = useState(0);
  const [result, setResult] = useState({ accounts: [], loading: true, error: "", requestKey: null });
  const requestKey = `${refreshKey}:${retryCount}`;
  useEffect(() => {
    if (!enabled) {
      setResult({ accounts: [], loading: false, error: "", requestKey: null });
      return;
    }
    const controller = new AbortController();
    setResult({ accounts: [], loading: true, error: "", requestKey });
    financialAccountsServices.list({}, { signal: controller.signal })
      .then(rows => {
        if (!controller.signal.aborted) setResult({ accounts: validateFinancialAccounts(rows), loading: false, error: "", requestKey });
      })
      .catch(err => {
        if (!controller.signal.aborted) setResult({ accounts: [], loading: false,
          error: err?.message || "Não foi possível consultar as contas financeiras.", requestKey });
      });
    return () => controller.abort();
  }, [enabled, requestKey]);
  const current = enabled && result.requestKey === requestKey;
  const accounts = current ? result.accounts : [];
  const loading = enabled && (!current || result.loading);
  const error = current ? result.error : "";
  const selection = resolveFinancialAccountSelection(accounts, value);
  return { ...selection, accounts, loading, error, enabled,
    canSubmit: enabled && !loading && !error && selection.valid,
    retry: () => setRetryCount(count => count + 1) };
}
