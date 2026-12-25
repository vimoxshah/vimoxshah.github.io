import test from 'node:test';
import assert from 'node:assert/strict';
import {SCENARIOS,runAttempt,decide,evidenceJSON,applyRemediation,example} from '../lab/delivery/delivery-engine.js';
const stages=['plan','context','execution','verification','review','decision'];
const ts=['pass','fail','missing'],rs=['approve','changes','missing','same-author'];
function expected(i){
 if(!i.planApproved)return ['plan','PLAN_APPROVAL_REQUIRED',0];
 if(i.budget<1)return ['context','BUDGET_EXHAUSTED',0];
 if(!i.sourceFresh)return ['context','STALE_SOURCE',1];
 if(!i.scopeAllowed)return ['execution','SCOPE_NOT_AUTHORIZED',1];
 if(i.budget<4)return ['execution','BUDGET_EXHAUSTED',1];
 if(i.budget<6)return ['verification','BUDGET_EXHAUSTED',4];
 if(Object.values(i.tests).includes('missing'))return ['verification','REQUIRED_EVIDENCE_MISSING',6];
 if(Object.values(i.tests).includes('fail'))return ['verification','REQUIRED_TEST_FAILED',6];
 if(i.budget<7)return ['review','BUDGET_EXHAUSTED',6];
 if(i.review!=='approve')return ['review',({changes:'REVIEW_CHANGES_REQUESTED',missing:'REVIEW_EVIDENCE_MISSING','same-author':'REVIEW_NOT_INDEPENDENT'})[i.review],7];
 return [null,'HUMAN_DECISION_REQUIRED',7];
}
for(const scenario of Object.keys(SCENARIOS))test(scenario+' exhaustive gate and budget truth table',()=>{
 let cases=0;
 for(const planApproved of [false,true])for(const sourceFresh of [false,true])for(const scopeAllowed of [false,true])for(let budget=0;budget<=9;budget++)for(const unit of ts)for(const integration of ts)for(const policy of ts)for(const review of rs){
  const i={scenario,planApproved,sourceFresh,scopeAllowed,budget,tests:{unit,integration,policy},review};const a=runAttempt(i);const [stage,code,used]=expected(i);
  assert.equal(a.result.code,code);assert.equal(a.result.blockedStage,stage);assert.equal(a.budget.used,used);assert.equal(a.budget.remaining,budget-used);assert(a.budget.used<=budget);assert.equal(a.decision.mergePerformed,false);
  if(stage){assert.equal(a.result.status,'blocked');for(const later of stages.slice(stages.indexOf(stage)+1))assert.equal(a.stages[later].status,'not_run');assert.throws(()=>decide(a,'approve'));}
  else{assert.equal(a.result.status,'ready_for_approval');const snap=evidenceJSON(a);for(const choice of ['approve','decline']){const d=decide(a,choice);assert.equal(d.result.status,choice==='approve'?'approved':'declined');assert.equal(d.decision.mergePerformed,false);assert.equal(evidenceJSON(a),snap);}}
  cases++;
 }assert.equal(cases,8640);
});
test('retry, immutable snapshot and altered receipt rejection',()=>{for(const scenario of Object.keys(SCENARIOS)){const a=runAttempt(example(scenario));const b=runAttempt(applyRemediation(a.input,a.remediation),{sequence:2,parentAttemptId:a.attemptId});assert.equal(b.result.status,'ready_for_approval');assert.equal(b.parentAttemptId,a.attemptId);assert.equal(a.result.code,'STALE_SOURCE');const fake={...b,result:{...b.result,summary:'tampered'}};assert.throws(()=>decide(fake,'approve'));assert.equal(evidenceJSON(runAttempt(b.input,{sequence:2,parentAttemptId:a.attemptId})),evidenceJSON(b));}});
