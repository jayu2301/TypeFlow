const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let lessons = [], pdfLessons = [], currentLesson = null, startedAt = null, timerInterval = null, completed = false, filterLevel = "All";
const HISTORY_KEY = "typeflow_history_v1";
const GOAL_KEY = "typeflow_goal_v1";
const quickLesson = {id:"quick",title:"The art of getting better",level:"Beginner",category:"Warm-up",text:"Progress does not happen overnight. It comes from showing up, practising with patience, and learning from small mistakes. Focus on each word, keep your hands relaxed, and remember that accuracy is more important than speed when you are starting out."};

function history(){try{return JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]")}catch{return[]}}
function saveHistory(h){localStorage.setItem(HISTORY_KEY,JSON.stringify(h.slice(0,100)))}
function todayKey(){return new Date().toISOString().slice(0,10)}
function todayCount(){const goals=JSON.parse(localStorage.getItem(GOAL_KEY)||"{}");return goals[todayKey()]||0}
function updateDashboard(){
 const h=history(), best=Math.max(0,...h.map(x=>x.wpm)), avg=h.length?Math.round(h.reduce((a,x)=>a+x.accuracy,0)/h.length):0, count=todayCount(), pct=Math.min(100,count/3*100);
 $("#bestWpm").innerHTML=`${best} <small>WPM</small>`; $("#avgAccuracy").innerHTML=`${avg}<small>%</small>`; $("#testsDone").textContent=h.length;
 $("#goalCount").textContent=count; $("#goalProgressText").textContent=count; $("#goalBar").style.width=pct+"%"; $("#goalBar2").style.width=pct+"%";
 $("#pBest").innerHTML=`${best} <small>WPM</small>`; $("#pAvg").innerHTML=`${h.length?Math.round(h.reduce((a,x)=>a+x.wpm,0)/h.length):0} <small>WPM</small>`;
 $("#pTests").textContent=h.length; $("#pTime").innerHTML=`${Math.round(h.reduce((a,x)=>a+x.seconds,0)/60)} <small>min</small>`;
 renderHistory(); 
}
function escapeHTML(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function card(l){return `<article class="lesson-card" data-id="${escapeHTML(l.id)}"><div class="lesson-card-top"><span class="lesson-level">${escapeHTML(l.level)}</span><span class="muted tiny">${escapeHTML(l.category||"Practice")}</span></div><h3>${escapeHTML(l.title)}</h3><p>${escapeHTML(l.text)}</p><div class="lesson-card-foot"><span>⌁ ${Math.max(1,Math.ceil(l.text.split(/\s+/).length/35))} min</span><b>Start lesson →</b></div></article>`}
function renderLessons(){
 const all=[...lessons,...pdfLessons], popular=lessons.slice(0,3);
 $("#homeLessons").innerHTML=popular.map(card).join("");
 const q=($("#lessonSearch")?.value||"").toLowerCase();
 const filtered=all.filter(l=>(filterLevel==="All"||l.level===filterLevel)&&(`${l.title} ${l.category} ${l.text}`).toLowerCase().includes(q));
 $("#allLessons").innerHTML=filtered.length?filtered.map(card).join(""):'<div class="empty-state">No lessons found. Try another search or upload a PDF.</div>';
 $$(".lesson-card").forEach(el=>el.addEventListener("click",()=>{const l=all.find(x=>x.id===el.dataset.id)||quickLesson;startTest(l)}));
}
function switchView(name){
 $$(".view").forEach(v=>v.classList.remove("active")); $("#"+name+"View").classList.add("active");
 $$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
 const labels={practice:"Practice",library:"Lesson library",upload:"Upload a PDF",progress:"My progress",test:"Typing test"};
 $("#crumb").textContent=labels[name]||"Practice"; window.scrollTo(0,0);
 if(name==="progress")updateDashboard();
}
function startTest(l){
 currentLesson=l;completed=false;startedAt=null;clearInterval(timerInterval);
 $("#testTitle").textContent=l.title;$("#testCategory").textContent=`${l.category||"PRACTICE"} · ${l.level}`.toUpperCase();
 $("#typingInput").value="";$("#typingInput").disabled=false;$("#resultCard").hidden=true;$("#finishTest").disabled=false;
 $("#timer").textContent="00:00";$("#liveWpm").textContent="0";$("#liveAccuracy").textContent="100%";$("#charCount").textContent=`0 / ${l.text.length}`;
 $("#progressPercent").textContent="0% completed";$("#typingProgress").style.width="0%";
 renderPassage("");switchView("test");$("#typingInput").focus();
}
function renderPassage(typed){
 const target=currentLesson.text;let html="";
 for(let i=0;i<target.length;i++){
  let cls="";if(i<typed.length)cls=typed[i]===target[i]?"correct":"incorrect";else if(i===typed.length)cls="current";
  html+=`<span class="${cls}">${escapeHTML(target[i])}</span>`;
 }
 $("#passage").innerHTML=html;
}
function elapsed(){return startedAt?Math.max(1,Math.floor((Date.now()-startedAt)/1000)):0}
function fmt(s){return `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`}
function updateTyping(){
 const typed=$("#typingInput").value, target=currentLesson.text;
 if(typed.length&&!startedAt){startedAt=Date.now();timerInterval=setInterval(updateMetrics,500)}
 renderPassage(typed);
 const correct=[...typed].filter((c,i)=>c===target[i]).length;
 const accuracy=typed.length?Math.round(correct/typed.length*100):100;
 const minutes=Math.max(elapsed()/60,1/60), wpm=Math.round((correct/5)/minutes);
 $("#liveWpm").textContent=wpm;$("#liveAccuracy").textContent=accuracy+"%";$("#charCount").textContent=`${typed.length} / ${target.length}`;
 const pct=Math.min(100,typed.length/target.length*100);$("#typingProgress").style.width=pct+"%";$("#progressPercent").textContent=Math.round(pct)+"% completed";
 if(typed.length>=target.length)finishTest();
}
function updateMetrics(){if(!currentLesson||completed)return;$("#timer").textContent=fmt(elapsed());const typed=$("#typingInput").value,correct=[...typed].filter((c,i)=>c===currentLesson.text[i]).length;$("#liveWpm").textContent=Math.round((correct/5)/Math.max(elapsed()/60,1/60))}
function finishTest(){
 if(completed)return;
 const typed=$("#typingInput").value;if(!typed.length){$("#typingInput").focus();return}
 completed=true;clearInterval(timerInterval);$("#typingInput").disabled=true;
 const target=currentLesson.text, correct=[...typed].filter((c,i)=>c===target[i]).length, errors=typed.length-correct;
 const accuracy=typed.length?Math.round(correct/typed.length*100):0, seconds=elapsed(), wpm=Math.round((correct/5)/Math.max(seconds/60,1/60));
 const record={title:currentLesson.title,wpm,accuracy,errors,seconds,date:new Date().toISOString()};
 const h=history();h.unshift(record);saveHistory(h);
 const goals=JSON.parse(localStorage.getItem(GOAL_KEY)||"{}");goals[todayKey()]=(goals[todayKey()]||0)+1;localStorage.setItem(GOAL_KEY,JSON.stringify(goals));
 $("#finishTest").disabled=true;
 $("#resultCard").hidden=false;$("#resultCard").innerHTML=`<h2>Test completed ✦</h2><p>Nice work. Every practice session helps you improve.</p><div class="result-grid"><div class="result-metric"><small>Typing speed</small><strong>${wpm} <small>WPM</small></strong></div><div class="result-metric"><small>Accuracy</small><strong>${accuracy}%</strong></div><div class="result-metric"><small>Mistakes</small><strong>${errors}</strong></div><div class="result-metric"><small>Time taken</small><strong>${fmt(seconds)}</strong></div></div><div class="result-actions"><button class="primary-btn" id="againBtn">Try again →</button><button class="secondary-btn" id="resultLibrary">Choose another lesson</button></div>`;
 $("#againBtn").onclick=()=>startTest(currentLesson);$("#resultLibrary").onclick=()=>switchView("library");updateDashboard();
}
async function uploadPDF(file){
 const status=$("#uploadStatus");status.textContent="Extracting text from your PDF...";
 const fd=new FormData();fd.append("file",file);
 try{
  const res=await fetch("/api/upload-pdf",{method:"POST",body:fd});const data=await res.json();
  if(!res.ok)throw new Error(data.detail||"Upload failed.");
  pdfLessons=data.lessons;status.textContent=`✓ ${data.count} passages extracted from ${data.filename}`;
  $("#pdfResults").innerHTML=`<h2>Your PDF passages <span class="muted tiny">(${data.count})</span></h2><div class="lesson-grid">${pdfLessons.map(card).join("")}</div>`;
  $("#pdfResults").querySelectorAll(".lesson-card").forEach(el=>el.addEventListener("click",()=>startTest(pdfLessons.find(x=>x.id===el.dataset.id))));
 }catch(e){status.textContent="Error: "+e.message}
}
function renderHistory(){
 const h=history();$("#historyList").innerHTML=h.length?h.slice(0,12).map(x=>`<div class="history-row"><div><strong>${escapeHTML(x.title)}</strong><small>${new Date(x.date).toLocaleString()}</small></div><div class="history-value">${x.wpm} <small>WPM</small></div><div class="history-value">${x.accuracy}% <small>accuracy</small></div><div class="history-value">${x.errors} <small>errors</small></div></div>`).join(""):'<div class="empty-state">No tests yet. Complete your first typing test and your activity will appear here.</div>';
}
async function init(){
 $("#todayDate").textContent=new Date().toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric",year:"numeric"});
 try{const r=await fetch("/api/lessons");lessons=(await r.json()).lessons}catch(e){console.error(e)}
 renderLessons();updateDashboard();
 $$(".nav-item").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));
 $$("[data-goto]").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.goto)));
 $("#quickStart").onclick=()=>startTest(quickLesson);
 $("#lessonSearch").addEventListener("input",renderLessons);
 $$("#filters .filter").forEach(b=>b.addEventListener("click",()=>{$$("#filters .filter").forEach(x=>x.classList.remove("active"));b.classList.add("active");filterLevel=b.dataset.level;renderLessons()}));
 $("#pdfInput").addEventListener("change",e=>{if(e.target.files[0])uploadPDF(e.target.files[0]);e.target.value=""});
 $("#typingInput").addEventListener("input",updateTyping);
 $("#finishTest").onclick=finishTest;
 $("#resetInput").onclick=()=>{clearInterval(timerInterval);startedAt=null;completed=false;$("#typingInput").disabled=false;$("#typingInput").value="";$("#resultCard").hidden=true;$("#finishTest").disabled=false;$("#timer").textContent="00:00";$("#liveWpm").textContent="0";$("#liveAccuracy").textContent="100%";$("#charCount").textContent=`0 / ${currentLesson.text.length}`;$("#typingProgress").style.width="0%";$("#progressPercent").textContent="0% completed";renderPassage("");$("#typingInput").focus()};
 $("#restartTest").onclick=()=>startTest(currentLesson);
 $("#backToLessons").onclick=()=>switchView("library");
 $("#clearHistory").onclick=()=>{if(confirm("Clear all saved typing history from this browser?")){saveHistory([]);updateDashboard()}};
 $("#themeBtn").onclick=()=>{document.body.classList.toggle("dark");localStorage.setItem("typeflow_dark",document.body.classList.contains("dark")?"1":"0")};
 if(localStorage.getItem("typeflow_dark")==="1")document.body.classList.add("dark");
}
init();
