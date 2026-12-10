const SB="https://cceluzbeqmykowiegjau.supabase.co",KEY="sb_publishable_J_1lZKJyN0sat8b8SflX3A_amBW_KiH";
const ROLES=["Veteran","Woman","Man 1","Man 2","Man 3"];
const GAMES=[["Veteran mixed",0,1],["Men's doubles",2,3],["Veteran men's",0,4],["Mixed",2,1],["Men's doubles",3,4]];
const SLOTS=["8:00 PM","8:50 PM","9:40 PM"];
const STAGE={semi:"Semi-final",final:"Final",third:"3rd place match"};
let token=null;
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

async function api(path,opt={}){
 const h={apikey:KEY,"Content-Type":"application/json",Prefer:"return=representation"};
 if(token)h.Authorization="Bearer "+token;
 const r=await fetch(SB+"/rest/v1/"+path,{...opt,headers:h});
 if(!r.ok)throw new Error(await r.text());
 return r.status==204?null:r.json();
}
async function login(email,password){
 const r=await fetch(SB+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify({email,password})});
 const j=await r.json();
 if(!r.ok)throw new Error(j.error_description||j.msg||"Login failed");
 token=j.access_token;
}
async function load(){
 const [teams,matches]=await Promise.all([api("teams?select=*&order=id"),api("matches?select=*&order=id")]);
 return{teams,matches};
}
function res(m){
 let a=0,b=0,pa=0,pb=0;
 (m.games||[]).forEach(g=>{if(g.a==null||g.b==null)return;if(g.a>g.b)a++;else if(g.b>g.a)b++;pa+=g.a;pb+=g.b});
 return{a,b,pa,pb};
}
const scored=m=>(m.games||[]).filter(g=>g.a!=null&&g.b!=null).length;
// Which roster slots can fill each game, and the default pairing (organiser can change per match)
const MEN=[2,3,4];
const ELIG=[[[0],[1]],[MEN,MEN],[[0],MEN],[MEN,[1]],[MEN,MEN]];
const DEF=[[0,1],[2,3],[0,4],[2,1],[3,4]];
const pname=(t,i)=>((t&&t.players||[])[i])||ROLES[i];
const pp=(g,i,s)=>(g&&g["p"+s])||DEF[i];
const winner=m=>{const r=res(m);return r.a>r.b?m.t1:m.t2};
const loser=m=>{const r=res(m);return r.a>r.b?m.t2:m.t1};

// Group table: match wins, then head-to-head, then game difference, then point difference
function standings(teams,matches,grp){
 const t=teams.filter(x=>x.grp==grp).map(x=>({id:x.id,name:x.name,p:0,w:0,l:0,gd:0,pd:0}));
 const by=Object.fromEntries(t.map(x=>[x.id,x]));
 const gm=matches.filter(m=>m.stage=="group"&&m.grp==grp&&m.done&&by[m.t1]&&by[m.t2]);
 gm.forEach(m=>{
  const r=res(m),A=by[m.t1],B=by[m.t2];
  A.p++;B.p++;A.gd+=r.a-r.b;B.gd+=r.b-r.a;A.pd+=r.pa-r.pb;B.pd+=r.pb-r.pa;
  if(r.a>r.b){A.w++;B.l++}else{B.w++;A.l++}
 });
 const h2h=(x,y)=>{
  const m=gm.find(m=>(m.t1==x.id&&m.t2==y.id)||(m.t1==y.id&&m.t2==x.id));
  if(!m)return 0;const r=res(m);return Math.sign(m.t1==x.id?r.a-r.b:r.b-r.a);
 };
 return t.sort((x,y)=>y.w-x.w||h2h(y,x)||y.gd-x.gd||y.pd-x.pd);
}

// Round robin for 2 groups of 4: groups A and B play at the same time on courts 1-2 and 3-4
function fixtures(teams){
 const out=[];
 ["A","B"].forEach((g,gi)=>{
  const t=teams.filter(x=>x.grp==g).map(x=>x.id);
  [[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]].forEach((rd,r)=>rd.forEach((p,i)=>
   out.push({stage:"group",grp:g,round:r+1,t1:t[p[0]],t2:t[p[1]],court:gi*2+i+1,slot:SLOTS[r],games:[],done:false})));
 });
 return out;
}
