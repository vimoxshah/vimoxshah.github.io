import {SCHEMA,SCENARIOS,STAGES,COST,MIN_SUCCESS_BUDGET,normalize,example,runAttempt,decide,applyRemediation,evidenceJSON} from './delivery-engine.js';

const app=document.querySelector('[data-delivery-app]');
if(app){
  const byId=id=>document.getElementById('delivery-'+id);
  const form=byId('form');
  const field=name=>form.elements.namedItem(name);
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=String(text);
    return node;
  };
  const child=(parent,tag,cls,text)=>{const node=el(tag,cls,text);parent.append(node);return node;};
  const button=(label,cls,handler)=>{const node=el('button',cls,label);node.type='button';node.addEventListener('click',handler);return node;};
  const empty=node=>node.replaceChildren();
  const stateLabels={pass:'Pass',blocked:'Blocked',pending:'Human pending',not_run:'Not run',fail:'Fail',missing:'Missing',stale:'Stale',approve:'Independent accepts',changes:'Changes requested','same-author':'Same author'};
  const resultLabels={blocked:'Blocked',ready_for_approval:'Human decision required',approved:'Approved / simulated',declined:'Declined / simulated'};
  const stageNames=Object.fromEntries(STAGES.map(s=>[s.id,s.label]));
  let history=[],selectedIndex=-1,retryParent=null;

  const selected=()=>history[selectedIndex]||null;
  const currentScenario=()=>field('scenario').value;
  const inputState=()=>normalize({
    scenario:currentScenario(),request:field('request').value,
    planApproved:field('planApproved').checked,sourceFresh:field('sourceFresh').checked,
    scopeAllowed:field('scopeAllowed').checked,budget:field('budget').valueAsNumber,
    tests:Object.fromEntries(SCENARIOS[currentScenario()].checks.map(c=>[c.id,field('test-'+c.id)?.value])),
    review:field('review').value
  });
  const isDirty=()=>{const rec=selected();return !rec||JSON.stringify(inputState())!==JSON.stringify(rec.input);};

  function drawScenarioFields(scenarioId){
    const scenario=SCENARIOS[scenarioId];
    byId('plan-risk').textContent=scenario.risk;
    const plan=byId('plan-list');empty(plan);scenario.plan.forEach(line=>child(plan,'li','',line));
    const scope=byId('scope');empty(scope);scenario.scope.forEach(repo=>child(scope,'span','',repo));
    const controls=byId('test-inputs');empty(controls);
    for(const c of scenario.checks){
      const label=el('label','delivery-select');label.htmlFor='delivery-test-'+c.id;
      const info=child(label,'span','');child(info,'strong','',c.label);child(info,'small','',c.description);
      const select=child(label,'select','');select.id='delivery-test-'+c.id;select.name='test-'+c.id;
      for(const [value,text] of [['pass','Passing evidence'],['fail','Failing evidence'],['missing','Evidence missing']]){
        const opt=child(select,'option','',text);opt.value=value;
      }
      controls.append(label);
    }
  }
  function loadInputs(raw,parentId=null){
    const input=normalize(raw);
    field('scenario').value=input.scenario;
    drawScenarioFields(input.scenario);
    field('request').value=input.request;
    field('planApproved').checked=input.planApproved;
    field('sourceFresh').checked=input.sourceFresh;
    field('scopeAllowed').checked=input.scopeAllowed;
    field('budget').value=input.budget;
    SCENARIOS[input.scenario].checks.forEach(c=>field('test-'+c.id).value=input.tests[c.id]);
    field('review').value=input.review;
    retryParent=parentId;
    updateInputStatus();
  }
  function updateInputStatus(){
    byId('fresh-note').textContent=field('sourceFresh').checked?'Every reference matches in this fixture.':'The first reference will fail the freshness check.';
    const rec=selected(),dirty=isDirty();
    const note=byId('input-status');
    if(!rec)note.textContent='Choose inputs, then run a synthetic attempt.';
    else if(dirty)note.textContent='Inputs differ from the receipt. Run to capture a new snapshot.';
    else note.textContent='Inputs match the selected receipt. Earlier evidence stays unchanged.';
    const label=byId('run').querySelector('span');
    label.textContent=retryParent?'Run linked retry':'Run new attempt';
    if(rec)renderDecision(rec);
  }
  function renderGates(rec){
    const list=byId('gates');empty(list);
    STAGES.forEach((stage,i)=>{
      const status=rec.stages[stage.id].status;
      const item=el('li','delivery-gate');item.dataset.status=status;item.style.setProperty('--gate',i);
      const n=child(item,'span','delivery-gate-no',String(i+1).padStart(2,'0'));
      const glyph=child(n,'span','delivery-gate-symbol',({pass:'✓',blocked:'×',pending:'?',not_run:'·'})[status]);glyph.setAttribute('aria-hidden','true');
      child(item,'strong','delivery-gate-name',stage.label);
      child(item,'span','delivery-gate-detail',stage.detail);
      child(item,'span','delivery-gate-state',stateLabels[status]);
      item.setAttribute('aria-label',stage.label+': '+stateLabels[status]+'. '+rec.stages[stage.id].reason);
      list.append(item);
    });
    byId('gate-attempt').textContent=rec.attemptId.toUpperCase();
  }
  function renderVerdict(rec){
    const target=byId('result-banner');empty(target);target.dataset.state=rec.result.status;
    child(target,'span','delivery-verdict-label',resultLabels[rec.result.status]);
    child(target,'h4','',rec.result.code.split('_').map(x=>x[0]+x.slice(1).toLowerCase()).join(' '));
    child(target,'p','',rec.result.summary);
    const fix=byId('remediation');empty(fix);
    fix.hidden=!rec.remediation||rec.result.status==='declined';
    if(!fix.hidden){
      const remedy=rec.remediation;
      child(fix,'h4','',remedy.label);
      child(fix,'p','',remedy.explanation+' This loads an edited input; it does not change or approve the receipt.');
      fix.append(button('Load remediated inputs →','delivery-secondary',()=>{
        loadInputs(applyRemediation(rec.input,remedy),rec.attemptId);
        byId('input-status').textContent='Remediation loaded. Run the linked retry to generate new evidence.';
        byId('run').focus({preventScroll:true});
        byId('controls')?.scrollIntoView?.({block:'nearest'});
      }));
    }
    renderDecision(rec);
  }
  function renderDecision(rec){
    if(!rec)return;
    const panel=byId('decision');empty(panel);
    panel.hidden=rec.result.status!=='ready_for_approval';
    if(panel.hidden)return;
    const isLatest=selectedIndex===history.length-1;
    child(panel,'h4','','Human decision — separate from automated gates');
    const locked=!isLatest||isDirty();
    child(panel,'p','',!isLatest?'Historical receipts are inspectable, not editable. Load the input and run a linked retry.':locked?'The input form has changed since this receipt. Run edited inputs before making a human decision.':'Review this exact attempt. Approve or decline; neither operation merges or deploys any code.');
    const actions=child(panel,'div','delivery-decision-actions');
    for(const [choice,label,cls] of [['approve','Approve attempt','delivery-primary'],['decline','Decline attempt','delivery-secondary']]){
      const b=button(label,cls,()=>{
        if(selectedIndex!==history.length-1||isDirty())return;
        history[selectedIndex]=decide(history[selectedIndex],choice);
        renderReceipt(history[selectedIndex]);
        byId('result-banner').setAttribute('tabindex','-1');byId('result-banner').focus({preventScroll:true});
      });b.disabled=locked;actions.append(b);
    }
  }
  function renderBudget(rec){
    const target=byId('ledger');empty(target);
    const top=child(target,'div','delivery-ledger-top');
    const left=child(top,'div','');child(left,'p','delivery-kicker','ATTEMPT CAP / SYNTHETIC UNITS');
    child(left,'small','',rec.budget.remaining+' units remain; charges occur before work.');
    child(top,'strong','',rec.budget.used+' / '+rec.budget.cap);
    const bar=child(target,'div','delivery-budget-bar');bar.setAttribute('role','meter');bar.setAttribute('aria-label','Attempt budget used');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(Math.max(1,rec.budget.cap)));bar.setAttribute('aria-valuenow',String(rec.budget.used));bar.setAttribute('aria-valuetext',rec.budget.used+' of '+rec.budget.cap+' synthetic units used');
    if(rec.budget.cap)rec.budget.charges.forEach(charge=>{const segment=child(bar,'span','');segment.style.width=(100*charge.units/rec.budget.cap)+'%';segment.title=stageNames[charge.stage]+': '+charge.units;});
    child(target,'p','delivery-budget-breakdown',rec.budget.charges.length?rec.budget.charges.map(c=>stageNames[c.stage]+' '+c.units).join(' · '):'No work allocated.');
  }
  function renderTrace(rec){
    const trace=byId('trace');empty(trace);
    for(const event of rec.events){
      const row=el('li','delivery-event');row.dataset.status=event.status;row.style.setProperty('--row',Math.min(event.seq-1,10));
      child(row,'span','delivery-event-index',String(event.seq).padStart(2,'0'));
      const body=child(row,'div','delivery-event-body');
      const meta=child(body,'div','delivery-event-meta');child(meta,'span','',stageNames[event.stage].toUpperCase());child(meta,'b','',event.code);
      child(body,'p','',event.summary);
      if(Object.keys(event.data).length){
        const details=child(body,'details','');child(details,'summary','','Inspect event evidence');child(details,'pre','',JSON.stringify(event.data,null,2));
      }
      trace.append(row);
    }
  }
  function proofSection(target,title,emptyText){
    const section=child(target,'section','delivery-proof-section');child(section,'h4','',title);
    if(emptyText)child(section,'p','',emptyText);return section;
  }
  function proofRow(target,title,paragraph,status,code){
    const row=child(target,'div','delivery-proof-row'),content=child(row,'div','');
    child(content,'strong','',title);
    if(code)child(content,'code','',code);
    if(paragraph)child(content,'p','',paragraph);
    if(status){const badge=child(row,'span','delivery-proof-status',stateLabels[status]||status);badge.dataset.status=status;}
  }
  function renderProof(rec){
    const proof=byId('proof');empty(proof);
    const source=proofSection(proof,'Source evidence',rec.sourceEvidence.length?'':'Not evaluated. The attempt was blocked before source verification.');
    for(const row of rec.sourceEvidence)proofRow(source,row.path,row.symbol,row.status,'Expected '+row.expected+' / observed '+row.observed);
    const patch=proofSection(proof,'Bounded artifact',rec.artifact?'Only synthetic patch operations; no source files have been changed.':'No artifact was produced.');
    if(rec.artifact)rec.artifact.patch.forEach(p=>proofRow(patch,p.path,p.change,'pass'));
    const checks=proofSection(proof,'Required verification');
    rec.checks.forEach(c=>proofRow(checks,c.label,c.description+' '+c.reason,c.status));
    const review=proofSection(proof,'Independent reviewer');
    proofRow(review,'Author lane: '+rec.independentReview.authorLane,'Reviewer lane: '+(rec.independentReview.reviewerLane||'not evaluated'),rec.independentReview.status);
    const decision=proofSection(proof,'Human authority');
    proofRow(decision,'Decision: '+rec.decision.status,'Actor: '+(rec.decision.actor||'not yet recorded')+'. Merge performed: false.',null);
  }
  function renderHistory(){
    const list=byId('history-list');empty(list);
    history.forEach((receipt,i)=>{
      const row=button('','delivery-history-row',()=>renderReceipt(receipt,i));
      row.setAttribute('aria-current',String(i===selectedIndex));
      row.setAttribute('aria-label','Inspect '+receipt.attemptId+', '+SCENARIOS[receipt.scenario].name+', '+resultLabels[receipt.result.status]);
      child(row,'span','',receipt.attemptId.toUpperCase());
      child(row,'span','',SCENARIOS[receipt.scenario].name);
      child(row,'span','',resultLabels[receipt.result.status]+(receipt.parentAttemptId?' · from '+receipt.parentAttemptId.replace('attempt-','#'):''));
      child(row,'span','delivery-history-cost',receipt.budget.used+'/'+receipt.budget.cap+' units');
      child(row,'span','delivery-history-action',i===selectedIndex?'Selected':'Inspect →');
      list.append(row);
    });
    const total=history.reduce((n,r)=>n+r.budget.used,0);
    byId('history-total').textContent=history.length+' distinct attempt'+(history.length===1?'':'s')+' · '+total+' synthetic units allocated across this session · no amount is charged.';
    byId('session-label').textContent='Session / '+history.length+' attempt'+(history.length===1?'':'s');
  }
  function renderReceipt(rec,index=selectedIndex){
    selectedIndex=index;
    app.classList.remove('delivery-rendered');
    renderGates(rec);renderVerdict(rec);renderBudget(rec);renderTrace(rec);renderProof(rec);
    byId('result-id').textContent=rec.attemptId.toUpperCase();
    byId('json').querySelector('code').textContent=evidenceJSON(rec);
    byId('export-status').textContent='';
    renderHistory();updateInputStatus();
    // Re-add after next frame; reduced-motion CSS disables all movement.
    requestAnimationFrame(()=>app.classList.add('delivery-rendered'));
  }
  function execute(){
    const input=inputState();
    let parent=retryParent;
    if(!parent&&history.length&&history.at(-1).scenario===input.scenario)parent=history.at(-1).attemptId;
    const receipt=runAttempt(input,{sequence:history.length+1,parentAttemptId:parent});
    history.push(receipt);retryParent=null;renderReceipt(receipt,history.length-1);
  }
  function showTab(id){
    const tabs=[...app.querySelectorAll('[role=tab]')];
    tabs.forEach(t=>{
      const active=t.id==='delivery-tab-'+id;
      t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;
      document.getElementById(t.getAttribute('aria-controls')).hidden=!active;
    });
  }
  const tabs=[...app.querySelectorAll('[role=tab]')];
  tabs.forEach((tab,i)=>{
    const id=tab.id.replace('delivery-tab-','');
    tab.addEventListener('click',()=>showTab(id));
    tab.addEventListener('keydown',event=>{
      const key=event.key;
      let next;
      if(key==='ArrowRight')next=(i+1)%tabs.length;
      if(key==='ArrowLeft')next=(i+tabs.length-1)%tabs.length;
      if(key==='Home')next=0;if(key==='End')next=tabs.length-1;
      if(next!==undefined){event.preventDefault();tabs[next].focus();showTab(tabs[next].id.replace('delivery-tab-',''));}
    });
  });
  function download(value,filename){
    const url=URL.createObjectURL(new Blob([value],{type:'application/json'}));
    const link=el('a');link.href=url;link.download=filename;link.hidden=true;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  byId('download').addEventListener('click',()=>{const rec=selected();if(rec){download(evidenceJSON(rec),rec.attemptId+'-evidence.json');byId('export-status').textContent='Selected receipt downloaded.';}});
  byId('copy').addEventListener('click',async()=>{
    const rec=selected();if(!rec)return;
    try{
      await navigator.clipboard.writeText(evidenceJSON(rec));
      byId('export-status').textContent='Selected receipt copied.';
    }catch{
      const range=document.createRange();range.selectNodeContents(byId('json'));const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
      byId('export-status').textContent='Selected the receipt text. Copy with your keyboard.';
    }
  });
  byId('export-history').addEventListener('click',()=>download(JSON.stringify({schema:SCHEMA+'/session',synthetic:true,attempts:history},null,2)+'\n','delivery-session.json'));
  byId('load').addEventListener('click',()=>{const rec=selected();if(!rec)return;loadInputs(rec.input,rec.attemptId);byId('input-status').textContent='Selected inputs loaded. Run the linked retry to create a new receipt.';byId('run').focus({preventScroll:true});});
  byId('reset').addEventListener('click',()=>{
    history=[];selectedIndex=-1;retryParent=null;loadInputs(example());execute();showTab('trace');
    byId('input-status').textContent='Session reset to the initial synthetic stale-source example.';
  });
  form.addEventListener('change',event=>{
    if(event.target.name==='scenario'){
      retryParent=null;loadInputs(example(currentScenario()));
    }else updateInputStatus();
  });
  form.addEventListener('input',event=>{if(event.target.name!=='scenario')updateInputStatus();});
  form.addEventListener('submit',event=>{event.preventDefault();if(!form.reportValidity())return;execute();showTab('trace');});
  // The example is a genuine evaluated, synthetic receipt, computed locally.
  loadInputs(example());
  execute();
  app.hidden=false;
}
