/* EN: Resolve each settlement's account consistently in the statement and export.
   PT: Identifica a conta de cada liquidação da mesma forma no extrato e na exportação. */
export const movementAccountNames = (accounts = []) => new Map(accounts.map(account => [String(account.id), String(account.name || "").trim()]));
export const movementAccountName = (id, names = new Map()) => !id ? "Não identificada" : names.get(String(id)) || "Conta não localizada";
export function movementAccountSummary(item, names) {
  const details = item.details?.length ? item.details : [item];
  return [...new Set(details.map(detail => movementAccountName(detail.accountId, names)))].join(" · ");
}
