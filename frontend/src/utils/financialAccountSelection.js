const validId = id => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

/* EN: Reject malformed account responses rather than silently treating a failed lookup as an empty list.
   PT: Rejeita respostas inválidas em vez de interpretar falhas de consulta como uma lista vazia. */
export function validateFinancialAccounts(rows) {
  if (!Array.isArray(rows)) throw new Error("Lista de contas financeiras inválida.");
  const ids = new Set();
  for (const account of rows) {
    if (!validId(account?.id) || typeof account.name !== "string" || !account.name.trim() ||
        typeof account.active !== "boolean" || typeof account.isDefault !== "boolean" || ids.has(account.id)) {
      throw new Error("Cadastro de contas financeiras inconsistente.");
    }
    ids.add(account.id);
  }
  if (rows.filter(account => account.isDefault && account.active).length > 1) {
    throw new Error("Existe mais de uma conta financeira padrão ativa.");
  }
  return rows;
}

/* EN: Undefined means a new settlement; null or an empty string means an explicit empty selection.
   An existing account must never be replaced silently by the default, even if inactive or missing.
   PT: Undefined indica um novo lançamento; null ou texto vazio representa uma seleção vazia explícita.
   Uma conta existente nunca deve ser substituída automaticamente pela padrão, mesmo inativa ou ausente. */
export function resolveFinancialAccountSelection(accounts, value) {
  const activeAccounts = accounts.filter(account => account.active);
  const defaultAccountId = activeAccounts.find(account => account.isDefault)?.id || "";
  const selectedAccountId = value === undefined ? defaultAccountId : (value ?? "");
  const selectedAccount = accounts.find(account => account.id === selectedAccountId) || null;
  return { activeAccounts, defaultAccountId, selectedAccountId, selectedAccount,
    valid: selectedAccount?.active === true };
}
