
const ZONES=JSON.parse(document.getElementById('world-catalog').textContent);
const $=id=>document.getElementById(id), STORAGE_KEY='phonicsSafari.world.v1';
const N=ZONES.reduce((n,z)=>n+z.animals.length,0);
const allowedKeys=new Set(ZONES.flatMap(z=>z.animals.flatMap(a=>['learnSeen'+a.name,'quizBest'+a.name,'safari'+a.name,'bond'+a.name])).concat('pandaBond'));
let persistence=true,activeProfile=null;
function loadState(){try{const src=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');let next={};for(const k of allowedKeys){if(typeof src[k]==='string')next[k]=src[k]}return next}catch(e){persistence=false;return {}}}
let state=loadState();
function persist(){if(activeProfile){const p=schoolDB.pupils.find(p=>p.id===activeProfile);if(p){p.progress={...state};saveSchool()}return}try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));persistence=true}catch(e){persistence=false}}
function isRescued(animal){return state['safari'+animal.name]==='yes'}
function zoneRescued(i){return ZONES[i].animals.filter(isRescued).length}
function zoneDone(i){return zoneRescued(i)===ZONES[i].animals.length}
function zoneOpen(i){return i===0||ZONES.slice(0,i).every((_,j)=>zoneDone(j))}
function totalRescued(){return ZONES.reduce((n,z,i)=>n+zoneRescued(i),0)}
function esc(s){return String(s).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]))}
const positions=[
 {p:[23.4,64.5,30.2],d:[12,46.3,17]},
 {p:[81.9,52.8,29],d:[28.7,29.4,18]},
 {p:[22,41.8,29],d:[48,82,17]},
 {p:[78.4,26.65,28.5],d:[70.4,46.6,17]},
 {p:[25.4,19.5,29],d:[87.3,70.6,18]}
];
function updateCounts(){const n=totalRescued();$('mapCount').textContent=n+' / '+N;$('gameCount').textContent='🐾 '+n+'/'+N;$('collectionCount').textContent=n+' / '+N+' animals';$('collectionFill').style.width=(n/N*100)+'%';$('collectionMeter').setAttribute('aria-valuenow',String(n))}
function renderMap(){
 $('mapStops').innerHTML=ZONES.map((z,i)=>{let done=zoneDone(i),open=zoneOpen(i),pos=positions[i];return '<button type="button" class="map-stop '+(done?'complete ': '')+(open?'available':'locked')+'" data-zone="'+i+'" style="--px:'+pos.p[0]+'%;--py:'+pos.p[1]+'%;--pw:'+pos.p[2]+'%;--dx:'+pos.d[0]+'%;--dy:'+pos.d[1]+'%;--dw:'+pos.d[2]+'%" aria-label="'+esc(z.title+', '+zoneRescued(i)+' of '+z.animals.length+' animals rescued, '+(done?'completed':open?'open':'locked'))+'" '+(!open?'aria-disabled="true"':'')+'><span class="zone-state" aria-hidden="true">'+(done?'✓':open?'▶':'🔒')+'</span><span class="zone-name">'+esc(z.title.split(' ')[0])+'<br>'+esc(z.title.split(' ').slice(1).join(' '))+'</span></button>'}).join('');
 document.querySelectorAll('.map-stop').forEach(b=>b.addEventListener('click',()=>{let i=Number(b.dataset.zone);if(zoneOpen(i))enterZone(i);else{const prev=ZONES.slice(0,i).findIndex((_,j)=>!zoneDone(j));announce('🔒 Rescue all '+ZONES[prev].animals.length+' animals in '+ZONES[prev].title+' to continue.')}}));updateCounts();
}
let toastTimer;
function announce(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
function switchPage(page){$('mapView').hidden=page!=='map';$('collectionView').hidden=page!=='collection';$('gameView').hidden=page!=='game';$('modeView').hidden=page!=='mode';$('pupilView').hidden=page!=='pupil';$('dashboardView').hidden=page!=='dashboard';window.scrollTo(0,0)}
function showMap(){closeGame();switchPage('map');renderMap()}
function showCollection(){closeGame();switchPage('collection');renderCollection()}
function renderCollection(){
 $('collectionGroups').innerHTML=ZONES.map((z,zi)=>'<section class="collection-group"><h2>'+esc(z.title)+'<small>'+zoneRescued(zi)+'/'+z.animals.length+'</small></h2><div class="animal-grid">'+z.animals.map((a,ai)=>{let ok=isRescued(a);return '<button class="animal-tile '+(ok?'':'locked')+'" data-zone="'+zi+'" data-animal="'+ai+'" '+(ok?'':'disabled')+' aria-label="'+esc(ok?'Play with '+a.name:a.name+' locked')+'"><img src="'+a.thumb+'" alt="'+a.name+'">'+(!ok?'<span class="animal-lock">🔒</span>':'')+'<span>'+esc(a.name)+' · -'+esc(a.family)+'</span><small>'+(ok?'Play & care':'Not rescued yet')+'</small></button>'}).join('')+'</div></section>').join('');
 document.querySelectorAll('.animal-tile:not([disabled])').forEach(b=>b.addEventListener('click',()=>enterZone(Number(b.dataset.zone),Number(b.dataset.animal))));updateCounts();
}
let frame=null,activeZone=-1,activeToken='',requestSerial=0;
function closeGame(){requestSerial++;if(frame){frame.remove();frame=null}activeZone=-1;activeToken='';$('gameLoading').hidden=false}
const ZONE_FILES = ["zones/bamboo-forest.html", "zones/golden-grassland.html", "zones/crystal-river.html", "zones/wild-mountain.html", "zones/tropical-paradise.html"];
async function inflateZone(i){
 const response=await fetch(ZONE_FILES[i]);
 if(!response.ok)throw new Error('Zone unavailable ('+response.status+').');
 return await response.text();
}
function jsLiteral(x){return JSON.stringify(x).replace(/</g,'\\u003c')}
function injectWorld(src,token,animal){
 const start='<script>(function(){const token='+jsLiteral(token)+',items=Object.assign(Object.create(null),'+jsLiteral(state)+');window.worldStore={getItem(k){k=String(k);return Object.prototype.hasOwnProperty.call(items,k)?items[k]:null},setItem(k,v){k=String(k);v=String(v);items[k]=v;parent.postMessage({type:"safari-world-progress",token,key:k,value:v},"*")},removeItem(k){k=String(k);delete items[k];parent.postMessage({type:"safari-world-progress",token,key:k,value:null},"*")}};})();<\/script>';
 const tracker='<script>(function(){let answers=[];const originalStart=window.startQuiz,originalAnswer=window.answer;window.startQuiz=function(){answers=[];return originalStart.apply(this,arguments)};window.answer=function(w,b){const wasLocked=locked,target=order[idx];if(!wasLocked&&idx===0)answers=[];const result=originalAnswer.apply(this,arguments);if(!wasLocked&&locked)answers.push({target,chosen:w});return result};const worldOriginalReward=window.reward;const worldToken='+jsLiteral(token)+';if(typeof worldOriginalReward==="function")window.reward=function(){const result=worldOriginalReward.apply(this,arguments);parent.postMessage({type:"safari-world-attempt",token:worldToken,animal:stations[active][0],score:score,answers:answers.slice()},"*");return result}})();<\/script>';
 const end=tracker+(Number.isInteger(animal)?'<script>openPet('+animal+');<\/script>':'');
 // Insert before any game scripts, preserve the document doctype, and launch care only after scripts are ready.
 return src.replace(/<html\b[^>]*>/i,m=>m+start).replace(/<\/body\s*>/i,end+'</body>');
}
async function enterZone(i,animal=null){
 if(!Number.isInteger(i)||i<0||i>=ZONES.length||!zoneOpen(i))return;
 if(animal!==null&&(!ZONES[i].animals[animal]||!isRescued(ZONES[i].animals[animal])))return;
 closeGame();let req=requestSerial;activeZone=i;activeToken=String(Date.now())+'-'+req+'-'+Math.random();let token=activeToken;
 $('zoneHeading').textContent=ZONES[i].title;$('gameLoading').innerHTML='<p>Entering '+esc(ZONES[i].title)+'…</p><small>Getting your zone ready.</small>';$('gameLoading').hidden=false;
 updateCounts();switchPage('game');
 try{
  const src=await inflateZone(i);if(req!==requestSerial)return;
  frame=document.createElement('iframe');frame.title=ZONES[i].title+' learning game';frame.setAttribute('allow','autoplay; fullscreen');frame.setAttribute('allowfullscreen','');frame.srcdoc=injectWorld(src,token,animal);frame.addEventListener('load',()=>{if(req===requestSerial)$('gameLoading').hidden=true},{once:true});$('gameHost').appendChild(frame);
 }catch(e){if(req!==requestSerial)return;$('gameLoading').innerHTML='<p>Unable to open this zone.</p><small>'+esc(e.message)+'</small>'}
}
function applyProgress(key,value){
 if(!allowedKeys.has(key))return false;
 if(value===null){delete state[key];persist();return true}
 if(typeof value!=='string'||value.length>160)return false;
 if(key.startsWith('safari')&&value!=='yes')return false;
 if(key.startsWith('quizBest')&&(!/^\d$/.test(value)||Number(value)>8))return false;
 if(key.startsWith('learnSeen')&&!/^(?:[0-7](?:,[0-7])*)?$/.test(value))return false;
 if((key.startsWith('bond')||key==='pandaBond')&&!/^\d+$/.test(value))return false;
 const newRescue=key.startsWith('safari')&&state[key]!=='yes';
 const wasOpen=ZONES.map((_,i)=>zoneOpen(i));state[key]=value;persist();updateCounts();
 if(newRescue){const unlocked=ZONES.findIndex((_,i)=>!wasOpen[i]&&zoneOpen(i));if(unlocked!==-1)announce('🎉 '+ZONES[unlocked].title+' unlocked!');else if(totalRescued()===N)announce('🏆 All 21 animals rescued!')}
 return true;
}
window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow||!e.data||e.data.token!==activeToken)return;
 if(e.data.type==='safari-world-attempt'){if(activeProfile&&ZONES[activeZone].animals.some(a=>a.name===e.data.animal))recordSchoolAttempt(e.data.animal,e.data.score,e.data.answers);return}
 if(e.data.type!=='safari-world-progress')return;
 const k=e.data.key; if(typeof k!=='string')return;
 const scoped=ZONES[activeZone].animals.some(a=>['learnSeen'+a.name,'quizBest'+a.name,'safari'+a.name,'bond'+a.name].includes(k))||(activeZone===0&&k==='pandaBond');
 if(scoped)applyProgress(k,e.data.value)
});
$('openCollection').addEventListener('click',showCollection);$('collectionBack').addEventListener('click',showMap);$('gameBack').addEventListener('click',showMap);renderMap();
if(!persistence)announce('Progress will stay in this session. For saved progress, open in a browser that permits local storage.');
