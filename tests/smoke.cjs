const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path'),cp=require('child_process'),zlib=require('zlib');
const root=path.resolve(__dirname,'..');
const tempModule=path.join(require('os').tmpdir(),'safari-world-zone-module-'+process.pid+'.mjs');
const html=fs.readFileSync(root+'/index.html','utf8');
const known={'world-catalog':html.match(/<script id="world-catalog"[^>]*>([\s\S]*?)<\/script>/)[1],'world-main':fs.readFileSync(root+'/js/world.js','utf8'),'school-demo':fs.readFileSync(root+'/js/dashboard.js','utf8')};
const saved=new Map(),elements=new Map();
const makeElement=()=>({innerHTML:'',textContent:'',style:{},hidden:false,dataset:{},classList:{add(){},remove(){},contains(){return false},toggle(){return false}},firstElementChild:null,firstChild:{getContext(){return {}}},append(){},after(){},appendChild(){},remove(){},addEventListener(){},removeEventListener(){},insertAdjacentHTML(){},querySelector(){return makeElement()},querySelectorAll(){return []},matches(){return false},closest(){return makeElement()},getContext(){return {}},getBoundingClientRect(){return {width:390,height:844}},setAttribute(k,v){this[k]=v},isConnected:true,pause(){},play(){queueMicrotask(()=>{if(this.onended)this.onended()});return Promise.resolve()}});
for(const [id,code] of Object.entries(known)){let el=makeElement();el.textContent=code;elements.set(id,el)}
function mockDoc(map){return {querySelector(i){return this.getElementById(i)},querySelectorAll(){return []},getElementById(i){if(!map.has(i))map.set(i,makeElement());return map.get(i)},createElement(){let e=makeElement();e.firstElementChild=makeElement();return e},body:makeElement(),documentElement:makeElement(),addEventListener(){}}}
const ctx={document:mockDoc(elements),console,Audio:function(){return makeElement()},localStorage:{setItem:(k,v)=>saved.set(k,String(v)),getItem:k=>saved.has(k)?saved.get(k):null},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},requestAnimationFrame(){},cancelAnimationFrame(){},scrollTo(){},devicePixelRatio:1,innerWidth:390,innerHeight:844,performance:{now:()=>0},MutationObserver:function(){this.observe=()=>{}},Image:function(){return makeElement()},addEventListener(){},DecompressionStream,Response,Blob,atob,Uint8Array,fetch:async url=>({ok:true,text:async()=>fs.readFileSync(root+"/"+url,"utf8")})};
ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(known['world-main'],ctx,{filename:'world-main'});
vm.runInContext(known['school-demo'],ctx,{filename:'school-demo'});
let check=s=>vm.runInContext(s,ctx);
check('openDashboard()');
assert.equal(check('allowedClasses().length'),8);
assert.equal((elements.get('classList').innerHTML.match(/data-class=/g)||[]).length,8);
assert(check('renameClassRecord("c1","Demo 1 Dahlia")'));
assert.equal(check('getClassName("c1")'),'Demo 1 Dahlia');
assert(check('addPupilRecords(["Fictional 01","Fictional 02"],"c1").length')===2);
assert.equal(check('schoolDB.pupils.at(-1).code'),'safari005');
assert(check('editPupilRecord("p4","Fictional Revised","c2")'));
assert(check('saveTeacherRecord(null,"Demo Restricted",["c8"])'));
const newTeacher=check('schoolDB.teachers.at(-1).id');
check('roleChanged('+JSON.stringify(newTeacher)+')');assert.equal(check('allowedClasses().length'),1);
assert.equal(check('allowedClasses()[0].id'),'c8');
assert.equal(check('addPupilRecords(["Should not be added"],"c1").length'),0);
assert.equal(check('editPupilRecord("p001","Should not change","c1")'),false);
assert.equal(check('classCsv("c1")'),null);
assert.equal(check('renameClassRecord("c8","Should not rename")'),false);
check('roleChanged("t1")');assert.equal(check('allowedClasses().length'),2);
assert(check('classCsv("c1").includes("Demo Pupil 01")'));
assert(!check('classCsv("c1").includes("Demo Pupil 03")'));
assert(check('pupilLogin("not-a-code")')===false);
assert(check('pupilLogin("SAFARI001")')===true);
assert.equal(check('activeProfile'),'p001');
assert.equal(check('N'),21);
assert.equal(check('totalRescued()'),0);
assert.equal(check('ZONES.map((_,i)=>zoneOpen(i)).join(",")'),'true,false,false,false,false');
assert.equal((elements.get('mapStops').innerHTML.match(/class="map-stop/g)||[]).length,5);
assert(elements.get('mapStops').innerHTML.includes('aria-disabled="true"'));
check('showCollection()');assert.equal((elements.get('collectionGroups').innerHTML.match(/class="animal-tile/g)||[]).length,21);check('showMap()');
const all=[];
(async()=>{
 for(let i=0;i<5;i++){
   assert(check('zoneOpen('+i+')'),'zone should unlock '+i);
   const real=await check('inflateZone('+i+')');assert(real.startsWith('<!doctype html>'));
   assert(real.includes('assets/audio/'));
   let token='token'+i;let injected=check('injectWorld('+JSON.stringify(real)+','+JSON.stringify(token)+',null)');
   const scripts=[...injected.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
   let zoneElements=new Map(),updates=[];
   const zoneCtx={...ctx,document:mockDoc(zoneElements),parent:{postMessage(msg){assert.equal(msg.token,token);updates.push(msg);ctx.incoming=msg;check('incoming.type==="safari-world-attempt"?recordSchoolAttempt(incoming.animal,incoming.score,incoming.answers):applyProgress(incoming.key,incoming.value)')}},localStorage:undefined};
   zoneCtx.window=zoneCtx;zoneCtx.globalThis=zoneCtx;vm.createContext(zoneCtx);
   for(let j=0;j<scripts.length;j++){
     let [_,attrs,code]=scripts[j];if(attrs.includes('importmap')){JSON.parse(code);continue}
     if(attrs.includes('module')){fs.writeFileSync(tempModule,code);cp.execFileSync('node',['--check',tempModule]);continue}
     vm.runInContext(code,zoneCtx,{filename:'zone-'+i+'-script-'+j});
   }
   const z=s=>vm.runInContext(s,zoneCtx);
   const screen=()=>zoneElements.get('#screen').innerHTML;
   z('exploreStations()');assert(screen().includes('station-hub'));
   const st=z('stations.map(a=>[a[0],a[1],a[3].split(" ")])');
   for(let j=0;j<st.length;j++){
     const [n,f,words]=st[j];
     z('hubStory('+j+')');assert(screen().includes('reading-page'));assert(screen().includes('Reading Adventure · -'+f));
     const expected=z('tapReadStories[active].text.toLowerCase().match(/[a-z]+/g)');
     assert(expected.length>8);for(const w of expected)assert(z('!!audio["__readword_'+w+'"]'));
     z('hubLearn('+j+')');for(let k=0;k<8;k++){z('idx='+k+';learn()');assert(screen().includes('pl-board'))}
     z('quizStation17('+j+')');for(let k=0;k<8;k++){assert(screen().includes('class="pq"'));z('answer(order[idx],{style:{}});idx++;idx===8?reward():quiz()')}
     assert.equal(check('state["safari'+n+'"]'),'yes');
     assert.equal(check('schoolDB.pupils.find(p=>p.id==="p001").attempts.filter(a=>a.animal==='+JSON.stringify(n)+').length'),1);assert.equal(check('state["quizBest'+n+'"]'),'8');assert(check('schoolDB.pupils.find(p=>p.id==="p001").attempts.at(-1).answers.length===8'));assert.equal(check('state["learnSeen'+n+'"].split(",").length'),8);
     z('openPet('+j+')');assert(screen().includes('animalYard'));
     all.push(n);
     if(i===0&&j===0){
       z('quizStation17(0)');
       for(let k=0;k<8;k++){if(k<3)z('answer(order[idx],{style:{}});idx++;idx===8?reward():quiz()');else z('answer(words.find(w=>w!==order[idx]),{style:{}});idx++;idx===8?reward():quiz()')}
       assert.equal(check('schoolDB.pupils.find(p=>p.id==="p001").attempts.filter(a=>a.animal==="Panda").at(-1).score'),3);
       assert.equal(check('state.quizBestPanda'),'8');assert.equal(check('schoolDB.pupils.find(p=>p.id==="p001").attempts.at(-1).answers.filter(a=>a.target!==a.chosen).length'),5);
     }
   }
   assert(check('zoneDone('+i+')'));if(i<4)assert(check('zoneOpen('+(i+1)+')'));
   assert(updates.length>st.length);
   console.log('ZONE',i+1,st.length,'stations, full story, learning, quiz, rescue, and shared progress verified');
 }
 assert.equal(check('totalRescued()'),21);assert.equal(JSON.parse(saved.get('phonicsSafari.school.demo.v1')).pupils.find(p=>p.id==='p001').progress.safariParrot,'yes');
 check('showCollection()');assert.equal((elements.get('collectionGroups').innerHTML.match(/Play & care/g)||[]).length,21);
 assert.equal(check('loadSchool().pupils.find(p=>p.id==="p001").progress.safariParrot'),'yes');
 assert.equal(check('schoolDB.pupils.find(p=>p.id==="p001").attempts.length'),22);
 assert(check('pupilLogin("safari003")'));assert.equal(check('totalRescued()'),0);
 check('assignProfile(null)');assert.equal(check('totalRescued()'),0);
 check('openDashboard()');assert.equal(check('schoolDB.pupils.find(p=>p.id==="p001").attempts.length'),22);
 check('selectedPupil="p001";renderDetail()');assert(elements.get('pupilDetail').innerHTML.includes('Panda'));
 assert(check('classCsv("c1").includes("Demo Pupil 01")'));
 fs.rmSync(tempModule,{force:true});
 console.log('School demo: 8 classes, name editing, unique codes, restricted teacher preview, all 21 quiz results and actual retake tracked, distinct pupil/individual progress, reporting and persistence validated.');
})().catch(e=>{console.error(e);process.exit(1)});
