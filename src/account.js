// Player accounts: optional Google sign-in through Firebase (project "ember-deep") and a cloud copy of the save.
//
// The game keeps saving to localStorage ("emberdeep.<key>") exactly as before. When a player signs in, every
// progress key is mirrored to one Firestore document, players/<uid>, so the same progress follows them to any
// device. Device settings (graphics, volume, look speed...) stay on each device: see DEVICE_KEYS.
//
// The Firebase SDK loads from Google's CDN only when the settings terminal opens or the player signed in before,
// so index.html still runs offline and the bundle does not grow. Security rules: firebase/firestore.rules
// (publish them in the Firebase console when they change). The config below is public by design; the rules
// are what keep each save private to its player.
export const FIREBASE={
  apiKey:'AIzaSyDTcLojL71_Nj6uvhIk7oU9pxPJZXg5U8I',
  authDomain:'ember-deep.firebaseapp.com',
  projectId:'ember-deep',
  storageBucket:'ember-deep.firebasestorage.app',
  messagingSenderId:'420133848886',
  appId:'1:420133848886:web:e2abc3c921382346939597',
};
const SDK='https://www.gstatic.com/firebasejs/13.4.0/';
const PREFIX='emberdeep.';
const MARK='account';            // emberdeep.account: {uid, rev, dirty} for the account this device last synced with
const PUSH_DELAY=4000;
// Keys under emberdeep.* that belong to this device, not to the player. Everything else is progress.
const DEVICE_KEYS=new Set(['safe','quality','gtx','sens','bright','muted','voice','prox','cameraView','gore','toggleSprint',
  'brain','brainUrl','mimic','startDepth','adminOverride','newsSeen',MARK]);
export const isProgressKey=k=>typeof k==='string'&&!DEVICE_KEYS.has(k)&&!k.startsWith('vol.');

// Every progress key in storage, as the raw JSON strings the game wrote.
export function readSave(storage){
  const save={};
  for(let i=0;i<storage.length;i++){
    const full=storage.key(i);
    if(!full?.startsWith(PREFIX))continue;
    const k=full.slice(PREFIX.length);
    if(isProgressKey(k))save[k]=storage.getItem(full);
  }
  return save;
}
// Replace this device's progress with a save, leaving device settings alone.
export function writeSave(storage,save){
  for(const k of Object.keys(readSave(storage)))if(!Object.hasOwn(save,k))storage.removeItem(PREFIX+k);
  for(const [k,v] of Object.entries(save))if(isProgressKey(k)&&typeof v==='string')storage.setItem(PREFIX+k,v);
}
export const sameSave=(a,b)=>{
  const ka=Object.keys(a),kb=Object.keys(b);
  return ka.length===kb.length&&ka.every(k=>a[k]===b[k]);
};
// "depth 12, 340 gems": enough for a player to tell two saves apart.
export function describeSave(save){
  const num=(k,f)=>{try{return f(JSON.parse(save[k]))}catch{return 0}};
  const depth=Math.max(1,num('deepest',v=>+v||0),num('best',v=>+v?.depth||0));
  const gems=Math.max(0,num('wallet',v=>+v||0));
  // other save files (src/saves.js) wait in "saves"
  const more=Math.max(0,num('saves',v=>Array.isArray(v?.files)?v.files.length-1:0));
  return `depth ${depth}, ${gems} gem${gems===1?'':'s'}${more?`, plus ${more} more save file${more===1?'':'s'}`:''}`;
}

function loadSdk(){
  // dynamic import of a URL: esbuild leaves it alone, so the SDK is fetched at runtime, never bundled
  const load=f=>import(/* @vite-ignore */ SDK+f);
  return Promise.all([load('firebase-app.js'),load('firebase-auth.js'),load('firebase-firestore-lite.js')]).then(([app,auth,fs])=>{
    const a=app.initializeApp(FIREBASE);
    const authApi=auth.getAuth(a),db=fs.getFirestore(a);
    return {
      onUser:fn=>auth.onAuthStateChanged(authApi,fn),
      signIn:()=>auth.signInWithPopup(authApi,new auth.GoogleAuthProvider()),
      signOut:()=>auth.signOut(authApi),
      read:async uid=>{const s=await fs.getDoc(fs.doc(db,'players',uid));return s.exists()?s.data():null},
      write:(uid,data)=>fs.setDoc(fs.doc(db,'players',uid),data),
      // the Bug Blog (src/bug-blog.js): one new document per report; the rules only allow creating your own
      report:data=>fs.addDoc(fs.collection(db,'bugReports'),data),
    };
  });
}

// ui: {status, signIn, signOut, choice, choiceText, useCloud, useLocal} (elements, all optional)
// canReload(): may the page reload right now to load a newer cloud save? playerName(): current name tag.
export function createAccount({storage=globalThis.localStorage,ui={},canReload=()=>true,playerName=()=>'',onSignedIn=()=>{},
  reload=()=>location.reload(),sdkLoader=loadSdk,setTimer=setTimeout,clearTimer=clearTimeout,now=()=>Date.now()}={}){
  const getMark=()=>{try{return JSON.parse(storage.getItem(PREFIX+MARK))||{}}catch{return {}}};
  const setMark=m=>{try{if(m)storage.setItem(PREFIX+MARK,JSON.stringify(m));else storage.removeItem(PREFIX+MARK)}catch{}};
  let sdk=null,sdkPromise=null,user=null,phase='out',message='',choice=null,holdPush=false,timer=0,pushing=null;

  // each ui entry may be one element or a list (the settings terminal has a solo copy and a shared-game copy)
  const els=k=>[].concat(ui[k]??[]).filter(Boolean);
  const each=(k,f)=>els(k).forEach(f);
  function render(){
    const who=user?(user.displayName||user.email||'your account'):'';
    const text=phase==='loading'?'Connecting to your account...'
      :phase==='in'?`Signed in as ${who}. Your progress saves to your account.`
      :phase==='choice'?`Signed in as ${who}.`
      :'Sign in to keep your progress on any device.';
    each('status',el=>{el.textContent=message?`${text} ${message}`:text});
    each('signIn',el=>{el.hidden=phase==='in'||phase==='choice';el.disabled=phase==='loading'});
    each('signOut',el=>{el.hidden=!(phase==='in'||phase==='choice')});
    each('choice',el=>{el.hidden=phase!=='choice'});
    if(choice)each('choiceText',el=>{el.textContent=
      `Your account has a save (${describeSave(choice.cloud.save)}). This device has a different one (${describeSave(choice.local)}). Which do you want to keep?`});
  }
  function set(p,msg=''){
    const was=phase;phase=p;message=msg;render();
    if(p==='in'&&was!=='in'&&user)try{onSignedIn(user)}catch(e){console.warn('account:',e)}
  }

  function warm(){
    if(!sdkPromise){
      sdkPromise=sdkLoader().then(s=>{sdk=s;s.onUser(u=>onUser(u).catch(fail));return s});
      sdkPromise.catch(()=>{sdkPromise=null;set('out','Could not reach the sign-in service. Check your connection.')});
    }
    return sdkPromise;
  }
  function fail(e){
    console.warn('account:',e);
    set(user?'in':'out',user?'Could not reach your saved progress just now; it will try again.':'Sign-in did not finish.');
  }

  async function onUser(u){
    user=u||null;choice=null;holdPush=false;
    if(!user){setMark(null);set('out');return}
    set('loading');
    let cloud;
    try{cloud=await sdk.read(user.uid)}catch(e){
      holdPush=true;   // until the cloud save has been compared, never write over it
      console.warn('account:',e);
      set('in','Could not reach your saved progress just now. Progress on this device is kept; reopen the game to sync.');
      return;
    }
    const mark=getMark(),local=readSave(storage);
    if(!cloud){await push(true);set('in');return}
    if(mark.uid===user.uid){
      if(mark.rev===cloud.rev){if(mark.dirty)await push(true);set('in');return}
      if(!mark.dirty)return useCloud(cloud,false);
    }else if(!Object.keys(local).length||sameSave(local,cloud.save)){
      return useCloud(cloud,false);
    }
    choice={cloud,local};set('choice');
  }
  // Take the cloud save onto this device. The game reads its save when it starts, so it reloads.
  function useCloud(cloud,asked){
    const same=sameSave(readSave(storage),cloud.save);
    if(!same&&!asked&&!canReload()){
      holdPush=true;   // never overwrite the newer cloud save from a stale device
      set('in','A newer save is on your account. It loads the next time you open the game.');
      return;
    }
    writeSave(storage,cloud.save);
    setMark({uid:user.uid,rev:cloud.rev,dirty:false});
    choice=null;
    if(same){set('in');return}
    set('loading','Loading your account save...');
    reload();
  }

  // Writes this device's progress to the account. Only once the cloud save has been checked (phase 'in'),
  // unless the caller has just made that check itself (force).
  async function push(force=false){
    if(!user||holdPush||choice||(!force&&phase!=='in'))return;
    clearTimer(timer);timer=0;
    if(pushing)return pushing;
    const rev=now().toString(36)+Math.random().toString(36).slice(2,8);
    const data={name:String(playerName()||'').slice(0,16),save:readSave(storage),savedAt:now(),rev};
    const uid=user.uid;
    pushing=sdk.write(uid,data).then(()=>{
      const m=getMark();
      // a change made while this write was in flight keeps the device dirty and schedules another write
      setMark({uid,rev,dirty:m.uid===uid&&m.pendingSince>data.savedAt});
      if(getMark().dirty)schedule();
    },fail).finally(()=>{pushing=null});
    return pushing;
  }
  function schedule(){if(!timer)timer=setTimer(()=>{timer=0;push()},PUSH_DELAY)}

  // The game calls this after every save write.
  function changed(key){
    if(!isProgressKey(key))return;
    const m=getMark();
    if(!m.uid)return;
    setMark({...m,dirty:true,pendingSince:now()});
    if(user)schedule();
  }

  each('signIn',el=>el.addEventListener('click',async()=>{
    message='';
    try{
      // the settings terminal warms the SDK when it opens, so the pop-up still counts as a click
      const s=sdk||await warm();
      await s.signIn();
    }catch(e){
      const code=e?.code||'';
      set('out',code==='auth/popup-blocked'?'Your browser blocked the sign-in window. Press Sign in again.'
        :code==='auth/popup-closed-by-user'||code==='auth/cancelled-popup-request'?''
        :'Sign-in did not finish.');
    }
  }));
  each('signOut',el=>el.addEventListener('click',async()=>{
    try{await push()}catch{}
    try{await sdk?.signOut()}catch{}
  }));
  each('useCloud',el=>el.addEventListener('click',()=>{if(choice)useCloud(choice.cloud,true)}));
  each('useLocal',el=>el.addEventListener('click',async()=>{
    if(!choice)return;
    choice=null;set('loading');
    await push(true);
    if(getMark().uid===user?.uid)set('in','This device’s save is now on your account.');
  }));
  // best effort: send the latest progress when the tab is hidden or closed
  globalThis.addEventListener?.('pagehide',()=>{if(user&&getMark().dirty)push()});
  globalThis.document?.addEventListener?.('visibilitychange',()=>{if(document.visibilityState==='hidden'&&user&&getMark().dirty)push()});

  // signed in on this device before: reconnect quietly at startup
  if(getMark().uid)warm();
  render();
  // a Bug Blog report (src/bug-blog.js): needs a signed-in player, and the report carries that player's uid
  async function report(data){
    if(!user||!sdk)throw new Error('not signed in');
    return sdk.report({...data,uid:user.uid});
  }
  return {warm,changed,push,report,get phase(){return phase},get user(){return user}};
}
