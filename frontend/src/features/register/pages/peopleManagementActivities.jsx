import { getActivityTeacherLabel } from "../../../utils/activityTeachers";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Badge, Box, Flex, Heading, SimpleGrid, Text, VStack } from "@chakra-ui/react";
import { FiCalendar, FiClock, FiPlus, FiUsers } from "react-icons/fi";
import { TbUserSquareRounded } from "react-icons/tb";
import activitiesServices from "../../../services/activities/activitiesServices.js";
import DialogAddActivity from "../dialogs/DialogAddActivity.jsx";
//Components
import StudentProfileHeader from "../../../components/global/people/StudentProfileHeader.jsx";
import StudentPageHeader, { StudentPageAction } from "../../../components/global/people/StudentPageHeader.jsx";
/* Dias cadastrados no banco: 1 = segunda-feira. */
const DAYS = { 1: "Segunda-feira", 2: "Terça-feira", 3: "Quarta-feira", 4: "Quinta-feira", 5: "Sexta-feira", 6: "Sábado", 7: "Domingo" };
const dayLabel = (day) => DAYS[Number(day)] || "Dia não informado";
const getMat = (activity) => String(activity?.activity_mat || "");
const getTeacher = getActivityTeacherLabel;
const timeLabel = (activity) => `${activity.activity_time_start || "--:--"} às ${activity.activity_time_end || "--:--"}`;
/* Converte o horário em minutos para calcular a carga semanal. */
const duration = (activity) => {
  const start = String(activity.activity_time_start || "").split(":").map(Number);
  const end = String(activity.activity_time_end || "").split(":").map(Number);
  if (start.length !== 2 || end.length !== 2 || [...start, ...end].some(Number.isNaN)) return 0;
  return Math.max(0, end[0] * 60 + end[1] - start[0] * 60 - start[1]);
};
export default function PeopleManagementActivities() {
  const location = useLocation();
  const navigate = useNavigate();
  const { userData, userId } = location.state || {};
  const { getActivitiesByMat, userActivitiesList = [], refetchActivities } = activitiesServices();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [enrolledMats, setEnrolledMats] = useState(() => userData?.user_activities || []);
  /* Mantém as matrículas sincronizadas após salvar no diálogo. */
  useEffect(() => { setEnrolledMats(userData?.user_activities || []); }, [userData]);
  useEffect(() => { if (refetchActivities && enrolledMats.length) getActivitiesByMat(enrolledMats); }, [refetchActivities, enrolledMats]);
  const activities = useMemo(() => userActivitiesList.filter((item) => enrolledMats.map(String).includes(getMat(item))).sort((a, b) => Number(a.activity_days) - Number(b.activity_days) || String(a.activity_time_start).localeCompare(String(b.activity_time_start))), [userActivitiesList, enrolledMats]);
  const uniqueDays = new Set(activities.map((a) => String(a.activity_days)).filter((d) => DAYS[Number(d)])).size;
  const totalMinutes = activities.reduce((sum, activity) => sum + duration(activity), 0);
  /* Atualiza a lista local e solicita as atividades vinculadas novamente. */
  const handleSavedActivities = (mats) => { setEnrolledMats([...mats]); if (mats.length) getActivitiesByMat(mats); };
  return (
    <VStack gap={3} align="stretch" width="100%" minW={0} bg="var(--app-background)" paddingRight={4}>
      <StudentPageHeader
        title="Turmas"
        subtitle="Atividades do aluno"
        icon={TbUserSquareRounded}
        onBack={() => navigate(-1)}
        actions={<StudentPageAction disabled={!userData} onClick={() => setDialogOpen(true)}><FiPlus /> Gerenciar atividades</StudentPageAction>}
      />
      <StudentProfileHeader
        userId={userId}
        activeTab="Turmas"
      />
      <Box bg="white" border="1px solid #d7e2df" borderRadius="8px" overflow="hidden">
        <Flex align="center" px={4} py={3} borderBottom="1px solid #e6ecea">
          <Heading fontSize="16px" color="#062f2b">Informações das turmas</Heading>
        </Flex>
        <VStack align="stretch" gap={3} p={3}>
          {/* Indicadores calculados com as turmas retornadas pelo serviço. */}
          <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3}>
            {[{ title: "Turmas matriculadas", value: activities.length, icon: FiUsers }, { title: "Dias na semana", value: uniqueDays, icon: FiCalendar }, { title: "Carga semanal", value: `${Math.floor(totalMinutes / 60)}h${totalMinutes % 60 ? ` ${totalMinutes % 60}min` : ""}`, icon: FiClock }].map(({ title, value, icon: Icon }) => (
              <Flex key={title} bg="#f3f7f6" border="1px solid #e2e8e7" borderRadius="8px" p={3} align="flex-start" gap={2}>
                <Flex color="#174f4a" mt={1}><Icon size={18} /></Flex>
                <Box minW={0}><Text fontSize="10px" color="#60777c">{title}</Text><Text fontSize="20px" fontWeight="800" color="#174f4a">{value}</Text></Box>
              </Flex>
            ))}
          </SimpleGrid>
          <Box border="1px solid #e2e8e7" borderRadius="8px" overflow="hidden">
            <Flex align="center" px={4} py={3} borderBottom="1px solid #e6ecea">
              <Box><Heading fontSize="16px" color="#062f2b">Atividades matriculadas</Heading><Text fontSize="11px" color="#60777c">Consulte dias, horários e professores</Text></Box>
            </Flex>
            {!userData ? <Box p={8}><Text color="#60777c" fontSize="12px">Nenhum aluno selecionado.</Text></Box> : activities.length === 0 ? (
              <VStack py={8} px={3} gap={2} textAlign="center">
                <Box color="#60777c"><FiUsers size={24} /></Box>
                <Heading fontSize="16px" color="#062f2b">Nenhuma turma matriculada</Heading>
                <Text fontSize="12px" color="#60777c">Este aluno ainda não possui atividades.</Text>
              </VStack>
            ) : (
              <SimpleGrid columns={{ base: 1, md: 2 }} gap={3} p={3}>
                {activities.map((activity, index) => <Box key={activity._id || getMat(activity) || index} border="1px solid #e2e8e7" borderRadius="8px" p={3}>
                  <Flex justify="space-between" align="start" gap={2}><Box><Text fontWeight="700" fontSize="13px" color="#063f39">{activity.activity_title || "Atividade"}</Text><Text fontSize="10px" color="#60777c">Turma {getMat(activity) || "-"}</Text></Box><Badge bg="#dff5e6" color="#14833b" borderRadius="full" fontSize="10px">Matriculado</Badge></Flex>
                  <Flex mt={3} gap={3} wrap="wrap"><Text fontSize="11px" color="#506a67"><FiCalendar style={{ display: "inline" }} /> {dayLabel(activity.activity_days)}</Text><Text fontSize="11px" color="#506a67"><FiClock style={{ display: "inline" }} /> {timeLabel(activity)}</Text></Flex>
                  <Text mt={2} fontSize="11px" color="#506a67">Professor: {getTeacher(activity)}</Text>
                </Box>)}
              </SimpleGrid>
            )}
          </Box>
        </VStack>
      </Box>
      {userData && <DialogAddActivity open={dialogOpen} onClose={() => setDialogOpen(false)} userData={{ ...userData, user_activities: enrolledMats }} onSaved={handleSavedActivities} />}
    </VStack>
  );
}
