(() => {
  const portrait=matchMedia('(max-width:899px) and (orientation:portrait)');
  const rail=document.querySelector('.table-rail'), log=rail.querySelector('.log-card');
  const button=document.createElement('button');
  button.type='button';button.className='icon-btn tool-btn';button.title='Log';
  button.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h16v10H10l-4.5 3.5V15.5H4z"></path><path d="M8 9h8M8 12h5"></path></svg>';
  const label=(n)=>button.setAttribute('aria-label',n?'Open tavern log and chat, new message':'Open tavern log and chat');
  label();
  document.querySelector('.summary-actions').prepend(button);
  const dialog=document.createElement('dialog');
  dialog.id='pocket-log';dialog.className='modal sheet-modal';
  dialog.setAttribute('aria-label','Tavern log and chat');
  dialog.innerHTML='<div class="modal-card"><div class="modal-head"><h2>Tavern log</h2><button type="button" class="ghost-btn">Done</button></div></div>';
  document.body.append(dialog);
  let said, timer;
  function clear(){said?.remove();said=null;clearTimeout(timer);}
  function open(){
    clear();button.classList.remove('has-unread');label();
    dialog.firstElementChild.append(log);dialog.showModal();
    const list=log.querySelector('ol');list.scrollTop=list.scrollHeight;
  }
  button.onclick=open;
  // A friend's message shows for a moment over the table, then leaves a dot on Log until it's read.
  document.addEventListener('deathroll:said',e=>{
    if(!portrait.matches||dialog.open)return;
    clear();button.classList.add('has-unread');label(true);
    if(document.querySelector('dialog[open]'))return;
    said=document.createElement('button');said.type='button';said.className='said';said.setAttribute('role','status');
    said.textContent=e.detail;said.onclick=open;document.body.append(said);
    timer=setTimeout(clear,5000);
  });
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.onclose=()=>rail.append(log);
  new MutationObserver(()=>{if(document.querySelector('#view-table').hidden){clear();button.classList.remove('has-unread');label();if(dialog.open)dialog.close();}}).observe(document.querySelector('#view-table'),{attributes:true,attributeFilter:['hidden']});
  function update(){button.hidden=!portrait.matches;if(button.hidden&&dialog.open)dialog.close();if(button.hidden)clear();}
  update();portrait.addEventListener('change',update);
})();
