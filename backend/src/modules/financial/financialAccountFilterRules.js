/* EN: Validate the public account filter without accepting a school ID from the client.
   PT: Valida o filtro público sem aceitar identificação da escola enviada pelo cliente. */
export function validateFinancialAccountId(accountId) {
  if (accountId == null || accountId === "") return "";
  if (typeof accountId !== "string" || !/^[a-zA-Z0-9-]{1,128}$/.test(accountId)) {
    throw Object.assign(new Error("Conta financeira inválida."), { statusCode: 400 });
  }
  return accountId;
}

/* EN: Accept a single ID or comma-separated IDs, validating each and removing duplicates.
   PT: Aceita um ID ou IDs separados por vírgula, validando cada um e removendo duplicidades. */
export function validateFinancialAccountIds(accountIds) {
  if (accountIds == null || accountIds === "") return [];
  if (typeof accountIds !== "string") throw Object.assign(new Error("Conta financeira inválida."), { statusCode: 400 });
  const ids = accountIds.split(",");
  if (ids.some(id => !id)) throw Object.assign(new Error("Conta financeira inválida."), { statusCode: 400 });
  return [...new Set(ids.map(validateFinancialAccountId))];
}

/* EN: Match only accounts belonging to the configured school. Inactive accounts remain queryable.
   PT: Consulta somente contas da escola configurada. Contas inativas continuam consultáveis. */
export async function accountMatchForSchool(accountId, { accountModel, getSchoolId }) {
  const ids = validateFinancialAccountIds(accountId);
  if (!ids.length) return {};
  const schoolId = getSchoolId();
  if (ids.length === 1) {
    const account = await accountModel.findOne({ id: ids[0], schoolId }).select("id").lean();
    if (!account) throw Object.assign(new Error("Conta financeira não encontrada nesta escola."), { statusCode: 404 });
    return { accountId: account.id };
  }
  const accounts = await accountModel.find({ id: { $in: ids }, schoolId }).select("id").lean();
  const found = new Set(accounts.map(account => account.id));
  if (ids.some(id => !found.has(id))) throw Object.assign(new Error("Conta financeira não encontrada nesta escola."), { statusCode: 404 });
  return { accountId: { $in: ids } };
}
