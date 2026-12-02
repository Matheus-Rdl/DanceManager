/* EN: Read the full installment and all its payments using existing GET endpoints.
   PT: Consulta a mensalidade e todos os seus pagamentos pelas rotas GET existentes. */
export async function fetchMonthlyFeeDetails(feeId, { signal, fetcher = fetch, base = import.meta.env?.VITE_API_URL || "" } = {}) {
  if (!feeId || typeof feeId !== "string" || !feeId.trim()) throw new Error("Mensalidade não identificada.");
  const read = async path => {
    const response = await fetcher(`${base.replace(/\/+$/, "")}${path}`, { method: "GET", signal });
    const result = await response.json();
    if (!response.ok || result?.success === false || result?.ok === false) {
      throw new Error(typeof result?.body === "string" ? result.body : result?.message || "Não foi possível consultar a mensalidade.");
    }
    return result?.body ?? result;
  };
  const [fee, payments] = await Promise.all([
    read(`/monthly-fees/${encodeURIComponent(feeId)}`),
    read(`/payments?${new URLSearchParams({ monthlyFeeId: feeId })}`)
  ]);
  if (fee?.id !== feeId || !Array.isArray(payments) || payments.some(payment => payment.monthlyFeeId !== feeId)) {
    throw new Error("Resposta inválida ao consultar os detalhes da mensalidade.");
  }
  return { fee, payments };
}
