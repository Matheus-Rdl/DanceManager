import { summarizeProfilePackages } from "../utils/privateLessonProfileView.js";
import { displayLessonTime, schoolLocal } from "../utils/privateLessonSchedulingView.js";
import { detailFinancial, detailProgress, nextDetailView, detailPanelLocks } from "../utils/privateLessonDetailsView.js";
import PrivateLessonCancellationPanel from "../components/PrivateLessonCancellationPanel.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Box, Button, Dialog, Flex, Heading, HStack, Input, Portal, SimpleGrid, Spinner, Text, VStack } from "@chakra-ui/react";
import { FiArrowLeft, FiCalendar, FiCheckCircle, FiChevronRight, FiCreditCard, FiDollarSign, FiEye, FiLayers, FiPlus, FiRefreshCw, FiSearch, FiUsers } from "react-icons/fi";
import { summarizeFinancialPackages, paymentStatusLabel } from "../utils/privateLessonFinancialView.js";
import PrivateLessonDetailsSection from "../components/PrivateLessonDetailsSection.jsx";
import PrivateLessonSchedulePanel from "../components/PrivateLessonSchedulePanel.jsx";
import PrivateLessonPaymentPanel from "../components/PrivateLessonPaymentPanel.jsx";
import PrivateLessonPurchaseDialog from "../dialogs/PrivateLessonPurchaseDialog.jsx";
import service from "../../../services/privateLessons/privateLessonPackagesServices.js";
import { displayDate, emptyFilters, filterPackages, money, packageStatus, participantsOf, participantName, summarizePackages, validPeriod } from "../utils/privateLessonPackagesView.js";

/* EN: Follow the compact indicator style used in Financial Overview.
   PT: Segue o padrão compacto de indicadores da Visão Geral financeira. */
function StatCard({ icon: Icon, title, value, caption }) {
  return <Box bg="linear-gradient(145deg, #ffffff 65%, #eff9f3 125%)" border="1px solid #e1e9e7" borderRadius="12px" p={{base:3,md:4}} minW={0} boxShadow="0 3px 12px rgba(7,63,51,0.04)">
    <HStack gap={2} mb={3}><Flex flexShrink={0} w="29px" h="29px" align="center" justify="center" borderRadius="full" color="#0a7650" bg="#eff9f3"><Icon size={17}/></Flex><Text fontSize={{base:"11px",md:"12px"}} fontWeight="600" color="#213b33">{title}</Text></HStack>
    <Heading fontSize={{base:"18px",md:"21px"}} color="#075749" fontWeight="800" overflowWrap="anywhere">{value}</Heading>
    <Text mt={2} fontSize="10px" color="#607873">{caption}</Text>
  </Box>;
}
/* Indicadores do perfil no mesmo padrão compacto de Mensalidades. */
function ProfileStatCard({ icon: Icon, title, value, caption, color, bg }) {
  return <Flex p={3} gap={2} bg={bg} border="1px solid #e2e8e7" borderRadius="8px" align="flex-start" minW={0}>
    <Flex color={color} mt={1} flexShrink={0}><Icon size={18}/></Flex>
    <Box minW={0}><Text fontSize="10px" color="#60777c">{title}</Text><Text fontSize="20px" fontWeight="800" color={color} overflowWrap="anywhere">{value}</Text><Text fontSize="10px" color="#60777c">{caption}</Text></Box>
  </Flex>;
}
/* Os invólucros só alteram o layout do perfil, não o módulo geral. */
function ProfileContent({ profile, children }) {
  if (!profile) return <>{children}</>;
  return <Box bg="white" border="1px solid #d7e2df" borderRadius="8px" overflow="hidden" minW={0}>
    <Flex align="center" px={4} py={3} borderBottom="1px solid #e6ecea"><Heading as="h2" fontSize="16px" color="#062f2b">Informações das aulas particulares</Heading></Flex>
    <VStack align="stretch" gap={3} p={3}>{children}</VStack>
  </Box>;
}
function PackagesSection({ profile, count, total, children }) {
  if (!profile) return <>{children}</>;
  return <Box border="1px solid #e2e8e7" borderRadius="8px" minW={0} overflow="hidden">
    <Flex align="center" justify="space-between" gap={2} wrap="wrap" px={4} py={3} borderBottom="1px solid #e6ecea">
      <Heading as="h3" fontSize="16px" color="#062f2b">Pacotes contratados</Heading>
      {count !== null && <Text fontSize="11px" color="#60777c" role="status">{count} de {total} pacotes</Text>}
    </Flex>
    <VStack align="stretch" gap={3} p={3}>{children}</VStack>
  </Box>;
}
function StatusBadge({ status }) {
  const style = packageStatus(status);
  return <Badge color={style.color} bg={style.bg} borderRadius="full" px={2} py={1} fontSize="10px">{style.label}</Badge>;
}
function Participants({ row }) {
  const people = participantsOf(row);
  return people.length ? <VStack align="start" gap={1}>{people.map(p => <Box key={p.id} minW={0}>
    <Text fontSize="12px" color="#173c37" overflowWrap="anywhere">{participantName(p)}</Text>
    {p.registration != null && p.registration !== "" && <Text fontSize="10px" color="#607873">Matrícula: {p.registration}</Text>}
  </Box>)}</VStack> : <Text fontSize="12px" color="#607873">—</Text>;
}
function Info({ label, children }) {
  return <Box minW={0}><Text fontSize="11px" color="#607873" mb={1}>{label}</Text><Text fontSize="13px" fontWeight="600" color="#173c37" overflowWrap="anywhere">{children}</Text></Box>;
}

/* EN: Fetch a fresh detail on open and abort when the dialog closes.
   PT: Consulta detalhes atualizados ao abrir e cancela a requisição ao fechar. */
function PackageDetails({ id, onClose, onChanged }) {
  const [row, setRow] = useState(null);
  const [view,setView]=useState("details");
  const [scheduleSection,setScheduleSection]=useState({description:"Consultando aulas...",attention:false});
  const [paymentSection,setPaymentSection]=useState({description:"Consultando financeiro...",attention:false});
  const [cancelPending,setCancelPending]=useState(false);
  const titleRef=useRef(null),bodyRef=useRef(null),previousView=useRef(view);
  const [schedule,setSchedule]=useState(null);
  const [receiptSummary,setReceiptSummary]=useState(null);
  const [cancelActionTarget,setCancelActionTarget]=useState(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [detailRevision,setDetailRevision]=useState(0);
  const busy = paymentBusy || scheduleBusy || cancelBusy;
  const locks=detailPanelLocks({scheduleBusy,paymentBusy,cancelBusy,schedulePending:scheduleSection.attention,paymentPending:paymentSection.attention,cancelPending});
  const navigate=target=>setView(current=>nextDetailView(current,target,{busy,cancelPending}));
  const dismiss=()=>{if(busy)return;if(view!=="details")navigate("details");else onClose();};
  const ViewIcon=view==="schedule"?FiCalendar:view==="payments"?FiCreditCard:FiLayers;
  const viewTitle=view==="schedule"?"Aulas e agendamentos":view==="payments"?"Recebimentos":"Detalhes da contratação";
  useEffect(()=>{if(previousView.current!==view){previousView.current=view;if(bodyRef.current)bodyRef.current.scrollTop=0;titleRef.current?.focus();}},[view]);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    service.get(id, { signal: controller.signal }).then(data => { if (!controller.signal.aborted) setRow(data); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message || "Não foi possível consultar o pacote."); });
    return () => controller.abort();
  }, [id]);
  const financial=detailFinancial(row??{},receiptSummary), progress=detailProgress(row??{},schedule);
  const updateFinancial=data=>{setReceiptSummary(data);setRow(old=>old?{...old,financial:data}:old);};
  return <Dialog.Root open onOpenChange={e => { if (!e.open) dismiss(); }} placement="center" size="lg" closeOnEscape={!busy} closeOnInteractOutside={!busy} scrollBehavior="inside">
    <Portal><Dialog.Backdrop/><Dialog.Positioner><Dialog.Content mx={3} w="calc(100% - 24px)" minW={0} maxH="90dvh" borderRadius="12px" overflow="hidden" display="flex" flexDirection="column">
      <Dialog.Header borderBottom="1px solid #e5ece9" px={4} py={3} flexShrink={0}><HStack gap={2} minW={0}>{view!=="details"&&<Button type="button" size="xs" variant="ghost" aria-label="Voltar aos detalhes" disabled={busy} onClick={()=>navigate("details")}><FiArrowLeft/></Button>}<Flex w="34px" h="34px" flexShrink={0} bg="#e9f6f1" color="#075749" borderRadius="full" align="center" justify="center"><ViewIcon size={18}/></Flex><Box minW={0}><Dialog.Title ref={titleRef} tabIndex={-1} color="#103c35" fontSize="16px" overflowWrap="anywhere">{viewTitle}</Dialog.Title>{row&&<Text fontSize="11px" color="#607873" overflowWrap="anywhere">{view==="details"?`Contratado em ${displayDate(row.contractedOn)}`:row.name}</Text>}</Box></HStack></Dialog.Header>
      <Dialog.Body ref={bodyRef} overflowY="auto" minH={0} px={4} py={3}>
        {error ? <Text role="alert" color="#b4232b" fontSize="13px">{error}</Text> : !row ? <Flex align="center" gap={2}><Spinner color="#075749"/><Text fontSize="12px">Carregando...</Text></Flex> : <>
        {/* Os painéis permanecem montados; apenas a tela ativa fica visível e acessível. */}
        <VStack hidden={view!=="details"} display={view==="details"?"flex":"none"} align="stretch" gap={3}>
          <Flex align="center" justify="space-between" gap={2} wrap="wrap"><Box minW={0}><Heading fontSize="16px" color="#075749" overflowWrap="anywhere">{row.name}</Heading><Text fontSize="11px" color="#607873">{row.planId ? "Pacote padrão" : "Personalizado"} · {row.lessonCount} aula(s)</Text></Box><StatusBadge status={row.status}/></Flex>
          <Box><Text fontSize="11px" fontWeight="600" color="#607873" mb={1}>Participantes</Text><Participants row={row}/></Box>
          <Box bg="#f3f8f6" border="1px solid #e2e8e7" borderRadius="8px" p={3}>
            <SimpleGrid columns={{base:2,sm:4}} gap={3}><Info label="Valor contratado">{money(row.amount)}</Info><Info label="Valor por aula">{money(row.amount/row.lessonCount)}</Info><Info label="Recebido líquido">{financial?money(financial.received):"—"}</Info><Info label={row.status==="cancelled"?"Saldo a cobrar":"Em aberto"}>{financial?money(financial.outstanding):"—"}</Info></SimpleGrid>
            <Box borderTop="1px solid #e2e8e7" pt={2} mt={3}><Flex justify="space-between" align="center" gap={2} wrap="wrap"><Text fontSize="11px" color="#315650">Aulas realizadas</Text><Text fontSize="11px" fontWeight="600" color="#075749">{progress?`${progress.completed} de ${progress.total} · ${Math.round(progress.percent)}%`:"—"}</Text></Flex>{progress&&<Box h="6px" mt={1} bg="#dfe7e4" borderRadius="full" overflow="hidden" role="progressbar" aria-label="Aulas realizadas" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.completed}><Box h="100%" bg="#09695b" w={`${progress.percent}%`}/></Box>}</Box>
          </Box>
          <Box><Text fontSize="11px" fontWeight="600" color="#607873" mb={1}>Observações</Text><Text fontSize="12px" color="#173c37" whiteSpace="pre-wrap" overflowWrap="anywhere">{row.notes || "Nenhuma observação."}</Text></Box>
          <PrivateLessonDetailsSection title="Aulas e agendamentos" icon={FiCalendar} {...scheduleSection} disabled={busy||cancelPending} onOpen={()=>navigate("schedule")}/>
          <PrivateLessonDetailsSection title="Recebimentos" icon={FiCreditCard} {...paymentSection} disabled={busy||cancelPending} onOpen={()=>navigate("payments")}/>
          <PrivateLessonCancellationPanel actionTarget={cancelActionTarget} pkg={row} disabled={locks.cancellation} onBusy={setCancelBusy} onAttention={setCancelPending} onCancelled={result=>{setSchedule(null);setReceiptSummary(null);setScheduleSection({description:"Consultando aulas...",attention:false});setPaymentSection({description:"Consultando financeiro...",attention:false});setRow(old=>({...old,financial:null,status:result.packageStatus,cancelledAt:result.cancelledAt,cancellationReason:result.reason}));setDetailRevision(n=>n+1);onChanged();}}/>
        </VStack>
        <Box hidden={view!=="schedule"} display={view==="schedule"?"block":"none"} minW={0}>
          {locks.schedule&&!busy&&<Text role="status" fontSize="12px" color="#795318" mb={2}>Confira a operação pendente em Recebimentos antes de alterar a agenda.</Text>}
          <PrivateLessonSchedulePanel key={`schedule-${detailRevision}`} pkg={row} disabled={locks.schedule} onBusy={setScheduleBusy} onChanged={onChanged} onSummary={setSchedule} onSectionState={setScheduleSection} onStatus={status=>setRow(old=>old && old.status!==status?{...old,status}:old)}/>
        </Box>
        <Box hidden={view!=="payments"} display={view==="payments"?"block":"none"} minW={0}>
          <SimpleGrid columns={{base:2,sm:3}} gap={2} bg="#f3f8f6" border="1px solid #e2e8e7" borderRadius="8px" p={3} mb={3}><Info label="Valor contratado">{money(row.amount)}</Info><Info label="Recebido líquido">{financial?money(financial.received):"—"}</Info><Info label={row.status==="cancelled"?"Saldo a cobrar":"Em aberto"}>{financial?money(financial.outstanding):"—"}</Info></SimpleGrid>
          {locks.payments&&!busy&&<Text role="status" fontSize="12px" color="#795318" mb={2}>Confira a operação pendente em Aulas e agendamentos antes de registrar um recebimento.</Text>}
          <PrivateLessonPaymentPanel key={`payment-${detailRevision}`} pkg={row} onBusy={setPaymentBusy} onChanged={onChanged} onFinancial={updateFinancial} onSectionState={setPaymentSection} disabled={locks.payments}/>
        </Box>
        </>}
      </Dialog.Body><Dialog.Footer borderTop="1px solid #e5ece9" px={4} py={3} flexShrink={0} justifyContent="space-between" flexWrap="wrap" gap={2}><Box ref={setCancelActionTarget} hidden={view!=="details"} display={view==="details"?"block":"none"}/><Box flex="1"/>{view==="details"?<Button size="sm" bg="#064e43" color="white" disabled={busy} onClick={onClose}>Fechar</Button>:<Button size="sm" variant="outline" color="#064e43" disabled={busy} onClick={()=>navigate("details")}>Voltar aos detalhes</Button>}</Dialog.Footer>
    </Dialog.Content></Dialog.Positioner></Portal>
  </Dialog.Root>;
}

const headers = ["Pacote", "Participantes", "Contratação", "Aulas contratadas", "Valor contratado", "Recebido líquido", "Em aberto", "Pagamento", "Situação", "Ações"];
const cell = { padding: "12px", verticalAlign: "top", textAlign: "left" };
export default function PrivateLessonsPage({ participantId, renderProfileHeader } = {}) {
  const profile = participantId !== undefined;
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [selected, setSelected] = useState(null);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  /* EN: A failed or obsolete request never appears as an empty successful list.
     PT: Consulta com falha ou obsoleta nunca aparece como uma lista vazia bem-sucedida. */
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(""); setRows([]);
    service.list({ signal: controller.signal, participantId }).then(data => { if (!controller.signal.aborted) setRows(data); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message || "Não foi possível carregar as contratações."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh, participantId]);
  const visible = useMemo(() => filterPackages(rows, filters), [rows, filters]);
  const summary = useMemo(() => summarizePackages(visible), [visible]);
  const financial = useMemo(() => { try { return {data:summarizeFinancialPackages(visible),error:""}; } catch(err) { return {data:null,error:err.message}; } }, [visible]);
  const profileSummary = useMemo(() => profile ? summarizeProfilePackages(visible) : null, [profile, visible]);
  const periodOK = validPeriod(filters);
  const showSummary = !loading && !error && periodOK;
  const change = (key, value) => setFilters(old => ({ ...old, [key]: value }));
  const reload = () => { setLoading(true); setRefresh(n => n + 1); };
  const openPurchase = () => { setNotice(""); setPurchaseOpen(true); };
  const saved = (row, preview) => {
    setPurchaseOpen(false); setFilters(emptyFilters());
    const changed = preview && (row.amount !== preview.amount || row.lessonCount !== preview.lessonCount);
    setNotice(changed ? "Pacote contratado com o preço ou quantidade vigente no servidor, diferente da prévia. Confira os detalhes." : "Pacote contratado com sucesso.");
    reload();
  };
  return <VStack align="stretch" gap={3} w="100%" minW={0} bg="var(--app-background)" pb={7} pr={profile ? 0 : 4}>
    {/* No perfil, o cabeçalho externo recebe as ações da mesma página. */}
    {profile && renderProfileHeader ? renderProfileHeader({ reload, openPurchase, loading, error }) : <Flex justify="space-between" align={{base:"flex-start",md:"center"}} gap={3} wrap="wrap">
      <HStack gap={3}><Flex w="39px" h="39px" flexShrink={0} bg="#064e43" borderRadius="full" align="center" justify="center" color="white"><FiCalendar size={20}/></Flex>
        <Box><Heading fontSize={{base:"18px",md:"22px"}} color="#062f2b">Aulas particulares</Heading><Text fontSize="11px" color="#607873">{profile ? "Acompanhe os pacotes e aulas deste aluno" : "Acompanhe os pacotes contratados e seus participantes"}</Text></Box></HStack>
      <Flex gap={2} wrap="wrap"><Button size="sm" variant="outline" onClick={reload} disabled={loading}><FiRefreshCw/> Atualizar</Button><Button size="sm" bg="#0b6b5b" color="white" disabled={loading || !!error} onClick={openPurchase}><FiPlus/> Novo pacote</Button></Flex>
    </Flex>}
    <ProfileContent profile={profile}>
      {notice && <Text role="status" fontSize="12px" color="#315650">{notice}</Text>}
      {profile ? <>
        <SimpleGrid columns={{base:1,sm:2,lg:4}} gap={3}>
          <ProfileStatCard icon={FiLayers} title="Pacotes ativos" value={showSummary ? summary.active : "—"} caption="Em andamento" color="#174f4a" bg="#f6f9f8"/>
          <ProfileStatCard icon={FiCheckCircle} title="Aulas realizadas" value={showSummary ? profileSummary.completed : "—"} caption="Total realizadas" color="#14833b" bg="#f5fbf7"/>
          <ProfileStatCard icon={FiCalendar} title="Aulas restantes" value={showSummary ? profileSummary.remaining : "—"} caption={showSummary ? `${profileSummary.available} livres · ${profileSummary.scheduled} agendadas` : "Inclui aulas agendadas"} color="#d98900" bg="#fffaf0"/>
          <ProfileStatCard icon={FiDollarSign} title="Valor em aberto" value={showSummary && financial.data ? money(financial.data.outstanding) : "—"} caption="Saldo pendente" color="#d9343a" bg="#fff5f5"/>
        </SimpleGrid>
        <Box as="details" fontSize="11px" color="#60777c">
          <Box as="summary" cursor="pointer" w="fit-content" fontWeight="600">Sobre os indicadores e filtros</Box>
          <Text mt={1}>Pacotes compartilhados aparecem em cada participante, mas têm uma única cobrança. Os valores representam a contratação integral, inclusive quando compartilhada. Aulas realizadas incluem o histórico dos pacotes encerrados.</Text>
          <Text mt={1}>Os indicadores acompanham os filtros. O período filtra a contratação, não a data do recebimento. Para fluxo de caixa por data, consulte o Financeiro.</Text>
        </Box>
      </> : <><SimpleGrid columns={{base:2,xl:4}} gap={3}>
        <StatCard icon={FiLayers} title="Pacotes contratados" value={showSummary ? summary.count : "—"} caption="Todos os pacotes no filtro"/>
        <StatCard icon={FiCheckCircle} title="Pacotes ativos" value={showSummary ? summary.active : "—"} caption="Contratações em andamento"/>
        <StatCard icon={FiUsers} title="Participantes ativos" value={showSummary ? summary.participants : "—"} caption="Pessoas distintas em pacotes ativos"/>
        <StatCard icon={FiDollarSign} title="Valor contratado" value={showSummary ? money(summary.contractedAmount) : "—"} caption="Ativos e concluídos; não é valor recebido"/>
      </SimpleGrid>
      <SimpleGrid columns={{base:2,xl:3}} gap={3}>
        <StatCard icon={FiDollarSign} title="Recebido líquido" value={showSummary && financial.data ? money(financial.data.received) : "—"} caption="Recebimentos menos devoluções nos pacotes filtrados"/>
        <StatCard icon={FiDollarSign} title="Valor em aberto" value={showSummary && financial.data ? money(financial.data.outstanding) : "—"} caption="Pacotes ativos e concluídos"/>
        <StatCard icon={FiLayers} title="Pacotes com pendência" value={showSummary && financial.data ? financial.data.pendingCount : "—"} caption="Ativos e concluídos com saldo"/>
      </SimpleGrid>
      </>}
      {showSummary && financial.error && <Text role="alert" color="#b4232b" fontSize="12px">{financial.error}</Text>}
      {!profile && <Text fontSize="11px" color="#607873">O período filtra a contratação, não a data do recebimento. Para fluxo de caixa por data, consulte o Financeiro.</Text>}
      {!profile && <HStack gap={3} px={1} mt={2}><Flex w="38px" h="38px" flexShrink={0} bg="#e9f6f1" color="#075749" borderRadius="12px" align="center" justify="center"><FiLayers size={20}/></Flex><Box><Heading as="h2" fontSize={{base:"19px",md:"23px"}} color="#075749" fontWeight="800">Pacotes contratados</Heading><Text fontSize="12px" color="#607873">Os indicadores acompanham os filtros selecionados.</Text></Box></HStack>}
      <PackagesSection profile={profile} count={showSummary ? visible.length : null} total={rows.length}>
        <Flex bg="white" border={profile ? "none" : "1px solid #dbe6e2"} borderRadius={profile ? "8px" : "10px"} p={profile ? 0 : 3} gap={3} align="end" wrap="wrap">
          <Box flex="1 1 200px" minW={0}><Text as="label" htmlFor="private-search" fontSize="11px" fontWeight="600" color="#315650">Buscar</Text><HStack px={2} border="1px solid #cfd9d7" borderRadius="8px" gap={2}><FiSearch color="#78918b"/><Input id="private-search" value={filters.search} onChange={e => change("search", e.target.value)} placeholder={profile ? "Buscar pacote ou participante" : "Aluno, matrícula ou pacote"} h="36px" border="none" px={0} fontSize="12px"/></HStack></Box>
          <Box flex="1 1 140px"><Text as="label" htmlFor="private-status" fontSize="11px" fontWeight="600" color="#315650">Situação</Text><Box as="select" id="private-status" display="block" w="100%" h="38px" px={2} border="1px solid #cfd9d7" borderRadius="8px" fontSize="12px" bg="white" value={filters.status} onChange={e => change("status", e.target.value)}><option value="all">Todas</option><option value="active">Ativos</option><option value="completed">Concluídos</option><option value="cancelled">Cancelados</option></Box></Box>
          {[["from","Contratação de"],["to","Contratação até"]].map(([key,label]) => <Box key={key} flex="1 1 140px"><Text as="label" htmlFor={`private-${key}`} fontSize="11px" color="#315650" fontWeight="600">{label}</Text><Input id={`private-${key}`} type="date" value={filters[key]} onChange={e => change(key,e.target.value)} h="38px" fontSize="12px" borderColor="#cfd9d7"/></Box>)}
          <Button size="sm" variant="outline" onClick={() => setFilters(emptyFilters())}>Limpar filtros</Button>
        </Flex>
        {!periodOK && <Text role="alert" fontSize="12px" color="#b4232b">A data inicial deve ser anterior ou igual à final.</Text>}
        <Box bg="white" border={profile ? "none" : "1px solid #dbe6e2"} borderRadius={profile ? "8px" : "12px"} overflow="hidden" boxShadow={profile ? "none" : "0 3px 12px rgba(7,63,51,0.04)"}>
          {loading ? <Flex align="center" justify="center" gap={2} p={8}><Spinner color="#075749"/><Text fontSize="12px">Carregando contratações...</Text></Flex> : error ? <VStack align="center" p={6}><Text role="alert" color="#b4232b" fontSize="13px" textAlign="center">{error}</Text><Button size="sm" variant="outline" onClick={reload}>Tentar novamente</Button></VStack> : !periodOK ? null : !visible.length ? <Box p={8} textAlign="center"><Text fontSize="13px" fontWeight="600" color="#315650">{rows.length ? "Nenhum pacote corresponde aos filtros." : "Nenhum pacote contratado."}</Text><Text mt={1} fontSize="12px" color="#607873">{rows.length ? "Altere os filtros para visualizar outras contratações." : "Os pacotes aparecerão aqui após a contratação."}</Text></Box> : profile ? <VStack align="stretch" gap={2}>
            {visible.map(row=>{
              const progress=100*row.schedule.completedCount/row.lessonCount;
              const payment=financial.data ? (row.status==="cancelled" ? "Encerrado" : paymentStatusLabel(row.financial.paymentStatus)) : "—";
              const paymentColor=payment==="Quitado" ? "#14833b" : payment==="Pendente" || payment==="Parcial" ? "#a66b00" : "#607873";
              return <Box key={row.id} border="1px solid #e2e8e7" borderRadius="8px" px={3} py={2} minW={0} display="grid" alignItems="center" gap={{base:2,md:3}}
                gridTemplateColumns={{base:"minmax(0,1fr)",sm:"minmax(0,1fr) minmax(0,1fr)",xl:"minmax(0,2fr) minmax(0,1.2fr) minmax(0,1fr) auto auto"}}
                gridTemplateAreas={{base:'"name" "progress" "finance" "status" "action"',sm:'"name status" "progress finance" "action action"',xl:'"name progress finance status action"'}}>
                <HStack gridArea="name" gap={2} minW={0}><Flex w="36px" h="36px" flexShrink={0} bg="#e3f2eb" color="#09695b" borderRadius="8px" align="center" justify="center"><FiLayers size={18}/></Flex><Box minW={0}><Text color="#075749" fontWeight="700" fontSize="13px" overflowWrap="anywhere">{row.name}</Text><Text fontSize="11px" color="#607873">{displayDate(row.contractedOn)} · {row.planId ? "Padrão" : "Personalizado"}</Text></Box></HStack>
                <Box gridArea="progress" minW={0}><Text fontSize="11px" color="#315650">{row.schedule.completedCount}/{row.lessonCount} realizadas</Text><Box role="progressbar" aria-label={`Aulas realizadas de ${row.name}`} aria-valuemin={0} aria-valuemax={row.lessonCount} aria-valuenow={row.schedule.completedCount} h="5px" bg="#e7eceb" borderRadius="full" mt={1} overflow="hidden"><Box h="100%" bg="#09695b" w={`${progress}%`}/></Box></Box>
                <Box gridArea="finance" minW={0}><Text fontSize="13px" fontWeight="600" color="#173c37" overflowWrap="anywhere" title="Valor contratado">{money(row.amount)}</Text><Text fontSize="11px" color={paymentColor}>{payment}</Text></Box>
                <Box gridArea="status" justifySelf={{base:"start",sm:"end"}}><StatusBadge status={row.status}/></Box>
                <Button gridArea="action" justifySelf="end" size="xs" variant="ghost" color="#064e43" aria-label={`Ver detalhes de ${row.name}, contratado em ${displayDate(row.contractedOn)}`} onClick={()=>setSelected(row.id)}>Detalhes <FiChevronRight/></Button>
              </Box>;
            })}
          </VStack> : <Box overflowX="auto"><Box as="table" w="100%" minW="1130px" fontSize="12px" style={{borderCollapse:"collapse"}}><thead><tr>{headers.map(title => <th scope="col" key={title} style={{...cell,background:"#f3f8f6",color:"#315650",fontWeight:700}}>{title}</th>)}</tr></thead><tbody>{visible.map(row => <tr key={row.id} style={{borderTop:"1px solid #e5ece9"}}><td style={cell}><Text color="#075749" fontWeight="700" overflowWrap="anywhere">{row.name}</Text><Text fontSize="10px" color="#607873">{row.planId ? "Padrão" : "Personalizado"}</Text></td><td style={cell}><Participants row={row}/></td><td style={cell}>{displayDate(row.contractedOn)}</td><td style={cell}>{row.lessonCount}</td><td style={cell}>{money(row.amount)}</td><td style={cell}>{financial.data ? money(row.financial.paidAmount) : "—"}</td><td style={cell}>{financial.data && row.status!=="cancelled" ? money(row.financial.outstandingAmount) : "—"}</td><td style={cell}>{financial.data ? (row.status==="cancelled"?"Encerrado":paymentStatusLabel(row.financial.paymentStatus)) : "—"}</td><td style={cell}><StatusBadge status={row.status}/></td><td style={cell}><Button variant="ghost" size="xs" aria-label={`Ver detalhes de ${row.name}`} onClick={() => setSelected(row.id)}><FiEye/> Detalhes</Button></td></tr>)}</tbody></Box></Box>}
        </Box>
      </PackagesSection>
      {profile && showSummary && <Box bg="white" border="1px solid #e2e8e7" borderRadius="8px" overflow="hidden">
        <Flex align="center" px={4} py={3} borderBottom="1px solid #e6ecea"><Heading as="h3" fontSize="16px" color="#062f2b">Próximas aulas</Heading></Flex>
        <Box p={3}>
          {!profileSummary.upcoming.length ? <Text fontSize="12px" color="#607873">Nenhuma aula futura nos pacotes filtrados.</Text> : <VStack align="stretch" gap={2}>
            {profileSummary.upcoming.map(l=><Flex key={`${l.packageId}:${l.id}`} borderTop="1px solid #e5ece9" pt={2} align="center" gap={2} wrap="wrap"><FiCalendar color="#075749"/><Box flex="1" minW={0}><Text fontSize="13px" fontWeight="600">{displayLessonTime(l.startsAt)} – {schoolLocal(l.endsAt).slice(0,10)===schoolLocal(l.startsAt).slice(0,10)?schoolLocal(l.endsAt).slice(11):displayLessonTime(l.endsAt)}</Text><Text fontSize="11px" color="#607873">{l.packageName}</Text></Box><Button size="xs" variant="outline" onClick={()=>setSelected(l.packageId)}>Ver pacote</Button></Flex>)}
          </VStack>}
          <Text mt={2} fontSize="10px" color="#607873">Até cinco próximas aulas; histórico completo nos detalhes do pacote.</Text>
        </Box>
      </Box>}
      {!profile && showSummary && <Text fontSize="11px" color="#607873" role="status">{visible.length} de {rows.length} pacotes</Text>}
    </ProfileContent>
    {purchaseOpen && <PrivateLessonPurchaseDialog requiredParticipantId={participantId} onClose={()=>setPurchaseOpen(false)} onSaved={saved} onUncertain={()=>{setPurchaseOpen(false);setNotice("Confira se a contratação foi gravada antes de tentar novamente.");setFilters(emptyFilters());reload();}}/>}
    {selected && <PackageDetails key={selected} id={selected} onClose={() => setSelected(null)} onChanged={reload}/>}
  </VStack>;
}
