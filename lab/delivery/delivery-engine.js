/**
 * Delivery Evidence Lab · deterministic, synthetic engineering simulation.
 * Pure functions. No model, repository, network, wall-clock, or production access.
 * Every included observation is computed from a fixture and the explicit inputs.
 */
export const SCHEMA = 'delivery-evidence-lab/v2';
const check = (id, label, description) => ({id, label, description});

export const SCENARIOS = {
  billing: {
    id:'billing', name:'Rename an invoice field', category:'Contract evolution',
    request:'Rename invoice_status to state without breaking consumers.',
    risk:'Compatibility', scope:['billing-api', 'billing-events', 'ops-dashboard'],
    plan:['Inventory the three consumers.', 'Keep an alias during the transition.', 'Verify contract compatibility before approval.'],
    sources:[
      {path:'billing-api/src/invoice.ts', symbol:'InvoiceDTO.invoice_status', expected:'source@2', stale:'source@1'},
      {path:'billing-events/schema/invoice.json', symbol:'invoice_status', expected:'schema@3'},
      {path:'ops-dashboard/src/Invoices.tsx', symbol:'invoice_status', expected:'view@4'}
    ],
    patch:[
      {path:'billing-api/src/invoice.ts', change:'Expose state; preserve invoice_status alias.'},
      {path:'billing-events/schema/invoice.json', change:'Add optional state with existing invoice_status.'},
      {path:'ops-dashboard/src/Invoices.tsx', change:'Read state ?? invoice_status.'}
    ],
    checks:[
      check('unit','Mapping unit tests','Both field names yield the same value.'),
      check('integration','Consumer contract tests','Legacy and new payloads are accepted.'),
      check('policy','Compatibility policy','Existing field is not removed prematurely.')
    ]
  },
  retry: {
    id:'retry', name:'Make retry processing idempotent', category:'Distributed systems',
    request:'Add bounded retries without applying the same job twice.',
    risk:'Duplicate side effects', scope:['job-worker','job-store'],
    plan:['Carry a durable idempotency key.', 'Bound attempts and backoff.', 'Prove duplicate delivery is a no-op.'],
    sources:[
      {path:'job-worker/src/retry.ts',symbol:'runAttempt',expected:'worker@5',stale:'worker@4'},
      {path:'job-store/src/claim.ts',symbol:'claimByKey',expected:'store@2'}
    ],
    patch:[
      {path:'job-worker/src/retry.ts',change:'Cap attempts and reuse the original idempotency key.'},
      {path:'job-store/src/claim.ts',change:'Reject a second completed claim atomically.'}
    ],
    checks:[
      check('unit','Retry and backoff tests','Retry cap and delay boundaries hold.'),
      check('integration','Duplicate delivery test','Two deliveries result in one applied effect.'),
      check('policy','Retry budget policy','No infinite retries or unrestricted side effects.')
    ]
  },
  permissions: {
    id:'permissions', name:'Constrain an operator permission', category:'Authorization',
    request:'Limit report export to an authorized tenant and role.',
    risk:'Authority expansion', scope:['reports-api','policy-store'],
    plan:['Resolve tenant identity before access.', 'Separate allow and deny policy checks.', 'Verify cross-tenant and absent-role denials.'],
    sources:[
      {path:'reports-api/src/export.ts',symbol:'authorizeExport',expected:'api@6',stale:'api@5'},
      {path:'policy-store/src/rules.ts',symbol:'report.export',expected:'rules@4'}
    ],
    patch:[
      {path:'reports-api/src/export.ts',change:'Require an authenticated tenant and authorized role.'},
      {path:'policy-store/src/rules.ts',change:'Default deny; explicitly grant report.export.'}
    ],
    checks:[
      check('unit','Role and tenant unit tests','Correct role and tenant are necessary.'),
      check('integration','Cross-tenant denial tests','A foreign tenant and absent role are denied.'),
      check('policy','Least-privilege policy','No additional operation is authorized.')
    ]
  }
};

// Fixtures cannot be changed accidentally by an importing UI or test.
function freezeTree(value) {
  if(value && typeof value==='object' && !Object.isFrozen(value)){
    Object.values(value).forEach(freezeTree);Object.freeze(value);
  }
  return value;
}
freezeTree(SCENARIOS);

export const STAGES = [
  {id:'plan',label:'Plan',detail:'Human intent'},
  {id:'context',label:'Context',detail:'Source re-check'},
  {id:'execution',label:'Execute',detail:'Bounded work'},
  {id:'verification',label:'Verify',detail:'Required checks'},
  {id:'review',label:'Review',detail:'Independent lane'},
  {id:'decision',label:'Decide',detail:'Human authority'}
];
export const COST = Object.freeze({context:1,execution:3,verification:2,review:1});
export const MIN_SUCCESS_BUDGET = Object.values(COST).reduce((sum,n)=>sum+n,0);
export const TEST_STATES = ['pass','fail','missing'];
export const REVIEW_STATES = ['approve','changes','missing','same-author'];
const validScenario = id => Object.hasOwn(SCENARIOS,id);
const clone = value => JSON.parse(JSON.stringify(value));
const bool = (value, fallback=false) => typeof value === 'boolean' ? value : fallback;
const nonnegInt = (value, fallback=0) => typeof value==='number' && Number.isSafeInteger(value) && value>=0 ? value : fallback;
const enumValue = (value,values,fallback) => values.includes(value) ? value : fallback;
const textValue = (value,fallback) => typeof value==='string' && value.trim() ? value.trim().slice(0,200) : fallback;

/** Safe-by-default normalization. Unknown/malformed claims fail closed. */
export function normalize(raw={}) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const valid = validScenario(raw.scenario);
  const scenario = valid ? raw.scenario : 'billing';
  const testInputs = raw.tests && typeof raw.tests === 'object' ? raw.tests : {};
  return {
    scenario, request:textValue(raw.request,SCENARIOS[scenario].request),
    planApproved:valid && bool(raw.planApproved),
    sourceFresh:bool(raw.sourceFresh),
    scopeAllowed:bool(raw.scopeAllowed),
    budget:Math.min(99,nonnegInt(raw.budget)),
    tests:Object.fromEntries(SCENARIOS[scenario].checks.map(c=>[c.id,enumValue(testInputs[c.id],TEST_STATES,'missing')])),
    review:enumValue(raw.review,REVIEW_STATES,'missing')
  };
}

/** A known starting example that deliberately contains one stale source. */
export function example(scenario='billing') {
  const id=validScenario(scenario)?scenario:'billing';
  return normalize({
    scenario:id,request:SCENARIOS[id].request,planApproved:true,
    sourceFresh:false,scopeAllowed:true,budget:MIN_SUCCESS_BUDGET,
    tests:{unit:'pass',integration:'pass',policy:'pass'},review:'approve'
  });
}

const remediation = (id,label,explanation,value) => ({id,label,explanation,value});

/**
 * Evaluate a single isolated attempt. Inputs and identifiers are explicit.
 * The attempt cap covers simulated work units only (no currency or token claims).
 * Gates are fail-closed and evaluated in fixed order. No later gate is evaluated
 * after a block. Every retry receives a new attempt ID and linked parent ID.
 */
export function runAttempt(raw,{sequence=1,parentAttemptId=null}={}) {
  const input=normalize(raw);
  const scenario=SCENARIOS[input.scenario];
  const number=Math.max(1,nonnegInt(sequence,1));
  const attemptId='attempt-'+String(number).padStart(3,'0');
  const events=[];
  const stages=Object.fromEntries(STAGES.map(s=>[s.id,{status:'not_run',reason:'Previous gates must pass first.'}]));
  const receipt={
    schema:SCHEMA, synthetic:true, attemptId,
    parentAttemptId:typeof parentAttemptId==='string' ? parentAttemptId : null,
    scenario:scenario.id, request:input.request,
    fixture:{risk:scenario.risk,scope:clone(scenario.scope),plan:clone(scenario.plan)},
    input, budget:{unit:'synthetic work unit',cap:input.budget,used:0,remaining:input.budget,charges:[]},
    stages, events, artifact:null, sourceEvidence:[],
    checks:scenario.checks.map(c=>({...c,status:'not_run',reason:'Verification has not run.'})),
    independentReview:{status:'not_run',authorLane:'executor',reviewerLane:null},
    decision:{status:'not_available',actor:null,mergePerformed:false},
    result:{status:'running',blockedStage:null,code:null,summary:''},
    remediation:null
  };
  const write = (stage,status,code,summary,data={}) => {
    events.push({seq:events.length+1,stage,status,code,summary,data:clone(data)});
  };
  const set = (stage,status,reason) => {stages[stage]={status,reason};};
  const pass = (stage,code,summary,data={}) => {
    set(stage,'pass',summary);write(stage,'pass',code,summary,data);
  };
  const block = (stage,code,summary,fix,data={}) => {
    set(stage,'blocked',summary);write(stage,'blocked',code,summary,data);
    receipt.result={status:'blocked',blockedStage:stage,code,summary};
    receipt.remediation=fix;
    return receipt;
  };
  const allocate = (stage) => {
    const needed=COST[stage], remaining=receipt.budget.remaining;
    if (needed>remaining) {
      const minimum=receipt.budget.used+needed;
      block(stage,'BUDGET_EXHAUSTED',`The ${stage} stage needs ${needed} units; only ${remaining} remain. No work was allocated.`,
        remediation('budget','Increase the attempt cap',`At least ${minimum} units are needed to reach this stage; ${MIN_SUCCESS_BUDGET} units cover this full fixture.`,MIN_SUCCESS_BUDGET),
        {needed,remaining,minimum});
      return false;
    }
    receipt.budget.used+=needed;receipt.budget.remaining-=needed;
    receipt.budget.charges.push({stage,units:needed});
    write(stage,'info','BUDGET_ALLOCATED',`${needed} synthetic unit${needed===1?'':'s'} allocated.`,{needed,remaining:receipt.budget.remaining});
    return true;
  };

  write('plan','info','ATTEMPT_STARTED','A synthetic attempt was created from an immutable input snapshot.',{attemptId,parentAttemptId:receipt.parentAttemptId,scenario:scenario.id});
  if(!input.planApproved)
    return block('plan','PLAN_APPROVAL_REQUIRED','The plan has not been approved. Execution authority is absent.',
      remediation('planApproved','Approve the plan input','Review the fictional plan and mark it approved before retrying.',true));
  pass('plan','PLAN_APPROVED','The explicit human plan approval is present.',{scope:scenario.scope,plan:scenario.plan});

  if(!allocate('context'))return receipt;
  receipt.sourceEvidence=scenario.sources.map(s=>{
    const observed=!input.sourceFresh&&s.stale?s.stale:s.expected;
    return {path:s.path,symbol:s.symbol,expected:s.expected,observed,status:observed===s.expected?'pass':'stale'};
  });
  const stale=receipt.sourceEvidence.filter(s=>s.status==='stale');
  if(stale.length)
    return block('context','STALE_SOURCE',`${stale.length} source reference is stale. The structural answer is not safe to use.`,
      remediation('sourceFresh','Refresh the source snapshot','Simulate re-extracting the changed fixture before proceeding.',true),{stale});
  pass('context','SOURCE_VERIFIED','Every selected source reference matches its expected fixture revision.',{references:receipt.sourceEvidence});

  if(!input.scopeAllowed)
    return block('execution','SCOPE_NOT_AUTHORIZED','The requested work is outside the approved repository scope. No execution was allocated.',
      remediation('scopeAllowed','Restore approved scope','Limit the fictional attempt to the approved repositories and paths.',true),{scope:scenario.scope});

  if(!allocate('execution'))return receipt;
  receipt.artifact={type:'synthetic-diff-plan',authorLane:'executor',patch:clone(scenario.patch),note:'Illustrative operations only; no files are written.'};
  pass('execution','BOUNDED_ARTIFACT','A bounded, synthetic patch plan was produced inside the allowed scope.',{paths:scenario.patch.map(p=>p.path)});

  if(!allocate('verification'))return receipt;
  receipt.checks=scenario.checks.map(c=>{
    const status=input.tests[c.id];
    return {...c,status,reason:status==='pass'?'Explicit passing fixture evidence.':status==='fail'?'Explicit failing fixture evidence.':'No evidence was supplied; absence is not a pass.'};
  });
  for(const c of receipt.checks)
    write('verification',c.status==='pass'?'pass':'blocked','CHECK_'+c.status.toUpperCase(),`${c.label}: ${c.status}.`,{id:c.id,description:c.description});
  const unmet=receipt.checks.filter(c=>c.status!=='pass');
  if(unmet.length){
    const hasMissing=unmet.some(c=>c.status==='missing');
    return block('verification',hasMissing?'REQUIRED_EVIDENCE_MISSING':'REQUIRED_TEST_FAILED',`${unmet.length} required check${unmet.length===1?' is':'s are'} not passing. Review cannot begin.`,
      remediation('tests','Supply passing check evidence','Remediate the failed fixtures or supply missing evidence, then retry.',Object.fromEntries(unmet.map(c=>[c.id,'pass']))),{unmet:unmet.map(c=>({id:c.id,status:c.status}))});
  }
  pass('verification','CHECKS_PASS','All required fixture checks have explicit passing records.',{checks:receipt.checks.map(c=>({id:c.id,status:c.status}))});

  if(!allocate('review'))return receipt;
  const reviewerLane=input.review==='same-author'?'executor':'independent-reviewer';
  receipt.independentReview={status:input.review,authorLane:'executor',reviewerLane:input.review==='missing'?null:reviewerLane};
  const reviewBlock={
    changes:['REVIEW_CHANGES_REQUESTED','The independent reviewer requested changes; the artifact is not ready.'],
    missing:['REVIEW_EVIDENCE_MISSING','No independent accepting verdict is available.'],
    'same-author':['REVIEW_NOT_INDEPENDENT','The accepting verdict comes from the author lane; independent review is absent.']
  }[input.review];
  if(reviewBlock)
    return block('review',reviewBlock[0],reviewBlock[1],
      remediation('review','Supply independent review','Remediate the requested changes and explicitly supply an independent accepting verdict.', 'approve'),receipt.independentReview);
  pass('review','INDEPENDENT_ACCEPTANCE','The independent lane accepted the synthetic artifact.',receipt.independentReview);

  set('decision','pending','Only a human can record the final simulated approval.');
  write('decision','pending','HUMAN_DECISION_REQUIRED','All prior gates are green. Human approval is still required.',{mergePerformed:false});
  receipt.decision={status:'pending',actor:null,mergePerformed:false};
  receipt.result={status:'ready_for_approval',blockedStage:null,code:'HUMAN_DECISION_REQUIRED',summary:'All automated gates passed. A human must decide.'};
  return receipt;
}

/** Apply explicit human action to a ready attempt, never to a blocked/decided one. */
export function decide(receipt,choice) {
  if(!receipt||receipt.schema!==SCHEMA||receipt.result?.status!=='ready_for_approval'||receipt.decision?.status!=='pending')
    throw new Error('A human decision is only valid for a ready, undecided attempt.');
  if(!['approve','decline'].includes(choice))throw new Error('Decision must be approve or decline.');
  // Re-evaluate the exact input snapshot before recording human authority.
  // A caller cannot turn a blocked receipt into 'ready' by editing its fields.
  const id=typeof receipt.attemptId==='string'&&/^attempt-([0-9]{3,})$/.exec(receipt.attemptId);
  if(!id||!Number.isSafeInteger(Number(id[1])))throw new Error('Invalid attempt identifier.');
  const replay=runAttempt(receipt.input,{sequence:Number(id[1]),parentAttemptId:receipt.parentAttemptId});
  if(JSON.stringify(replay)!==JSON.stringify(receipt)||replay.result.status!=='ready_for_approval')
    throw new Error('The receipt does not match its deterministic input evaluation.');
  const next=clone(receipt);
  const approved=choice==='approve';
  const status=approved?'approved':'declined';
  const summary=approved?'A human recorded synthetic approval. No merge was performed.':'A human declined this attempt. No merge was performed.';
  next.stages.decision={status:approved?'pass':'blocked',reason:summary};
  next.decision={status,actor:'human-operator',mergePerformed:false};
  next.result={status,blockedStage:approved?null:'decision',code:approved?'HUMAN_APPROVED':'HUMAN_DECLINED',summary};
  next.events.push({seq:next.events.length+1,stage:'decision',status:approved?'pass':'blocked',code:next.result.code,summary,data:{actor:'human-operator',mergePerformed:false}});
  next.remediation=approved?null:remediation('humanDecline','Create another attempt','Reconsider the change request and retry under a new input snapshot.',null);
  return next;
}

/** Return a new form state with only the prescribed remediation applied.
 * Calling this does not run, approve or mutate evidence. */
export function applyRemediation(raw,fix) {
  const input=normalize(raw);
  if(!fix)return input;
  if(fix.id==='tests')return normalize({...input,tests:{...input.tests,...fix.value}});
  if(['planApproved','sourceFresh','scopeAllowed','budget','review'].includes(fix.id))
    return normalize({...input,[fix.id]:fix.value});
  return input;
}

/** Export is a stable serialization of evaluated evidence, not a digital signature. */
export function evidenceJSON(receipt) {
  return JSON.stringify(receipt,null,2)+'\n';
}
