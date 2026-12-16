(() => {
  const portrait=matchMedia('(max-width:899px) and (orientation:portrait)');
  const rail=document.querySelector('.table-rail'), log=rail.querySelector('.log-card');
  const button=document.createElement('button');
  button.type='button';button.textContent='Log';button.className='chip';
  button.setAttribute('aria-label','Open tavern log and chat');
  document.querySelector('.summary-actions').prepend(button);
  const dialog=document.createElement('dialog');
  dialog.id='pocket-log';dialog.className='modal sheet-modal';
  dialog.setAttribute('aria-label','Tavern log and chat');
  dialog.innerHTML='<div class="modal-card"><div class="modal-head"><h2>Tavern log</h2><button type="button" class="ghost-btn">Done</button></div></div>';
  document.body.append(dialog);
  button.onclick=()=>{
    dialog.firstElementChild.append(log);dialog.showModal();
    const list=log.querySelector('ol');list.scrollTop=list.scrollHeight;
  };
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.onclose=()=>rail.append(log);
  function update(){button.hidden=!portrait.matches;if(button.hidden&&dialog.open)dialog.close();}
  update();portrait.addEventListener('change',update);
})();