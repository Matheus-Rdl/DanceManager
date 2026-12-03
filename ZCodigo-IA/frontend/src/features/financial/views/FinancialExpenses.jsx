import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge, Box, Button, Flex, Heading, Input, NativeSelect, SimpleGrid, Table, Text, Textarea, VStack } from "@chakra-ui/react";
import { FiCalendar, FiDownload, FiCheckCircle, FiEdit2, FiPlus, FiRepeat, FiX, FiTrash2, FiList } from "react-icons/fi";
import expensesServices, { expenseCategories } from "../../../services/financial/expensesServices.js";
import Pagination, { PaginationPageSize } from "../../../components/global/tables/Pagination.jsx";
import usePagination from "../../../hooks/usePagination.js";
import FinancialLaunchDialog, { LaunchField as FormField, LaunchSummary, launchInputStyle as inputStyle } from "../dialogs/FinancialLaunchDialog.jsx";
import useFinancialLaunchExport from "../hooks/useFinancialLaunchExport.js";
import FinancialLaunchCharts from "../components/charts/FinancialLaunchCharts.jsx";
import FinancialLaunchIndicators from "../components/cards/FinancialLaunchIndicators.jsx";
import useFinancialCashTotals from "../hooks/useFinancialCashTotals.js";
import { summarizeFinancialLaunches, filterFinancialLaunchAccounts } from "../utils/financialLaunchIndicators.js";
import { movementAccountName, movementAccountNames } from "../../../services/reports/financial/financialMovementAccounts.js";
import FinancialAccountSelect from "../components/accounts/FinancialAccountSelect.jsx";
import useFinancialAccountSelection from "../hooks/useFinancialAccountSelection.js";
import { financialInitiators, initiatorLabel, auditInitiatorLabel } from "../constants/financialInitiators.js";
import { privateLessonHistoryEntry } from "../../privateLessons/utils/privateLessonHistoryView.js";
import PrivateLessonHistoryEvent from "../../privateLessons/components/PrivateLessonHistoryEvent.jsx";
import { periodRange, nowReference } from "../utils/financialPeriod.js";

const green = "#064e43";
const gray = "#607873";
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const money = value => BRL.format(Number(value) || 0);
const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const formatDate = value => !value ? "—" : value.slice(0, 10).split("-").reverse().join("/");
const formatMonth = value => {
  if (!value) return "—";
  const [year, month] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit" }).format(new Date(year, month - 1, 1));
};
const blankExpense = (month = today().slice(0, 7)) => ({ description: "", category: "Outros", amount: "", dueDate: month === today().slice(0, 7) ? today() : `${month}-01`, notes: "", initiatorKey: "", recurring: false, alreadyPaid: false, paidAmount: "", paidAt: month === today().slice(0, 7) ? today() : "", method: "Pix", startMonth: month, dueDay: "10", effectiveFrom: today().slice(0, 7), accountId: undefined });
const blankPayment = () => ({ paidAmount: "", paidAt: today(), method: "Pix", notes: "", initiatorKey: "", accountId: undefined });
const shiftMonth = (reference, offset) => {
  const [year, month] = reference.split("-").map(Number);
  const next = new Date(year, month - 1 + offset, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
};
const longMonths = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const actionLabels = { cancel: "Cancelar despesa", zero: "Zerar despesa", delete: "Excluir definitivamente", stopRecurrence: "Encerrar recorrência" };
const auditLabels = {
  created: "Cadastrada", generated: "Gerada automaticamente", edited: "Editada",
  paid: "Pagamento registrado", paid_corrected: "Despesa paga corrigida",
  cancelled: "Cancelada / estornada", zeroed: "Zerada",
  recurrence_updated: "Atualizada pela recorrência"
};
const auditFieldNames = {
  description: "Descrição", category: "Categoria", amount: "Valor previsto",
  dueDate: "Vencimento", reference: "Competência", status: "Situação",
  paidAmount: "Valor pago", paidAt: "Pagamento em", method: "Forma de pagamento", notes: "Observações", initiator: "Responsável", accountId: "Conta financeira"
};
function ChangedFields({ entry }) {
  if (!entry.before || !entry.after) return null;
  const keys = Object.keys(entry.after).filter(key => JSON.stringify(entry.before[key] ?? null) !== JSON.stringify(entry.after[key] ?? null));
  return <VStack mt={2} gap={1} align="stretch">
    {keys.map(key => <Text key={key} fontSize="10px" color="#49645f">
      <b>{auditFieldNames[key] || key}:</b> {key === "amount" || key === "paidAmount" ? money(entry.before[key]) : key === "initiator" ? auditInitiatorLabel(entry.before[key]) : String(entry.before[key] ?? "—")} → {key === "amount" || key === "paidAmount" ? money(entry.after[key]) : key === "initiator" ? auditInitiatorLabel(entry.after[key]) : String(entry.after[key] ?? "—")}
    </Text>)}
  </VStack>;
}
const badgeProps = {
  paid: { text: "Paga", bg: "#e1f5e8", color: "#147c3b" },
  pending: { text: "Pendente", bg: "#fff4d9", color: "#996500" },
  overdue: { text: "Em atraso", bg: "#ffe6e6", color: "#bd3030" },
  cancelled: { text: "Cancelada", bg: "#eef1f1", color: "#637673" },
  zeroed: { text: "Zerada", bg: "#eef1f1", color: "#637673" }
};
function ExpenseBadge({ status }) {
  const value = badgeProps[status] || badgeProps.pending;
  return <Badge bg={value.bg} color={value.color} borderRadius="full" px={2} py="3px" fontSize="10px">{value.text}</Badge>;
}

export default function FinancialExpenses({period, refreshKey=0, onDataChanged, focusId=null, accountId="", accounts=[]}) {
  const {from,to} = periodRange(period);
  const month = period.mode === "month" ? period.reference : nowReference();
  const [expenses,setExpenses] = useState([]);
  const [recurrences,setRecurrences] = useState([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [retry,setRetry] = useState(0);
  const requestKey = JSON.stringify([from, to, refreshKey, retry]);
  const [loadedRequest, setLoadedRequest] = useState(null);
  const cash = useFinancialCashTotals(period, refreshKey, retry, "expense", accountId);
  const [categoryFilter,setCategoryFilter] = useState("");
  const [initiatorFilter,setInitiatorFilter] = useState("");
  const [statusFilter,setStatusFilter] = useState("");
  const [search,setSearch] = useState("");
  const [dialog,setDialog] = useState("");
  const [editing,setEditing] = useState(null);
  const [form,setForm] = useState(blankExpense);
  const [payment,setPayment] = useState(blankPayment);
  const [reason,setReason] = useState("");
  const [operation,setOperation] = useState("");
  const [success,setSuccess] = useState("");
  const [actionError,setActionError] = useState("");
  const [saving,setSaving] = useState(false);
  /* EN: Prevent duplicate submissions before React updates the loading state.
     PT: Impede envios duplicados antes de o React atualizar o estado de carregamento. */
  const mutationPending = useRef(false);
  const requestVersion = useRef(0);
  const openedFromStatement = useRef(null);
  /* EN: Only settled expenses need a bank account. Existing payments retain their original account.
     PT: Somente despesas quitadas exigem conta financeira. Pagamentos existentes preservam a conta original. */
  const needsAccount = dialog === "pay" || (dialog === "expense" && (editing?.status === "paid" || (!editing && form.alreadyPaid && !form.recurring)));
  const accountSelection = useFinancialAccountSelection(dialog === "pay" ? payment.accountId : form.accountId, { enabled: needsAccount, refreshKey });

  const load=useCallback(async()=>{
    const version = ++requestVersion.current;
    setLoading(true); setError(""); setExpenses([]); setLoadedRequest(null);
    try {
      const [list,rules] = await Promise.all([
        expensesServices.list({from,to}), expensesServices.listRecurrences()
      ]);
      if (version !== requestVersion.current) return;
      setExpenses(Array.isArray(list)?list:[]);
      setRecurrences(Array.isArray(rules)?rules:[]); setLoadedRequest(requestKey);
    } catch(err) {
      if (version === requestVersion.current) setError(err.message||"Não foi possível carregar as despesas.");
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  },[from,to,requestKey]);
  useEffect(()=>{
    load();
    return ()=>{requestVersion.current++;};
  },[load]);

  /* The statement only links to the original record; all changes stay in this module.
     O extrato apenas abre o histórico original; alterações permanecem neste módulo. */
  useEffect(() => {
    if (!focusId || loading || error || openedFromStatement.current === focusId) return;
    const item = expenses.find(entry => entry.id === focusId);
    if (!item) return;
    openedFromStatement.current = focusId;
    setEditing(item); setActionError(""); setDialog("history");
  }, [focusId, loading, error, expenses]);

  const accountNames = useMemo(() => movementAccountNames(accounts), [accounts]);
  const filteredExpenses = useMemo(() => filterFinancialLaunchAccounts(expenses, accountId, "expense").filter(item =>
    (!categoryFilter || item.category === categoryFilter) &&
    (!initiatorFilter || item.initiator?.key === initiatorFilter) &&
    (!statusFilter || item.displayStatus === statusFilter) &&
    (!search || `${item.description} ${item.category} ${initiatorLabel(item)}`.toLowerCase().includes(search.toLowerCase()))
  ), [expenses, accountId, categoryFilter, initiatorFilter, statusFilter, search]);
  /* EN: Paginate only the filtered list; indicators and totals keep the full data.
     PT: Pagina somente a lista filtrada; indicadores e totais mantêm todos os dados. */
  const { pageItems, page, pageSize, setPage, setPageSize } = usePagination(filteredExpenses, {
    resetKey: JSON.stringify([period.mode, from, to, accountId, categoryFilter, initiatorFilter, statusFilter, search, refreshKey, retry])
  });
  const { exporting, exportError, canExport, exportExcel } = useFinancialLaunchExport({ items: filteredExpenses, kind: "expense", from, to, ready: !loading && !error && !saving && loadedRequest === requestKey });
  const summary = useMemo(() => summarizeFinancialLaunches(expenses), [expenses]);
  const recurrenceById = useMemo(() => new Map(recurrences.map(r => [r.id, r])), [recurrences]);
  const openCreate = () => { setEditing(null); setForm(blankExpense(month)); setReason(""); setActionError(""); setDialog("expense"); };
  const openEdit = item => {
    setEditing(item);
    setForm({ ...blankExpense(), ...item, accountId: item.status === "paid" ? item.accountId ?? null : undefined, amount: String(item.amount), recurring: false, initiatorKey: item.initiator?.key || "" });
    setReason(""); setActionError(""); setDialog("expense");
  };
  const openEditRecurrence = item => {
    const rule = recurrenceById.get(item.recurrenceId);
    if (!rule?.active) return;
    setEditing(rule);
    setForm({ ...blankExpense(), ...rule, amount: String(rule.amount), dueDay: String(rule.dueDay), initiatorKey: rule.initiator?.key || "", effectiveFrom: item.reference < today().slice(0, 7) ? today().slice(0, 7) : item.reference });
    setReason(""); setActionError(""); setDialog("recurrence");
  };
  const openPay = item => {
    setEditing(item);
    setPayment({ ...blankPayment(), paidAmount: String(item.amount), initiatorKey: item.initiator?.key || "" });
    setReason(""); setActionError(""); setDialog("pay");
  };
  const openOperation = (item, action) => {
    setEditing(item); setOperation(action); setReason(""); setActionError(""); setDialog("operation");
  };
  const openHistory = item => { setEditing(item); setActionError(""); setDialog("history"); };
  const closeDialog = () => { if (!mutationPending.current && !saving) { setDialog(""); setEditing(null); setActionError(""); setReason(""); setOperation(""); } };
  const mutate = async fn => {
    if (mutationPending.current) return;
    mutationPending.current = true;
    setSaving(true); setSuccess(""); setActionError("");
    try { await fn(); setDialog(""); setEditing(null); setReason(""); setOperation(""); onDataChanged?.(); setSuccess("Alteração realizada com sucesso."); }
    catch (err) { setActionError(err.message || "Não foi possível concluir a operação."); }
    finally { mutationPending.current = false; setSaving(false); }
  };
  const saveExpense = () => mutate(async () => {
    if (needsAccount && !accountSelection.canSubmit) throw new Error("Selecione uma conta financeira ativa.");
    if (dialog === "recurrence") {
      return expensesServices.updateRecurrence(editing.id, {
        description: form.description, category: form.category, amount: Number(form.amount), initiatorKey: form.initiatorKey,
        dueDay: Number(form.dueDay), effectiveFrom: form.effectiveFrom
      });
    }
    if (editing) {
      return expensesServices.update(editing.id, {
        description: form.description, category: form.category, amount: Number(form.amount), initiatorKey: form.initiatorKey,
        dueDate: form.dueDate, notes: form.notes,
        ...(editing.status === "paid" ? {
          paidAmount: Number(form.paidAmount), paidAt: form.paidAt,
          method: form.method, accountId: accountSelection.selectedAccountId, reason
        } : { reason: reason.trim() })
      });
    }
    if (form.recurring) {
      return expensesServices.createRecurrence({
        description: form.description, category: form.category, amount: Number(form.amount), initiatorKey: form.initiatorKey,
        startMonth: form.startMonth, dueDay: Number(form.dueDay)
      });
    }
    /* Create and settle the expense in one atomic backend request.
       Cria e quita a despesa em uma única requisição atômica no backend. */
    return expensesServices.create({
      description: form.description, category: form.category, amount: Number(form.amount),
      dueDate: form.dueDate, notes: form.notes, initiatorKey: form.initiatorKey,
      alreadyPaid: form.alreadyPaid,
      ...(form.alreadyPaid ? {
        paidAmount: Number(form.paidAmount), paidAt: form.paidAt, method: form.method, accountId: accountSelection.selectedAccountId
      } : {})
    });
  });
  const payExpense = () => mutate(async () => {
    if (!accountSelection.canSubmit) throw new Error("Selecione uma conta financeira ativa.");
    return expensesServices.pay(editing.id, { ...payment, paidAmount: Number(payment.paidAmount), accountId: accountSelection.selectedAccountId });
  });
  const performOperation = () => mutate(async () => {
    if (!editing || !operation) throw new Error("Selecione uma operação.");
    if (operation === "stopRecurrence") return expensesServices.stopRecurrence(editing.recurrenceId);
    if (operation !== "delete" && !reason.trim()) throw new Error("Informe a justificativa da alteração.");
    if (operation === "zero") return expensesServices.zero(editing.id, reason.trim());
    if (operation === "cancel") return expensesServices.cancel(editing.id, reason.trim());
    if (operation === "delete") return expensesServices.remove(editing.id);
  });
  const stopRecurrence = item => openOperation(item, "stopRecurrence");
  const actions = item => {
    if (item.sourceType === "privateLessonRefund") return <Text fontSize="10px" color={gray}>Integrado às aulas particulares</Text>;
    const activeRule = item.recurrenceId && recurrenceById.get(item.recurrenceId)?.active;
    const editable = item.status === "pending" || item.status === "paid";
    const deletable = item.status === "pending" && !item.recurrenceId &&
      !(item.history || []).some(event => event.action !== "created") && !item.paidAt && item.paidAmount == null;
    return <Flex gap={1} wrap="wrap">
      {item.status === "pending" && <Button size="xs" bg={green} color="white" onClick={() => openPay(item)}><FiCheckCircle/> Pagar</Button>}
      {editable && <Button size="xs" variant="outline" onClick={() => openEdit(item)}><FiEdit2/> {item.status === "paid" ? "Corrigir" : "Editar"}</Button>}
      {editable && <Button size="xs" variant="outline" onClick={() => openOperation(item, "zero")}>Zerar</Button>}
      {editable && <Button size="xs" variant="outline" color="#ba3b3b" onClick={() => openOperation(item, "cancel")}><FiX/> Cancelar</Button>}
      {deletable && <Button size="xs" variant="ghost" color="#ba3b3b" onClick={() => openOperation(item, "delete")}><FiTrash2/> Excluir</Button>}
      {(item.history || []).length > 0 && <Button size="xs" variant="ghost" onClick={() => openHistory(item)}><FiList/> Histórico</Button>}
      {item.status === "pending" && activeRule && <Button size="xs" variant="ghost" color={green} onClick={() => openEditRecurrence(item)}><FiRepeat/> Editar regra</Button>}
      {activeRule && <Button size="xs" variant="ghost" color="#ba3b3b" onClick={() => stopRecurrence(item)}>Encerrar regra</Button>}
    </Flex>;
  };
  const changeForm = (key, value) => setForm(current => {
    /* Sync the paid amount with the expected amount until manually overridden.
       Sincroniza o valor pago com o previsto até uma alteração manual. */
    if (key === "amount" && current.alreadyPaid && (current.paidAmount === "" || current.paidAmount === current.amount)) {
      return { ...current, amount: value, paidAmount: value };
    }
    return { ...current, [key]: value };
  });
  const toggleAlreadyPaid = checked => setForm(current => ({
    ...current, alreadyPaid: checked, recurring: checked ? false : current.recurring,
    paidAmount: checked ? current.amount : current.paidAmount
  }));
  const changePayment = (key, value) => setPayment(current => ({ ...current, [key]: value }));

  return <VStack gap={3} align="stretch" minW={0}>
    {success && !dialog && <Box bg="#f1fbf6" border="1px solid #c5e8d5" borderRadius="8px" p={2}><Text color="#147c3b" fontSize="12px">{success}</Text></Box>}
    {error && <Box bg="#fff1f1" borderRadius="8px" p={3}><Text fontSize="12px" color="#bd3030">{error}</Text><Button mt={2} size="xs" onClick={()=>setRetry(v=>v+1)}>Tentar novamente</Button></Box>}
    <FinancialLaunchIndicators kind="expense" summary={summary} loading={loading} error={error} cash={cash} onRetry={() => setRetry(v => v + 1)}/>
    <FinancialLaunchCharts kind="expense" cash={cash} period={period}/>
    {loading && <Text color={gray} fontSize="12px">Carregando despesas...</Text>}
    <Box bg="white" border="1px solid #d7e2df" borderRadius="9px" overflow="hidden">
      <Flex justify="space-between" align="center" p={3} gap={2} wrap="wrap" borderBottom="1px solid #e6ecea">
        <Box><Heading fontSize="15px" color={green}>Lista de despesas</Heading><Text fontSize="10px" color={gray}>{filteredExpenses.length} registro(s) no período</Text></Box>
        <Flex gap={2} wrap="wrap">
          <Button size="sm" variant="outline" color={green} borderColor="#cedbd8" fontSize="12px" loading={exporting} disabled={!canExport} onClick={exportExcel}><FiDownload/> Exportar Excel</Button>
          <Button size="sm" bg={green} color="white" fontSize="12px" onClick={openCreate}><FiPlus/> Nova despesa</Button>
        </Flex>
      </Flex>
      {exportError && <Text role="alert" px={3} pt={3} color="#bd3030" fontSize="11px">{exportError}</Text>}
      <Flex p={3} gap={2} wrap="wrap">
        <Input size="sm" placeholder="Buscar despesa..." value={search} onChange={e => setSearch(e.target.value)} maxW={{ base: "100%", md: "230px" }}/>
        <NativeSelect.Root size="sm" w={{ base: "calc(50% - 4px)", md: "170px" }}><NativeSelect.Field value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="">Todas categorias</option>{expenseCategories.map(c => <option key={c}>{c}</option>)}</NativeSelect.Field><NativeSelect.Indicator/></NativeSelect.Root>
        <NativeSelect.Root size="sm" w={{ base: "calc(50% - 4px)", md: "160px" }}><NativeSelect.Field value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="">Todos os status</option><option value="pending">Pendentes</option><option value="overdue">Em atraso</option><option value="paid">Pagas</option><option value="cancelled">Canceladas</option><option value="zeroed">Zeradas</option></NativeSelect.Field><NativeSelect.Indicator/></NativeSelect.Root>
        <NativeSelect.Root size="sm" w={{ base: "calc(50% - 4px)", md: "170px" }}><NativeSelect.Field aria-label="Filtrar responsável" value={initiatorFilter} onChange={e => setInitiatorFilter(e.target.value)}><option value="">Todos responsáveis</option>{financialInitiators.map(item => <option key={item.key} value={item.key}>{item.name}</option>)}</NativeSelect.Field><NativeSelect.Indicator/></NativeSelect.Root>
        <Flex ml={{ base: 0, md: "auto" }} align="center">
          <PaginationPageSize pageSize={pageSize} onPageSizeChange={setPageSize} disabled={loading || !!error}/>
        </Flex>
      </Flex>
      {!loading && !error && filteredExpenses.length === 0 ? <Box py={12} px={4} textAlign="center"><FiCalendar size={28} style={{ margin: "0 auto 10px" }} color="#9aaead"/><Text fontWeight="700" color={green}>Nenhuma despesa encontrada</Text><Text mt={1} fontSize="12px" color={gray}>Cadastre uma despesa ou ajuste os filtros para visualizar os lançamentos.</Text></Box> : !loading && !error ? <>
        <Box display={{ base: "none", md: "block" }} overflowX="auto"><Table.Root minW="900px" size="sm">
          <Table.Header bg="#f4f8f7"><Table.Row>{["Descrição", "Categoria", "Responsável", "Vencimento", "Valor", "Situação", "Ações"].map(c => <Table.ColumnHeader key={c} color={green} fontSize="11px">{c}</Table.ColumnHeader>)}</Table.Row></Table.Header>
          <Table.Body>{pageItems.map(item => <Table.Row key={item.id} _hover={{ bg: "#f7faf9" }}><Table.Cell><Text fontWeight="700" fontSize="11px" color={green}>{item.description}</Text>{item.recurrenceId && <Text color={gray} fontSize="10px">Recorrente</Text>}</Table.Cell><Table.Cell fontSize="11px">{item.category}</Table.Cell><Table.Cell fontSize="11px">{initiatorLabel(item)}</Table.Cell><Table.Cell fontSize="11px">{formatDate(item.dueDate)}</Table.Cell><Table.Cell fontSize="11px" fontWeight="700">{money(item.amount)}</Table.Cell><Table.Cell><ExpenseBadge status={item.displayStatus}/>{item.status === "paid" && <Text fontSize="10px" color={gray}>{formatDate(item.paidAt)} · {money(item.paidAmount)} · {movementAccountName(item.accountId, accountNames)}</Text>}</Table.Cell><Table.Cell>{actions(item)}</Table.Cell></Table.Row>)}</Table.Body>
        </Table.Root></Box>
        <VStack display={{ base: "flex", md: "none" }} gap={3} p={3} align="stretch">{pageItems.map(item => <Box key={item.id} p={3} border="1px solid #d7e2df" borderRadius="8px"><Flex align="start" justify="space-between" gap={3}><Box minW={0}><Text fontSize="13px" fontWeight="700" color={green}>{item.description}</Text><Text fontSize="10px" color={gray}>{item.category} · {formatDate(item.dueDate)} {item.recurrenceId ? "· Recorrente" : ""} · {initiatorLabel(item)}</Text></Box><Text fontWeight="700" fontSize="13px">{money(item.amount)}</Text></Flex><Flex align="center" gap={2} mt={2}><ExpenseBadge status={item.displayStatus}/>{item.status === "paid" && <Text fontSize="10px" color={gray}>Pago em {formatDate(item.paidAt)} · {movementAccountName(item.accountId, accountNames)}</Text>}</Flex><Box mt={3}>{actions(item)}</Box></Box>)}</VStack>
        <Pagination total={filteredExpenses.length} page={page} pageSize={pageSize} onPageChange={setPage}
          showPageSize={false} label="Paginação da lista de despesas"/>
      </> : null}
      <Text p={3} fontSize="10px" color={gray}>Esta lista usa a competência do vencimento. O filtro de contas atua somente nas despesas pagas; os demais registros continuam disponíveis. Despesas recorrentes são geradas automaticamente para o mês atual e os dois meses seguintes. Um lançamento pago nunca é reescrito pela edição da regra.</Text>
    </Box>
    <FinancialLaunchDialog open={Boolean(dialog)} onClose={closeDialog} title={dialog === "pay" ? "Registrar pagamento da despesa" : dialog === "recurrence" ? "Editar recorrência" : dialog === "operation" ? actionLabels[operation] : dialog === "history" ? "Histórico da despesa" : editing?.status === "paid" ? "Corrigir despesa paga" : editing ? "Editar despesa" : "Nova despesa"} saving={saving} error={actionError}
      primaryAction={dialog === "history" ? null : { label: dialog === "pay" ? "Confirmar pagamento" : dialog === "operation" ? actionLabels[operation] : dialog === "recurrence" ? "Salvar nova regra" : editing ? "Salvar alterações" : form.alreadyPaid ? "Cadastrar como paga" : "Cadastrar despesa", destructive: dialog === "operation",
        disabled: (needsAccount && !accountSelection.canSubmit) || (dialog === "operation" && ["zero", "cancel"].includes(operation) && !reason.trim()) || ((dialog === "expense" || dialog === "recurrence") && !form.initiatorKey) || (dialog === "pay" && !payment.initiatorKey) || (dialog === "expense" && !editing && form.alreadyPaid && (!form.paidAt || !(Number(form.paidAmount) > 0))) || (dialog === "expense" && editing?.status === "paid" && !reason.trim()), onClick: dialog === "pay" ? payExpense : dialog === "operation" ? performOperation : saveExpense }}>
          {dialog === "history" ? <>
            <LaunchSummary title={editing?.description}>Histórico de alterações registrado no banco</LaunchSummary>
            <VStack align="stretch" gap={2}>
              {[...(editing?.history || [])].reverse().map((entry, index) => { const view = privateLessonHistoryEntry(editing, entry); return view ? <PrivateLessonHistoryEvent key={`${entry.at}-${index}`} entry={entry} view={view}/> : <Box key={`${entry.at}-${index}`} border="1px solid #e1e9e7" p={3} borderRadius="8px">
                <Flex justify="space-between" gap={2} wrap="wrap"><Text fontSize="12px" fontWeight="700" color={green}>{auditLabels[entry.action] || entry.action}</Text><Text fontSize="10px" color={gray}>{entry.at ? new Date(entry.at).toLocaleString("pt-BR") : "—"}</Text></Flex>
                {entry.details && <Text mt={1} fontSize="11px" color={gray}>{entry.details}</Text>}
                {entry.reason && <Text mt={1} fontSize="11px" color="#7b461c">Justificativa: {entry.reason}</Text>}
                <ChangedFields entry={entry}/>
              </Box>; })}
            </VStack>
          </> : dialog === "operation" ? <>
            <LaunchSummary title={editing?.description}>{operation === "stopRecurrence" ? "Regra de recorrência mensal" : `Valor atual: ${money(editing?.amount)} · ${editing?.status === "paid" ? "Paga" : "Pendente"}`}</LaunchSummary>
            <Text fontSize="12px" color={operation === "delete" ? "#b32f32" : gray}>
              {operation === "stopRecurrence" ? "As cobranças futuras não pagas serão canceladas. A competência atual e os pagamentos já realizados serão preservados." : operation === "delete" ? "Exclusão permanente: esta despesa avulsa não possui quitação nem alterações relevantes. Esta ação não poderá ser desfeita." : operation === "zero" ? "O valor será R$ 0,00; se houver quitação, será retirada dos indicadores. O histórico da correção será preservado." : "A despesa será cancelada e deixará de compor os totais. Pagamentos anteriores permanecerão registrados no histórico."}
            </Text>
            {["zero", "cancel"].includes(operation) && <FormField label="Justificativa obrigatória"><Textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={500} placeholder="Explique por que esta correção é necessária" minH="85px" fontSize="12px"/></FormField>}
          </> : dialog === "pay" ? <>
            <LaunchSummary title={editing?.description}>Valor previsto: {money(editing?.amount)}</LaunchSummary>
            <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
              <FormField label="Valor efetivamente pago"><Input {...inputStyle} type="number" min="0.01" step="0.01" value={payment.paidAmount} onChange={e => changePayment("paidAmount", e.target.value)}/></FormField>
              <FormField label="Data do pagamento"><Input {...inputStyle} type="date" max={today()} value={payment.paidAt} onChange={e => changePayment("paidAt", e.target.value)}/></FormField>
            </SimpleGrid>
            <FormField label="Responsável pelo pagamento"><NativeSelect.Root size="sm"><NativeSelect.Field aria-label="Responsável pelo pagamento" required value={payment.initiatorKey} onChange={e => changePayment("initiatorKey", e.target.value)}><option value="">Selecione...</option>{financialInitiators.map(item => <option key={item.key} value={item.key}>{item.name}</option>)}</NativeSelect.Field><NativeSelect.Indicator/></NativeSelect.Root></FormField>
            <FormField label="Forma de pagamento"><NativeSelect.Root size="sm"><NativeSelect.Field value={payment.method} onChange={e => changePayment("method", e.target.value)}><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Transferência</option><option>Boleto</option><option>Outro</option></NativeSelect.Field><NativeSelect.Indicator/></NativeSelect.Root></FormField>
            <FinancialAccountSelect selection={accountSelection} onChange={value => changePayment("accountId", value)} label="Conta de origem" disabled={saving} helperText="Conta financeira utilizada para pagar a despesa."/>
            <FormField label="Observações (opcional)"><Input {...inputStyle} value={payment.notes} onChange={e => changePayment("notes", e.target.value)}/></FormField>
          </> : <>
            <FormField label="Descrição"><Input {...inputStyle} value={form.description} onChange={e => changeForm("description", e.target.value)} placeholder="Ex.: Aluguel da escola"/></FormField>
            <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
              <FormField label="Responsável"><NativeSelect.Root size="sm"><NativeSelect.Field aria-label="Responsável pela despesa" required value={form.initiatorKey} onChange={e => changeForm("initiatorKey", e.target.value)}><option value="">Selecione...</option>{financialInitiators.map(item => <option key={item.key} value={item.key}>{item.name}</option>)}</NativeSelect.Field><NativeSelect.Indicator/></NativeSelect.Root></FormField>
              <FormField label="Categoria"><NativeSelect.Root size="sm"><NativeSelect.Field value={form.category} onChange={e => changeForm("category", e.target.value)}>{expenseCategories.filter(c => c !== "Devoluções de aulas particulares").map(c => <option key={c}>{c}</option>)}</NativeSelect.Field><NativeSelect.Indicator/></NativeSelect.Root></FormField>
              <FormField label={form.alreadyPaid && !editing ? "Valor da despesa (R$)" : "Valor previsto (R$)"}><Input {...inputStyle} type="number" min="0.01" step="0.01" value={form.amount} onChange={e => changeForm("amount", e.target.value)}/></FormField>
            </SimpleGrid>
            {!editing && dialog === "expense" && <>
              <Flex align="center" gap={2} bg={form.alreadyPaid ? "#eaf7f0" : "#f4f8f7"} borderRadius="8px" p={3}>
                <input type="checkbox" id="already-paid-expense" checked={form.alreadyPaid} onChange={e => toggleAlreadyPaid(e.target.checked)}/>
                <label htmlFor="already-paid-expense" style={{ fontSize: "12px", color: green, cursor: "pointer", fontWeight: 600 }}>Despesa já paga</label>
              </Flex>
              {form.alreadyPaid ? <Box bg="#f7fbf9" border="1px solid #d5e8df" borderRadius="8px" p={3}>
                <Text fontSize="12px" color={green} fontWeight="700" mb={1}>Informações do pagamento</Text>
                <Text fontSize="11px" color={gray} mb={3}>A despesa será cadastrada diretamente como paga. O responsável selecionado acima será o responsável pelo pagamento.</Text>
                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <FormField label="Valor efetivamente pago (R$)"><Input {...inputStyle} type="number" min="0.01" step="0.01" value={form.paidAmount} onChange={e => changeForm("paidAmount", e.target.value)}/></FormField>
                  <FormField label="Data do pagamento"><Input {...inputStyle} type="date" max={today()} value={form.paidAt} onChange={e => changeForm("paidAt", e.target.value)}/></FormField>
                </SimpleGrid>
                <Box mt={3}><FormField label="Forma de pagamento"><NativeSelect.Root size="sm"><NativeSelect.Field value={form.method} onChange={e => changeForm("method", e.target.value)}>{["Pix", "Dinheiro", "Cartão", "Transferência", "Boleto", "Outro"].map(method => <option key={method}>{method}</option>)}</NativeSelect.Field><NativeSelect.Indicator/></NativeSelect.Root></FormField></Box>
                <Box mt={3}><FinancialAccountSelect selection={accountSelection} onChange={value => changeForm("accountId", value)} label="Conta de origem" disabled={saving} helperText="Conta financeira utilizada para pagar a despesa."/></Box>
                <Text fontSize="11px" mt={2} color={gray}>O valor será considerado no financeiro no mês da data do pagamento, mesmo que o vencimento seja de outro mês.</Text>
              </Box> : <Flex align="center" gap={2} bg="#f4f8f7" borderRadius="8px" p={3}>
                <input type="checkbox" id="recurring-expense" checked={form.recurring} onChange={e => changeForm("recurring", e.target.checked)}/>
                <label htmlFor="recurring-expense" style={{ fontSize: "12px", color: green, cursor: "pointer" }}>Repetir automaticamente todos os meses</label>
              </Flex>}
            </>}
            {(dialog === "recurrence" || (!editing && form.recurring)) ? <>
              <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                <FormField label={dialog === "recurrence" ? "Alterar a partir de" : "Competência inicial"}><Input {...inputStyle} type="month" value={dialog === "recurrence" ? form.effectiveFrom : form.startMonth} min={dialog === "recurrence" ? today().slice(0, 7) : undefined} max={dialog === "recurrence" ? (() => { const d = new Date(); d.setMonth(d.getMonth() + 2); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })() : undefined} onChange={e => changeForm(dialog === "recurrence" ? "effectiveFrom" : "startMonth", e.target.value)}/></FormField>
                <FormField label="Dia de vencimento"><Input {...inputStyle} type="number" min="1" max="31" value={form.dueDay} onChange={e => changeForm("dueDay", e.target.value)}/></FormField>
              </SimpleGrid>
              <Text fontSize="11px" color={gray}>O vencimento será ajustado ao último dia quando o mês tiver menos dias. Alterações de recorrência não modificam despesas pagas.</Text>
            </> : <FormField label="Data de vencimento"><Input {...inputStyle} type="date" value={form.dueDate} onChange={e => changeForm("dueDate", e.target.value)}/></FormField>}
            {dialog !== "recurrence" && <FormField label="Observações (opcional)"><Input {...inputStyle} value={form.notes} onChange={e => changeForm("notes", e.target.value)}/></FormField>}
            {dialog === "expense" && editing?.status === "paid" && <>
              <Box pt={2} borderTop="1px solid #e1e9e7"><Text fontWeight="700" fontSize="12px" color={green}>Corrigir informações da quitação</Text></Box>
              <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                <FormField label="Valor efetivamente pago"><Input {...inputStyle} type="number" min="0.01" step="0.01" value={form.paidAmount ?? ""} onChange={e => changeForm("paidAmount", e.target.value)}/></FormField>
                <FormField label="Data do pagamento"><Input {...inputStyle} type="date" max={today()} value={form.paidAt || ""} onChange={e => changeForm("paidAt", e.target.value)}/></FormField>
              </SimpleGrid>
              <FormField label="Forma de pagamento"><NativeSelect.Root size="sm"><NativeSelect.Field value={form.method || "Pix"} onChange={e => changeForm("method", e.target.value)}>{["Pix","Dinheiro","Cartão","Transferência","Boleto","Outro"].map(method => <option key={method}>{method}</option>)}</NativeSelect.Field><NativeSelect.Indicator/></NativeSelect.Root></FormField>
              <FinancialAccountSelect selection={accountSelection} onChange={value => changeForm("accountId", value)} label="Conta de origem" disabled={saving} helperText="Conta financeira utilizada para pagar a despesa."/>
              <FormField label="Justificativa obrigatória"><Textarea value={reason} maxLength={500} onChange={e => setReason(e.target.value)} minH="80px" fontSize="12px" placeholder="Ex.: Data digitada incorretamente"/></FormField>
              <Text fontSize="11px" color={gray}>A correção ficará no histórico e atualizará o resultado do mês do pagamento efetivo.</Text>
            </>}
          </>}
    </FinancialLaunchDialog>
  </VStack>;
}
