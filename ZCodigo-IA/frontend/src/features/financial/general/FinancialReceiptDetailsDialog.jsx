import { useEffect, useState } from "react";
import MonthlyFeeDetailsDialog from "../../../components/financial/MonthlyFeeDetailsDialog.jsx";
import { fetchMonthlyFeeDetails } from "../../../services/monthlyFeeDetails.js";
import financialAccountsServices from "../../../services/financialAccountsServices";

/* EN: Load the selected fee only on demand; abort requests when the dialog closes.
   PT: Carrega a cobrança selecionada sob demanda; cancela as consultas ao fechar o dialog. */
export default function FinancialReceiptDetailsDialog({ receipt, onClose }) {
  const feeId = receipt.monthlyFeeId || receipt.monthlyFee?.id;
  const [state, setState] = useState({ loading: true });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setState({ loading: true });
    fetchMonthlyFeeDetails(feeId, { signal }).then(async details => {
      if (signal.aborted) return;
      setState({ ...details, loading: false });
      if (!details.payments.some(payment => payment.accountId)) return;
      try {
        const accounts = await financialAccountsServices.list({}, { signal });
        if (!Array.isArray(accounts)) throw new Error("Contas inválidas.");
        if (!signal.aborted) setState(current => ({ ...current, accountNames: new Map(accounts.map(account => [account.id, account.name])) }));
      } catch {
        if (!signal.aborted) setState(current => ({ ...current, accountWarning: "Não foi possível identificar os nomes das contas financeiras." }));
      }
    }).catch(error => {
      if (!signal.aborted) setState({ loading: false, error: error.message || "Não foi possível carregar a mensalidade." });
    });
    return () => controller.abort();
  }, [feeId, retry]);
  return <MonthlyFeeDetailsDialog open onClose={onClose} readOnly student={receipt.student} plan={receipt.receiptPlan}
    {...state} onRetry={() => setRetry(value => value + 1)}/>;
}
