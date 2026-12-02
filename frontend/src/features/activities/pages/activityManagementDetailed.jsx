import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { Badge, Avatar, Box, Button, HStack, VStack, Flex, Text, Heading } from "@chakra-ui/react";

//Services
import fieldsServices from "../../../services/settings/fieldsServices.js";
import activitiesServices from "../../../services/activities/activitiesServices.js";
import menusServices from "../../../services/navigation/menusServices.js";

//Components
import CardList from "../../../components/global/cards/CardList.jsx";
import FormTextArea from "../../../components/global/forms/FormTextArea.jsx";
import HandleBack from "../../../components/global/navigation/HandleBack.jsx";
import { toaster } from "../../../components/global/ui/Toaster.jsx";
import HeadingPage from "../../../components/global/navigation/HeadingPage.jsx";

//Utils
import { validateField } from "../../../utils/fieldValidators";
import ActivityTeachersField from "../components/ActivityTeachersField";
import ActivityNavigation from "../components/ActivityNavigation.jsx";
import useActivityContext from "../hooks/useActivityContext.js";
import { getActivityTeacherLabel } from "../../../utils/activityTeachers";

//React Icons
import { FiArrowLeft, FiCalendar, FiCheck, FiFileText } from "react-icons/fi";
import { TbUserSquareRounded } from "react-icons/tb";
import { LiaGraduationCapSolid } from "react-icons/lia";

//Formatters
import {
  formatCPF,
  formatDate,
  formatName,
  formatRG,
  formatProperNoun,
} from "../../../utils/formatters";

export default function ActivityManagementDetailed() {
  const [formData, setFormData] = useState({});
  const [listActive, setListActive] = useState(1);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { activityData: selectedActivity, activityLoading, activityError } = useActivityContext();
  const activityData = selectedActivity;
  const currentMode = location.state?.currentMode ||
    (location.pathname.endsWith("/add") ? "A" : location.pathname.endsWith("/view") ? "V" : selectedActivity ? "E" : undefined);


  const {
    addActivity,
    getActivityNextMat,
    updateActivity,
    refetchActivities,
    activityNextMat,
  } = activitiesServices();

  const {
    getFieldsByTitle,
    fieldsList
  } = fieldsServices();

  const {
    getMenus,
    refetchMenus,
    menusList
  } = menusServices();

  const isViewMode = currentMode === "V";
  const isEditMode = currentMode === "E";
  const isAddMode = currentMode === "A";

  // ============================================================
  // CARREGA MENUS
  // ============================================================

  useEffect(() => {

    if (refetchMenus) {
      getMenus();
    }

  }, [refetchMenus]);

  const listItems = {
    1: "Cadastrais",
  };

  const initializeFormData = () => {
    const initialData = {};

    fieldsList.forEach((field) => {
      switch (field.field) {
        case "activity_mat":
          initialData[field.field] = activityNextMat || "";
          break;
        default:
          // Inicializa com string vazia para garantir que o campo exista
          initialData[field.field] = "";
      }
    });

    return initialData;
  };

  useEffect(() => {
    getFieldsByTitle("activities");
  }, []);

  useEffect(() => {
    if (isAddMode && refetchActivities) getActivityNextMat();
  }, [isAddMode, refetchActivities]);

  useEffect(() => {
    if (!isAddMode && activityData) {
      setFormData({ ...activityData });
    } else if (isAddMode) {
      setFormData(initializeFormData());
    }
  }, [isAddMode, activityData, activityNextMat, fieldsList]);

  //Valida os campos
  const validateFields = (fieldsList, formData) => {
    const newErrors = {};

    fieldsList.forEach((field) => {
      const value = formData[field.field];
      const errors = field.field === "activity_teachers"
        ? (field.required && (!Array.isArray(value) || value.length === 0) ? ["Selecione ao menos um professor."] : [])
        : validateField(field, value);

      if (errors.length > 0) {
        newErrors[field.field] = errors.join(", ");
      }
    });

    return newErrors;
  };

  //Aparece o toast
  const showSnackbar = (message, type = "error") => {
    toaster.create({
      title: message,
      type: type,
      duration: 4000,
    });
  };

  // Verifica a mudança dos inputs
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  //Função para voltar a tela
  const handleBack = (e) => {
    e.preventDefault();
    navigate(-1);
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();

    const validationErrors = validateFields(fieldsList, formData);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);

      const fields = Object.keys(validationErrors)
        .map((key) => fieldsList.find((f) => f.field === key)?.title)
        .join(", ");

      if (fields.length <= 50) {
        showSnackbar(
          `Preencha todos os campos corretamente : ${fields}`,
          "error"
        );
      } else {
        showSnackbar(`Preencha todos os campos corretamente!`, "error");
      }
      return;
    }

    // Garante que todos os campos estejam presentes antes de enviar
    const completeFormData = { ...formData };
    delete completeFormData.activity_teacher_names;
    delete completeFormData.activity_teacher_details;

    // Verifica se algum campo da fieldsList está faltando e adiciona com valor vazio
    fieldsList.forEach((field) => {
      if (!(field.field in completeFormData)) {
        completeFormData[field.field] = "";
      }
    });

    if (saving) return;
    setSaving(true);
    try {
      if (currentMode === "A") {
        await addActivity(completeFormData);
        showSnackbar("Atividade adicionada com sucesso!", "success");
      } else {
        const updateData = {};
        Object.keys(completeFormData).forEach(key => {
          if (JSON.stringify(completeFormData[key]) !== JSON.stringify(activityData?.[key]))
            updateData[key] = completeFormData[key];
        });
        if (Object.keys(updateData).length === 0) {
          showSnackbar("Nenhum dado foi atualizado", "error"); return;
        }
        await updateActivity(formData._id, updateData);
        showSnackbar("Atividade atualizada com sucesso!", "success");
      }
      setErrors({});
      navigate(-1);
    } catch (error) {
      showSnackbar(error.message || "Não foi possível salvar a atividade.", "error");
    } finally { setSaving(false); }
  };

  const pageMenus = menusList
    .filter(
      (menu) =>
        menu.pageId === "activitiesManagement"
    )
    .sort((a, b) => {

      if (a.order === 0) return 1;

      if (b.order === 0) return -1;

      return a.order - b.order;

    });

  return (
    <VStack gap={3} align="stretch" width="100%" minWidth={0} bg="var(--app-background) paddingRight={4}">

      {/* TÍTULO */}
      <Flex>
        <Flex>
          <Button onClick={() => navigate(-1)} alignSelf="flex-start" variant="ghost" h="34px" px="4px" color="#174f4a" fontSize="12px" fontWeight="600" borderRadius="6px">
            <FiArrowLeft /> Voltar
          </Button>
          <Flex align="center" gap={3} marginLeft={12}>
            <Flex w="36px" h="36px" borderRadius="full" bg="#0b6b5b" color="white" align="center" justify="center" flexShrink={0}>
              <LiaGraduationCapSolid size={18} />
            </Flex>
            <Box>
              <Heading as="h1" fontSize={{ base: "16px", md: "20px" }} fontWeight="700" lineHeight="1.1" color="#062f2b">
                Visão geral
              </Heading>
            </Box>
          </Flex>
        </Flex>

      </Flex>

      {/* CABEÇALHO */}
      <Box
        bg="white"
        borderWidth="1px"
        borderColor="gray.200"
        borderRadius="8px"
        overflow="hidden"
        width="100%"
      >

        {/* CABEÇALHO */}
        {!isAddMode && (
          <Flex px={{ base: 3, md: 4 }} py={4} gap={4} justify="flex-start" align={{ base: "flex-start", lg: "center" }} direction={{ base: "column", lg: "row" }}>

            {/* DADOS DO ALUNO */}
            <HStack gap={4} minW={0}>
              {/*
              <Avatar.Root w={{ base: "64px", md: "76px" }} h={{ base: "64px", md: "76px" }} flexShrink={0}>
                <Avatar.Fallback name={formData.user_name || formData.name || "Usuário"} />
                {(formData.user_photo || formData.photo) && (
                  <Avatar.Image src={formData.user_photo || formData.photo} />
                )}
              </Avatar.Root>
              */}

              <Box minW={0}>
                <Heading fontSize="xl" lineHeight="1.2" color="#003b36" fontWeight="700">
                  {formatName(formData.activity_title || formData.title || "Atividade")}
                </Heading>
                <Text mt="5px" fontSize="12px" color="#60777c">
                  MAT: {formData.activity_mat || "-"}
                </Text>
                <Text fontSize="11px" color="#60777c" mt={2}>Professores: {getActivityTeacherLabel(formData)}</Text>
                <Badge mt="8px" px="9px" py="4px" borderRadius="999px" bg={Number(formData.activity_active) === 1 ? "#dff5e6" : "#edf1f2"} color={Number(formData.activity_active) === 1 ? "#14833b" : "#637673"} fontSize="10px">
                  <FiCheck /> {Number(formData.activity_active) === 1 ? "Turma ativa" : "Turma inativa"}
                </Badge>
              </Box>
            </HStack>
          </Flex>
        )}

        {/* NAVEGAÇÃO ENTRE AS TELAS DA TURMA */}
        {!isAddMode && <ActivityNavigation activeTab="Visão geral" activityData={activityData || formData} />}
        {activityLoading && <Text px={4} py={2} color="#607873" fontSize="12px">Carregando dados da turma...</Text>}
        {activityError && <Text px={4} py={2} color="red.600" fontSize="12px">{activityError}</Text>}

        {/* FORMULÁRIO */}
        <Box
          as="form"
          id="people-management-form"
          onSubmit={handleSubmitForm}
          autoComplete="off"
          mt={5}
          px={1}
        >
          <input
            type="text"
            name="fakeusernameremembered"
            style={{ display: "none" }}
            autoComplete="username"
          />

          <input
            type="password"
            name="fakepasswordremembered"
            style={{ display: "none" }}
            autoComplete="new-password"
          />

          {/* TÍTULO PARA NOVO CADASTRO */}
          <Box p={{ base: 3, md: 4 }}>
            {isAddMode && (
              <>
                <Heading fontSize="19px" color="#062f2b">Nova turma</Heading>
                <Text mt="4px" fontSize="11px" color="#60777c">Preencha os dados para cadastrar uma nova turma.</Text>
              </>

            )}

            {isEditMode && (
              <>
                <Heading fontSize="19px" color="#062f2b">Visão geral</Heading>
                <Text mt="4px" fontSize="11px" color="#60777c">Veja todas as informações da turma.</Text>
              </>

            )}

            {/* SEÇÕES DOS CAMPOS */}
            {pageMenus.map((menu) => {

              const menuFields = fieldsList.filter(
                (field) =>
                  Number(field.folder) ===
                  Number(menu.order)
              );

              if (menuFields.length === 0) {
                return null;
              }

              return (
                <Box
                  key={menu._id}
                  mb={8}
                  bg="white"
                  mt={4}
                >
                  {/* TÍTULO DA SEÇÃO */}
                  <HStack
                    gap={3}
                    mb={5}
                    align="center"
                  >
                    <Text
                      fontSize="md"
                      fontWeight="700"
                      color="#1a1a1a"
                      whiteSpace="nowrap"
                    >
                      {menu.name}
                    </Text>

                    <Box
                      flex="1"
                      height="1px"
                      bg="gray.200"
                    />
                  </HStack>

                  {/* CAMPOS */}
                  <Flex
                    gap={5}
                    rowGap={5}
                    flexWrap="wrap"
                  >
                    {menuFields.map((field) => {

                      if (field.dependsOn) {
                        const {
                          field: dependsField,
                          value
                        } = field.dependsOn;

                        if (
                          formData[dependsField] !== value
                        ) {
                          return null;
                        }
                      }

                      return (
                        <Box
                          key={field._id}
                          w={{ base: "100%", md: "auto" }}
                        >
                          {field.field === "activity_teachers" ? <ActivityTeachersField
                            field={field}
                            value={formData.activity_teachers}
                            details={formData.activity_teacher_details}
                            mode={currentMode}
                            onChange={handleChange}
                            error={errors.activity_teachers}
                          /> : <FormTextArea
                            field={field}
                            addMode={isAddMode}
                            viewMode={isViewMode}
                            handleChange={handleChange}
                            data={formData}
                            currentMode={currentMode}
                            nextMat={activityNextMat}
                            errors={errors}
                            //dateRegister={formattedDate}
                          />}
                        </Box>
                      );
                    })}
                  </Flex>
                </Box>
              );
            })}
          </Box>

          {/* BOTÕES INFERIORES NO MOBILE */}
          {/* AÇÕES DO FORMULÁRIO */}
          {!isViewMode && (
            <HStack position="absolute" right={{ base: "12px", md: "16px" }} bottom="12px" gap={2} zIndex={2}>
              {!isEditMode && (
                <Button h="36px" px={7} bg="white" color="#405a57" border="1px solid #ccd8d6" borderRadius="6px" fontSize="12px" fontWeight="600" type="button" onClick={handleBack} _hover={{ bg: "#f4f7f6" }}>
                  Cancelar
                </Button>
              )}
              <Button h="36px" px={7} bg="#0b6b5b" color="white" borderRadius="6px" fontSize="12px" fontWeight="600" type="submit" loading={saving} disabled={saving} _hover={{ bg: "#08594c" }}>
                Salvar
              </Button>
            </HStack>
          )}
        </Box>

      </Box>


    </VStack>
  );
}
