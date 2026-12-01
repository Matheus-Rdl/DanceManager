/* EN: Export one row per valid payment, preserving the filtered history and its order.
   PT: Exporta uma linha por pagamento válido, preservando o histórico filtrado e sua ordem. */
export function getFinancialReceiptExportRows(payments = [], accounts = []) {
  const accountNames = new Map(accounts.map(account => [String(account.id), String(account.name || "").trim()]));
  return payments.filter(payment => payment.status !== "reversed").map(payment => {
    const amount = Number(payment.amount);
    if (!Number.isFinite(amount)) throw new Error("Há um pagamento com valor inválido no histórico.");
    const accountId = String(payment.accountId || "");
    return {
      date: String(payment.paidAt || "").slice(0, 10),
      student: String(payment.student?.name || "Aluno não encontrado"),
      registration: String(payment.student?.mat ?? ""),
      reference: String(payment.monthlyFee?.reference || ""),
      plan: String(payment.receiptPlan?.name || "Plano não identificado"),
      method: String(payment.method || "Não informado"),
      accountName: accountId ? accountNames.get(accountId) || "Conta não localizada" : "Não identificada",
      amount: Math.round(amount * 100) / 100,
      accountId,
      paymentId: String(payment.id || "")
    };
  });
}

/* EN: Convert calendar dates without shifting them across time zones or normalizing invalid days.
   PT: Converte datas de calendário sem deslocar o fuso nem normalizar dias inválidos. */
export function receiptExcelDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : value;
}
