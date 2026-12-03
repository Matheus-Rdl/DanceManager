import { useRef, useState } from "react";
import financialAccountsServices from "../../../services/financial/financialAccountsServices.js";
import { generateExcelLaunches } from "../../../services/reports/financial/excelLaunches.js";

/* EN: Export the complete filtered snapshot and resolve current account names independently of pagination.
   PT: Exporta a lista filtrada completa e consulta os nomes atuais das contas, independentemente da paginação. */
export default function useFinancialLaunchExport({ items, kind, from, to, ready }) {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const busy = useRef(false);
  const canExport = ready && items.length > 0 && !exporting;
  const exportExcel = async () => {
    if (!canExport || busy.current) return;
    busy.current = true; setExporting(true); setExportError("");
    const snapshot = items;
    try {
      const settledStatus = kind === "expense" ? "paid" : "received";
      const accounts = snapshot.some(item => item.status === settledStatus && item.accountId) ? await financialAccountsServices.list() : [];
      if (!Array.isArray(accounts)) throw new Error("Resposta inválida ao consultar as contas financeiras.");
      await generateExcelLaunches({ items: snapshot, accounts, kind, from, to });
    } catch (err) { setExportError(err?.message || "Não foi possível gerar o arquivo Excel."); }
    finally { busy.current = false; setExporting(false); }
  };
  return { exporting, exportError, canExport, exportExcel };
}
