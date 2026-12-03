import { movementAccountName, movementAccountNames } from "./financialMovementAccounts.js";
import { initiatorLabel } from "../../../features/financial/constants/financialInitiators.js";
import { receiptExcelDate } from "./financialReceiptRows.js";

const statusLabels = { pending: "Pendente", overdue: "Em atraso", received: "Recebido", paid: "Paga", cancelled: "Cancelado", zeroed: "Zerada" };
const sourceLabels = { manual: "Manual", event: "Evento", sale: "Venda", service: "Serviço", privateLesson: "Aulas particulares", privateLessonRefund: "Devolução de aulas particulares" };
const text = value => String(value ?? "");
const date = value => receiptExcelDate(text(value).slice(0, 10));
function amount(value, id) {
  if (value == null || value === "" || !Number.isFinite(Number(value)) || Number(value) < 0) throw new Error(`Valor inválido no lançamento ${id || "sem ID"}.`);
  return Math.round(Number(value) * 100) / 100;
}

/* EN: Export one row per filtered launch, not per page or recurrence. Cancelled rows may retain old settlement fields in MongoDB; never count these as realized cash.
   PT: Exporta uma linha por lançamento filtrado, não por página ou recorrência. Cancelados podem manter dados antigos de liquidação no MongoDB; nunca contabiliza esses valores como caixa realizado. */
export function getFinancialLaunchExportRows(items = [], accounts = [], kind) {
  if (!["revenue", "expense"].includes(kind)) throw new Error("Tipo de lançamento inválido.");
  const expense = kind === "expense", names = movementAccountNames(accounts);
  return items.map(item => {
    const settled = item.status === (expense ? "paid" : "received");
    const accountId = settled ? text(item.accountId) : "";
    const status = item.status === "pending" && item.displayStatus === "overdue" ? "overdue" : item.status;
    return {
      id: text(item.id), description: text(item.description), category: text(item.category), initiator: initiatorLabel(item),
      reference: text(item.reference), dueDate: date(item.dueDate), expectedAmount: amount(item.amount, item.id),
      status: expense && status === "cancelled" ? "Cancelada" : statusLabels[status] || text(status),
      realizedAmount: settled ? amount(item[expense ? "paidAmount" : "receivedAmount"], item.id) : null,
      settledDate: settled ? date(item[expense ? "paidAt" : "receivedAt"]) : null,
      method: settled ? text(item.method) || "Não informado" : "",
      accountName: settled ? movementAccountName(accountId, names) : "", accountId,
      source: sourceLabels[item.sourceType] || text(item.sourceType), recurrence: item.recurrenceId ? "Sim" : "Não", notes: text(item.notes)
    };
  });
}
