// One verified identity owns one character per environment. No background writes
// until this device has explicitly linked that exact character ID.
window.DeathrollCloud = (() => {
  'use strict';
  function init(game, saves, restore) {
    const config = window.DR_CLOUD_CONFIG;
    if (!config?.url || !config?.key) return;
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url) || !config.key.startsWith('sb_publishable_')) return;
    const env = game.preview ? 'preview' : 'live';
    const prefix = game.store + ':cloud:' + config.url + ':';
    if (!window.DRAuth) {
      const lib=document.createElement('script');
      lib.src='supabase-auth.js?v=2.120.1';
      lib.onload=()=>game.ready(init(game,saves,restore));
      lib.onerror=()=>game.notify('Could not load email sign-in. Your local progress is safe.');
      document.head.appendChild(lib);
      return;
    }
    const auth = new window.DRAuth({
      url: config.url + '/auth/v1', headers: {apikey:config.key},
      autoRefreshToken:true, persistSession:true, detectSessionInUrl:false,
      storageKey:prefix+'session:auth'
    });
    const meta = key => JSON.parse(localStorage.getItem(prefix+key) || 'null');
    const storeMeta = (key,user,revision,data,hash) => {
      localStorage.setItem(prefix+key, JSON.stringify({user,revision,id:data.character.id,hash}));
    };
    const session = async () => {
      const {data,error} = await auth.getSession();
      if (error) throw error;
      return data.session;
    };
    async function rpc(uid,method,args) {
      const s=await session();
      if (!uid || s?.user?.id !== uid) throw new Error('Please verify your email again.');
      const response=await fetch(config.url+'/rest/v1/rpc/deathroll_'+method,{
        method:'POST',headers:{'Content-Type':'application/json',apikey:config.key,Authorization:'Bearer '+s.access_token},
        body:JSON.stringify({p_env:env,...args}),signal:AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error('Cloud unavailable. Local progress is safe. Retry from Account.');
      return response.json();
    }
    const read=uid=>rpc(uid,'read',{});
    async function upload(uid,key,data,revision) {
      saves.validate(data);
      const hash=await saves.digest(data);
      if(saves.canonical(saves.snapshot(key))!==saves.canonical(data))throw new Error('Local progress changed. Review again.');
      if(game.active()!==key) throw new Error('Character changed. Reopen Account.');
      const next=await rpc(uid,'save',{p_snapshot:data,p_expected:revision});
      if (!Number.isSafeInteger(next) || next!==revision+1) throw new Error('Newer cloud save detected. Review both saves in Account.');
      storeMeta(key,uid,next,data,hash);
    }
    let busy=false, again=false, timer, alertKey='';
    const tell=(key,text,warn=false)=>{
      if(key!==game.active())return;
      document.querySelectorAll('[data-cloud-state]').forEach(node=>node.textContent=text);
      if(warn && alertKey!==text){alertKey=text;game.notify(text);}
      if(!warn)alertKey='';
    };
    function changed(key,delay=800) {
      if(!key || key!==game.active() || !localStorage.getItem(prefix+key))return;
      clearTimeout(timer);
      timer=setTimeout(()=>sync(key),delay);
    }
    async function sync(key) {
      if(busy){again=true;return;}
      busy=true;
      try {
        const link=meta(key);
        if(!link || key!==game.active())return;
        const s=await session();
        if(!s || link.user!==s.user.id)return;
        const data=saves.snapshot(key);
        if(data.character.id!==link.id)throw new Error('Linked character changed. Sync paused.');
        const hash=await saves.digest(data);
        const remote=await read(link.user);
        if(key!==game.active() || meta(key)?.user!==link.user)return;
        if(!remote || remote.snapshot.character.id!==link.id || remote.revision<link.revision)throw new Error('Cloud identity changed. Sync paused.');
        const remoteHash=await saves.digest(remote.snapshot);
        if(hash===remoteHash) {
          storeMeta(key,link.user,remote.revision,data,hash);
        } else if (remote.revision===link.revision && remoteHash===link.hash) {
          await upload(link.user,key,data,link.revision);
        } else if(hash===link.hash && game.canRestore() && !document.querySelector('dialog[open]')) {
          saves.install(saves.usable(remote.snapshot),saves.canonical(data),'',true);
          storeMeta(key,link.user,remote.revision,remote.snapshot,remoteHash);
        } else {
          throw new Error('Progress differs. Review both saves in Account before continuing.');
        }
        tell(key,'Synced with your cloud character.');
      } catch(err) {
        tell(key,err.message||'Sync paused. Check Account.',true);
      } finally {
        busy=false;
        if(again){again=false;changed(game.active());}
      }
    }
    function panel(root,key){
      const box=document.createElement('section');
      box.className='acct-section';
      box.innerHTML='<span class="field-label">Cloud character</span><p class="mode-desc" role="status" data-cloud-state></p><div class="stack-form"></div>';
      root.prepend(box);
      const status=box.querySelector('p'),body=box.querySelector('div');
      function set(text){status.textContent=text;body.replaceChildren();}
      function input(type,placeholder,autocomplete){
        const i=document.createElement('input');
        i.type=type;i.className='perk-search';i.placeholder=placeholder;i.autocomplete=autocomplete;
        i.setAttribute('aria-label',placeholder);body.append(i);return i;
      }
      function button(text,action){
        const b=document.createElement('button');b.type='button';b.className='secondary-btn';b.textContent=text;
        b.onclick=async()=>{
          if(busy){status.textContent='Sync in progress. Try again shortly.';return;}
          busy=true;body.querySelectorAll('button').forEach(el=>el.disabled=true);
          try{await action();}catch(e){status.textContent=e.message||'Unable to connect. Try again.';}
          finally{
            busy=false;body.querySelectorAll('button').forEach(el=>el.disabled=false);
            if(again){again=false;changed(game.active());}
          }
        };
        body.append(b);
      }
      function entry(){
        set(key?'Link one character to your email. Start on the device with your main save.':'Sign in to restore a linked character on this browser.');
        const email=input('email','Email address','email');
        button('Send sign-in code',async()=>{
          const address=email.value.trim();
          if(!address || !email.checkValidity())throw new Error('Enter a valid email address.');
          const res=await auth.signInWithOtp({email:address,options:{shouldCreateUser:Boolean(key)}});
          if(res.error)throw res.error;
          set('Enter the code sent to '+address+'.');
          const code=input('text','Email code','one-time-code');code.inputMode='numeric';
          button('Verify code',async()=>{
            const result=await auth.verifyOtp({email:address,token:code.value.trim(),type:'email'});
            if(result.error)throw result.error;
            await menu();
          });
          button('Use a different email',entry);
        });
      }
      async function menu(){
        const s=await session();
        if(!s)return entry();
        const uid=s.user.id, email=s.user.email;
        set('Signed in as '+email+'.');
        button(key?'Link or review saves':'Load cloud character',async()=>{
          if(!game.canRestore())throw new Error('Save and exit the table first.');
          const remote=await read(uid);
          if(!remote){
            if(!key)throw new Error('No cloud character yet. Link from your original device first.');
            const data=saves.snapshot(key);
            if(meta(key)&&meta(key).user!==uid)throw new Error('This character is already linked to another email.');
            set('Upload '+saves.describe(data)+' to '+email+'? Your local save will stay here.');
            button('Link this character',async()=>{
              if(game.active()!==key || saves.canonical(saves.snapshot(key))!==saves.canonical(data))throw new Error('Local progress changed. Review again.');
              await upload(uid,key,data,0);await menu();status.textContent='Linked and synced with '+email+'.';
            });
          }else{
            const data=saves.usable(remote.snapshot),k=saves.validate(data);
            if(key && key!==k)throw new Error('This email belongs to a different character. Sign out to switch.');
            const old=saves.current(k);
            if(old && (!key || old.id!==data.character.id))throw new Error('A local character has this name. Open it first. Different characters cannot overwrite each other.');
            if(meta(k)&&meta(k).user!==uid)throw new Error('Already linked to another email on this device.');
            const local=old?saves.snapshot(k):null,expected=local?saves.canonical(local):null;
            const hash=await saves.digest(remote.snapshot);
            if(expected===saves.canonical(data)){
              storeMeta(k,uid,remote.revision,data,hash);await menu();status.textContent='Linked. Both copies match.';return;
            }
            set('Cloud · '+saves.describe(data)+' · '+new Date(remote.updated).toLocaleString()+
              (local?' / This device · '+saves.describe(local)+'. The replaced save is kept for recovery.':'. A local copy will be saved on this browser.'));
            const pin=local?null:input('password','New local PIN (optional)','new-password');
            button(local?'Use cloud and keep a recovery copy':'Restore on this device',async()=>{
              if((await read(uid))?.revision!==remote.revision)throw new Error('Cloud changed. Review again.');
              saves.install(data,expected,pin?.value||'',true);
              storeMeta(k,uid,remote.revision,data,hash);
            });
            if(local)button('Keep this device and replace cloud',async()=>{
              if(game.active()!==k || saves.canonical(saves.snapshot(k))!==expected)throw new Error('Local save changed. Review again.');
              localStorage.setItem(saves.previous(k),JSON.stringify(data));
              await upload(uid,k,local,remote.revision);await menu();status.textContent='Local progress saved to cloud.';
            });
          }
          button('Back',menu);
        });
        if(key && meta(key)?.user===uid)button('Sync now',()=>changed(key,0));
        button('Sign out of cloud on this device',async()=>{await logout();entry();});
      }
      menu().catch(()=>entry());
    }
    async function logout(){
      clearTimeout(timer);
      const {error}=await auth.signOut({scope:'local'});
      if(error)throw error;
    }
    const login=document.createElement('div');
    restore.prepend(login);
    function refreshLogin(){login.replaceChildren();panel(login,null);}
    refreshLogin();
    auth.onAuthStateChange((event)=>{if(event==='SIGNED_IN'||event==='SIGNED_OUT')setTimeout(refreshLogin,0);});
    window.addEventListener('online',()=>changed(game.active(),0));
    document.addEventListener('visibilitychange',()=>changed(game.active(),0));
    setInterval(()=>{if(!document.hidden && game.canRestore())changed(game.active(),0);},60000);
    changed(game.active(),0);
    return {panel,changed,logout};
  }
  return {init};
})();