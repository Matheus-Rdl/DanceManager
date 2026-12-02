import { useEffect, useState } from "react";
import financialServices from "../../../services/financial/financialServices.js";
import { periodRange } from "../utils/financialPeriod.js";

/* EN: Reuse server cash aggregates; never infer actual receipts or payments from the due-date list.
   PT: Reutiliza os totais de caixa do servidor; não presume recebimentos ou pagamentos pela lista de vencimentos. */
export default function useFinancialCashTotals(period, refreshKey = 0, retry = 0) {
  const { mode, reference, year } = period;
  const { from, to } = periodRange(period);
  const key = `${mode}|${reference}|${year}|${refreshKey}|${retry}`;
  const [state, setState] = useState({ key: null, totals: null, error: "" });
  useEffect(() => {
    let active = true;
    setState({ key, totals: null, error: "" });
    financialServices.getTimeline({ mode, month: reference, year })
      .then(result => {
        if (result?.from !== from || result?.to !== to ||
          !Number.isFinite(result?.totals?.otherRevenuesReceived) || !Number.isFinite(result?.totals?.expensesPaid)) {
          throw new Error("Resposta inválida ao consultar os valores realizados.");
        }
        if (active) setState({ key, totals: result.totals, error: "" });
      })
      .catch(err => { if (active) setState({ key, totals: null, error: err.message || "Não foi possível consultar os valores realizados." }); });
    return () => { active = false; };
  }, [key, mode, reference, year, from, to]);
  const current = state.key === key ? state : { totals: null, error: "" };
  return { ...current, loading: !current.totals && !current.error };
}
