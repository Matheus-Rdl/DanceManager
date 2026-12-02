import { useFieldOptions } from "../../../../utils/userSelectOptions.js";
import { getActivityTeacherLabel } from "../../../../utils/activityTeachers.js";
import { useEffect } from "react";
import { Box, Heading, Text } from "@chakra-ui/react";
import { selectOptions } from "../../../../utils/userSelectOptions.js";
import usersServices from "../../../../services/people/usersServices.js";

export default function CardActivitySelect({ data }) {
  useFieldOptions();
  const { getUsersByActivity, userListActivies, refetchUsers } = usersServices();

  useEffect(() => {
    if (refetchUsers) {
      getUsersByActivity(data.activity_mat);
    }
  }, [refetchUsers]);

  const getSelectOptions = (fieldName) => {
    return selectOptions?.[fieldName] || {};
  };

  const getFormattedValue = (fieldName, value) => {
    if (!fieldName || value === undefined || value === null) return "";
    const options = getSelectOptions(fieldName);
    return options?.[value] || value || "";
  };

  return (
    <Box
      borderRadius="md"
      borderWidth="3px"
      borderColor="brand.primary"
      p={4}
      color="gray.600"
    >
      <Heading as="h1" size="md" pb="1px" mb={2}>
        {data.activity_title}
      </Heading>
      <Text fontSize="sm" color="#0b6b5b" mb={1}>Professores: {getActivityTeacherLabel(data)}</Text>
      <Text fontSize="md" mb={1}>
        Quantidade de usuários: <strong>{userListActivies.length}</strong>
      </Text>
      <Text fontSize="md" mb={1}>
        Inicio: <strong>{data.activity_time_start}</strong> - Fim <strong>{data.activity_time_end}</strong>
      </Text>
      <Text fontSize="md" mb={0}>
        {Array.isArray(data.activity_days)
          ? data.activity_days
              .map((day) => getFormattedValue("activity_days", day).slice(3))
              .join(" | ")
          : getFormattedValue("activity_days", data.activity_days).slice(3)}
      </Text>
    </Box>
  );
}