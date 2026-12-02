import { Box, Flex, Text, VStack } from "@chakra-ui/react";

export default function PrivateLessonHistoryEvent({ entry, view }) {
  return <Box p={3} border="1px solid #e1e9e7" borderRadius="8px">
    <Flex justify="space-between" gap={2} wrap="wrap"><Text fontSize="12px" color="#064e43" fontWeight="700">{view.title}</Text><Text fontSize="10px" color="#607873">{entry.at ? new Date(entry.at).toLocaleString("pt-BR") : "—"}</Text></Flex>
    <Text mt={1} fontSize="11px" color="#607873">{view.details}</Text>
    <VStack mt={2} pt={2} borderTop="1px solid #e1e9e7" align="stretch" gap={1}>
      {view.fields.map(field => <Flex key={field.label} justify="space-between" gap={2}><Text fontSize="11px" color="#607873">{field.label}</Text><Text fontSize="11px" fontWeight="600" color="#064e43" textAlign="right">{field.value}</Text></Flex>)}
    </VStack>
    {entry.reason && <Text mt={2} fontSize="11px" color="#80551f">Justificativa: {entry.reason}</Text>}
  </Box>;
}
