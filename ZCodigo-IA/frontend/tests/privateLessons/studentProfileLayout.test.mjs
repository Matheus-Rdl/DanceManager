import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* Verificações estruturais do JSX; não substituem testes de renderização. */
const source = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), "utf8");
const register = name => source(`features/register/pages/${name}.jsx`);
const privatePage = () => source("features/privateLessons/PrivateLessonsPage.jsx");

test("as seis abas implementadas usam o cabeçalho antes do cartão do aluno", () => {
  const pages = [register("peopleManagementDetailed"), register("peopleManagementContracts"), register("peopleManagementActivities"), register("peopleManagementPrivateLessons"), register("peopleManagementPayments"), source("features/financial/monthlyFees/monthlyFeesDetailed.jsx")];
  for (const page of pages) {
    const header = page.indexOf("<StudentPageHeader");
    const profile = page.indexOf("<StudentProfileHeader");
    assert.ok(header >= 0 && profile > header);
  }
});
test("salvar continua associado ao formulário original, com ação secundária separada", () => {
  const page = register("peopleManagementDetailed");
  assert.match(page, /<StudentPageAction type="submit" form="people-management-form">Salvar/);
  assert.match(page, /id="people-management-form"/);
  assert.match(page, /<StudentPageSecondaryAction onClick=\{handleBack\}>Cancelar/);
  const header = source("components/StudentPageHeader.jsx");
  assert.match(header, /<Button type="button"[^>]*\{\.\.\.props\}/);
});
test("navegação mantém ordem, rolagem horizontal e marcação acessível da aba atual", () => {
  const nav = source("components/StudentNavigation.jsx");
  const labels = [...nav.matchAll(/\{ label: "([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(labels, ["Visão geral", "Contratos", "Mensalidades", "Turmas", "Aulas particulares", "Pagamentos", "Histórico"]);
  assert.match(nav, /as="nav"/);
  assert.match(nav, /overflowX="auto"/);
  assert.match(nav, /flexWrap="nowrap"/);
  assert.match(nav, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(nav, /nav\.scrollLeft/);
});
test("ações de turmas e aulas particulares permanecem ligadas às funções existentes", () => {
  assert.match(register("peopleManagementActivities"), /<StudentPageAction[^\n]*setDialogOpen\(true\)/);
  const page = register("peopleManagementPrivateLessons");
  assert.match(page, /<StudentPageSecondaryAction[^>]*onClick=\{reload\}/);
  assert.match(page, /<StudentPageAction[^>]*onClick=\{openPurchase\}/);
  assert.match(page, /renderProfileHeader=\{actions =>/);
});
test("lista compacta adapta as colunas e mantém a ação de detalhes por pacote", () => {
  const page = privatePage();
  assert.match(page, /gridTemplateColumns=\{\{base:"minmax\(0,1fr\)",sm:.*xl:/);
  assert.match(page, /gridTemplateAreas=\{\{base:.*sm:.*xl:/);
  assert.match(page, /gridArea="action"[^>]*onClick=\{\(\)=>setSelected\(row\.id\)\}/);
  assert.match(page, /profile \? <VStack align="stretch" gap=\{2\}>/);
});
test("detalhes usam uma única janela e mantêm painéis montados ao alternar telas", () => {
  const page = privatePage();
  assert.equal([...page.matchAll(/<Dialog\.Root\b/g)].length, 1);
  assert.match(page, /<Dialog\.Body[^>]*overflowY="auto"/);
  for (const [view, panel] of [["schedule", "PrivateLessonSchedulePanel"], ["payments", "PrivateLessonPaymentPanel"]]) {
    const start = page.indexOf(`hidden={view!=="${view}"}`);
    assert.ok(start >= 0);
    assert.match(page.slice(start, start + 2000), new RegExp(`<${panel}\\b`));
  }
  assert.match(page, /onClick=\{\(\)=>navigate\("details"\)\}/);
});
