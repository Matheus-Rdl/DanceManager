import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { getFinancialReceiptExportRows, receiptExcelDate } from "./financialReceiptRows.js";

/* EN: Match the Movements XLSX style and export all filtered payments, not the current page.
   PT: Segue o padrão XLSX de Movimentações e exporta todos os pagamentos filtrados, não apenas a página atual. */
export async function generateExcelReceipts({ payments = [], accounts = [], from, to }) {
  const rows = getFinancialReceiptExportRows(payments, accounts);
  if (!rows.length) throw new Error("Nenhum pagamento disponível para exportação.");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "DanceManager";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Mensalidades", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "Data do pagamento", key: "date", width: 21 },
    { header: "Aluno", key: "student", width: 36 },
    { header: "Matrícula", key: "registration", width: 16 },
    { header: "Competência", key: "reference", width: 16 },
    { header: "Plano", key: "plan", width: 27 },
    { header: "Forma de pagamento", key: "method", width: 24 },
    { header: "Conta financeira", key: "accountName", width: 25 },
    { header: "Valor recebido", key: "amount", width: 21 },
    { header: "ID da conta", key: "accountId", width: 39 },
    { header: "ID do pagamento", key: "paymentId", width: 39 }
  ];
  const header = sheet.getRow(1);
  header.height = 27;
  header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF064E43" } };
  header.alignment = { vertical: "middle", horizontal: "left" };
  for (const item of rows) {
    const row = sheet.addRow({ ...item, date: receiptExcelDate(item.date) });
    row.height = 21;
    row.alignment = { vertical: "middle" };
    if (row.number % 2 === 0) row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F8F7" } };
  }
  sheet.getColumn("date").numFmt = "dd/mm/yyyy";
  sheet.getColumn("registration").numFmt = "@";
  sheet.getColumn("reference").numFmt = "@";
  sheet.getColumn("amount").numFmt = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
  sheet.getColumn("amount").alignment = { horizontal: "right", vertical: "middle" };
  sheet.autoFilter = { from: "A1", to: `J${rows.length + 1}` };
  const buffer = await workbook.xlsx.writeBuffer();
  const suffix = `${from || "inicio"}_a_${to || "fim"}`.replace(/[^\dA-Za-z_\-]/g, "");
  saveAs(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `Mensalidades_${suffix}.xlsx`);
}
