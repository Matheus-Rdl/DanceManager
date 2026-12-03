import { test } from "node:test";
import assert from "node:assert/strict";
import { visibleCategories } from "../../src/features/financial/utils/financialCategoryDistribution.js";

test("empty or unavailable category data renders no slices", () => {
  for (const data of [undefined, null, [], [{ category: "Rifas", amount: 0 }]]) assert.deepEqual(visibleCategories(data), []);
});
test("settled categories retain their realized amounts and use the Overview palette", () => {
  assert.deepEqual(visibleCategories([{category:"Rifas", amount:150}, {category:"Aulas particulares", amount:760}, {category:"Rifas", amount:30}]), [
    {label:"Aulas particulares", amount:760, color:"#075749"}, {label:"Rifas", amount:180, color:"#24ad72"}
  ]);
});
test("minor categories merge into a single Outros without losing the total", () => {
  const input = [{category:"Outros",amount:1000}, ...[900,800,700,600,500,400].map((amount,i)=>({category:`Categoria ${i}`,amount}))];
  const items = visibleCategories(input);
  assert.equal(items.length,5);
  assert.equal(items.filter(x=>x.label==="Outros").length,1);
  assert.equal(items.reduce((sum,x)=>sum+x.amount,0),4900);
  assert.equal(items.at(-1).amount,1900);
});
test("unknown categories, whitespace, cents and pro-labore are handled consistently", () => {
  const items = visibleCategories([{category:" Pró-labore ", amount:200.15},{category:"Pró-labore", amount:30.12},{category:null,amount:2.25},{category:" ",amount:1.01}]);
  assert.deepEqual(items.map(({label,amount})=>({label,amount})), [{label:"Pró-labore",amount:230.27},{label:"Outros",amount:3.26}]);
});
