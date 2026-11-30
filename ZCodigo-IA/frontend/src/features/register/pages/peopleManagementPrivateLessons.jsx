import { Box, Button, Flex, Text, VStack } from "@chakra-ui/react";
import { useLocation, useNavigate } from "react-router-dom";
import { FiArrowLeft } from "react-icons/fi";
import StudentProfileHeader from "../../../components/StudentProfileHeader.jsx";
import PrivateLessonsPage from "../../privateLessons/PrivateLessonsPage.jsx";
import { resolveProfileParticipant, profileParticipantId } from "../../privateLessons/privateLessonProfileView.js";

/* EN: Reuse the global module with a mandatory participant scope and the existing profile header.
   PT: Reutiliza o módulo geral com escopo obrigatório do participante e cabeçalho existente. */
export default function PeopleManagementPrivateLessons() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const id = resolveProfileParticipant(state);
  const initial = profileParticipantId(state?.userData?._id || state?.userData?.id) === id ? state?.userData : null;
  return <VStack align="stretch" gap={3} w="100%" minW={0} bg="var(--app-background)" pr={4}>
    <Flex><Button onClick={()=>navigate(-1)} variant="ghost" h="34px" px="4px" color="#174f4a" fontSize="12px" fontWeight="600"><FiArrowLeft/> Voltar</Button></Flex>
    {!id ? <Box bg="white" p={5} borderRadius="8px"><Text role="alert" color="#b4232b" fontSize="13px">Selecione um aluno para consultar as aulas particulares.</Text><Button mt={3} size="sm" variant="outline" onClick={()=>navigate("/PeopleManagement")}>Ir para Usuários</Button></Box> : <>
      <StudentProfileHeader key={id} userId={id} initialUserData={initial} activeTab="Aulas particulares"/>
      <PrivateLessonsPage key={id} participantId={id}/>
    </>}
  </VStack>;
}
