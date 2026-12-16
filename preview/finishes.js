// Cosmetic rewards are local to a character. Only completed runs grant them.
window.DR_TABLE = (() => {
  const dice = [
    ['bone','Tavern Bone','Standard die','#eed9a6','#a27240'],
    ['garnet','Blood Garnet','Clear Hard without a death.','#ae1638','#ffad5b'],
    ['rime','Rimeglass','Clear Expert.','#c0f7ff','#5096c1'],
    ['jade','Serpent Jade','Clear Expert or Titan with four perks from one school.','#047454','#f9cb71'],
    ['cinder','Cinderheart','Clear Titan.','#25222d','#ec5920'],
    ['regent','Midnight Crown','Clear Titan without a death.','#392476','#ffdb79']
  ];
  const tables = [
    ['oak','Tavern Oak','Standard table','#874b28','#391b0c'],
    ['felt','The High Roller','Clear Hard.','#165941','#b48852'],
    ['chart','Smuggler’s Chart','Clear the Daily Gauntlet without a death.','#cea667','#7b3822'],
    ['hide','Oxblood Leather','Clear Expert three times.','#7d3024','#df9d4c'],
    ['slate','Frostvein Slate','Clear Expert or Titan without a death.','#40586f','#a6dfef'],
    ['royal','King’s Marquetry','Clear Titan three times.','#251930','#d3a75d']
  ];
  const rewards=[...dice.slice(1),...tables.slice(1)];
  function grant(a,run,school=false) {
    const ids=new Set(rewards.filter(([id])=>a.tableRewards?.includes?.(id)).map(row=>row[0]));
    const fresh=[];
    const give=(id,test)=>{if(test&&!ids.has(id)){ids.add(id);fresh.push(rewards.find(r=>r[0]===id)[1]);}};
    const clears=t=>a.tierStats?.[t]?.c||0;
    for(const [tier,id] of [['hard','felt'],['expert','rime'],['titan','cinder']]){
      give(id,clears(tier)>0||a.achievements.includes('clear_'+tier)||run?.tier===tier);
    }
    give('hide',clears('expert')>=3);
    give('royal',clears('titan')>=3);
    const apex=['expert','titan'].includes(run?.tier);
    const flawless=run && (run.deaths||0)===0;
    give('garnet',flawless&&run.tier==='hard');
    give('jade',apex&&school);
    give('regent',flawless&&run.tier==='titan');
    give('slate',(flawless&&apex)||a.achievements.includes('flawless_apex'));
    give('chart',(flawless&&run.isDaily)||Object.values(a.dailyRuns||{}).some(d=>d?.cleared&&d.deaths===0));
    a.tableRewards=[...ids];
    return fresh;
  }
  function equipped(a){
    return [dice,tables].map((list,i)=>{
      const id=i?a?.tableSkin:a?.dieSkin;
      return list.some(x=>x[0]===id)&&a?.tableRewards?.includes(id)?id:list[0][0];
    });
  }
  function mount(root,acct,save,motionPaused=()=>false) {
    const trial=!acct, current=equipped(acct), chosen=trial?['garnet','felt']:[...current];
    let renderer,frame,closed=false,n=1000;
    root.innerHTML=`<div class="dr-fittings">
      <div class="dr-stage"><canvas aria-label="3D roll preview"></canvas><button type="button" data-try>Roll again</button></div>
      <div class="dr-shapes" aria-label="Die shape">${[[1000,'D20'],[10,'D10'],[8,'D8'],[6,'D6']].map(([v,l])=>`<button type="button" data-shape="${v}">${l}</button>`).join('')}</div>
      ${[dice,tables].map((list,i)=>`<div class="dr-line">
        <div class="dr-spec"><span>${i?'Table':'Die'}</span><strong></strong><button type="button" data-equip="${i}"></button></div>
        <div class="dr-rack">${list.map(([id,title,,base,trim])=>`<button type="button" aria-label="${title}" title="${title}" data-slot="${i}" data-pick="${id}" style="--gem:${base};--edge:${trim}"><i></i></button>`).join('')}</div>
        <div class="dr-goal" aria-live="polite"></div></div>`).join('')}
      <small>${trial?'Try any combination. Earn these finishes in the Gauntlet.':'Try any finish. Only earned pieces can be equipped.'}</small></div>`;
    const view=root.firstElementChild;
    const canvas=view.querySelector('canvas');
    function refresh(){
      view.querySelectorAll('[data-shape]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.shape)===n));
      view.querySelectorAll('.dr-line').forEach((line,i)=>{
        const id=chosen[i],list=i?tables:dice, [,title,goal]=list.find(row=>row[0]===id);
        const owned=id===list[0][0]||acct?.tableRewards?.includes(id);
        const equip=line.querySelector('[data-equip]');
        line.querySelector('strong').textContent=title;
        equip.hidden=trial;equip.disabled=!owned||current[i]===id;
        equip.textContent=current[i]===id?'Equipped':owned?'Equip':'Locked';
        line.querySelectorAll('[data-pick]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.pick===id);b.classList.toggle('dr-worn',!trial&&current[i]===b.dataset.pick);});
        const stat=id==='royal'?'titan':id==='hide'?'expert':null;
        const count=stat&&acct&&!owned?'  '+(acct.tierStats[stat].c||0)+'/3':'';
        line.querySelector('.dr-goal').textContent=(owned&&!trial&&id!==list[0][0]?'Earned · ':'')+goal+count;
      });
    }
    function play(){
      if(!renderer)return;
      cancelAnimationFrame(frame);
      renderer.setLook(...chosen);
      renderer.setCeiling(n);
      if(motionPaused()){renderer.tick(0);return;}
      renderer.hold();renderer.release(n===1000?476:n-1,.62,-1,true);
      let last=performance.now(),elapsed=0;
      function tick(now){
        if(motionPaused()){renderer.setCeiling(n);renderer.tick(0);return;}
        const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;elapsed+=dt;
        renderer.tick(dt);
        if(elapsed<1.42)frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
    }
    view.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-equip')){
        const i=Number(b.dataset.equip),id=chosen[i];
        if(!acct||(!acct.tableRewards.includes(id)&&id!==(i?'oak':'bone')))return;
        current[i]=id;acct[i?'tableSkin':'dieSkin']=id;save();refresh();return;
      }
      if(b.dataset.pick)chosen[Number(b.dataset.slot)]=b.dataset.pick;
      if(b.dataset.shape)n=Number(b.dataset.shape);
      refresh();play();
    };
    refresh();
    function fail(){if(!closed)view.querySelector('.dr-stage').textContent='3D preview unavailable. Check WebGL in your browser.';}
    function start(){
      if(closed)return;
      try {renderer=window.DR_DICE.createRoller(canvas,{manual:true,still:true});play();}
      catch(err){fail();}
    }
    let script;
    if(window.DR_DICE)start();
    else {
      script=document.createElement('script');script.src='dice.js?v=finishes1';
      script.onload=start;script.onerror=fail;document.head.appendChild(script);
    }
    const resize=new ResizeObserver(()=>{if(renderer&&!closed)renderer.tick(0);});
    resize.observe(canvas);
    return ()=>{closed=true;cancelAnimationFrame(frame);resize.disconnect();renderer?.destroy();view.onclick=null;if(script)script.remove();};
  }
  return {grant,equipped,mount,all:rewards.map(r=>r[0])};
})();