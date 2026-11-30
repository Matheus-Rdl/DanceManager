import { validatePaymentSummary } from "./privateLessonPaymentForm.js";
import { paymentStatusLabel } from "./privateLessonFinancialView.js";
import { money } from "./privateLessonPackagesView.js";

/* Usa somente resumos confirmados; não confunde saldo dispensado com dívida. */
export function detailFinancial(pkg,summary) {
  try {
    const f=validatePaymentSummary(summary);
    if(f.contractedAmount!==pkg.amount)return null;
    return {received:f.paidAmount,outstanding:pkg.status==="cancelled"?0:f.outstandingAmount,status:pkg.status==="cancelled"?"Encerrado":paymentStatusLabel(f.paymentStatus),count:f.paymentCount,refundCount:f.refundCount??0,refundAmount:f.refundedAmount??0};
  } catch {return null;}
}
export function detailProgress(pkg,schedule) {
  if(!schedule||schedule.packageId!==pkg.id||schedule.lessonCount!==pkg.lessonCount||schedule.packageStatus!==pkg.status||!Number.isSafeInteger(schedule.completedCount)||schedule.completedCount<0||schedule.completedCount>pkg.lessonCount||!Number.isSafeInteger(pkg.lessonCount)||pkg.lessonCount<1)return null;
  return {completed:schedule.completedCount,total:pkg.lessonCount,percent:schedule.completedCount/pkg.lessonCount*100};
}
export function receiptDescription(pkg,summary) {
  const f=detailFinancial(pkg,summary);
  if(!f)return "Resumo financeiro indisponível";
  return `${f.count} pagamento(s) · ${money(f.received)} líquido(s) · ${f.status}${f.refundCount?` · ${f.refundCount} devolução(ões)`:""}`;
}

/* Apenas uma tela do diálogo por vez. Não navega durante gravações. */
export function nextDetailView(current,target,{busy=false,cancelPending=false}={}) {
  const views=["details","schedule","payments"];
  if(!views.includes(current)||!views.includes(target)||busy||(cancelPending&&target!=="details"))return current;
  return target;
}
/* Se houver duas operações antigas pendentes, ambas continuam recuperáveis. */
export function detailPanelLocks({scheduleBusy=false,paymentBusy=false,cancelBusy=false,schedulePending=false,paymentPending=false,cancelPending=false}={}) {
  return {
    schedule:paymentBusy||cancelBusy||cancelPending||(paymentPending&&!schedulePending),
    payments:scheduleBusy||cancelBusy||cancelPending||(schedulePending&&!paymentPending),
    cancellation:paymentBusy||scheduleBusy||schedulePending||paymentPending
  };
}
