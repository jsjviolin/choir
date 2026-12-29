// 로즐린 글로리아 찬양대 사이트
// 곡·링크는 '찬양대 사이트 데이터 (공개용)' 구글 시트에서 읽어 옵니다.
// 시트를 못 읽으면 data/snapshot.json(예비 자료)을 씁니다.
{
const SHEET = "1MauO9lEXIWCzwUv2yOGb_dOG0r_5a9zIBRDdvN5eem0";
const YEAR = 2027;
const UPDATED = "2026. 12. 29"; // 예비 자료 날짜
const csvURL = gid => `https://docs.google.com/spreadsheets/d/${SHEET}/pub?gid=${gid}&single=true&output=csv`;
const PARTS = [["S","소프라노","Soprano"],["A","알토","Alto"],["T","테너","Tenor"],["B","베이스","Bass"]];
const BOOK = /성가/;
const FREE = /cpdl|imslp/i;

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function parseCSV(t){
  const rows=[];let row=[],f="",q=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(q){if(c=='"'){if(t[i+1]=='"'){f+='"';i++}else q=false}else f+=c}
    else if(c=='"')q=true;else if(c==','){row.push(f);f=""}
    else if(c=='\n'||c=='\r'){if(c=='\r'&&t[i+1]=='\n')i++;row.push(f);rows.push(row);row=[];f=""}
    else f+=c}
  if(f||row.length){row.push(f);rows.push(row)}
  return rows;
}
// "S1 https://a / S2 https://b" → [{label,url}]
function links(cell, dflt){
  const out=[];const re=/(\S*?)\s*(https?:\/\/[^\s]+)/g;let m;
  while((m=re.exec(cell||""))){const lab=m[1].replace(/^[\s/]+|[\s/]+$/g,"");
    if(lab==="후보")continue;out.push({label:lab||dflt,url:m[2]})}
  return out;
}
const isDate = s => /^\d{1,2}\/\d{1,2}$/.test((s||"").trim());

function build(songRows, linkRows, enc){
  const L={};
  for(const r of linkRows) if(isDate(r[0])) L[r[0].trim()]=r;
  return songRows.filter(r=>isDate(r[0])&&(r[2]||"").trim()).map(r=>{
    const d=r[0].trim(), l=L[d]||[], [m,day]=d.split("/").map(Number);
    const score=links(l[7],"악보 PDF"), free=score.some(x=>FREE.test(x.url));
    return {date:d,when:new Date(YEAR,m-1,day),season:r[1]||"",title:r[2].trim(),composer:r[3]||"",
      book:BOOK.test(r[4]||"")?r[4]:"",free,score:free?score.filter(x=>FREE.test(x.url)):[],
      parts:Object.fromEntries(PARTS.map(([k],i)=>[k,links(l[2+i],"")])),
      full:links(l[6],"전체 합창 듣기"),check:(l[9]||"").trim()==="Y",enc:enc[d]||[]};
  });
}

async function load(){
  let enc={};try{enc=await (await fetch("scores/index.json",{cache:"no-store"})).json()}catch(e){}
  try{
    const [a,b]=await Promise.all([0,1].map(g=>fetch(csvURL(g),{cache:"no-store"}).then(r=>{if(!r.ok)throw 0;return r.text()})));
    const s=build(parseCSV(a),parseCSV(b),enc);
    if(s.length) return {songs:s,src:"시트"};
  }catch(e){}
  const snap=await (await fetch("data/snapshot.json",{cache:"no-store"})).json();
  return {songs:build(snap.songs,snap.links,enc),src:"예비 자료"};
}

const btn=(l,cls,sub)=>`<a class="btn ${cls}" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}${sub?`<small>${esc(sub)}</small>`:""}</a>`;

function body(s){
  let h=`<p class="label">파트별 연습 영상 <span class="mute">Part practice</span></p><div class="parts">`;
  for(const [k,ko,en] of PARTS){const ls=s.parts[k];
    if(!ls.length) h+=`<span class="btn off">${ko}<small>준비 중</small></span>`;
    else ls.forEach((l,i)=>h+=btn({url:l.url,label:ko+(ls.length>1?" "+(i+1):"")},"go",l.label||en));}
  h+=`</div>`;
  if(s.full.length) h+=`<p class="label">전체 합창 <span class="mute">Full choir</span></p><div class="row">${s.full.map(l=>btn(l,"")).join("")}</div>`;
  h+=`<p class="label">악보 <span class="mute">Score</span></p>`;
  if(s.score.length) h+=`<div class="row">${s.score.map(l=>btn(l,"go","무료 다운로드")).join("")}</div>`;
  if(s.enc.length) h+=`<div class="row">${s.enc.map((e,i)=>`<button class="btn go" type="button" data-enc="${esc(s.date)}" data-i="${i}">${esc(e.label||"악보 보기")}<small>대원 전용</small></button>`).join("")}</div>`;
  if(!s.score.length&&!s.enc.length) h+=`<div class="row"><span class="btn off">악보<small>준비 중</small></span></div>`;
  if(s.book) h+=`<p class="book mute">${esc(s.book)}</p>`;
  const vids=PARTS.some(([k])=>s.parts[k].length)||s.full.length;
  if(s.check&&vids) h+=`<p class="note">영상 편곡이 우리 악보와 다를 수 있어요.</p>`;
  return h;
}
const head=s=>`<span class="date">${esc(s.date)}</span><span class="season">${esc(s.season)}</span>
  <p class="title">${esc(s.title)}</p>${s.composer?`<p class="comp">${esc(s.composer)}</p>`:""}`;

// 대원 전용 악보: scores/*.bin 은 비밀번호로 암호화(AES-GCM, PBKDF2)되어 있습니다.
const KEY="choirPw", store={get(){try{return localStorage.getItem(KEY)||""}catch(e){return ""}},set(v){try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch(e){}}};
async function decrypt(buf,pw){
  const b=new Uint8Array(buf),salt=b.slice(0,16),iv=b.slice(16,28),data=b.slice(28);
  const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["decrypt"]);
  return crypto.subtle.decrypt({name:"AES-GCM",iv},key,data);
}
const lo=document.getElementById("logout");lo.onclick=()=>{store.set("");location.reload()};
let SONGS=[];
async function openScore(b){
  const s=SONGS.find(x=>x.date===b.dataset.enc), e=s.enc[+b.dataset.i];
  b.parentElement.parentElement.querySelectorAll(".lock").forEach(x=>x.remove());
  const box=document.createElement("div");box.className="lock";b.parentElement.after(box);
  const buf=(async()=>(await fetch(e.file)).arrayBuffer())();
  const tryPw=async pw=>{
    try{const plain=await decrypt(await buf,pw);store.set(pw);
      if(e.type==="pages"){
        const u8=new Uint8Array(plain),hl=new DataView(plain).getUint32(0);
        const meta=JSON.parse(new TextDecoder().decode(u8.subarray(4,4+hl)));let o=4+hl;
        const imgs=meta.pages.map((n,i)=>{const url=URL.createObjectURL(new Blob([u8.subarray(o,o+n)],{type:"image/jpeg"}));o+=n;
          return `<figure class="pg"><img src="${url}" alt="${i+1}쪽" loading="lazy"><figcaption>${i+1} / ${meta.pages.length}쪽</figcaption></figure>`}).join("");
        box.innerHTML=`<p class="book mute">손가락 두 개로 벌리면 크게 볼 수 있습니다. 사진을 길게 누르면 저장됩니다.</p><div class="pages">${imgs}</div><button class="btn" type="button" data-close>악보 닫기</button>`;
        box.querySelector("[data-close]").onclick=()=>{box.remove();b.scrollIntoView({block:"center"})};
        return true}
      const url=URL.createObjectURL(new Blob([plain],{type:e.type||"application/pdf"}));
      const fname=(e.label||"악보").replace(/\s*\(.*\)$/,"")+".pdf";
      box.innerHTML=`<a class="btn go" href="${url}" target="_blank" rel="noopener">PDF 열기<small>${esc(e.label||"악보")}</small></a><a class="btn" href="${url}" download="${esc(fname)}">내려받기<small>휴대폰·컴퓨터에 저장</small></a>`;
      return true}catch(err){return false}};
  const saved=store.get();
  if(saved){box.innerHTML=`<p class="book mute">여는 중…</p>`;if(await tryPw(saved))return;store.set("")}
  box.innerHTML=`<input type="password" inputmode="numeric" autocomplete="off" aria-label="대원 비밀번호" placeholder="비밀번호"><button class="btn go" type="button">확인</button><p class="msg" hidden>비밀번호가 맞지 않습니다.</p>`;
  const inp=box.querySelector("input");inp.focus();
  const go=async()=>{if(!(await tryPw(inp.value))){box.querySelector(".msg").hidden=false;inp.select()}};
  box.querySelector("button").onclick=go;inp.onkeydown=ev=>{if(ev.key==="Enter")go()};
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-enc]");if(b)openScore(b)});

async function start(){
load().then(({songs,src})=>{
    SONGS=songs;
    const today=new Date();today.setHours(0,0,0,0);
    const next=songs.find(s=>s.when>=today)||songs[songs.length-1];
    document.getElementById("now").innerHTML=`<article class="card now">${head(next)}${body(next)}</article>`;
    const months=[...new Set(songs.map(s=>s.when.getMonth()+1))];
    let cur=next.when.getMonth()+1;
    const mEl=document.getElementById("months");
    mEl.innerHTML=`<button class="chip" type="button" data-m="0">전체</button>`+months.map(m=>`<button class="chip" type="button" data-m="${m}">${m}월</button>`).join("");
    const draw=()=>{
      mEl.querySelectorAll(".chip").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.m===cur));
      document.getElementById("list").innerHTML=songs.filter(s=>!cur||s.when.getMonth()+1===cur).map(s=>
        `<details class="card${s.when<today?" past":""}"><summary><span class="t">${head(s)}</span></summary>${body(s)}</details>`).join("");
    };
    mEl.addEventListener("click",e=>{const b=e.target.closest(".chip");if(b){cur=+b.dataset.m;draw()}});
    draw();
    if(src!=="시트")document.getElementById("upd").textContent=`업데이트 ${UPDATED}`;
  }).catch(()=>{document.getElementById("now").innerHTML=`<p class="card">곡 목록을 불러오지 못했습니다. 잠시 후 다시 열어 주세요.</p>`});
  
  }
// 입구: 비밀번호 확인 후 내용 표시
let CHECK=null;
// 결과: "ok" | "bad"(비밀번호 틀림) | "net"(파일을 못 불러옴)
async function enter(pw){
  if(!CHECK){try{const j=await (await fetch("scores/check.json",{cache:"no-store"})).json();CHECK=Uint8Array.from(atob(j.d),c=>c.charCodeAt(0))}catch(e){return "net"}}
  try{await decrypt(CHECK,pw);return "ok"}catch(e){return "bad"}
}
const show=()=>{for(const id of ["main","foot"])document.getElementById(id).hidden=false;document.getElementById("gate").hidden=true;start()};
(async()=>{
  const saved=store.get();
  if(saved){const r=await enter(saved);if(r==="ok")return show();if(r==="bad")store.set("")}
  document.getElementById("gate").hidden=false;
  const msg=document.getElementById("gmsg"),inp=document.getElementById("gpw");
  document.getElementById("gform").onsubmit=async ev=>{ev.preventDefault();const r=await enter(inp.value);
    if(r==="ok"){store.set(inp.value);show();return}
    msg.textContent=r==="net"?"연결이 잠시 안 됩니다. 잠시 후 다시 시도해 주세요.":"비밀번호가 맞지 않습니다.";msg.hidden=false;inp.select()};
})();
const sz=document.getElementById("size");
const setBig=on=>{document.documentElement.classList.toggle("big",on);sz.setAttribute("aria-pressed",on);sz.textContent=on?"글씨 보통":"글씨 크게";try{localStorage.setItem("big",on?"1":"")}catch(e){}};
sz.onclick=()=>setBig(!document.documentElement.classList.contains("big"));
try{setBig(!!localStorage.getItem("big"))}catch(e){}
}
