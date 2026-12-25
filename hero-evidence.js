/* A real, local deterministic receipt, shown as a compact hero instrument.
 * Uses the same engine as /lab/delivery/. No network/model call or repo access. */
import {example,runAttempt,applyRemediation,decide,STAGES} from './lab/delivery/delivery-engine.js';

for(const panel of document.querySelectorAll('[data-hero-evidence]')){
  const $=selector=>panel.querySelector(selector);
  let receipt;
  const stateLabels={pass:'pass',blocked:'blocked',pending:'human decision pending',not_run:'not evaluated'};
  const resultLabels={blocked:'BLOCKED',ready_for_approval:'HUMAN DECISION REQUIRED',approved:'APPROVED / SIMULATED'};
  const render=(animate=false)=>{
    const state=receipt.result.status;
    panel.dataset.state=state;
    panel.dataset.attempt=receipt.attemptId;
    $('[data-hero-attempt]').textContent=receipt.attemptId.replace('attempt-','ATTEMPT ');
    $('[data-hero-status]').textContent=resultLabels[state];
    $('[data-hero-budget]').textContent=receipt.budget.used+'/'+receipt.budget.cap+' fictional units';
    $('[data-hero-reason]').textContent=receipt.result.summary;
    const stale=receipt.sourceEvidence.find(s=>s.status==='stale');
    const detail=stale ? stale.path+' · '+stale.observed+' ≠ '+stale.expected : receipt.sourceEvidence.length+' source references verified';
    $('[data-hero-evidence-detail]').textContent=detail;
    $('[data-hero-decision]').textContent=state==='blocked'?'Later gates not evaluated':state==='ready_for_approval'?'Human approval not yet recorded':'Recorded by human · no merge performed';
    const summary=[];
    for(const stage of STAGES){
      const status=receipt.stages[stage.id].status;
      const node=panel.querySelector('[data-hero-node="'+stage.id+'"]');
      if(node)node.dataset.state=status;
      const edge=panel.querySelector('[data-edge="'+stage.id+'"]');
      if(edge)edge.dataset.state=status;
      summary.push(stage.label+': '+stateLabels[status]);
    }
    $('[data-hero-diagram]').setAttribute('aria-label','Computed gate states: '+summary.join('; '));
    const action=$('[data-hero-action]');
    action.replaceChildren(document.createTextNode(state==='blocked'?'Refresh source & retry':state==='ready_for_approval'?'Approve simulated attempt':'Run stale fixture again'));
    const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent=state==='approved'?'↺':'→';action.append(arrow);
    $('[data-hero-output]').hidden=false;
    if(animate){
      panel.classList.remove('instrument-running');
      // A bounded one-shot animation; current state is immediately visible and input stays available.
      requestAnimationFrame(()=>panel.classList.add('instrument-running'));
    }
  };
  const reset=()=>{receipt=runAttempt(example());render(false);};
  $('[data-hero-action]').addEventListener('click',()=>{
    if(receipt.result.status==='blocked'){
      receipt=runAttempt(applyRemediation(receipt.input,receipt.remediation),{sequence:2,parentAttemptId:receipt.attemptId});
    } else if(receipt.result.status==='ready_for_approval')receipt=decide(receipt,'approve');
    else {reset();return;}
    render(true);
  });
  $('[data-hero-reset]').addEventListener('click',reset);
  reset();
}
