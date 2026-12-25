import {example,runAttempt,applyRemediation,decide,STAGES} from './delivery-engine.js';

for(const container of document.querySelectorAll('[data-delivery-preview]')){
  const status=container.querySelector('[data-preview-status]');
  const summary=container.querySelector('[data-preview-summary]');
  const gates=container.querySelector('[data-preview-gates]');
  const action=container.querySelector('[data-preview-action]');
  const reset=container.querySelector('[data-preview-reset]');
  let run;
  const labels={pass:'pass',blocked:'blocked',pending:'human pending',not_run:'not evaluated'};
  const render=()=>{
    const state=run.result.status;
    container.dataset.state=state;
    status.textContent=state==='blocked'?'BLOCKED / STALE SOURCE':state==='ready_for_approval'?'HUMAN DECISION REQUIRED':'APPROVED / SIMULATED';
    summary.textContent=run.budget.used+'/'+run.budget.cap+' synthetic units · '+(run.artifact?'artifact described':'no artifact')+' · '+(state==='approved'?'no merge performed':state==='ready_for_approval'?'approval still missing':'later gates not evaluated');
    gates.replaceChildren();
    for(const stage of STAGES){
      const item=document.createElement('span');
      item.dataset.status=run.stages[stage.id].status;
      item.textContent=stage.label;
      item.setAttribute('aria-label',stage.label+': '+labels[run.stages[stage.id].status]);
      gates.append(item);
    }
    action.textContent=state==='blocked'?'Refresh source & retry →':state==='ready_for_approval'?'Approve simulated attempt →':'Run stale fixture again ↺';
  };
  const initialize=()=>{run=runAttempt(example());render();};
  action.addEventListener('click',()=>{
    if(run.result.status==='blocked'){
      run=runAttempt(applyRemediation(run.input,run.remediation),{sequence:2,parentAttemptId:run.attemptId});
    }else if(run.result.status==='ready_for_approval')run=decide(run,'approve');
    else{initialize();return;}
    render();
  });
  reset.addEventListener('click',initialize);
  container.hidden=false;initialize();
}
