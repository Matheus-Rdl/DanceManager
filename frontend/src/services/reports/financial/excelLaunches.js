import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { getFinancialLaunchExportRows } from "./financialLaunchRows.js";

/* EN: Use the same workbook style as Movements and Receipts, with separate planned and realized amounts.
   PT: Usa o mesmo padrão de planilha de Movimentações e Mensalidades, separando os valores previstos e realizados. */
export async function generateExcelLaunches({ items = [], accounts = [], kind, from, to }) {
  const rows = getFinancialLaunchExportRows(items, accounts, kind);
  if (!rows.length) throw new Error("Nenhum lançamento disponível para exportação.");
  const expense = kind === "expense", name = expense ? "Despesas" : "Proventos";
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "DanceManager";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "Descrição", key: "description", width: 48 },
    { header: "Categoria", key: "category", width: 26 },
    { header: "Responsável", key: "initiator", width: 23 },
    { header: "Competência", key: "reference", width: 16 },
    { header: "Vencimento", key: "dueDate", width: 17 },
    { header: "Valor previsto", key: "expectedAmount", width: 21 },
    { header: "Situação", key: "status", width: 17 },
    { header: expense ? "Valor pago" : "Valor recebido", key: "realizedAmount", width: 21 },
    { header: expense ? "Data do pagamento" : "Data do recebimento", key: "settledDate", width: 24 },
    { header: "Forma de pagamento", key: "method", width: 24 },
    { header: "Conta financeira", key: "accountName", width: 25 },
    { header: "Origem", key: "source", width: 30 },
    ...(expense ? [{ header: "Recorrente", key: "recurrence", width: 16 }] : []),
    { header: "Observações", key: "notes", width: 48 },
    { header: "ID da conta", key: "accountId", width: 39 },
    { header: "ID do lançamento", key: "id", width: 39 }
  ];
  const header = sheet.getRow(1);
  header.height = 27;
  header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF064E43" } };
  header.alignment = { vertical: "middle", horizontal: "left" };
  for (const item of rows) {
    const row = sheet.addRow(item);
    row.height = 21;
    row.alignment = { vertical: "middle" };
    if (row.number % 2 === 0) row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F8F7" } };
  }
  for (const key of ["dueDate", "settledDate"]) sheet.getColumn(key).numFmt = "dd/mm/yyyy";
  for (const key of ["reference", "accountId", "id"]) sheet.getColumn(key).numFmt = "@";
  for (const key of ["expectedAmount", "realizedAmount"]) {
    sheet.getColumn(key).numFmt = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
    sheet.getColumn(key).alignment = { horizontal: "right", vertical: "middle" };
  }
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: sheet.columns.length } };
  const buffer = await workbook.xlsx.writeBuffer();
  const suffix = `${from || "inicio"}_a_${to || "fim"}`.replace(/[^\dA-Za-z_\-]/g, "");
  saveAs(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${name}_${suffix}.xlsx`);
}
