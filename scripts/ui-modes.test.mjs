import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';import {build} from 'esbuild';import {JSDOM} from 'jsdom';import {pathToFileURL} from 'node:url';
// Import React DOM after browser globals so Radix uses its browser portal implementation.
const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://main.peakboo.workers.dev',pretendToBeVisual:true});
for(const key of ['window','document','navigator','HTMLElement','Element','Node','NodeFilter','MutationObserver','CustomEvent','Event','localStorage','sessionStorage','location','history','HTMLInputElement'])Object.defineProperty(globalThis,key,{value:dom.window[key],configurable:true});globalThis.getComputedStyle=dom.window.getComputedStyle.bind(dom.window);globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);globalThis.cancelAnimationFrame=dom.window.cancelAnimationFrame.bind(dom.window);dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
const {createElement,act}=await import('react');const {createRoot}=await import('react-dom/client');const dir=await mkdtemp(process.cwd()+'/.ui-test-');
async function mount(entry){const out=dir+'/'+entry.split('/').at(-1)+'.mjs';await build({entryPoints:[entry],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});const {default:App}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));await act(async()=>{root.render(createElement(App));await new Promise(r=>setTimeout(r,0))});return root;}
try{
 await test('voice hold reveals a reversible trash target only on upward drag',async()=>{
 const out=dir+'/voice-composer.mjs';
 await build({entryPoints:['src/LiveMessageComposer.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
 const {LiveMessageComposer}=await import(pathToFileURL(out));
 const root=createRoot(document.getElementById('root'));
 const oldMedia=Object.getOwnPropertyDescriptor(navigator,'mediaDevices');
 const oldRecorder=Object.getOwnPropertyDescriptor(globalThis,'MediaRecorder');
 const sent=[];let active=0;let fakeNow=0;
 const originalNow=Object.getOwnPropertyDescriptor(performance,'now');
 Object.defineProperty(performance,'now',{configurable:true,value:()=>fakeNow});
 class FakeRecorder{
  static isTypeSupported(){return true}
  state='inactive';mimeType='audio/mp4';
  start(){this.state='recording';active++}
  stop(){this.state='inactive';active--;this.ondataavailable({data:new Blob(['voice'])});void this.onstop()}
 }
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})}});
 Object.defineProperty(globalThis,'MediaRecorder',{configurable:true,value:FakeRecorder});
 const mic=()=>document.querySelector('[aria-label="Gravar áudio"],[aria-label="Finalizar gravação"]');
 const trash=()=>document.querySelector('[data-voice-trash]');
 const hitArea=()=>mic().querySelector('.voice-button-hit-area');
 const fire=async(type,y=600,x=355,target=mic())=>act(async()=>{
  const e=new dom.window.MouseEvent(type,{bubbles:true,clientY:y,clientX:x,button:0,detail:type==='click'?1:0});
  Object.defineProperties(e,{pointerId:{value:1},isPrimary:{value:true}});
  target.dispatchEvent(e);
 });
 const hold=async(target)=>{await fire('pointerdown',600,355,target);await act(async()=>new Promise(r=>setTimeout(r,275)));assert.equal(active,1);assert.equal(trash(),null)};
 try{
  await act(async()=>root.render(createElement(LiveMessageComposer,{value:'',onChange(){},onSubmit(){},onAttach:async file=>{sent.push(file)},onShareLocation:async()=>{},sending:false,locale:'pt-BR',textareaRef:{current:null}})));
  assert.equal(hitArea()?.getAttribute('aria-hidden'),'true');
  await hold(hitArea());
  await fire('pointermove',585);assert.equal(trash()?.dataset.voiceTrash,'visible');
  trash().getBoundingClientRect=()=>({left:332,right:376,top:505,bottom:549});
  await fire('pointermove',525);assert.equal(trash()?.dataset.voiceTrash,'targeted');assert.equal(active,1);
  await fire('pointerup',525);await fire('click',525);assert.equal(active,0);assert.equal(sent.length,0);assert.equal(trash(),null);

  await hold();await fire('pointerup');await fire('click');assert.equal(active,0);assert.equal(sent.length,1);
  await hold();await fire('pointermove',580);assert.ok(trash());await fire('pointermove',598);assert.equal(trash(),null);
  await fire('pointerup',598);await fire('click');assert.equal(sent.length,2);

  await hold();await fire('pointercancel');assert.equal(active,0);assert.equal(sent.length,2);
  await fire('pointerdown',600,355,hitArea());await fire('pointerup');await fire('click',600,355,hitArea());assert.equal(active,1);
  assert.ok(document.querySelector('[aria-label="Pausar gravação"]'));assert.equal(trash(),null);assert.equal(sent.length,2);
  await act(async()=>document.querySelector('[aria-label="Descartar áudio"]').click());assert.equal(active,0);
  // Reach the cap while the finger is still down. No automatic delivery.
  await hold();fakeNow+=300000;
  await act(async()=>new Promise(r=>setTimeout(r,250)));
  assert.equal(active,0);assert.equal(sent.length,2);
  assert.ok(document.body.textContent.includes('Limite de 5 minutos atingido'));
  await act(async()=>document.querySelector('[aria-label="Enviar mensagem"]').click());
  assert.equal(sent.length,3);
 }finally{
  await act(async()=>root.unmount());
  if(originalNow)Object.defineProperty(performance,'now',originalNow);else delete performance.now;
  if(oldMedia)Object.defineProperty(navigator,'mediaDevices',oldMedia);else delete navigator.mediaDevices;
  if(oldRecorder)Object.defineProperty(globalThis,'MediaRecorder',oldRecorder);else delete globalThis.MediaRecorder;
 }
 });
 await test('group members show only scoped moderation actions and require removal confirmation',async()=>{
  const out=dir+'/group-members.mjs';await build({entryPoints:['src/features/groups/GroupMembersDialog.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
  const {GroupMembersDialog}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));
  const originalFetch=globalThis.fetch;
  let members=[{id:'owner',name:'Ana',role:'owner'},{id:'moderator',name:'Bia',role:'moderator'},{id:'member',name:'Caio',role:'member'}];
  let removed=[];const writes=[];
  globalThis.fetch=async (url,options)=>{
   const path=new URL(url,'https://example.test').pathname;
   const action=options.method;
   if(action==='GET')return Response.json({members:path.endsWith('/removed-members')?removed:members});
   writes.push({action,path,body:options.body});
   if(path.endsWith('/removed-members/member'))removed=[];
   else if(action==='DELETE'){removed=members.filter(p=>p.id==='member');members=members.filter(p=>p.id!=='member')}
   else if(action==='PUT'){members=members.map(p=>p.id==='moderator'?{...p,role:'member'}:p);}
   return Response.json({ok:true});
  };
  const select=(name)=>[...document.querySelectorAll('[role="dialog"] button')].find(b=>(b.getAttribute('aria-label')||b.textContent.trim())===name);
  const click=async(name)=>{const b=select(name);assert.ok(b,name);await act(async()=>b.click());};
  const render=async(userId)=>act(async()=>root.render(createElement(GroupMembersDialog,{key:userId,roomId:'group',name:'Grupo',userId,owner:userId==='owner',lang:'pt',revision:0,onClose(){},onInvite(){},onProfile(){},onChanged(){},errorText:String})));
  try{
   await render('member');assert.equal(select('Ações de Ana'),undefined);assert.equal(select('Ações de Bia'),undefined);
   await render('moderator');assert.ok(select('Ações de Caio'));assert.equal(select('Ações de Ana'),undefined);
   assert.equal(select('Remover do grupo'),undefined);
   await click('Ações de Caio');assert.equal(select('Ações de Caio').getAttribute('aria-expanded'),'true');
   assert.ok(select('Remover do grupo'));assert.equal(select('Tornar moderador'),undefined);
   const menu=document.querySelector('[role="dialog"] [role="menu"]');assert.ok(menu);assert.equal(menu.style.position,'absolute');assert.equal(menu.closest('li'),null);assert.equal(select('Remover do grupo').getAttribute('role'),'menuitem');
   assert.equal(document.activeElement,select('Remover do grupo'));
   await act(async()=>document.querySelector('[role="dialog"] h2').dispatchEvent(new dom.window.MouseEvent('pointerdown',{bubbles:true})));assert.equal(document.querySelector('[role="menu"]'),null);assert.equal(select('Ações de Caio').getAttribute('aria-expanded'),'false');
   await click('Ações de Caio');
   await act(async()=>document.activeElement.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));assert.equal(document.querySelector('[role="menu"]'),null);assert.ok(select('Ações de Caio'));
   await click('Ações de Caio');
   await click('Remover do grupo');assert.equal(writes.length,0);assert.equal(document.activeElement,select('Cancelar'));
   await click('Cancelar');assert.ok(select('Ações de Caio'));assert.equal(writes.length,0);
   await render('owner');assert.ok(select('Ações de Bia'));assert.equal(select('Ações de Ana'),undefined);
   await click('Ações de Caio');assert.ok(select('Tornar moderador'));
   await click('Ações de Bia');assert.ok(select('Retirar função de moderador'));assert.equal(select('Ações de Caio').getAttribute('aria-expanded'),'false');
   await click('Retirar função de moderador');assert.deepEqual(writes[0],{action:'PUT',path:'/api/rooms/group/members/moderator/role',body:'{"role":"member"}'});
   await click('Ações de Caio');await click('Remover do grupo');await click('Remover');assert.deepEqual(writes[1],{action:'DELETE',path:'/api/rooms/group/members/member',body:undefined});
   assert.equal(select('Ações de Caio'),undefined);assert.ok(select('Permitir novo convite'));
   await click('Permitir novo convite');await click('Permitir');assert.equal(writes[2].path,'/api/rooms/group/removed-members/member');
  }finally{await act(async()=>root.unmount());globalThis.fetch=originalFetch;}
 });
 await test('shared checklist supports completing items and reports progress',async()=>{
 const out=dir+'/shared-list.mjs';await build({entryPoints:['src/features/chat/SharedChecklist.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
 const {SharedChecklist}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));
 let list={title:'Compras',version:1,items:[{id:'rice',text:'Arroz',done:false},{id:'milk',text:'Leite',done:false}]},op;
 const render=async()=>act(async()=>root.render(createElement(SharedChecklist,{list,pt:true,onChange:async change=>{op=change;list={...list,version:2,items:list.items.map(i=>i.id===change.id?{...i,done:change.done}:i)}}})));
 try{await render();assert.equal(document.querySelector('progress').value,0);await act(async()=>document.querySelector('.shared-list-item input').click());assert.deepEqual(op,{kind:'toggle',id:'rice',done:true});await render();assert.equal(document.querySelector('progress').value,1);assert.ok(document.querySelector('.shared-list-item label.done'));assert.ok(document.querySelector('[aria-label="Adicionar item"]'))}finally{await act(async()=>root.unmount())}
 });
 await test('sender palette is stable and readable in both themes; audio does not recolor incoming bubbles',async()=>{
 const out=dir+'/sender-colors.mjs';await build({entryPoints:['src/senderColors.ts'],outfile:out,bundle:true,platform:'browser',format:'esm'});
 const {senderColorIndex,SENDER_COLOR_COUNT}=await import(pathToFileURL(out));
 const ids=Array.from({length:48},(_,i)=>'participant-'+i),values=ids.map(senderColorIndex);
 assert.deepEqual(ids.slice().reverse().map(senderColorIndex).reverse(),values);assert.ok(new Set(values).size>=8);assert.equal(SENDER_COLOR_COUNT,12);assert.ok(values.every(i=>i>=0&&i<12));
 const {readFile}=await import('node:fs/promises');
 const css=await readFile('src/styles/chat.css','utf8'),audio=await readFile('src/styles/chat-media.css','utf8');
 const luminance=hex=>{const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]};
 const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
 for(let i=0;i<SENDER_COLOR_COUNT;i++){
  const suffix='.sender-name[data-sender-color="'+i+'"]{--sender-color:';
  const palette=css.split(suffix).slice(1).map(s=>s.slice(0,7));assert.equal(palette.length,2);
  assert.ok(contrast(palette[0],'#f7fafb')>=4.5);assert.ok(contrast(palette[1],'#101b21')>=4.5);
 }
 assert.ok(!audio.includes('.message-bubble:has(.message-audio)'));assert.ok(audio.includes('.message:not(.own) .voice-player'));assert.ok(audio.includes('[data-theme="dark"] .message.own .voice-player'));
 });
 await test('checklist actions support internal sharing and TXT export',async()=>{
 const out=dir+'/list-actions.mjs';await build({entryPoints:['src/ChatTools.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
 const {MessageActions}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));
 const checklist={title:'Compras',version:2,items:[{id:'a',text:'Café',done:true}]};const message={id:'m',text:'Compras',checklist,reactions:[]};let forwarded,shared;
 const originalShare=Object.getOwnPropertyDescriptor(navigator,'share'),originalCanShare=Object.getOwnPropertyDescriptor(navigator,'canShare');
 Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{shared=data}});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
 const choose=async label=>{await act(async()=>[...document.querySelectorAll('[role=menuitem]')].find(b=>b.textContent===label).click())};
 try{await act(async()=>root.render(createElement(MessageActions,{message,own:true,pt:true,rooms:[{id:'r',name:'Grupo'}],onAction:async(...args)=>{forwarded=args}})));
 await act(async()=>document.querySelector('[data-message-actions]').click());await choose('Compartilhar TXT');assert.equal(shared.files[0].name,'Compras.txt');assert.equal(await shared.files[0].text(),'Compras\n[x] Café');
 await act(async()=>document.querySelector('[data-message-actions]').click());await choose('Compartilhar lista');await act(async()=>[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='Grupo').click());assert.equal(forwarded[0],'forward');assert.equal(forwarded[2],'r');assert.ok(forwarded[3]);
 }finally{await act(async()=>root.unmount());if(originalShare)Object.defineProperty(navigator,'share',originalShare);else delete navigator.share;if(originalCanShare)Object.defineProperty(navigator,'canShare',originalCanShare);else delete navigator.canShare}
 });
 await test('photo, video and list actions align at the bottom; other message controls stay at the top',async()=>{
 const source=await readFile('src/features/chat/ChatPanel.tsx','utf8'),css=await readFile('src/styles/chat-media.css','utf8'),responsive=await readFile('src/styles/responsive.css','utf8');
 assert.ok(source.includes('const bottomActionsMessage=!p&&!m.deleted&&(!!m.checklist||/^(image|video)\\//.test(m.attachment?.mime||""))'));
 assert.ok(source.includes('<div className={cn("message-actions",bottomActionsMessage&&"bottom-side-actions")}>'));
 assert.ok(source.includes('<div className="message-footer" hidden={!m.reactions.length}>'));
 assert.ok(!source.includes('photo-message-footer'));assert.ok(!source.includes('photo-reaction-button'));
 assert.ok(css.includes('.message.bottom-actions-row .message-content-grid > .bottom-side-actions {grid-row:1;align-self:end;'));
 assert.ok(!responsive.includes('.message-actions > .icon-button:nth-child(2)'));
 const mobileActions=responsive.match(/\.message-actions\s*\{([^}]+)\}/)?.[1];
 assert.ok(mobileActions);assert.match(mobileActions,/flex-direction:\s*column/);assert.match(mobileActions,/align-self:\s*flex-start/);assert.doesNotMatch(mobileActions,/margin-top:\s*20px/);
 const sideActions=css.match(/\.message-content-grid > \.message-actions\s*\{([^}]+)\}/)?.[1];assert.match(sideActions,/flex-direction:\s*column/);assert.match(sideActions,/align-self:\s*start/);
 const bottomActions=css.match(/\.message\.bottom-actions-row \.message-content-grid > \.bottom-side-actions\s*\{([^}]+)\}/)?.[1];assert.match(bottomActions,/grid-row:\s*1/);assert.match(bottomActions,/align-self:\s*end/);
 assert.match(responsive,/\.message-actions > \.icon-button\.tiny\s*\{[^}]*min-width:\s*44px/);
 const out=dir+'/photo-actions-panel.mjs';await build({entryPoints:['src/features/chat/ChatPanel.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
 const {ChatPanel}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));const noop=()=>{},asyncNoop=async()=>{};const room={id:'r',name:'Group',memberCount:2,color:'blue'};
 const messages=['text','image','audio','video','file','list'].map((kind,index)=>({id:kind,text:kind,senderId:'peer',senderName:'Peer',createdAt:new Date(2026,10,28,12,index).toISOString(),reactions:[],...(kind==='list'?{checklist:{title:'List',version:1,items:[]}}:kind==='text'?{}:{attachment:{id:kind,name:kind,mime:({image:'image/jpeg',audio:'audio/mpeg',video:'video/mp4',file:'text/plain'})[kind],size:1,url:'data:text/plain,a'}})}));
 const ref={current:null};const props={room,rooms:[room],events:[],userId:'me',lang:'en',locale:'en-US',t:k=>k,time:()=>'',onBack:noop,onRoomPhoto:noop,showMembers:noop,invite:noop,onCreateEvent:noop,onCreateRoom:noop,showChatSearch:false,setShowChatSearch:noop,chatQuery:'',setChatQuery:noop,chatFilter:{period:'all',range:{from:'',to:''},kind:'all'},setChatFilter:noop,pinnedMessages:[],chatScroll:{historyRef:ref,onScroll:noop,away:false},canLoadOlder:false,onLoadOlder:noop,busy:null,filtering:false,historyLoading:false,loadingMessages:false,filterLoading:false,currentMessages:messages,rawMessages:messages,bottomRef:ref,eventCard:noop,openDetail:noop,messageAction:asyncNoop,jumpToReply:noop,setGalleryId:noop,galleryId:null,deliverPending:noop,pendingReactions:{},react:noop,failed:null,sendMessage:noop,replying:null,editing:null,setReplying:noop,setEditing:noop,selected:'r',text:'',setText:noop,sendAttachment:asyncNoop,sendLocation:asyncNoop,composerRef:{current:null},onSaveList:asyncNoop,onUpdateList:asyncNoop,loadReactionMembers:async()=>[]};
 try{await act(async()=>root.render(createElement(ChatPanel,props)));for(const m of messages){const row=document.getElementById('message-'+m.id);assert.ok(row);const actions=row.querySelector('.message-actions');assert.ok(actions.parentElement.classList.contains('message-content-grid'));assert.equal(actions.classList.contains('bottom-side-actions'),['image','video','list'].includes(m.id));assert.ok(actions.querySelector('[aria-label=react]'));assert.ok(actions.querySelector('[data-message-actions]'));assert.ok(row.querySelector('.message-footer'));assert.equal(row.querySelector('.message-footer [data-message-actions]'),null);}
 const textMenu=document.querySelector('#message-text [data-message-actions]');await act(async()=>textMenu.click());assert.ok(document.querySelector('[role=menu] [role=menuitem]'));
 await act(async()=>document.querySelector('#message-text [data-message-actions]').click());
 const today=new Date(), timestamp=(days,hour,minute)=>new Date(today.getFullYear(),today.getMonth(),today.getDate()+days,hour,minute).toISOString();
 const lastSaturday=-((today.getDay()+6)%7)-2;
 const times=[timestamp(-16,12,30),timestamp(lastSaturday,12,45),timestamp(-1,14,10),timestamp(0,9,15),timestamp(0,9,15),timestamp(0,10,20)];
 const history=times.map((createdAt,i)=>({...messages[0],id:'dated-'+i,createdAt}));
 let filter;
 await act(async()=>root.render(createElement(ChatPanel,{...props,currentMessages:history,rawMessages:history,lang:'pt',locale:'pt-BR',setChatFilter:value=>{filter=value}})));
 const dayButtons=[...document.querySelectorAll('.date-separator button')];
 assert.equal(dayButtons.length,4);
 assert.match(dayButtons[0].textContent,/ de /);assert.equal(dayButtons[1].textContent,'Semana passada ▾');assert.match(dayButtons[2].textContent,/Ontem/);assert.match(dayButtons[3].textContent,/Hoje/);
 const minuteMarkers=[...document.querySelectorAll('.minute-separator time')];
 assert.deepEqual(minuteMarkers.map(x=>x.dateTime),[times[0],times[1],times[2],times[3],times[5]]);
 const lastWeekDate=new Date(times[1]);
 const expectedLabel=lastSaturday>=-6?lastWeekDate.toLocaleDateString('pt-BR',{weekday:'long'}):lastWeekDate.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});
 assert.equal(minuteMarkers[1].textContent,expectedLabel.charAt(0).toLocaleUpperCase('pt-BR')+expectedLabel.slice(1)+' 12:45');
 assert.equal(minuteMarkers[2].textContent,'Ontem 14:10');
 assert.equal(minuteMarkers[3].textContent,'09:15');
 await act(async()=>dayButtons[1].click());
 const options=[...document.querySelectorAll('[role=menuitem]')];assert.ok(options.some(b=>b.textContent==='Semana passada'));
 await act(async()=>options.find(b=>b.textContent==='Ontem').click());assert.equal(filter.period,'yesterday');
 }finally{await act(async()=>root.unmount())}
 });
 await test('message timestamps show today, yesterday, weekdays from the last seven days, and full older dates',async()=>{
 const out=dir+'/message-timestamp.mjs';
 await build({entryPoints:['src/messageTimestamp.ts'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external'});
 const {formatMessageMinute}=await import(pathToFileURL(out));
 const local=(year,month,day)=>new Date(year,month-1,day,9,15).toISOString();
 const monday=new Date(2026,11,7,12);
 assert.equal(formatMessageMinute(local(2026,12,7),'pt-BR',monday),'09:15');
 assert.equal(formatMessageMinute(local(2026,12,6),'pt-BR',monday),'Ontem 09:15');
 assert.equal(formatMessageMinute(local(2026,12,5),'pt-BR',monday),'Sábado 09:15');
 assert.equal(formatMessageMinute(local(2026,12,1),'pt-BR',monday),'Terça-feira 09:15');
 assert.equal(formatMessageMinute(local(2026,11,30),'pt-BR',monday),'30/11/2026 09:15');
 assert.equal(formatMessageMinute(local(2026,11,27),'pt-BR',monday),'27/11/2026 09:15');
 assert.equal(formatMessageMinute(new Date(2026,11,7,0,5).toISOString(),'pt-BR',monday),'00:05');
 assert.equal(formatMessageMinute(local(2026,12,7),'en-US',monday),'09:15');
 const newYear=new Date(2027,0,3,12);
 assert.equal(formatMessageMinute(local(2026,12,27),'pt-BR',newYear),'27/12/2026 09:15');
 });
 await test('shared chat panel preserves empty state and create-group callback',async()=>{
 const out=dir+'/chat-panel.mjs';await build({entryPoints:['src/features/chat/ChatPanel.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
 const {ChatPanel}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));let created=0;
 try{await act(async()=>root.render(createElement(ChatPanel,{room:undefined,t:k=>k,onCreateRoom:()=>created++})));assert.ok(document.querySelector('.chat-panel .chat-empty'));assert.equal(document.querySelector('.chat-empty h2').textContent,'connectTitle');await act(async()=>document.querySelector('.chat-empty button').click());assert.equal(created,1);assert.equal(document.querySelector('.chat-history'),null)}finally{await act(async()=>root.unmount())}
 });
 await test('shared calendar preserves month week agenda views and event callbacks',async()=>{
 const out=dir+'/calendar-views.mjs';await build({entryPoints:['src/features/calendar/CalendarViews.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
 const {CalendarPage,EventCard}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));
 const date=new Date(2026,10,25,12),plan={id:'event',roomId:'room',creatorId:'me',title:'Test event',description:'',location:'Park',startsAt:new Date(2026,10,25,12).toISOString(),endsAt:new Date(2026,10,25,13).toISOString(),color:'blue',cancelled:false,rsvps:[{userId:'me',name:'Alex',status:'yes'}]};
 const room={id:'room',name:'Test group',description:'',color:'blue',ownerId:'me',memberCount:1,unread:0};
 let calendarMode='month',chosenDay=null,calendarDate=date,hiddenCalendars=[],opened,createdDay,moved,created=0,rsvp;
 const setter=(get,set)=>v=>set(typeof v==='function'?v(get()):v);const fmt=(d,o)=>new Date(d).toLocaleString('en-US',o),time=d=>fmt(d,{hour:'2-digit',minute:'2-digit'}),t=k=>k;
 const render=async()=>act(async()=>root.render(createElement(CalendarPage,{calendarDate,chosenDay,events:[plan],rooms:[room],hiddenCalendars,calendarMode,fmt,time,t,today:date,onMove:n=>moved=n,onChooseMiniDay:d=>chosenDay=d,onNewEvent:()=>created++,onNewEventOnDay:d=>createdDay=d,onDetail:p=>opened=p.id,setHiddenCalendars:setter(()=>hiddenCalendars,v=>hiddenCalendars=v),setCalendarDate:setter(()=>calendarDate,v=>calendarDate=v),setChosenDay:setter(()=>chosenDay,v=>chosenDay=v),setCalendarMode:setter(()=>calendarMode,v=>calendarMode=v)})));
 try{await render();assert.equal(document.querySelectorAll('.month-cell').length,42);await act(async()=>document.querySelector('.calendar-event').click());assert.equal(opened,'event');await act(async()=>document.querySelector('.day-number').click());assert.ok(createdDay instanceof Date);await act(async()=>document.querySelector('.calendar-actions button').click());assert.equal(created,1);await act(async()=>document.querySelector('.month-label [aria-label=next]').click());assert.equal(moved,1);await act(async()=>document.querySelectorAll('.segmented button')[1].click());await render();assert.equal(document.querySelectorAll('.week-day').length,7);assert.ok(document.querySelector('.week-event'));await act(async()=>document.querySelectorAll('.segmented button')[2].click());await render();assert.ok(document.querySelector('.agenda-row'));await act(async()=>document.querySelector('.your-calendars input').click());await render();assert.equal(document.querySelector('.agenda-row'),null);await act(async()=>root.render(createElement(EventCard,{plan,userId:'me',fmt,time,t,busy:null,onDetail:p=>opened=p.id,onRsvp:(p,status)=>rsvp=status})));await act(async()=>document.querySelector('.rsvp-button').click());assert.equal(rsvp,'maybe')}finally{await act(async()=>root.unmount())}
 });
 await test('shared groups panel preserves previews, filtering, loading and navigation callbacks',async()=>{
 const out=dir+'/groups-panel.mjs';await build({entryPoints:['src/features/groups/GroupsPanel.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
 const {GroupsPanel}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));let chosen,created=0,joined=0,query='',filter='all',messageUnread=5;
 const rooms=[{id:'a',name:'Alpha',description:'',color:'blue',ownerId:'me',memberCount:2,unread:2,preview:{kind:'message',senderId:'peer',senderName:'Ana',text:'Olá'}},{id:'b',name:'Beta',description:'',color:'green',ownerId:'me',memberCount:3,unread:0,preview:{kind:'reaction',actorName:'Bia',emoji:'❤️',text:'Tudo bem'}}];
 const render=async(loading=false)=>act(async()=>root.render(createElement(GroupsPanel,{rooms,messageUnread,userId:'me',lang:'pt',selected:'a',loading,query,filter,t:key=>key,time:date=>date,onQueryChange:v=>query=v,onFilterChange:v=>filter=v,onSelect:r=>chosen=r.id,onCreate:()=>created++,onJoin:()=>joined++})));
 try{await render(true);assert.equal(document.querySelectorAll('.room-skeleton').length,4);await render();const rows=()=>[...document.querySelectorAll('.conversation-item')];assert.equal(rows().length,2);assert.equal(document.querySelector('.conversation-tabs button span').textContent,'5');assert.ok(rows()[0].textContent.includes('Ana: Olá'));assert.ok(rows()[1].textContent.includes('Bia reagiu ❤️'));assert.ok(rows()[0].classList.contains('selected'));await act(async()=>rows()[1].click());assert.equal(chosen,'b');await act(async()=>document.querySelector('.new-chat').click());await act(async()=>document.querySelector('.join-shortcut').click());assert.equal(created,1);assert.equal(joined,1);await act(async()=>document.querySelectorAll('.conversation-tabs button')[1].click());assert.equal(filter,'unread');await render();assert.equal(rows().length,1);filter='all';query='beta';await render();assert.equal(rows().length,1);assert.ok(rows()[0].textContent.includes('Beta'));await act(async()=>document.querySelector('[aria-label="clearSearch"]').click());assert.equal(query,'');query='no match';await render();assert.ok(document.querySelector('.small-empty').textContent.includes('noResults'));assert.equal(document.querySelector('.conversation-tabs button span').textContent,'5');messageUnread=120;await render();assert.equal(document.querySelector('.conversation-tabs button span').textContent,'99+');messageUnread=0;await render();assert.equal(document.querySelector('.conversation-tabs button span'),null)}finally{await act(async()=>root.unmount())}
 });
 await test('PWA install invite is limited to one local day and skips installed apps',async()=>{
 const out=dir+'/pwa-install.mjs';await build({entryPoints:['src/pwaInstall.ts'],outfile:out,bundle:true,platform:'browser',format:'esm'});
 const pwa=await import(pathToFileURL(out));const day=pwa.localDay(new Date(2026,10,25,7));assert.equal(day,'2026-11-25');
 assert.equal(pwa.shouldInviteInstall(false,'2026-11-24',day,true),true);
 assert.equal(pwa.shouldInviteInstall(false,day,day,true),false);
 assert.equal(pwa.shouldInviteInstall(true,'',day,true),false);
 assert.equal(pwa.shouldInviteInstall(false,'',day,false),false);
 const event=new Event('beforeinstallprompt',{cancelable:true});let calls=0;Object.defineProperties(event,{prompt:{value:async()=>{calls++}},userChoice:{value:Promise.resolve({outcome:'dismissed'})}});
 window.dispatchEvent(event);assert.ok(event.defaultPrevented);assert.equal(pwa.installationState().native,true);
 assert.equal(await pwa.installNative(),'dismissed');assert.equal(calls,1);assert.equal(await pwa.installNative(),'unavailable');
 pwa.markInstallInvite();assert.equal(pwa.installationState().lastDay,pwa.localDay());localStorage.removeItem('peakboo-install-invite-day');
 localStorage.setItem('peakboo-pwa-installed','1');
 assert.equal(pwa.installedPwa(),true);assert.equal(pwa.isPwaWindow(),false);
 const originalMatch=window.matchMedia;window.matchMedia=q=>({matches:q==='(display-mode: standalone)'});
 try{assert.equal(pwa.isPwaWindow(),true);window.matchMedia=q=>({matches:q==='(display-mode: fullscreen)'});assert.equal(pwa.isPwaWindow(),false)}finally{window.matchMedia=originalMatch;localStorage.removeItem('peakboo-pwa-installed')}

 });
 await test('mobile history restores the previous internal page and visual viewport tracks the keyboard',async()=>{
 const out=dir+'/app-navigation.mjs';await build({entryPoints:['src/appNavigation.ts'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external'});
 const {useAppNavigation,useMobileViewport}=await import(pathToFileURL(out));const {useState}=await import('react');
 const originalWidth=window.innerWidth,originalHeight=window.innerHeight,originalViewport=Object.getOwnPropertyDescriptor(window,'visualViewport');
 const originalAgent=Object.getOwnPropertyDescriptor(navigator,'userAgent'),originalMatch=window.matchMedia;
 Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone)',configurable:true});
 window.matchMedia=query=>({matches:query==='(display-mode: standalone)'});window.innerHeight=740;
 const viewport=new dom.window.EventTarget();Object.assign(viewport,{height:740,offsetTop:0,scale:1});
 Object.defineProperty(window,'visualViewport',{value:viewport,configurable:true});window.innerWidth=390;
 const root=createRoot(document.getElementById('root'));let navigate;
 function Harness(){const [view,setView]=useState('chats'),[mobile,setMobile]=useState(false),[selected,setSelected]=useState(null);
 useMobileViewport();useAppNavigation('navigation-test',view,mobile,selected,['room-a'],setView,setMobile,setSelected);
 navigate=(next)=>{setView(next==='calendar'?'calendar':'chats');setMobile(next==='room');if(next==='room')setSelected('room-a')};
 return createElement('div',{id:'route'},view==='calendar'?'calendar':mobile?selected:'groups')}
 const back=()=>act(async()=>{const done=new Promise(resolve=>window.addEventListener('popstate',resolve,{once:true}));history.back();await done});
 try{
 await act(async()=>root.render(createElement(Harness)));
 assert.equal(document.querySelector('#route').textContent,'groups');
 assert.ok(document.documentElement.hasAttribute('data-peakboo-iphone-pwa'));
 assert.ok(!document.documentElement.hasAttribute('data-peakboo-keyboard-open'));
 await act(async()=>navigate('room'));assert.equal(history.state.peakbooNavigation.route,'room:room-a');
 await act(async()=>navigate('calendar'));assert.equal(history.state.peakbooNavigation.route,'calendar');
 await back();assert.equal(document.querySelector('#route').textContent,'room-a');
 await back();assert.equal(document.querySelector('#route').textContent,'groups');
 viewport.height=410;viewport.offsetTop=12;viewport.dispatchEvent(new Event('resize'));
 assert.equal(document.documentElement.style.getPropertyValue('--peakboo-visible-height'),'410px');
 assert.equal(document.documentElement.style.getPropertyValue('--peakboo-visible-top'),'12px');
 assert.ok(document.documentElement.hasAttribute('data-peakboo-keyboard-open'));
 viewport.height=740;viewport.offsetTop=0;viewport.dispatchEvent(new Event('resize'));
 assert.ok(!document.documentElement.hasAttribute('data-peakboo-keyboard-open'));
 viewport.scale=2;viewport.dispatchEvent(new Event('resize'));assert.equal(document.documentElement.style.getPropertyValue('--peakboo-visible-height'),'');
 }finally{
 await act(async()=>root.unmount());window.innerWidth=originalWidth;window.innerHeight=originalHeight;window.matchMedia=originalMatch;
 if(originalAgent)Object.defineProperty(navigator,'userAgent',originalAgent);else delete navigator.userAgent;
 if(originalViewport)Object.defineProperty(window,'visualViewport',originalViewport);else delete window.visualViewport;
 }
 assert.ok(!document.documentElement.hasAttribute('data-peakboo-iphone-pwa'));
 });
 await test('reaction replacement is idempotent and preserves other users',async()=>{
 const out=dir+'/reaction.mjs';await build({entryPoints:['src/realtime.ts'],outfile:out,bundle:true,platform:'browser',format:'esm'});const {applyReaction}=await import(pathToFileURL(out));
 const message={id:'m',reactions:[{userId:'me',emoji:'👍'},{userId:'other',emoji:'❤️'}]};
 const change={messageId:'m',userId:'me',emoji:'🔥',active:true};
 assert.equal(applyReaction({...message,senderId:'me'},change).reactions[0].emoji,'👍');
 const changed=applyReaction(message,change);assert.deepEqual(changed.reactions,[{userId:'other',emoji:'❤️'},{userId:'me',emoji:'🔥'}]);
 assert.equal(applyReaction(changed,change),changed);
 assert.equal(applyReaction(changed,{...change,emoji:'👍',active:false}),changed);
 assert.deepEqual(applyReaction(changed,{...change,active:false}).reactions,[{userId:'other',emoji:'❤️'}]);
 });
 await test('reply reference shows author, media fallback and redacts deleted sources',async()=>{
 const out=dir+'/reply-reference.mjs';await build({entryPoints:['src/ReplyReference.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic'});const {ReplyReference,replySnapshot}=await import(pathToFileURL(out));
 const source={id:'original',text:'Full original text',senderId:'peer',senderName:'Maria',createdAt:'2026-11-24',reactions:[]};let jumped=0,cancelled=0;const root=createRoot(document.getElementById('root'));
 const render=props=>act(async()=>root.render(createElement(ReplyReference,{message:{...source,...replySnapshot(source)},ownId:'me',lang:'pt',...props})));
 try{await render({onJump:()=>jumped++});assert.ok(document.querySelector('.reply-reference svg'));assert.ok(document.body.textContent.includes('Maria:Full original text'));await act(async()=>document.querySelector('.reply-reference-line').click());assert.equal(jumped,1);
 await render({source:{...source,text:'',attachment:{mime:'audio/webm'}},onCancel:()=>cancelled++});assert.ok(document.body.textContent.includes('Áudio'));await act(async()=>document.querySelector('[aria-label="Cancelar resposta"]').click());assert.equal(cancelled,1);
 await render({source:{...source,deleted:true},onJump:()=>jumped++});assert.ok(document.body.textContent.includes('Mensagem excluída'));assert.ok(!document.body.textContent.includes('Full original text'));assert.equal(document.querySelector('button.reply-reference-line'),null);
 await render({source:{...source,senderId:'me'},lang:'en'});assert.ok(document.body.textContent.includes('You:'));
 }finally{await act(async()=>root.unmount())}
 });

 await test('session persists across tab storage loss, survives temporary failures, and clears on confirmed expiry',async()=>{
 const out=dir+'/session-api.mjs';await build({entryPoints:['src/api.ts'],outfile:out,bundle:true,platform:'browser',format:'esm',define:{'import.meta.env':'{}'}});const api=await import(pathToFileURL(out));
 localStorage.removeItem(api.SESSION_KEY);sessionStorage.setItem(api.SESSION_KEY,'legacy-token');
 try{
 assert.equal(api.getToken(),'legacy-token');assert.equal(sessionStorage.getItem(api.SESSION_KEY),null);assert.equal(localStorage.getItem(api.SESSION_KEY),'legacy-token');
 sessionStorage.clear();assert.equal(api.getToken(),'legacy-token');
 globalThis.fetch=async()=>{throw Error('offline')};await assert.rejects(api.request('/api/bootstrap'),/NETWORK_ERROR/);assert.equal(api.getToken(),'legacy-token');
 globalThis.fetch=async()=>new Response(JSON.stringify({error:'SERVICE_UNAVAILABLE'}),{status:503});await assert.rejects(api.request('/api/bootstrap'),/SERVICE_UNAVAILABLE/);assert.equal(api.getToken(),'legacy-token');
 globalThis.fetch=async()=>new Response(JSON.stringify({error:'UNAUTHORIZED'}),{status:401});await assert.rejects(api.request('/api/bootstrap'),/UNAUTHORIZED/);assert.equal(api.getToken(),null);
 globalThis.fetch=async()=>new Response('{}',{headers:{'set-auth-token':'fresh-token'}});await api.request('/api/auth/sign-in/email','POST',{});assert.equal(localStorage.getItem(api.SESSION_KEY),'fresh-token');api.clearToken();assert.equal(api.getToken(),null);
 }finally{api.clearToken()}
 });
 await test('offline startup keeps the persisted session and offers retry rather than login',async()=>{
 localStorage.setItem('peakboo-session','offline-session');globalThis.fetch=async()=>{throw Error('offline')};const root=await mount('src/App.tsx');
 try{assert.equal(localStorage.getItem('peakboo-session'),'offline-session');assert.equal(document.querySelector('input[type=password]'),null);assert.ok(document.body.textContent.includes('Sua sessão foi mantida'));assert.ok([...document.querySelectorAll('button')].some(b=>b.textContent==='Tentar novamente'))}
 finally{await act(async()=>root.unmount());localStorage.removeItem('peakboo-session')}
 });
 await test('production ignores stored examples and requires real authentication',async()=>{localStorage.setItem('peakboo-demo-v1',JSON.stringify({boot:{user:{name:'FAKE ACCOUNT'},rooms:[{name:'FAKE ROOM'}]}}));let calls=0;globalThis.fetch=async()=>{calls++;throw Error('Unexpected network')};const root=await mount('src/App.tsx');try{assert.ok(document.querySelector('input[type=password]'));assert.ok(document.querySelector('[role=dialog]'));assert.equal(document.querySelector('.auth-tabs .active').textContent,'Entrar');assert.ok(!document.activeElement.closest('.auth-tabs'));assert.equal(document.querySelector('input[name=name]'),null);assert.equal(document.querySelector('input[name=password]').minLength,8);await act(async()=>document.querySelector('.auth-tabs button:first-child').click());assert.ok(document.querySelector('input[name=name]'));assert.equal(document.querySelector('input[name=password]').autocomplete,'new-password');await act(async()=>document.querySelector('.password-input button').click());assert.equal(document.querySelector('input[name=password]').type,'text');await act(async()=>document.querySelector('.password-input button').click());assert.equal(document.querySelector('input[name=password]').type,'password');await act(async()=>document.querySelector('.auth-tabs button:last-child').click());assert.equal(document.querySelector('input[name=name]'),null);assert.equal(document.querySelector('input[name=password]').autocomplete,'current-password');assert.ok(!document.body.textContent.includes('FAKE ROOM'));assert.ok(!document.body.textContent.includes('Alex Morgan'));assert.ok(!document.querySelector('.demo-banner'));assert.equal(calls,0)}finally{await act(async()=>root.unmount())}});
 await test('portfolio ignores real sessions, renders sample rooms and never requests authentication',async()=>{localStorage.removeItem('peakboo-demo-v1');localStorage.setItem('peakboo-session','real-session-must-not-be-used');let calls=0;globalThis.fetch=async()=>{calls++;throw Error('Unexpected network')};const root=await mount('src/portfolio/PortfolioApp.tsx');try{assert.ok(document.body.textContent.includes('Pessoal do fim de semana'));assert.ok(document.querySelector('.demo-banner'));assert.equal(document.querySelector('.sidebar-note'),null);assert.ok(document.querySelector('.chat-events-bar'));assert.equal(document.querySelector('input[type=password]'),null);
 assert.ok(document.querySelector('.search-field input'));assert.equal(document.querySelector('.conversation-title [aria-expanded]'),null);
 const searchToggle=document.querySelector('.chat-header [aria-controls="chat-message-search"]');assert.ok(searchToggle);await act(async()=>searchToggle.click());assert.ok(document.querySelector('.chat-panel > .chat-search'));assert.ok(document.querySelector('.chat-header-title h2'));await act(async()=>searchToggle.click());assert.equal(document.querySelector('.chat-search'),null);assert.ok(document.querySelector('.search-field input'));
 const day=document.querySelector('.day-separator button');assert.ok(day);await act(async()=>day.click());assert.ok(document.querySelector('[role=menu][aria-label="Filtrar período"]'));assert.equal(document.querySelector('.chat-search'),null);await act(async()=>document.querySelector('.bubble-menu-backdrop').dispatchEvent(new Event('pointerdown',{bubbles:true})));
 const plus=document.querySelector('[data-live-message-composer] button[aria-haspopup=dialog]');assert.ok(plus);await act(async()=>plus.click());
 const menu=document.querySelector('.attachment-popover[role=dialog]');assert.ok(menu);assert.ok(menu.querySelector('.grid-cols-4'));assert.equal(menu.querySelector('.grid-cols-4').children.length,6);assert.equal(document.querySelector('[data-message-composer]').getAttribute('enterkeyhint'),'enter');for(const label of ['Galeria','Câmera','Arquivo','Localização','Criar compromisso','Criar lista'])assert.ok(menu.textContent.includes(label));assert.equal(document.querySelector('.chat-header [aria-label="Criar compromisso"]'),null);
 await act(async()=>menu.querySelector('[aria-label="Fechar anexos"]').click());assert.equal(document.querySelector('.attachment-popover'),null);
 const action=document.querySelector('[aria-label="Ações da mensagem"]');assert.ok(action);await act(async()=>action.click());const reply=[...document.querySelectorAll('[role=menuitem]')].find(x=>x.textContent==='Responder');assert.ok(reply);await act(async()=>reply.click());assert.ok(document.querySelector('.reply-draft svg'));assert.ok(document.querySelector('.reply-draft strong').textContent.endsWith(':'));await act(async()=>document.querySelector('[aria-label="Cancelar resposta"]').click());assert.equal(document.querySelector('.reply-draft'),null);
 const pinAction=document.querySelector('[aria-label="Ações da mensagem"]');await act(async()=>pinAction.click());const pinButton=[...document.querySelectorAll('[role=menuitem]')].find(x=>x.textContent==='Fixar mensagem');await act(async()=>pinButton.click());assert.ok(document.querySelector('.pinned-chat-bar'));
 const reaction=document.querySelector('.message-actions [aria-haspopup="menu"]');await act(async()=>reaction.click());assert.equal(document.querySelectorAll('.reaction-grid [role=menuitem]').length,24);await act(async()=>document.querySelector('.bubble-menu-backdrop').dispatchEvent(new Event('pointerdown',{bubbles:true})));
 assert.equal(document.querySelector('.message.own .reaction-grid'),null);assert.equal(document.querySelector('.message.own .message-actions [aria-label="Reagir"]'),null);
 const badge=document.querySelector('.reactions button');assert.ok(badge);const before=badge.textContent;
 await act(async()=>badge.click());const peopleDialog=document.querySelector('[role=dialog]');assert.ok(peopleDialog.textContent.includes('Reações'));assert.ok(peopleDialog.textContent.includes('Marina'));assert.ok(peopleDialog.textContent.includes('Bia'));assert.equal(peopleDialog.querySelectorAll('.member-list>div').length,2);
 await act(async()=>peopleDialog.querySelector('[aria-label="Fechar"]').click());assert.equal(document.querySelector('.reactions button').textContent,before);assert.equal(calls,0);
 const chatSearch=document.querySelector('.chat-header [aria-expanded]');await act(async()=>chatSearch.click());assert.ok(document.querySelector('.chat-panel > .chat-search'));await act(async()=>chatSearch.click());assert.equal(document.querySelector('.chat-search'),null);assert.equal(document.querySelector('.compact-event'),null);
 const about=[...document.querySelectorAll('button')].find(x=>x.textContent==='Sobre a demonstração');assert.ok(about);await act(async()=>about.click());assert.equal(document.querySelector('input[type=password]'),null);assert.equal(calls,0)}finally{await act(async()=>root.unmount());localStorage.removeItem('peakboo-session')}});
 await test('upcoming bar hides empty, past, cancelled and other-room events and sorts future events',async()=>{const out=dir+'/bar.mjs';await build({entryPoints:['src/UpcomingEventsBar.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic'});const {default:Bar}=await import(pathToFileURL(out));const {renderToStaticMarkup}=await import('react-dom/server');const now=new Date('2026-11-24T12:00:00Z');const events=[{id:'later',roomId:'a',title:'Later',startsAt:'2026-11-25T15:00:00Z'},{id:'past',roomId:'a',title:'Past',startsAt:'2026-11-23T12:00:00Z'},{id:'cancelled',roomId:'a',title:'Cancelled',startsAt:'2026-11-25T12:00:00Z',cancelled:true},{id:'other',roomId:'b',title:'Other room',startsAt:'2026-11-25T12:00:00Z'},{id:'earlier',roomId:'a',title:'Earlier',startsAt:'2026-11-25T12:00:00Z'}];const html=renderToStaticMarkup(createElement(Bar,{events,roomId:'a',lang:'pt',now,onSelect:()=>{}}));assert.ok(html.includes('Próximos eventos'));assert.ok(html.indexOf('Earlier')<html.indexOf('Later'));for(const absent of ['Past','Cancelled','Other room'])assert.ok(!html.includes(absent));assert.equal(renderToStaticMarkup(createElement(Bar,{events,roomId:'empty',lang:'en',now,onSelect:()=>{}})),'');});
 await test('media cache deduplicates requests and isolates sessions; skeleton reserves dimensions without filenames',async()=>{
 const out=dir+'/media.mjs';await build({entryPoints:['src/Media.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});const media=await import(pathToFileURL(out));
 const create=URL.createObjectURL,revoke=URL.revokeObjectURL;let calls=0,seq=0;URL.createObjectURL=()=>`blob:media-${++seq}`;URL.revokeObjectURL=()=>{};localStorage.setItem('peakboo-session','test-a');
 globalThis.fetch=async()=>{calls++;return {ok:true,blob:async()=>new Blob(['photo'],{type:'image/png'})}};
 const src='/api/media/12345678-1234-1234-1234-123456789abc';media.setMediaAccount('a');
 const urls=await Promise.all([media.cachedMedia(src),media.cachedMedia(src)]);assert.equal(calls,1);assert.equal(urls[0],urls[1]);await media.cachedMedia(src);assert.equal(calls,1);
 media.setMediaAccount('b');localStorage.setItem('peakboo-session','test-b');await media.cachedMedia(src);assert.equal(calls,2);
 const {renderToStaticMarkup}=await import('react-dom/server');const html=renderToStaticMarkup(createElement(media.MessageMedia,{attachment:{id:'12345678-1234-1234-1234-123456789abc',mime:'image/png',name:'internal-uuid-technical.png',size:123,width:800,height:400}}));assert.ok(html.includes('aspect-ratio:2'));assert.ok(!html.includes('media-skeleton'),'cached image must not flash a skeleton');assert.ok(!html.includes('internal-uuid'));
 const cold=renderToStaticMarkup(createElement(media.MessageMedia,{attachment:{id:'12345678-1234-1234-1234-123456789abe',mime:'image/png',name:'internal-uuid-technical.png',size:123,width:800,height:400}}));assert.ok(cold.includes('aspect-ratio:2'));assert.ok(cold.includes('media-skeleton'),'uncached image still reserves its loading state');assert.ok(!cold.includes('internal-uuid'));
 globalThis.fetch=async()=>{calls++;return {ok:true,blob:async()=>new Blob(['audio'],{type:'audio/mp4'})}};
 const audioSrc='/api/media/12345678-1234-1234-1234-123456789abd';
 const firstAudio=await media.cachedMedia(audioSrc,true);assert.equal(calls,3);
 assert.equal(await media.cachedMedia(audioSrc,true),firstAudio);
 const freshAudio=await media.cachedMedia(audioSrc,true,true);assert.notEqual(freshAudio,firstAudio);assert.equal(calls,4);
 media.setMediaAccount('');localStorage.removeItem('peakboo-session');URL.createObjectURL=create;URL.revokeObjectURL=revoke;
 });
 await test('persistent media policy covers avatars, photos, audio, video and documents',async()=>{
 const out=dir+'/media-policy.mjs';await build({entryPoints:['src/mediaCache.ts'],outfile:out,bundle:true,platform:'browser',format:'esm'});
 const {cacheableMedia,mediaCacheKey,MEDIA_CACHE_LIMIT,MEDIA_CACHE_MAX_FILE,MEDIA_CACHE_TTL}=await import(pathToFileURL(out));
 for(const type of ['image/webp','image/jpeg','audio/mp4','video/mp4','application/pdf','text/plain'])assert.equal(cacheableMedia(new Blob(['data'],{type})),true);
 assert.equal(cacheableMedia(new Blob([],{type:'image/jpeg'})),false);
 assert.equal(cacheableMedia(new Blob(['x'],{type:''})),false);
 assert.equal(MEDIA_CACHE_LIMIT,128*1024*1024);assert.equal(MEDIA_CACHE_MAX_FILE,30*1024*1024);assert.equal(MEDIA_CACHE_TTL,7*86400000);
 const src='/api/media/12345678-1234-1234-1234-123456789abc';
 assert.equal(await mediaCacheKey('','token',src),null);assert.equal(await mediaCacheKey('a','',src),null);
 assert.notEqual(await mediaCacheKey('a','token',src),await mediaCacheKey('b','token',src));
 assert.notEqual(await mediaCacheKey('a','token',src),await mediaCacheKey('a','other',src));
 });
 await test('optimistic send is immediate, fails visibly and retries with one message ID',async()=>{
 localStorage.setItem('peakboo-session','optimistic-test');const roomId='12345678-1234-1234-1234-123456789abc';let rejectPost,posted=[],confirmed=[];
 const response=data=>({ok:true,headers:{get:()=>null},json:async()=>data});
 globalThis.fetch=async(url,options={})=>{const path=String(url);if(path.endsWith('/api/bootstrap'))return response({user:{id:'me',name:'Tester',email:'test@example.invalid'},rooms:[{id:roomId,name:'Test room',ownerId:'me',color:'purple',description:'',memberCount:1,unread:0}],events:[]});if(path.endsWith('/messages')&&options.method==='POST'){const body=JSON.parse(options.body);posted.push(body);if(posted.length===1)return new Promise((_,reject)=>{rejectPost=reject});confirmed=[{...body,senderId:'me',senderName:'Tester',createdAt:new Date().toISOString(),reactions:[]}];return response({id:body.id})}if(path.includes('/messages'))return response({messages:confirmed,hasMore:false});if(path.endsWith('/api/live'))throw Error('No live stream in test');return response({ok:true})};
 const root=await mount('src/App.tsx');try{
 await act(async()=>{await new Promise(r=>setTimeout(r,10))});
 const emoji=document.querySelector('[aria-label="Abrir lista de emojis"]');assert.ok(emoji);await act(async()=>emoji.click());const smile=[...document.querySelectorAll('[data-live-message-composer] button')].find(b=>b.textContent==='😊');await act(async()=>smile.click());
 await act(async()=>document.querySelector('[aria-label="Enviar mensagem"]').click());assert.equal(posted.length,1);assert.ok(document.querySelector('.pending-message').textContent.includes('Enviando'));assert.ok(document.querySelector('.message-bubble').textContent.includes('😊'));assert.equal(document.querySelector('[data-live-message-composer] textarea').value,'');
 await act(async()=>{rejectPost(Error('Offline'));await new Promise(r=>setTimeout(r,0))});assert.ok(document.querySelector('.pending-message').textContent.includes('Não enviada'));
 await act(async()=>{document.querySelector('.pending-message button').click();await new Promise(r=>setTimeout(r,10))});assert.equal(posted.length,2);assert.equal(posted[0].id,posted[1].id);assert.equal(document.querySelectorAll('.message').length,1);assert.equal(document.querySelector('.pending-message'),null);
 }finally{await act(async()=>root.unmount());localStorage.removeItem('peakboo-session')}
 });
 await test('reaction appears before API confirmation and rolls back on failure',async()=>{
 localStorage.setItem('peakboo-session','reaction-test');const roomId='12345678-1234-1234-1234-123456789abc',messageId='12345678-1234-1234-1234-123456789abd';
 let rejectReaction,posted=[];const original={id:messageId,senderId:'peer',senderName:'Peer',text:'Hello',createdAt:new Date().toISOString(),reactions:[]};
 const response=data=>({ok:true,headers:{get:()=>null},json:async()=>data});
 globalThis.fetch=async(url,options={})=>{const path=String(url);if(path.endsWith('/api/bootstrap'))return response({user:{id:'me',name:'Tester',email:'test@example.invalid'},rooms:[{id:roomId,name:'Reaction room',ownerId:'me',color:'purple',description:'',memberCount:2,unread:0}],events:[]});if(path.endsWith('/reaction')){posted.push(JSON.parse(options.body));return new Promise((_,reject)=>{rejectReaction=reject})}if(path.includes('/messages'))return response({messages:[original],hasMore:false});if(path.endsWith('/api/live'))throw Error('offline');return response({ok:true})};
 const root=await mount('src/App.tsx');try{
 await act(async()=>new Promise(r=>setTimeout(r,10)));await act(async()=>document.querySelector('.message-actions [aria-haspopup=menu]').click());
 await act(async()=>document.querySelector('.reaction-grid [aria-label="👍"]').click());
 assert.equal(posted.length,1);assert.equal(posted[0].active,true);assert.ok(document.querySelector('.reactions .mine'));
 await act(async()=>{rejectReaction(Error('Offline'));await new Promise(r=>setTimeout(r,0))});assert.equal(document.querySelector('.reactions .mine'),null);
 }finally{await act(async()=>root.unmount());localStorage.removeItem('peakboo-session')}
 });
 await test('chat scroll follows latest on open, preserves reading and counts incoming messages',async()=>{
 const fixture=dir+'/scroll-fixture.tsx';await writeFile(fixture,`import {useState} from 'react';import {useChatScroll} from '../src/useChatScroll';export default function Fixture(){const [messages,setMessages]=useState(()=>Array.from({length:5},(_,i)=>({id:String(i+1),createdAt:new Date(2026,10,24,12,i+1).toISOString(),senderId:'peer',senderName:'Peer',text:'message',reactions:[]})));const scroll=useChatScroll('room',messages,false,false,'me');return <><div className="scroll-fixture" ref={scroll.historyRef} onScroll={scroll.onScroll}>{messages.map(m=><span key={m.id}>{m.id}</span>)}</div><button id="incoming" onClick={()=>setMessages(old=>[...old,{...old.at(-1)!,id:'incoming',createdAt:new Date(2026,10,24,13).toISOString()}])}>incoming</button><button id="older" onClick={()=>{scroll.preserveOlder();setMessages(old=>[{...old[0],id:'older',createdAt:new Date(2026,10,24,11).toISOString()},...old])}}>older</button><button id="jump" onClick={scroll.jump}>jump</button><output>{scroll.away?'away':'bottom'}:{scroll.newCount}</output></>}`);
 const proto=dom.window.HTMLElement.prototype,oldHeight=Object.getOwnPropertyDescriptor(proto,'scrollHeight'),oldClient=Object.getOwnPropertyDescriptor(proto,'clientHeight');Object.defineProperty(proto,'scrollHeight',{configurable:true,get(){return this.className==='scroll-fixture'?this.children.length*200:0}});Object.defineProperty(proto,'clientHeight',{configurable:true,get(){return this.className==='scroll-fixture'?200:0}});
 const root=await mount(fixture);try{const box=document.querySelector('.scroll-fixture');assert.ok(box.scrollTop>=800);await act(async()=>{box.scrollTop=100;box.dispatchEvent(new Event('scroll',{bubbles:true}))});await act(async()=>document.getElementById('incoming').click());assert.equal(box.scrollTop,100);assert.equal(document.querySelector('output').textContent,'away:1');await act(async()=>document.getElementById('older').click());assert.equal(box.scrollTop,300);assert.equal(document.querySelector('output').textContent,'away:1');await act(async()=>document.getElementById('jump').click());assert.ok(box.scrollTop>=1200);assert.equal(document.querySelector('output').textContent,'bottom:0')}finally{await act(async()=>root.unmount());if(oldHeight)Object.defineProperty(proto,'scrollHeight',oldHeight);else delete proto.scrollHeight;if(oldClient)Object.defineProperty(proto,'clientHeight',oldClient);else delete proto.clientHeight}
 });
 await test('audio speed cycles and image zoom responds to wheel and pinch',async()=>{
 const fixture=dir+'/media-controls.tsx';await writeFile(fixture,`import {ChatAudioPlayer} from '../src/ChatAudioPlayer';import {ZoomableChatImage} from '../src/ZoomableChatImage';export default function Fixture(){return <><ChatAudioPlayer src="blob:test-audio"/><div id="zoom-fixture"><ZoomableChatImage src="data:image/png;base64,iVBORw0KGgo=" alt="Foto"/></div></>}`);
 const root=await mount(fixture);try{
 const rate=document.querySelector('.voice-rate');assert.equal(rate.textContent,'1×');await act(async()=>rate.click());assert.equal(rate.textContent,'1.5×');await act(async()=>rate.click());assert.equal(rate.textContent,'2×');await act(async()=>rate.click());assert.equal(rate.textContent,'1×');assert.ok(document.querySelector('.voice-waveform'));assert.ok(document.querySelector('.voice-play'));
 const viewport=document.querySelector('#zoom-fixture>div>div'),image=document.querySelector('#zoom-fixture img');Object.defineProperty(viewport,'clientWidth',{value:400});Object.defineProperty(viewport,'clientHeight',{value:300});Object.defineProperty(image,'offsetWidth',{value:400});Object.defineProperty(image,'offsetHeight',{value:300});viewport.getBoundingClientRect=()=>({left:0,top:0,width:400,height:300});viewport.setPointerCapture=()=>{};viewport.hasPointerCapture=()=>false;
 await act(async()=>viewport.dispatchEvent(new dom.window.WheelEvent('wheel',{deltaY:-300,clientX:200,clientY:150,bubbles:true,cancelable:true})));assert.ok(!document.getElementById('zoom-fixture').textContent.includes('100%'));
 await act(async()=>document.querySelector('[aria-label="Restaurar tamanho"]').click());assert.ok(document.getElementById('zoom-fixture').textContent.includes('100%'));
 await act(async()=>{for(const [id,x] of [[1,100],[2,300]])viewport.dispatchEvent(new dom.window.PointerEvent('pointerdown',{pointerId:id,pointerType:'touch',clientX:x,clientY:150,bubbles:true,cancelable:true}));viewport.dispatchEvent(new dom.window.PointerEvent('pointermove',{pointerId:2,pointerType:'touch',clientX:400,clientY:150,bubbles:true,cancelable:true}))});assert.ok(document.getElementById('zoom-fixture').textContent.includes('150%'));
 }finally{await act(async()=>root.unmount())}
 });
 await test('pinned cache survives remounts, stays visible while refreshing and clears on account change',async()=>{
 const fixture=dir+'/pinned-cache.tsx';await writeFile(fixture,`import {useState} from 'react';import {usePinnedMessages} from '../src/usePinnedMessages';export default function Fixture(){const [user,setUser]=useState('pin-user'),[room,setRoom]=useState('a'),[revision,setRevision]=useState(0);const pins=usePinnedMessages(user,room,revision);return <><button id="switch-room" onClick={()=>setRoom(room==='a'?'b':'a')}/><button id="refresh-pins" onClick={()=>setRevision(x=>x+1)}/><button id="logout-pins" onClick={()=>setUser('')}/><output>{pins.map(p=>p.text).join(',')}</output></>}`);
 let calls=0,resolvePending;globalThis.fetch=async(url)=>{calls++;if(calls===3)return new Promise(resolve=>{resolvePending=resolve});return new Response(JSON.stringify({messages:[{id:'pin-'+calls,text:String(url).includes('/a/')?'Pinned A':'Pinned B',pinned:true}]}),{headers:{'Content-Type':'application/json'}})};
 const root=await mount(fixture);try{
 assert.equal(document.querySelector('output').textContent,'Pinned A');assert.equal(calls,1);
 await act(async()=>document.getElementById('switch-room').click());assert.equal(document.querySelector('output').textContent,'Pinned B');assert.equal(calls,2);
 await act(async()=>document.getElementById('switch-room').click());assert.equal(document.querySelector('output').textContent,'Pinned A');assert.equal(calls,2);
 await act(async()=>document.getElementById('refresh-pins').click());assert.equal(document.querySelector('output').textContent,'Pinned A');assert.equal(calls,3);
 await act(async()=>resolvePending(new Response(JSON.stringify({messages:[]}))));assert.equal(document.querySelector('output').textContent,'');
 await act(async()=>document.getElementById('logout-pins').click());assert.deepEqual(Object.keys(localStorage).filter(k=>k.startsWith('peakboo-pins-v2:pin-user:')),[]);
 }finally{await act(async()=>root.unmount())}
 // A separate authenticated mount reads durable data without a loading flash or request.
 localStorage.setItem('peakboo-pins-v2:pin-user:a',JSON.stringify({at:Date.now(),messages:[{id:'saved',text:'Durable pin',pinned:true}]}));
 const remounted=await mount(fixture);try{assert.equal(document.querySelector('output').textContent,'Durable pin');assert.equal(calls,3)}finally{await act(async()=>remounted.unmount());localStorage.removeItem('peakboo-pins-v2:pin-user:a')}
 });

 await test('swipe reply requires a deliberate right drag and ignores scrolling, controls and cancellation',async()=>{
 const fixture=dir+'/swipe-reply.tsx';await writeFile(fixture,`import {useState} from 'react';import {SwipeReply} from '../src/SwipeReply';export default function Fixture(){const [count,setCount]=useState(0);return <><SwipeReply id="swipe-test" onReply={()=>setCount(x=>x+1)}><span id="swipe-text">Message</span><button id="swipe-control">Play</button></SwipeReply><output>{count}</output></>}`);
 const root=await mount(fixture);try{
 const row=document.getElementById('swipe-test'),text=document.getElementById('swipe-text');row.setPointerCapture=()=>{};row.hasPointerCapture=()=>false;
 const pointer=async(target,type,x,y)=>act(async()=>target.dispatchEvent(new dom.window.PointerEvent(type,{pointerId:1,pointerType:'touch',isPrimary:true,clientX:x,clientY:y,bubbles:true})));
 await pointer(text,'pointerdown',100,100);await pointer(row,'pointermove',175,103);assert.ok(row.querySelector('.ready'));await pointer(row,'pointerup',175,103);assert.equal(document.querySelector('output').textContent,'1');
 for(const [dx,dy] of [[15,80],[-80,0],[30,0]]){await pointer(text,'pointerdown',100,100);await pointer(row,'pointermove',100+dx,100+dy);await pointer(row,'pointerup',100+dx,100+dy)}assert.equal(document.querySelector('output').textContent,'1');
 await pointer(text,'pointerdown',100,100);await pointer(row,'pointermove',180,100);await pointer(row,'pointercancel',180,100);await pointer(row,'pointerup',180,100);assert.equal(document.querySelector('output').textContent,'1');
 await pointer(document.getElementById('swipe-control'),'pointerdown',100,100);await pointer(row,'pointermove',180,100);await pointer(row,'pointerup',180,100);assert.equal(document.querySelector('output').textContent,'1');
 }finally{await act(async()=>root.unmount())}
 });

 await test('group deletion asks for confirmation, cancels safely and removes demo data without API calls',async()=>{
 localStorage.removeItem('peakboo-session');localStorage.removeItem('peakboo-demo-v1');let calls=0;globalThis.fetch=async()=>{calls++;throw Error('Unexpected network')};
 const root=await mount('src/portfolio/PortfolioApp.tsx');try{
 assert.ok(document.querySelector('.mobile-brand .brand-wordmark'));assert.equal(document.querySelector('.topbar .mobile-settings'),null);assert.ok(document.querySelector('.chat-photo-button'));
 const groupName=document.querySelector('.chat-header h2').textContent;
 await act(async()=>document.querySelector('.chat-photo-button').click());assert.ok(document.querySelector('.room-photo-picker'));
 await act(async()=>document.querySelector('.delete-group-entry').click());assert.ok(document.querySelector('[role=dialog]').textContent.includes('Esta ação não pode ser desfeita'));
 await act(async()=>[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='Cancelar').click());assert.equal(document.querySelector('[role=dialog]'),null);assert.equal(document.querySelector('.chat-header h2').textContent,groupName);
 await act(async()=>document.querySelector('.chat-photo-button').click());await act(async()=>document.querySelector('.delete-group-entry').click());await act(async()=>[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='Excluir grupo').click());
 assert.equal(document.querySelector('[role=dialog]'),null);assert.ok(!document.querySelector('.conversation-panel').textContent.includes(groupName));assert.equal(calls,0);
 const saved=JSON.parse(localStorage.getItem('peakboo-demo-v1'));assert.ok(!saved.boot.rooms.some(r=>r.id==='weekend'));assert.equal(saved.messages.weekend,undefined);assert.ok(!saved.boot.events.some(e=>e.roomId==='weekend'));
 }finally{await act(async()=>root.unmount());localStorage.removeItem('peakboo-demo-v1')}
 });

 await test('real group deletion preserves data on error, prevents duplicate requests and allows retry',async()=>{
 const roomId='12345678-1234-1234-1234-123456789abc';localStorage.setItem('peakboo-session','delete-test');let resolveDelete,deleted=false,deleteCalls=0;
 const response=(data,ok=true)=>({ok,headers:{get:()=>null},json:async()=>data});
 globalThis.fetch=async(url,options={})=>{const path=String(url);if(options.method==='DELETE'){deleteCalls++;return new Promise(resolve=>{resolveDelete=resolve})}if(path.endsWith('/api/bootstrap'))return response({user:{id:'me',name:'Owner',email:'owner@example.invalid'},rooms:deleted?[]:[{id:roomId,name:'Delete test group',ownerId:'me',color:'purple',memberCount:1,unread:0}],events:[]});if(path.includes('/messages'))return response({messages:[],hasMore:false});if(path.endsWith('/api/live'))throw Error('No live stream in test');return response({ok:true})};
 const root=await mount('src/App.tsx');try{
 await act(async()=>document.querySelector('.chat-photo-button').click());await act(async()=>document.querySelector('.delete-group-entry').click());
 const confirm=()=>[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='Excluir grupo');
 await act(async()=>{confirm().click();confirm().click()});assert.equal(deleteCalls,1);assert.equal(confirm().disabled,true);assert.equal(confirm().getAttribute('aria-busy'),'true');
 await act(async()=>resolveDelete(response({error:'SERVER_ERROR'},false)));assert.ok(document.querySelector('[role=alert]'));assert.ok(document.querySelector('.conversation-panel').textContent.includes('Delete test group'));assert.equal(confirm().disabled,false);
 await act(async()=>confirm().click());assert.equal(deleteCalls,2);deleted=true;await act(async()=>resolveDelete(response({ok:true})));assert.equal(document.querySelector('[role=dialog]'),null);assert.ok(!document.querySelector('.conversation-panel').textContent.includes('Delete test group'));
 }finally{await act(async()=>root.unmount());localStorage.removeItem('peakboo-session')}
 });


 await test('chat header search is never hidden by the mobile first-button rule',async()=>{
 const entry=await readFile('src/styles.css','utf8');
 const imports=[...entry.matchAll(/@import "\.\/(styles\/[^"]+\.css)";/g)].map(m=>m[1]);
 assert.ok(imports.length>1);const css=(await Promise.all(imports.map(path=>readFile('src/'+path,'utf8')))).join('\n');
 assert.ok(!css.includes('.chat-header-actions > .icon-button:first-child'));
 });

 await test('photo swipe replies once without opening gallery; taps, reversal, pinch and mouse work independently',async()=>{
 const fixture=dir+'/photo-swipe.tsx';await writeFile(fixture,`import {useState} from 'react';import {SwipeReply} from '../src/SwipeReply';export default function Fixture(){const [replies,setReplies]=useState(0),[photos,setPhotos]=useState(0);return <><SwipeReply id="photo-row" onReply={()=>setReplies(x=>x+1)}><button className="open-chat-photo" onClick={()=>setPhotos(x=>x+1)}><img id="swipe-photo" alt="Photo"/></button></SwipeReply><output>{replies}:{photos}</output></>}`);
 const root=await mount(fixture);try{
 const row=document.getElementById('photo-row'),photo=document.getElementById('swipe-photo'),button=photo.parentElement;
 row.setPointerCapture=()=>{};row.hasPointerCapture=()=>false;
 const pointer=async(target,type,x,y,extra={})=>act(async()=>target.dispatchEvent(new dom.window.PointerEvent(type,{pointerId:1,pointerType:'touch',isPrimary:true,clientX:x,clientY:y,bubbles:true,cancelable:true,...extra})));
 await pointer(photo,'pointerdown',100,100);await pointer(row,'pointermove',152,103);assert.ok(row.querySelector('.ready'));await pointer(row,'pointerup',152,103);
 await act(async()=>button.click());assert.equal(document.querySelector('output').textContent,'1:0');
 await pointer(photo,'pointerdown',100,100);await pointer(photo,'pointerup',100,100);await act(async()=>button.click());assert.equal(document.querySelector('output').textContent,'1:1');
 await pointer(photo,'pointerdown',100,100);await pointer(row,'pointermove',170,100);await pointer(row,'pointerup',120,100);assert.equal(document.querySelector('output').textContent,'1:1');
 await pointer(photo,'pointerdown',100,100);await pointer(row,'pointermove',170,100);await pointer(document.body,'pointerdown',200,100,{pointerId:2,isPrimary:false});await pointer(row,'pointerup',170,100);assert.equal(document.querySelector('output').textContent,'1:1');assert.equal(row.querySelector('.ready'),null);
 await pointer(photo,'pointerdown',100,100,{pointerType:'mouse',button:0});await pointer(row,'pointermove',155,100,{pointerType:'mouse'});await pointer(row,'pointerup',155,100,{pointerType:'mouse'});assert.equal(document.querySelector('output').textContent,'2:1');
 await pointer(photo,'pointerdown',100,100,{pointerType:'mouse',button:2});await pointer(row,'pointermove',180,100,{pointerType:'mouse',button:2});await pointer(row,'pointerup',180,100,{pointerType:'mouse',button:2});assert.equal(document.querySelector('output').textContent,'2:1');
 }finally{await act(async()=>root.unmount())}
 });


 await test('groups-only navigation shows unread badges and internal notifications without decorative title dots',async()=>{localStorage.removeItem('peakboo-demo-v1');const root=await mount('src/portfolio/PortfolioApp.tsx');try{const nav=[...document.querySelectorAll('.mobile-nav button')];assert.equal(nav.length,4);assert.ok(nav[0].textContent.includes('Grupos'));assert.ok(nav[1].textContent.includes('Agenda'));assert.ok(nav[2].textContent.includes('Notificações'));assert.ok(nav[0].querySelector('.notification-count'));assert.equal(document.querySelector('.title-dot'),null);await act(async()=>nav[2].click());assert.ok(document.querySelector('.notification-center'));await act(async()=>document.querySelector('[role=dialog] [aria-label=Fechar]').click());await act(async()=>nav[1].click());assert.equal(document.querySelector('.calendar-page h1').textContent,'Agenda');assert.equal(document.querySelector('.title-dot'),null)}finally{await act(async()=>root.unmount())}});
 await test('group invitation modal shows a token and manual entry uses a token',async()=>{localStorage.removeItem('peakboo-demo-v1');const root=await mount('src/portfolio/PortfolioApp.tsx');try{await act(async()=>document.querySelector('.chat-photo-button').click());const token=document.querySelector('input[aria-label="Token de convite"]'),link=document.querySelector('input[aria-label="Link de convite"]');assert.ok(token.value);assert.ok(link.value.endsWith(encodeURIComponent(token.value)));assert.ok([...document.querySelectorAll('[role=dialog] button')].some(b=>b.textContent==='Copiar token'));await act(async()=>document.querySelector('[role=dialog] [aria-label=Fechar]').click());await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Entrar com token').click());assert.ok(document.querySelector('input[name=code]'));assert.equal(document.querySelector('input[name=code]').placeholder,'Cole o token de convite')}finally{await act(async()=>root.unmount())}});
 await test('calendar reminders and read state are computed locally',async()=>{localStorage.removeItem('peakboo-notifications-v1:notice-user');const fixture=dir+'/notifications.tsx';await writeFile(fixture,`import {useInternalNotifications,NotificationCenter} from '../src/InternalNotifications';const now=Date.now();const boot={user:{id:'notice-user',name:'Test',email:''},rooms:[{id:'r',name:'Friends',unread:2}],events:[{id:'e',roomId:'r',title:'Meet',startsAt:new Date(now+600000).toISOString(),endsAt:new Date(now+3600000).toISOString(),rsvps:[],cancelled:false}],activity:[{id:'a',eventId:'e',roomId:'r',eventTitle:'Meet',roomName:'Friends',action:'created',createdAt:new Date(now).toISOString()}]} as any;export default function Fixture(){const center=useInternalNotifications(boot);return <><output>{center.agendaUnread}:{center.messageUnread}</output><NotificationCenter boot={boot} center={center} lang="pt" onRoom={()=>{}} onEvent={()=>{}}/></>}`);const root=await mount(fixture);try{assert.equal(document.querySelector('output').textContent,'3:2');assert.ok(document.body.textContent.includes('60 min'));assert.ok(document.body.textContent.includes('15 min'));await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Marcar avisos')).click());assert.equal(document.querySelector('output').textContent,'0:2');assert.equal(JSON.parse(localStorage.getItem('peakboo-notifications-v1:notice-user')).length,3)}finally{await act(async()=>root.unmount())}});
 await test('account notification state applies remote reads and dismissals and migrates legacy local flags',async()=>{
 const key='peakboo-notifications-v1:account-notice-test',a='activity:11111111-1111-4111-8111-111111111111',b='activity:22222222-2222-4222-8222-222222222222',c='activity:33333333-3333-4333-8333-333333333333';
 localStorage.setItem(key,JSON.stringify([c]));localStorage.setItem('peakboo-session','account-test-token');
 const previousFetch=globalThis.fetch,calls=[];
 globalThis.fetch=async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return new Response('{"ok":true}',{status:200})};
 const fixture=dir+'/account-notifications.tsx';
 await writeFile(fixture,`import {useInternalNotifications,NotificationCenter} from '../src/InternalNotifications';const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333'];const boot={user:{id:'account-notice-test',name:'Test',email:''},rooms:[{id:'r',name:'Friends',unread:2}],events:[],activity:ids.map(id=>({id,eventId:'e',roomId:'r',eventTitle:id,roomName:'Friends',action:'created',createdAt:new Date().toISOString()})),notificationState:{read:['activity:'+ids[0]],dismissed:['activity:'+ids[1]]}} as any;export default function Fixture(){const center=useInternalNotifications(boot,true);return <><output>{center.agendaUnread}:{center.notices.length}:{center.messageUnread}</output><NotificationCenter boot={boot} center={center} lang="pt" onRoom={()=>{}} onEvent={()=>{}}/></>}`);
 const root=await mount(fixture);try{await act(async()=>new Promise(r=>setTimeout(r,0)));assert.equal(document.querySelector('output').textContent,'0:2:2');assert.equal(document.querySelectorAll('.notification-unread-dot').length,0);assert.equal(calls.length,1);assert.deepEqual(calls[0].body,{read:[c],dismissed:[]});assert.ok(calls[0].url.endsWith('/api/notifications/state'))}finally{await act(async()=>root.unmount());globalThis.fetch=previousFetch;localStorage.removeItem(key);localStorage.removeItem('peakboo-session')}
 });
 await test('private invitation generates canonical local QR',async()=>{const fixture=dir+'/invite-tools.tsx';await writeFile(fixture,`import {InvitationTools} from '../src/InvitationTools';export default function Fixture(){return <InvitationTools url="https://main.peakboo.workers.dev/#invite=sample" name="Friends" lang="pt"/>}`);const root=await mount(fixture);try{await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Mostrar QR Code').click());await act(async()=>new Promise(r=>setTimeout(r,0)));const img=document.querySelector('.invite-qr img');assert.ok(img);const {default:QRCode}=await import('qrcode');const expected=await QRCode.toString('https://main.peakboo.workers.dev/#invite=sample',{type:'svg',margin:4,errorCorrectionLevel:'M'});assert.equal(decodeURIComponent(img.getAttribute('src').split(',').slice(1).join(',')),expected)}finally{await act(async()=>root.unmount())}});
 await test('legacy username routes no longer render a public profile',async()=>{localStorage.removeItem('peakboo-session');history.replaceState(null,'','/@alice');const root=await mount('src/App.tsx');try{assert.equal(document.querySelector('.public-profile-page'),null);assert.equal(document.querySelector('input[name=handle]'),null)}finally{await act(async()=>root.unmount());history.replaceState(null,'','/')}});
 await test('native touch reply survives Safari pointer cancellation and keeps scrolling and pinch available',async()=>{
 const fixture=dir+'/touch-reply.tsx';await writeFile(fixture,`import {useState} from 'react';import {SwipeReply} from '../src/SwipeReply';export default function Fixture(){const [n,setN]=useState(0);return <><SwipeReply id="native-swipe" onReply={()=>setN(x=>x+1)}><span>Message</span></SwipeReply><output>{n}</output></>}`);
 const root=await mount(fixture);try{
 const row=document.getElementById('native-swipe');const touch=(x,y,id=1)=>({identifier:id,clientX:x,clientY:y});
 const fire=async(type,touches,changedTouches=touches)=>{const event=new dom.window.TouchEvent(type,{bubbles:true,cancelable:true,touches,changedTouches});await act(async()=>row.dispatchEvent(event));return event};
 await fire('touchstart',[touch(100,100)]);const move=await fire('touchmove',[touch(125,105)]);assert.equal(move.defaultPrevented,true);
 await act(async()=>row.dispatchEvent(new dom.window.PointerEvent('pointercancel',{pointerId:1,pointerType:'touch',isPrimary:true,bubbles:true})));assert.ok(row.className.includes('swiping'));
 await fire('touchmove',[touch(158,108)]);assert.ok(row.querySelector('.ready'));await fire('touchend',[],[touch(158,108)]);assert.equal(document.querySelector('output').textContent,'1');
 await fire('touchstart',[touch(100,100)]);const scroll=await fire('touchmove',[touch(105,140)]);assert.equal(scroll.defaultPrevented,false);await fire('touchend',[],[touch(160,170)]);assert.equal(document.querySelector('output').textContent,'1');
 await fire('touchstart',[touch(100,100)]);await fire('touchmove',[touch(160,100)]);const pinch=await fire('touchstart',[touch(160,100),touch(200,100,2)]);assert.equal(pinch.defaultPrevented,false);await fire('touchend',[],[touch(180,100)]);assert.equal(document.querySelector('output').textContent,'1');
 await fire('touchstart',[touch(100,100)]);await fire('touchmove',[touch(160,100)]);await fire('touchcancel',[],[touch(160,100)]);assert.equal(document.querySelector('output').textContent,'1');
 }finally{await act(async()=>root.unmount())}
 });


 await test('avatar falls back to initials after failed media and failed image decode',async()=>{
 const fixture=dir+'/avatar-failure.tsx';await writeFile(fixture,`import {useState} from 'react';import {Avatar} from '../src/components';export default function Fixture(){const [src,setSrc]=useState('/api/media/12345678-1234-1234-1234-123456789abc');return <><Avatar name="Ana Silva" image={src}/><button id="bad-decode" onClick={()=>setSrc('data:image/png;base64,broken')}/><button id="good" onClick={()=>setSrc('data:image/png;base64,valid')}/></>}`);
 globalThis.fetch=async()=>new Response('{}',{status:404});const root=await mount(fixture);
 try{await act(async()=>new Promise(r=>setTimeout(r,0)));assert.equal(document.querySelector('.avatar').textContent,'AS');assert.equal(document.querySelector('.avatar .media-skeleton'),null);
 await act(async()=>document.querySelector('#bad-decode').click());const img=document.querySelector('.avatar img');assert.ok(img);await act(async()=>img.dispatchEvent(new Event('error')));assert.equal(document.querySelector('.avatar img'),null);assert.equal(document.querySelector('.avatar .media-skeleton'),null);
 await act(async()=>document.querySelector('#good').click());const good=document.querySelector('.avatar img');assert.ok(good);await act(async()=>good.dispatchEvent(new Event('load')));assert.equal(good.style.opacity,'1');assert.equal(document.querySelector('.avatar .media-skeleton'),null)
 }finally{await act(async()=>root.unmount())}
 });
 await test('portfolio sender names open a local read-only profile without network',async()=>{
 localStorage.removeItem('peakboo-demo-v1');let calls=0;globalThis.fetch=async()=>{calls++;throw Error('Unexpected network')};const root=await mount('src/portfolio/PortfolioApp.tsx');
 try{const sender=document.querySelector('button.sender-name');assert.ok(sender);const name=sender.textContent;assert.match(sender.getAttribute('data-sender-color'),/^(?:[0-9]|1[01])$/);await act(async()=>sender.click());const profile=document.querySelector('[role=dialog] .profile-editor');assert.ok(profile);assert.ok(profile.textContent.includes(name));assert.equal(profile.querySelector('form'),null);assert.equal(calls,0);await act(async()=>document.querySelector('[role=dialog] [aria-label=Fechar]').click());assert.equal(document.querySelector('[role=dialog]'),null)}finally{await act(async()=>root.unmount());localStorage.removeItem('peakboo-demo-v1')}
 });

 await test('native video safety rejects oversized recordings before preview',async()=>{
 const out=dir+'/native-video.mjs';await build({entryPoints:['src/videoCompression.ts'],outfile:out,bundle:true,platform:'browser',format:'esm'});
 const {nativeVideoDimensionsSafe,optimizeVideoAttachment,NATIVE_VIDEO_MAX_BYTES}=await import(pathToFileURL(out));
 assert.equal(NATIVE_VIDEO_MAX_BYTES,60*1024*1024);
 assert.equal(nativeVideoDimensionsSafe(1920,1080,90),true);assert.equal(nativeVideoDimensionsSafe(1080,1920,30),true);
 assert.equal(nativeVideoDimensionsSafe(3840,2160,10),false);assert.equal(nativeVideoDimensionsSafe(1280,720,91),false);
 assert.equal(nativeVideoDimensionsSafe(0,0,1),false);assert.equal(nativeVideoDimensionsSafe(1280,720,Infinity),false);
 await assert.rejects(optimizeVideoAttachment(new File([],'empty.mp4',{type:'video/mp4'}),undefined,undefined,true),/NATIVE_VIDEO_LIMIT/);
 });
 await test('camera JPEG dimensions are parsed before a bounded resize and canvas is released',async()=>{
 const out=dir+'/camera-prepare.mjs';await build({entryPoints:['src/imageCompression.ts'],outfile:out,bundle:true,platform:'browser',format:'esm'});const {jpegDimensions,prepareCameraPhoto,prepareNativeCameraPhoto}=await import(pathToFileURL(out));
 const jpeg=new File([new Uint8Array([255,216,255,192,0,11,8,15,160,23,112,1,1,17,0,255,217])],'camera.jpg',{type:'image/jpeg'});
 assert.deepEqual(await jpegDimensions(jpeg),{width:6000,height:4000});
 const oversized=new File([new Uint8Array([255,216,255,192,0,11,8,23,112,31,64,1,1,17,0,255,217])],'48mp.jpg',{type:'image/jpeg'});
 await assert.rejects(prepareNativeCameraPhoto(oversized),/NATIVE_CAMERA_PHOTO_LIMIT/);
 await assert.rejects(prepareNativeCameraPhoto(new File(['heic'],'photo.heic',{type:'image/heic'})),/NATIVE_CAMERA_PHOTO_LIMIT/);
 const oldBitmap=globalThis.createImageBitmap,oldContext=window.HTMLCanvasElement.prototype.getContext,oldBlob=window.HTMLCanvasElement.prototype.toBlob;let options,closed=0,canvas;
 globalThis.createImageBitmap=async(_file,opts)=>{options=opts;return {width:1067,height:711,close(){closed++}}};
 window.HTMLCanvasElement.prototype.getContext=function(){canvas=this;return {drawImage(){}}};
 window.HTMLCanvasElement.prototype.toBlob=function(cb){assert.equal(closed,1);cb(new Blob(['photo'],{type:'image/jpeg'}))};
 try{const result=await prepareNativeCameraPhoto(jpeg);assert.equal(options.resizeWidth,1067);assert.equal(result.type,'image/jpeg');assert.equal(closed,1);assert.equal(canvas.width,0);assert.equal(canvas.height,0);await assert.rejects(prepareCameraPhoto(new File(['bad'],'bad.jpg',{type:'image/jpeg'})),/CAMERA_PHOTO_UNSUPPORTED/)}
 finally{globalThis.createImageBitmap=oldBitmap;window.HTMLCanvasElement.prototype.getContext=oldContext;window.HTMLCanvasElement.prototype.toBlob=oldBlob}
 });

 await test('settings open on profile and reset to profile on reopening',async()=>{
 const out=dir+'/settings-dialog.mjs';await build({entryPoints:['src/features/account/AccountDialogs.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
 const {SettingsDialog}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));
 const render=open=>act(async()=>root.render(createElement(SettingsDialog,{open,onClose:()=>{},lang:'pt',setLang:()=>{},theme:'light',setTheme:()=>{},profile:createElement('span',null,'Profile content'),signOut:()=>{},onChangePassword:()=>{},t:k=>k,showPassword:false,setShowPassword:()=>{},busy:null,formError:''})));
 const active=()=>document.querySelector('[role=tab][aria-selected=true]').textContent;
 try{await render(true);assert.equal(active(),'profile');const appearance=[...document.querySelectorAll('[role=tab]')].find(tab=>tab.textContent==='appearance');await act(async()=>appearance.dispatchEvent(new window.MouseEvent('mousedown',{bubbles:true,button:0})));assert.equal(active(),'appearance');await render(false);await render(true);assert.equal(active(),'profile')}finally{await act(async()=>root.unmount())}
 });
 await test('sidebar account name is noninteractive in both app variants',async()=>{
 for(const file of ['src/App.tsx','src/portfolio/PortfolioApp.tsx']){const source=await readFile(file,'utf8');assert.ok(source.includes('<div className="user-profile-details">'));assert.ok(source.includes('<button className="nav-item" onClick={() => openModal("settings")}>'))}
 });
 await test('shared event form preserves room choice, local date and submit callback',async()=>{
 const out=dir+'/event-form.mjs';await build({entryPoints:['src/features/calendar/EventFormDialog.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});const {EventFormDialog}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));let saved,closed=0;
 const room={id:'r',name:'Group',description:'',color:'blue',ownerId:'me',memberCount:1,unread:0};
 try{await act(async()=>root.render(createElement(EventFormDialog,{open:true,onClose:()=>closed++,t:k=>k,editPlan:null,selected:'r',rooms:[room],eventTitle:'Meeting',setEventTitle:()=>{},eventDay:'2026-12-01',setEventDay:()=>{},eventColor:'blue',setEventColor:()=>{},formError:'',busy:null,saveEvent:e=>{e.preventDefault();saved=new window.FormData(e.currentTarget)}})));
 const form=document.querySelector('[role=dialog] form');assert.equal(form.querySelector('select').value,'r');assert.equal(form.querySelector('[name=date]').value,'2026-12-01');assert.equal(form.querySelector('[name=start]').value,'16:00');assert.ok(form.querySelector('[aria-label=blue][aria-pressed=true]'));
 await act(async()=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));assert.equal(saved.get('roomId'),'r');await act(async()=>form.querySelector('.form-footer button').click());assert.equal(closed,1);
 }finally{await act(async()=>root.unmount())}
 });

 await test('location cards preserve captions, validate coordinates and link to Google Maps',async()=>{
 const out=dir+'/location-media.mjs';await build({entryPoints:['src/Media.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
 const {MessageText,mapCoordinates,MessageMedia}=await import(pathToFileURL(out));const root=createRoot(document.getElementById('root'));
 try{
 assert.deepEqual(mapCoordinates('https://www.google.com/maps/search/?api=1&query=-23.5,-46.6'),{lat:-23.5,lon:-46.6});
 assert.deepEqual(mapCoordinates('https://www.openstreetmap.org/?mlat=0&mlon=0#map=16/0/0'),{lat:0,lon:0});
 assert.equal(mapCoordinates('https://www.google.com/maps/search/?api=1&query=91,0'),null);
 assert.equal(mapCoordinates('https://example.com/maps/search/?api=1&query=1,2'),null);
 await act(async()=>root.render(createElement(MessageText,{text:'Meeting point\nhttps://www.google.com/maps/search/?api=1&query=-23.5,-46.6',lang:'en'})));
 const card=document.querySelector('.location-card');assert.ok(card);assert.equal(card.hostname,'www.google.com');assert.equal(card.querySelector('iframe').loading||card.querySelector('iframe').getAttribute('loading'),'lazy');assert.ok(document.getElementById('root').textContent.includes('Meeting point'));
 await act(async()=>root.render(createElement(MessageMedia,{attachment:{id:'voice',name:'voice.webm',mime:'audio/webm',size:32,url:'data:audio/webm;base64,YQ=='},lang:'en'})));
 const frame=document.querySelector('.message-audio .media-frame');assert.ok(frame);assert.equal(frame.style.width,'280px');assert.equal(frame.style.height,'54px');assert.ok(frame.querySelector('.voice-player'));assert.equal(frame.querySelector('.media-skeleton'),null);assert.ok(frame.querySelector('[aria-label="Play audio"]'));
 }finally{await act(async()=>root.unmount())}
 });
 await test('dismissed notifications persist across remount and preserve unread chat count',async()=>{
 const out=dir+'/internal-notifications.mjs';await build({entryPoints:['src/InternalNotifications.tsx'],outfile:out,bundle:true,platform:'browser',format:'esm',packages:'external',jsx:'automatic',define:{'import.meta.env':'{}'}});
 const {useInternalNotifications,NotificationCenter}=await import(pathToFileURL(out));
 const key='peakboo-notifications-v1:dismiss-test:dismissed';localStorage.removeItem(key);
 const room={id:'r',name:'Group',description:'',color:'blue',ownerId:'dismiss-test',memberCount:1,unread:2,lastAt:'2026-11-25T12:00:00Z'};
 const boot={user:{id:'dismiss-test',name:'Test',email:'test@example.invalid'},rooms:[room],events:[],activity:[{id:'notice',roomId:'r',eventId:'event',eventTitle:'Meeting',roomName:'Group',action:'created',createdAt:'2026-11-25T12:00:00Z'}]};
 let center;function Fixture(){center=useInternalNotifications(boot);return createElement(NotificationCenter,{boot,center,lang:'en',onRoom:()=>{},onEvent:()=>{}})}
 let root=createRoot(document.getElementById('root'));
 try{await act(async()=>root.render(createElement(Fixture)));assert.equal(center.total,3);assert.ok(document.querySelector('.notification-mark-read.ghost'));await act(async()=>document.querySelectorAll('.notification-delete')[1].click());assert.equal(center.total,2);assert.equal(center.notices.length,0);await act(async()=>document.querySelector('.notification-delete').click());assert.equal(center.total,0);assert.equal(center.messageUnread,2);await act(async()=>root.unmount());root=createRoot(document.getElementById('root'));await act(async()=>root.render(createElement(Fixture)));assert.equal(center.total,0);assert.ok(document.querySelector('.notification-empty'));}finally{await act(async()=>root.unmount());localStorage.removeItem(key)}
 });
}finally{await rm(dir,{recursive:true,force:true});dom.window.close()}

