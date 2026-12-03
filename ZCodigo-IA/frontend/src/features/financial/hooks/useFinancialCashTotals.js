import { useEffect, useState } from "react";
import financialServices from "../../../services/financial/financialServices.js";
import revenuesServices from "../../../services/financial/revenuesServices.js";
import expensesServices from "../../../services/financial/expensesServices.js";
import { previousLaunchPeriod, summarizeFinancialLaunches } from "../utils/financialLaunchIndicators.js";
import { periodRange } from "../utils/financialPeriod.js";

/* EN: Reuse server cash aggregates; never infer actual receipts or payments from the due-date list.
   PT: Reutiliza os totais de caixa do servidor; não presume recebimentos ou pagamentos pela lista de vencimentos. */
export default function useFinancialCashTotals(period, refreshKey = 0, retry = 0, kind, accountId = "") {
  const { mode, reference, year } = period;
  const { from, to } = periodRange(period);
  const key = `${mode}|${reference}|${year}|${refreshKey}|${retry}|${accountId}`;
  const [state, setState] = useState({ key: null, totals: null, error: "" });
  useEffect(() => {
    let active = true;
    setState({ key, totals: null, error: "" });
    financialServices.getTimeline({ mode, month: reference, year, accountId, includeCategories: true, includeLaunchTimeline: true })
      .then(result => {
        if (result?.from !== from || result?.to !== to ||
          !Number.isFinite(result?.totals?.otherRevenuesReceived) || !Number.isFinite(result?.totals?.expensesPaid)) {
          throw new Error("Resposta inválida ao consultar os valores realizados.");
        }
        if (active) setState({ key, totals: result.totals, categories: result.categories ?? null, launchTimeline: result.launchTimeline ?? null, error: "" });
      })
      .catch(err => { if (active) setState({ key, totals: null, error: err.message || "Não foi possível consultar os valores realizados." }); });
    return () => { active = false; };
  }, [key, mode, reference, year, from, to, accountId]);
  /* EN: Load previous cash and current outstanding status of the previous competence independently.
     PT: Consulta separadamente o caixa anterior e a situação atual das pendências da competência anterior. */
  const previous = previousLaunchPeriod(period);
  const previousRange = periodRange(previous);
  const comparisonKey = `${key}|${kind}`;
  const [comparison, setComparison] = useState({ key: null, totals: null, summary: null, loading: true });
  useEffect(() => {
    let active = true;
    const update = patch => { if (active) setComparison(old => old.key === comparisonKey ? { ...old, ...patch } : old); };
    setComparison({ key: comparisonKey, totals: null, summary: null, cashLoading: true, summaryLoading: true });
    financialServices.getTimeline({ mode, month: previous.reference, year: previous.year, accountId })
      .then(result => {
        if (result?.from !== previousRange.from || result?.to !== previousRange.to ||
          !Number.isFinite(result?.totals?.otherRevenuesReceived) || !Number.isFinite(result?.totals?.expensesPaid)) {
          throw new Error("Resposta inválida do período anterior.");
        }
        update({ totals: result.totals });
      }).catch(() => update({ totals: null })).finally(() => update({ cashLoading: false }));
    const service = kind === "expense" ? expensesServices : revenuesServices;
    service.list(previousRange).then(items => {
      if (!Array.isArray(items)) throw new Error("Resposta inválida das pendências anteriores.");
      update({ summary: summarizeFinancialLaunches(items) });
    }).catch(() => update({ summary: null })).finally(() => update({ summaryLoading: false }));
    return () => { active = false; };
  }, [comparisonKey, kind, mode, previous.reference, previous.year, previousRange.from, previousRange.to, accountId]);
  const previousData = comparison.key === comparisonKey ? comparison : { totals: null, summary: null, cashLoading: true, summaryLoading: true };
  const current = state.key === key ? state : { totals: null, error: "" };
  return { ...current, mode, previous: previousData, loading: !current.totals && !current.error };
}
