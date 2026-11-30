import { lessonError, lessonSummary } from "../privateLessons/privateLessonsRules.js";
import { isValidLessonInterval } from "../../models/privateLessonRules.js";
import { paymentSummary } from "../../models/privateLessonPaymentRules.js";
import { randomUUID } from "node:crypto";
import { createPackageFields, packageError, participantFilter, packageListFilters, updatePackageFields } from "./privateLessonPackagesRules.js";
import { createPlanFields, validPlanId } from "../privateLessonPlans/privateLessonPlansRules.js";

/* EN: One purchase is persisted for all participants; no finance or lesson documents are created here.
   PT: Persiste uma contratação para todos os participantes; não cria documentos financeiros ou aulas aqui. */
export default class PrivateLessonPackagesDataAccess {
  constructor({ model, lessonModel, planModel, userModel, resolveSchoolId, makeId = randomUUID, clock = () => new Date().toISOString() }) {
    Object.assign(this, { model, lessonModel, planModel, userModel, resolveSchoolId, makeId, clock });
  }

  /* EN: Resolve names in one scoped query and expose only identifiers, names and enrollment numbers.
     PT: Resolve nomes em uma consulta por escola e expõe somente identificadores, nomes e matrículas. */
  async withParticipants(rows, schoolId) {
    const ids = [...new Set(rows.flatMap(row => row.participantIds))];
    const users = ids.length ? await this.userModel.find(participantFilter(schoolId, ids))
      .setOptions({ strictQuery: false }).select("_id user_name user_mat").lean() : [];
    const byId = new Map(users.map(user => [String(user._id).toLowerCase(), user]));
    return rows.map(row => ({ ...row, participants: row.participantIds.map(id => {
      const user = byId.get(id);
      return { id, name: user?.user_name ?? null, registration: user?.user_mat ?? null, available: Boolean(user) };
    }) }));
  }

  /* EN: Offer only scoped participant identifiers, names and enrollment numbers.
     PT: Disponibiliza apenas identificadores, nomes e matrículas da escola. */
  async listParticipants() {
    const schoolId = this.resolveSchoolId();
    const { _id, ...scope } = participantFilter(schoolId, []);
    const users = await this.userModel.find(scope).setOptions({ strictQuery: false })
      .select("_id user_name user_mat").sort({ user_name: 1, _id: 1 }).lean();
    return users.map(user => ({ id: String(user._id).toLowerCase(), name: user.user_name ?? null, registration: user.user_mat ?? null }));
  }

  async list(query = {}) {
    const schoolId = this.resolveSchoolId();
    const rows = await this.model.find({ schoolId, ...packageListFilters(query) })
      .sort({ contractedOn: -1, createdAt: -1, id: 1 }).lean();
    /* EN: Return one derived financial summary per package, not the complete receipt journal.
       PT: Retorna um resumo financeiro calculado por pacote, sem o histórico integral de recebimentos. */
    const schedules = query.includeSchedule === "true" ? await this.profileSchedules(rows, schoolId) : null;
    return this.withParticipants(rows.map(row => {
      const financial = paymentSummary(row);
      const { payments, refunds, ...publicRow } = row;
      return { ...publicRow, financial, ...(schedules ? { schedule: schedules.get(row.id) } : {}) };
    }), schoolId);
  }

  /* EN: A profile needs one scoped, projected lesson query, not one request per purchase.
     PT: O perfil precisa de uma consulta de aulas por escola, não uma requisição por contratação. */
  async profileSchedules(rows, schoolId) {
    if (!rows.length) return new Map();
    const byPackage = new Map(rows.map(row => [row.id, []]));
    const lessons = await this.lessonModel.find({ schoolId, packageId: { $in: [...byPackage.keys()] } })
      .select("-_id id packageId status startsAt endsAt").sort({ startsAt: 1, id: 1 }).lean();
    const now = this.clock();
    for (const lesson of lessons) {
      if (!byPackage.has(lesson.packageId) || !isValidLessonInterval(lesson.startsAt, lesson.endsAt)) throw lessonError("Histórico de aulas inconsistente.", 409);
      byPackage.get(lesson.packageId).push(lesson);
    }
    return new Map(rows.map(row => {
      const history = byPackage.get(row.id);
      const summary = lessonSummary(row, history);
      const upcoming = row.status === "active" ? history.filter(l => l.status === "scheduled" && l.startsAt >= now).slice(0, 5) : [];
      return [row.id, { ...summary, upcoming }];
    }));
  }

  async get(id) {
    if (!validPlanId(id)) throw packageError("Identificador da contratação inválido.");
    const schoolId = this.resolveSchoolId();
    const row = await this.model.findOne({ schoolId, id }).lean();
    if (!row) throw packageError("Contratação não encontrada.", 404);
    return (await this.withParticipants([row], schoolId))[0];
  }

  /* EN: Compare the client version atomically; never update price, credits, participants or status here.
     PT: Compara a versão do cliente atomicamente; nunca altera preço, créditos, participantes ou situação aqui. */
  async update(id, body) {
    if (!validPlanId(id)) throw packageError("Identificador da contratação inválido.");
    const { version, fields } = updatePackageFields(body);
    const schoolId = this.resolveSchoolId();
    const scope = { schoolId, id };
    const current = await this.model.findOne(scope).lean();
    if (!current) throw packageError("Contratação não encontrada.", 404);
    if (current.status !== "active" && Object.hasOwn(fields, "contractedOn")) throw packageError("A data só pode ser alterada em pacotes ativos.", 409);
    /* EN: Keep the original purchase date after any receipt.
       PT: Preserva a data de contratação após qualquer recebimento. */
    if (Object.hasOwn(fields, "contractedOn") && fields.contractedOn !== current.contractedOn && (current.payments?.length ?? 0) > 0) throw packageError("A data de contratação não pode ser alterada após um recebimento.", 409);
    /* EN: Do not change the purchase date after any lesson record; the version check also guards concurrent scheduling.
       PT: Não altera a data da contratação após qualquer registro de aula; a versão também protege contra agendamento simultâneo. */
    if (Object.hasOwn(fields, "contractedOn") && fields.contractedOn !== current.contractedOn) {
      const lesson = await this.lessonModel.exists({ schoolId, packageId: id });
      if (lesson) throw packageError("A data de contratação não pode ser alterada após um agendamento.", 409);
    }
    if (current.__v !== version) throw packageError("Pacote alterado por outra operação. Atualize a página.", 409);
    try {
      const updated = await this.model.findOneAndUpdate({ ...scope, __v: version, status: current.status },
        { $set: { ...fields, updatedAt: this.clock() }, $inc: { __v: 1 } },
        { new: true, runValidators: true }).lean();
      if (!updated) throw packageError("Pacote alterado por outra operação. Atualize a página.", 409);
      return (await this.withParticipants([updated], schoolId))[0];
    } catch (error) {
      if (error?.name === "ValidationError") throw packageError("Dados da contratação inválidos.");
      throw error;
    }
  }

  async create(body) {
    const fields = createPackageFields(body);
    const schoolId = this.resolveSchoolId();
    const users = await this.userModel.find(participantFilter(schoolId, fields.participantIds))
      .setOptions({ strictQuery: false }).select("_id").lean();
    const found = new Set(users.map(user => String(user._id).toLowerCase()));
    if (fields.participantIds.some(id => !found.has(id))) throw packageError("Um ou mais participantes não foram encontrados.", 404);

    /* EN: Snapshot the current active template, never accept a client-provided price for a standard package.
       PT: Copia o modelo ativo atual, nunca aceita preço enviado pelo cliente para pacote padrão. */
    if (fields.planId !== null) {
      const plan = await this.planModel.findOne({ schoolId, id: fields.planId }).lean();
      if (!plan) throw packageError("Modelo de pacote não encontrado.", 404);
      if (plan.active !== true) throw packageError("O modelo de pacote está desativado.", 409);
      const { name, lessonCount, amount } = createPlanFields({ name: plan.name, lessonCount: plan.lessonCount, amount: plan.amount });
      Object.assign(fields, { name, lessonCount, amount });
    }
    const timestamp = this.clock();
    try {
      const item = await this.model.create({ ...fields, id: this.makeId(), schoolId, status: "active", createdAt: timestamp, updatedAt: timestamp });
      return item.toObject();
    } catch (error) {
      if (error?.code === 11000) throw packageError("Conflito no identificador da contratação.", 409);
      if (error?.name === "ValidationError") throw packageError("Dados da contratação inválidos.");
      throw error;
    }
  }
}
