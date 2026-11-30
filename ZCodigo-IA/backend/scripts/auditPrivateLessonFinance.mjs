import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import mongoose from "mongoose";
import { auditPrivateLessonFinance } from "../src/modules/privateLessonPayments/privateLessonFinancialAudit.js";

/* EN: Explicit read-only diagnostic; no startup routines, indexes or model writes.
   PT: Diagnóstico explícito de leitura; sem rotinas de inicialização, índices ou gravações. */
config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });
async function main() {
  if (process.argv.length !== 2) throw new Error("Uso: node scripts/auditPrivateLessonFinance.mjs");
  if (!process.env.MONGO_CS || !process.env.MONGO_DB_NAME?.trim()) throw new Error("Configure MONGO_CS e MONGO_DB_NAME.");
  const schoolId = process.env.SCHOOL_ID || "default";
  console.log(`Banco: ${process.env.MONGO_DB_NAME} | Escola: ${schoolId} | SOMENTE LEITURA`);
  await mongoose.connect(process.env.MONGO_CS, { dbName: process.env.MONGO_DB_NAME, autoIndex: false, autoCreate: false });
  const db = mongoose.connection.db, session = await mongoose.startSession();
  try {
    let result;
    /* EN: Sequential snapshot reads ensure a concurrent receipt does not look like a missing link.
       PT: Leituras sequenciais no mesmo snapshot evitam falsos alertas durante recebimentos simultâneos. */
    await session.withTransaction(async () => {
      const packages = await db.collection("privateLessonPackages").find({ schoolId }, { session, projection: { _id: 0, id: 1, schoolId: 1, name: 1, amount: 1, status: 1, payments: 1, refunds: 1 } }).toArray();
      const revenues = await db.collection("revenues").find({ schoolId, sourceType: "privateLesson" }, { session }).toArray();
      const expenses = await db.collection("expenses").find({ schoolId, sourceType: "privateLessonRefund" }, { session }).toArray();
      result = auditPrivateLessonFinance({ schoolId, packages, revenues, expenses });
    }, { readConcern: { level: "snapshot" }, readPreference: "primary" });
    console.log(`Pacotes: ${result.packageCount} | Recebimentos: ${result.paymentCount} | Devoluções: ${result.refundCount}`);
    console.log(`Proventos vinculados: ${result.revenueCount} | Despesas vinculadas: ${result.expenseCount}`);
    for (const { code, id, packageId } of result.issues) console.log(`${code} | ID: ${id ?? "—"}${packageId ? ` | Pacote: ${packageId}` : ""}`);
    console.log(`Inconsistências: ${result.issues.length}. Nenhum registro alterado.`);
    if (result.issues.length) process.exitCode = 2;
  } finally { await session.endSession(); }
}
try { await main(); }
catch { console.error("Não foi possível concluir a auditoria. Confira a conexão, permissões e suporte a transações; nenhum registro foi alterado."); process.exitCode = 1; }
finally { await mongoose.disconnect(); }
