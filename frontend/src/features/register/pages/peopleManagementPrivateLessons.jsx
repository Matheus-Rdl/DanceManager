import { Box, Button, Text, VStack } from "@chakra-ui/react";
import { useLocation, useNavigate } from "react-router-dom";
import { FiCalendar, FiPlus, FiRefreshCw } from "react-icons/fi";
import StudentPageHeader, { StudentPageAction, StudentPageSecondaryAction } from "../../../components/global/people/StudentPageHeader.jsx";
import StudentProfileHeader from "../../../components/global/people/StudentProfileHeader.jsx";
import PrivateLessonsPage from "../../privateLessons/pages/PrivateLessonsPage.jsx";
import { resolveProfileParticipant, profileParticipantId } from "../../privateLessons/utils/privateLessonProfileView.js";

/* EN: Reuse the global module with a mandatory participant scope and the existing profile header.
   PT: Reutiliza o módulo geral com escopo obrigatório do participante e cabeçalho existente. */
export default function PeopleManagementPrivateLessons() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const id = resolveProfileParticipant(state);
  const initial = profileParticipantId(state?.userData?._id || state?.userData?.id) === id ? state?.userData : null;
  const renderHeader = ({ reload, openPurchase, loading, error } = {}) => (
    <StudentPageHeader
      title="Aulas particulares"
      subtitle="Acompanhe os pacotes e aulas deste aluno"
      icon={FiCalendar}
      onBack={() => navigate(-1)}
      actions={id && <>
        <StudentPageSecondaryAction disabled={loading} onClick={reload}><FiRefreshCw /> Atualizar</StudentPageSecondaryAction>
        <StudentPageAction disabled={loading || !!error} onClick={openPurchase}><FiPlus /> Novo pacote</StudentPageAction>
      </>}
    />
  );
  return (
    <VStack align="stretch" gap={3} w="100%" minW={0} bg="var(--app-background)" pr={4}>
      {!id ? <>
        {renderHeader()}
        <Box bg="white" p={5} borderRadius="8px"><Text role="alert" color="#b4232b" fontSize="13px">Selecione um aluno para consultar as aulas particulares.</Text><Button mt={3} size="sm" variant="outline" onClick={() => navigate("/PeopleManagement")}>Ir para Usuários</Button></Box>
      </> : <PrivateLessonsPage key={id} participantId={id} renderProfileHeader={actions => <>
        {renderHeader(actions)}
        <StudentProfileHeader key={id} userId={id} initialUserData={initial} activeTab="Aulas particulares" />
      </>} />}
    </VStack>
  );
}
