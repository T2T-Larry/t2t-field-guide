// plan-step-marker.js -- a task that carries out one step of a PLAN says so on its BACK, read only (Dec 8 2026, Larry: "yes! Read Only!"):
// "PLAN  <plan name> · step 3 of 7", at the right of the TASK label line. Nothing on the card front; the step order is changed on the PLAN board.
// The link is task_fields.plan_step_id (planStepId on the card), which points at the plan's step header. This file only READS.
// Steps are counted as the PLAN board numbers them: High priority first, then saved order, leaving out the cards that are not steps.
// The next step arriving on the Briefing Board after one is finished is done by the database (trigger task_fields_plan_advance).
//
// Public surface: window.T2TPlanStep  .showOn(planStepId)   the open task card back; no id = no line
(function(){
  var asked=0;   // the newest request wins when cards are opened quickly

  function label(r){ return String((r && (r.subject || r.text_content || r.idea_text)) || '').trim(); }

  function line(){
    var old=document.getElementById('bb-d-planstep'); if(old) return old;
    var task=document.getElementById('bb-d-task');
    var field=task && task.closest('.bb-field'), row=field && (field.querySelector('.fg-back-labelrow') || field.querySelector('label:not(.bb-front-check)'));
    if(!row) return null;
    var el=document.createElement('span'); el.id='bb-d-planstep';
    el.style.cssText='margin-left:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;text-transform:none;letter-spacing:0';
    row.appendChild(el);
    return el;
  }

  async function read(stepId){
    var sb=window.T2T && window.T2T.sb; if(!sb) return null;
    var step=await sb.from('ideas').select('id,cluster_id').eq('id', stepId).maybeSingle();
    if(step.error) throw step.error;
    var planId=step.data && step.data.cluster_id; if(!planId) return null;
    var plan=await sb.from('ideas').select('id,subject,text_content').eq('id', planId).maybeSingle();
    if(plan.error) throw plan.error;
    var all=await sb.from('ideas').select('id,subject,text_content,sort_order,priority,created_at').eq('content_type','header').eq('cluster_id', planId)
      .order('sort_order',{ascending:true}).order('created_at',{ascending:true});
    if(all.error) throw all.error;
    var steps=_sboardPlanRowOrder(all.data||[], null, null).filter(function(r){ return !_sboardIsNonStepRow(r); });
    var at=steps.map(function(r){ return String(r.id); }).indexOf(String(stepId));
    return { plan:label(plan.data), n:at+1, m:steps.length };
  }

  async function showOn(stepId){
    var mine=++asked, el=line(); if(!el) return;
    el.textContent=''; el.title='';
    if(!stepId) return;
    try{
      var i=await read(stepId);
      if(mine!==asked || !i) return;
      el.textContent='PLAN: '+i.plan+(i.n ? ' \u00B7 step '+i.n+' of '+i.m : '');
      el.title=el.textContent+' (change the order on the PLAN board)';
    }catch(e){ console.error('T2TPlanStep: could not load the plan step', e); }
  }

  window.T2TPlanStep={ showOn:showOn };
})();
