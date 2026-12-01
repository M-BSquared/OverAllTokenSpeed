"use strict";var We=Object.create;var Re=Object.defineProperty;var He=Object.getOwnPropertyDescriptor;var Ze=Object.getOwnPropertyNames;var Ue=Object.getPrototypeOf,Je=Object.prototype.hasOwnProperty;var Xe=(l,k,j,A)=>{if(k&&typeof k=="object"||typeof k=="function")for(let D of Ze(k))!Je.call(l,D)&&D!==j&&Re(l,D,{get:()=>k[D],enumerable:!(A=He(k,D))||A.enumerable});return l};var Ye=(l,k,j)=>(j=l!=null?We(Ue(l)):{},Xe(k||!l||!l.__esModule?Re(j,"default",{value:l,enumerable:!0}):j,l));Object.defineProperties(exports,{__esModule:{value:!0},[Symbol.toStringTag]:{value:"Module"}});const e=require("solid-js/web"),Qe=require("effect"),ye=require("@opencode/plugin/gui"),w=require("solid-js"),et=require("@opencode/plugin/rpc"),tt=et.Rpc.define({id:"families",methods:{families:{input:{type:"object",additionalProperties:!1},output:{type:"object",properties:{sessions:{type:"array",items:{type:"object",properties:{id:{type:"string"},parentID:{type:"string"},agent:{type:"string"},tokens:{type:"object",properties:{in:{type:"number"},out:{type:"number"},reasoning:{type:"number"}},required:["in","out","reasoning"],additionalProperties:!1},created:{type:"number"},updated:{type:"number"},busy:{type:"number"}},required:["id","agent","tokens"],additionalProperties:!1}}},required:["sessions"],additionalProperties:!1}}},events:{}}),st=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">
  <path d="M2.6 11.6a6.4 6.4 0 1 1 10.8 0" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
  <path d="M8.2 10.2 11 5.8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
  <circle cx="8" cy="10.6" r="1.25" fill="currentColor"/>
</svg>
`,nt=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">
  <path d="M2.6 11.6a6.4 6.4 0 1 1 10.8 0" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
  <path d="M8.2 10.2 11 5.8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
  <circle cx="8" cy="10.6" r="1.25" fill="currentColor"/>
  <circle cx="8" cy="10.6" r="2.5" fill="currentColor" opacity="0.4">
    <animate attributeName="r" values="2.5;4.5;2.5" dur="1.8s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0.4;0.06;0.4" dur="1.8s" repeatCount="indefinite"/>
  </circle>
</svg>
`,ot=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">
  <path d="M2.5 13.5V3M2.5 13.5h11" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M4.5 10.5l3-3.5 2.5 2 3.5-4.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`,rt=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">
  <path d="M9.5 3.5 5 8l4.5 4.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`,it=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">
  <path d="M3.5 6.25 8 10.75l4.5-4.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`,at=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">
  <path d="M3.5 9.75 8 5.25l4.5 4.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;var lt=e.template("<span class=overalltokenspeed-pop-running> "),pt=e.template("<div class=overalltokenspeed-popov><div class=overalltokenspeed-panel-head><span>"),dt=e.template("<button type=button class=overalltokenspeed-scope-toggle><span>"),ct=e.template('<svg class=overalltokenspeed-chart width=420 height=150 viewBox="0 0 420 150"><line stroke="rgba(255, 255, 255, 0.12)"stroke-width=1></line><text fill="rgba(240, 240, 244, 0.5)"font-size=12 font-family=inherit> tok/s</text><text y=146 fill="rgba(240, 240, 244, 0.45)"font-size=12 font-family=inherit>−<!> min</text><text y=146 text-anchor=end fill="rgba(240, 240, 244, 0.45)"font-size=12 font-family=inherit>'),je=e.template("<div class=overalltokenspeed-graph-empty>"),ut=e.template('<svg><line stroke="rgba(255, 255, 255, 0.06)"stroke-width=1></svg>',!1,!0,!1),gt=e.template("<svg><polyline fill=none stroke-width=1.6 stroke-linejoin=round stroke-linecap=round></svg>",!1,!0,!1),mt=e.template("<svg><circle r=2.2></svg>",!1,!0,!1),Be=e.template('<div class=overalltokenspeed-panel-head style="border-bottom:none;padding:6px 0 2px"><span>'),ht=e.template("<span class=overalltokenspeed-graph-model><span class=overalltokenspeed-chip>"),ft=e.template('<div class=overalltokenspeed-token-row><span class=overalltokenspeed-token><span class=overalltokenspeed-token-lbl>in</span></span><span class=overalltokenspeed-token><span class=overalltokenspeed-token-lbl>out</span></span><span class=overalltokenspeed-token><span class=overalltokenspeed-token-lbl>reasoning</span></span><span class="overalltokenspeed-token overalltokenspeed-token--sum"><span class=overalltokenspeed-token-lbl>'),Te=e.template("<span>"),Pe=e.template("<span class=overalltokenspeed-val-peak> "),kt=e.template("<div class=overalltokenspeed-pop-row><span class=overalltokenspeed-agent></span><span class=overalltokenspeed-pop-name></span><span><span class=overalltokenspeed-val-avg><span class=overalltokenspeed-unit>tok/s"),vt=e.template("<div class=overalltokenspeed-pop-more>+ <!> "),bt=e.template("<span class=overalltokenspeed-tasks>×"),wt=e.template('<div class="overalltokenspeed-pop-row overalltokenspeed-pop-row--click"><span class=overalltokenspeed-chip></span><span class=overalltokenspeed-pop-name></span><span><span class=overalltokenspeed-val-avg><span class=overalltokenspeed-unit>tok/s'),yt=e.template("<div class=overalltokenspeed-back><span>"),xt=e.template("<div class=overalltokenspeed-table-head><span></span><span class=overalltokenspeed-col-val>tok/s</span><span class=overalltokenspeed-col-status>"),St=e.template("<div class=overalltokenspeed-table-row><span class=overalltokenspeed-session-cell><span class=overalltokenspeed-session-name></span></span><span></span><span class=overalltokenspeed-col-status>"),$t=e.template("<span class=overalltokenspeed-agent>"),Ne=e.template("<span class=overalltokenspeed-state>"),It=e.template('<span class="overalltokenspeed-dot overalltokenspeed-dot--dim overalltokenspeed-dot--dim--live">'),Dt=e.template('<span class="overalltokenspeed-dot overalltokenspeed-dot--dim">');const Oe=(l,k)=>`${l}:${k}`,Ke=110,_t=5*6e4,Ct=10*6e4,ce=240,Mt=8,Fe=60,At=l=>{const k=l.sessionTtlMs??18e5,j=new Map,A=new Map,D=new Map,U=new Map,J=new Map,le=new Map,ue=new Map,G=new Map,pe=()=>{const p=Date.now(),s=p-_t,d=p-Ct;for(const[g,h]of J)h.touch<d&&J.delete(g);for(const[g,h]of le)h<d&&le.delete(g);for(const[g,h]of U)h.touch<s&&(U.delete(g),D.delete(g));for(const[g,h]of D)h.at<d&&!U.has(g)&&D.delete(g);for(const[g,h]of A)h.lastAt<p-k&&!G.has(g)&&A.delete(g)},se=p=>{G.set(p,ue.get(p))},xe=p=>{G.delete(p);const s=`${p}:`;for(const d of D.keys())d.startsWith(s)&&D.delete(d);for(const d of U.keys())d.startsWith(s)&&U.delete(d)},Se=(p,s,d="")=>{let g=A.get(p);return g||(g={sessionID:p,modelKey:s,steps:[],hist:[],agent:d,tokensIn:0,tokensOut:0,tokensReasoning:0,lastAt:0},A.set(p,g)),g.modelKey=s,d&&(g.agent=d),g},S=(p,s,d,g,h,E)=>{const f=j.get(s);if(!f)return;const m=Se(p,s,E),$=Date.now();if(f.lastAt=$,m.lastAt=$,d&&(m.tokensIn+=Number(d.input??0),m.tokensOut+=Number(d.output??0),m.tokensReasoning+=Number(d.reasoning??0)),!(g>=l.minTokens)||!(h>=l.minMs))return;const K={tokens:g,ms:h};f.steps.push(K),f.steps.length>l.steps&&f.steps.splice(0,f.steps.length-l.steps),m.steps.push(K),m.steps.length>l.steps&&m.steps.splice(0,m.steps.length-l.steps);const q={at:$,tps:h>0?g/h*1e3:0};if(f.hist.push(q),f.hist.length>ce&&f.hist.splice(0,f.hist.length-ce),m.hist.push(q),m.hist.length>ce&&m.hist.splice(0,m.hist.length-ce),A.size>Fe){const z=[...A.values()].filter(B=>!G.has(B.sessionID)).sort((B,F)=>B.lastAt-F.lastAt),M=A.size-Fe;for(let B=0;B<M&&B<z.length;B+=1)A.delete(z[B].sessionID)}},Ce=p=>{const s=p.data??{},d=String(s.sessionID??""),g=String(s.assistantMessageID??""),h=String(s.model?.providerID??"?"),E=String(s.model?.id??"?"),f=`${h}/${E}`;j.has(f)||j.set(f,{providerID:h,modelID:E,steps:[],hist:[],lastAt:0}),ue.set(d,f),G.has(d)&&G.set(d,f);const m=Oe(d,g);if(le.has(m)){le.delete(m),pe();return}D.set(m,{modelKey:f,startedData:Number(s.started??p.created??Date.now()),at:Date.now(),agent:String(s.agent??"")});const $=J.get(m);$&&(J.delete(m),ne(d,m,$.ev,D.get(m)),D.delete(m)),pe()},Me=p=>{const s=Oe(String(p.data?.sessionID??""),String(p.data?.assistantMessageID??"")),d=Date.now(),g=U.get(s);g?(g.last=d,g.touch=d):U.set(s,{first:d,last:d,touch:d})},ne=(p,s,d,g)=>{const h=d.data??{},E=Number(h.tokens?.output??0)+Number(h.tokens?.reasoning??0),f=U.get(s);U.delete(s);const m=Number(d.created??0);let $=0;l.window==="total"?$=m-g.startedData:f&&f.last>f.first?$=f.last-f.first+Ke:$=m-g.startedData,S(p,g.modelKey,h.tokens,E,$,g.agent)},ge=p=>{const s=p.data??{},d=String(s.sessionID??""),g=String(s.assistantMessageID??""),h=Oe(d,g),E=D.get(h);if(E){D.delete(h),ne(d,h,p,E),pe();return}const f=U.get(h),m=ue.get(d);if(l.window!=="total"&&f&&f.last>f.first&&m&&j.has(m)){U.delete(h),le.set(h,Date.now());const $=Number(s.tokens?.output??0)+Number(s.tokens?.reasoning??0);S(d,m,s.tokens,$,f.last-f.first+Ke,""),pe();return}J.set(h,{ev:p,touch:Date.now()}),pe()},oe=()=>{const p=new Set;for(const s of D.keys())p.add(s.slice(0,s.lastIndexOf(":")));return p},$e=p=>{const s=A.get(p);if(!s)return;const d=s.steps.reduce((h,E)=>h+E.tokens,0),g=s.steps.reduce((h,E)=>h+E.ms,0);return{sessionID:p,modelKey:s.modelKey,avg:s.steps.length===0?-1:g>0?d/g*1e3:0,streaming:oe().has(p),running:G.has(p),agent:s.agent,tokensIn:s.tokensIn,tokensOut:s.tokensOut,tokensReasoning:s.tokensReasoning,hist:s.hist}},Ie=(p,s,d={})=>{const g=[p,...s.filter(y=>y&&y!==p)],h=[];for(const y of g){const I=A.get(y),V=!!(d[y]&&(d[y].tokens.in||d[y].tokens.out||d[y].tokens.reasoning));(I||V)&&h.push({id:y,s:I})}const E=oe(),f=h.some(y=>E.has(y.id)),m=g.some(y=>G.has(y));let $=0,K=0,q=0,z=0,M=0;const B=[],F=[];for(const y of h){const I=y.s,V=d[y.id];if(I){const me=I.steps.reduce((ke,ve)=>ke+ve.tokens,0),ie=I.steps.reduce((ke,ve)=>ke+ve.ms,0);$+=me,K+=ie,q+=I.tokensIn,z+=I.tokensOut,M+=I.tokensReasoning,B.push(...I.hist),F.push({sessionID:y.id,agent:I.agent,avg:I.steps.length===0?-1:ie>0?me/ie*1e3:0,cold:!1,tokens:{in:I.tokensIn,out:I.tokensOut,reasoning:I.tokensReasoning},running:G.has(y.id),streaming:E.has(y.id)})}else if(V){q+=V.tokens.in,z+=V.tokens.out,M+=V.tokens.reasoning;const me=Math.max(.05,(Date.now()-(V.created||Date.now()))/6e4),ie=V.tokens.out+V.tokens.reasoning;F.push({sessionID:y.id,agent:"",avg:ie>0?ie/(me*60):0,cold:!0,tokens:{in:V.tokens.in,out:V.tokens.out,reasoning:V.tokens.reasoning},running:!1,streaming:!1})}}F.sort((y,I)=>Number(I.streaming)-Number(y.streaming)||Number(I.running)-Number(y.running)),B.sort((y,I)=>y.at-I.at);let H=Number.POSITIVE_INFINITY;for(const y of h){y.s&&y.s.hist.length>0&&(H=Math.min(H,y.s.hist[0].at));const I=d[y.id];I&&I.created>0&&(H=Math.min(H,I.created))}const ee=z+M,te=h.length>0&&ee>0&&Number.isFinite(H)?ee/Math.max(1,(Date.now()-H)/1e3):0,fe=h.length>0&&(K>0||ee>0);return{sessionID:p,avg:K>0?$/K*1e3:fe&&te>0?te:h.length>0?-1:0,hasData:fe,hasRuntime:K>0,tokensAll:q+z+M,streaming:f,running:m,tokensIn:q,tokensOut:z,tokensReasoning:M,hist:B,members:F}},De=p=>{const s=oe(),d=[];let g=0,h=0;const E=[];for(const[f,m]of j){if(m.steps.length===0)continue;const $=m.steps.reduce((z,M)=>z+M.tokens,0),K=m.steps.reduce((z,M)=>z+M.ms,0);g+=$,h+=K,E.push(...m.hist);const q=[];for(const[z,M]of A){if(M.modelKey!==f)continue;const B=G.has(z);if(M.steps.length===0&&!B)continue;const F=M.steps.reduce((ee,te)=>ee+te.tokens,0),H=M.steps.reduce((ee,te)=>ee+te.ms,0);q.push({sessionID:z,avg:M.steps.length===0?-1:H>0?F/H*1e3:0,agent:M.agent,running:B,streaming:s.has(z),lastAt:M.lastAt})}q.sort((z,M)=>Number(M.running)-Number(z.running)||Number(M.streaming)-Number(z.streaming)||M.lastAt-z.lastAt),d.push({key:f,providerID:m.providerID,modelID:m.modelID,avg:K>0?$/K*1e3:0,tasks:0,streaming:!1,running:!1,lastAt:m.lastAt,hist:m.hist,sessions:q.slice(0,Mt)})}for(const f of G.values()){if(!f)continue;const m=d.filter($=>$.key===f);for(const $ of m)$.tasks+=1}for(const f of G.values())if(f)for(const m of d)m.key===f&&(m.running=!0);for(const f of D.values()){const m=d.find($=>$.key===f.modelKey);m&&(m.streaming=!0)}return d.sort((f,m)=>m.lastAt-f.lastAt),E.sort((f,m)=>f.at-m.at),{has:d.length>0,total:h>0?g/h*1e3:0,running:G.size,streaming:D.size>0,hidden:Math.max(0,d.length-p),models:d.slice(0,p),totalHist:E.slice(-ce),streamingSids:s}},O=()=>({models:[...j.entries()].map(([p,s])=>({key:p,providerID:s.providerID,modelID:s.modelID,steps:s.steps.slice(),hist:s.hist.slice(),lastAt:s.lastAt})),sessions:[...A.entries()].map(([p,s])=>({sessionID:s.sessionID,modelKey:s.modelKey,steps:s.steps.slice(),hist:s.hist.slice(),agent:s.agent,tokensIn:s.tokensIn,tokensOut:s.tokensOut,tokensReasoning:s.tokensReasoning,lastAt:s.lastAt}))}),he=p=>!!p&&typeof p.tokens=="number"&&typeof p.ms=="number",re=p=>!!p&&typeof p.at=="number"&&typeof p.tps=="number";return{execStarted:se,execEnded:xe,stepStarted:Ce,delta:Me,stepEnded:ge,compute:De,sessionView:$e,familySummary:Ie,dump:O,restore:p=>{if(p)try{if(Array.isArray(p.models))for(const s of p.models){if(!s?.key||!s.modelID)continue;const d=String(s.key);j.has(d)||j.set(d,{providerID:String(s.providerID??"?"),modelID:String(s.modelID??"?"),steps:(Array.isArray(s.steps)?s.steps:[]).filter(he).slice(-l.steps),hist:(Array.isArray(s.hist)?s.hist:[]).filter(re).slice(-ce),lastAt:Number(s.lastAt??0)})}if(Array.isArray(p.sessions))for(const s of p.sessions)!s?.sessionID||A.has(s.sessionID)||A.set(String(s.sessionID),{sessionID:String(s.sessionID),modelKey:String(s.modelKey??"?"),steps:(Array.isArray(s.steps)?s.steps:[]).filter(he).slice(-l.steps),hist:(Array.isArray(s.hist)?s.hist:[]).filter(re).slice(-ce),agent:String(s.agent??""),tokensIn:Number(s.tokensIn??0),tokensOut:Number(s.tokensOut??0),tokensReasoning:Number(s.tokensReasoning??0),lastAt:Number(s.lastAt??0)})}catch{}}}},_e=420,Le=150,Z={l:12,r:12,t:18,b:18},be=["#7ee7a3","#6cb8ff","#f0a35e","#c792ea","#ff7b9c","#9fb3c8"],we=l=>Number.isFinite(l)?l>=1e9?`${(l/1e9).toFixed(1)}B`:l>=1e6?`${(l/1e6).toFixed(1)}M`:l>=1e3?`${(l/1e3).toFixed(l<1e4?1:0)}k`:String(Math.round(l)):"0",Ge=ye.Ipc.define({id:"M-BSquared.overall-token-speed.devlog",methods:{log:{input:Qe.Schema.String}}}),Tt=`
.overalltokenspeed-popov {
  min-width: 0;
}
.overalltokenspeed-panel-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 10px;
  line-height: 14px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(240, 240, 244, 0.55);
  padding: 2px 0 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}
.overalltokenspeed-panel-head svg {
  flex: none;
  opacity: 0.9;
}
.overalltokenspeed-pop-running {
  margin-left: auto;
  text-transform: none;
  letter-spacing: 0.01em;
  color: rgba(240, 240, 244, 0.75);
  font-weight: 600;
}
.overalltokenspeed-popov {
  /* Der Host-Rahmen ist via Tailwind "w-80 p-1" FEST 320px breit (4px-Insets).
   width:100% füllt den Inhaltsbereich exakt (312px) — jede feste Breite würde
   überstehen (messbestätigt im Devlog). */
  width: 100%;
  min-width: 0;
}
.overalltokenspeed-popov svg.overalltokenspeed-chart {
  display: block;
  width: 100%;
  height: auto;
  padding-top: 8px;
}
.overalltokenspeed-graph-empty {
  opacity: 0.6;
  font-size: 11px;
  padding: 12px 0 8px;
}
/* Scope-Toggle unter dem Graphen (Overall-Ø ein-/ausblenden). */
.overalltokenspeed-scope-toggle {
  appearance: none;
  background: transparent;
  border: none;
  color: rgba(240, 240, 244, 0.6);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  line-height: 14px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-family: inherit;
  padding: 5px 4px;
  border-radius: 7px;
  width: 100%;
  text-align: left;
}
.overalltokenspeed-scope-toggle svg {
  flex: none;
  opacity: 0.8;
}
.overalltokenspeed-scope-toggle:hover {
  background: rgba(255, 255, 255, 0.06);
  color: rgb(240, 240, 244);
}
/* Verbrauchszeile (Session-Scope): in/out/reasoning + Σ. */
.overalltokenspeed-token-row {
  display: flex;
  align-items: baseline;
  gap: 14px;
  padding: 5px 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.overalltokenspeed-session-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.overalltokenspeed-agent {
  flex: none;
  font-size: 8.5px;
  line-height: 12px;
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(126, 231, 163, 0.12);
  border: 1px solid rgba(126, 231, 163, 0.28);
  color: rgba(184, 240, 203, 0.9);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.overalltokenspeed-token-lbl {
  opacity: 0.5;
  margin-right: 4px;
  font-size: 10px;
}
.overalltokenspeed-token--sum {
  margin-left: auto;
  font-weight: 600;
}
/* Session-Kennzeichnung am Graph-Kopf. */
.overalltokenspeed-graph-model {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  text-transform: none;
  letter-spacing: 0.01em;
  color: rgba(240, 240, 244, 0.75);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Modell-Zeilen im Popover: Farbpunkt zur Graph-Linie + LED + Ø. */
.overalltokenspeed-pop-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 4px;
  cursor: default;
  border-radius: 7px;
}
.overalltokenspeed-pop-row + .overalltokenspeed-pop-row {
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.overalltokenspeed-pop-row--click {
  cursor: pointer;
}
.overalltokenspeed-pop-row--click:hover {
  background: rgba(255, 255, 255, 0.06);
}
.overalltokenspeed-chip {
  width: 9px;
  height: 9px;
  border-radius: 3px;
  flex: none;
  box-shadow: 0 0 3px 0.5px rgba(255, 255, 255, 0.15);
}
.overalltokenspeed-pop-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.overalltokenspeed-tasks {
  font-size: 10px;
  line-height: 12px;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
}
.overalltokenspeed-pop-val {
  margin-left: auto;
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  white-space: nowrap;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0;
}
.overalltokenspeed-val-avg {
  font-weight: 700;
}
.overalltokenspeed-val-peak {
  opacity: 0.6;
  font-weight: 500;
  font-size: 9.5px;
  line-height: 12px;
}
.overalltokenspeed-unit {
  opacity: 0.55;
  font-weight: 400;
  margin-left: 4px;
  font-size: 10px;
}
.overalltokenspeed-pop-more {
  opacity: 0.6;
  font-size: 10px;
  padding: 5px 4px 1px;
}
/* Zurück-Zeile der Session-Tabelle. */
.overalltokenspeed-back {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 6px;
  cursor: pointer;
  text-transform: none;
  letter-spacing: 0.01em;
  color: rgba(240, 240, 244, 0.75);
  font-size: 12px;
  border-radius: 7px;
}
.overalltokenspeed-back:hover {
  background: rgba(255, 255, 255, 0.06);
  color: rgb(240, 240, 244);
}
.overalltokenspeed-back svg {
  flex: none;
  opacity: 0.8;
}
/* Session-Tabelle. */
.overalltokenspeed-table-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 78px 96px;
  gap: 10px;
  align-items: center;
  font-size: 10px;
  line-height: 14px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(240, 240, 244, 0.5);
  padding: 4px 0 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}
.overalltokenspeed-table-head .overalltokenspeed-col-val,
.overalltokenspeed-table-head .overalltokenspeed-col-status {
  text-align: right;
}
.overalltokenspeed-table-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 78px 96px;
  gap: 10px;
  align-items: center;
  padding: 6px 0;
}
.overalltokenspeed-table-row + .overalltokenspeed-table-row {
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.overalltokenspeed-session-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.92;
}
.overalltokenspeed-table-row .overalltokenspeed-col-val {
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.overalltokenspeed-col-status {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  font-size: 11px;
  opacity: 0.85;
}
.overalltokenspeed-col-status .overalltokenspeed-state {
  opacity: 0.65;
}
/* "Läuft"-LED: leuchtet (Glow) und atmet weich — kein transform-Scale. */
.overalltokenspeed-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: rgb(126, 231, 163);
  flex: none;
}
/* "Läuft"-LED: leuchtet (Glow) und atmet weich — kein transform-Scale. */
.overalltokenspeed-dot--live {
  background: rgb(148, 240, 184);
  animation: overalltokenspeed-pulse 1.8s ease-in-out infinite;
  will-change: box-shadow, opacity;
}
.overalltokenspeed-dot--dim {
  background: rgba(240, 240, 244, 0.35);
}
.overalltokenspeed-dot--dim--live {
  background: rgba(240, 240, 244, 0.35);
  animation: overalltokenspeed-pulse 1.8s ease-in-out infinite;
}
/* Speed-Töne: rot = langsam, amber = mittel, grün = schnell (Defaults per
   Options fast anpassbar). LED + Wert und der Pill-Ton folgen demselben Ton. */
.overalltokenspeed-dot--live--slow {
  background: rgb(255, 146, 138);
  animation-name: overalltokenspeed-pulse-slow;
}
.overalltokenspeed-dot--live--mid {
  background: rgb(255, 196, 120);
  animation-name: overalltokenspeed-pulse-mid;
}
.overalltokenspeed-dot--slow {
  background: rgba(255, 146, 138, 0.5);
}
.overalltokenspeed-dot--mid {
  background: rgba(255, 196, 120, 0.5);
}
@keyframes overalltokenspeed-pulse-slow {
  0%, 100% {
    opacity: 1;
    box-shadow:
      0 0 5px 1px rgba(255, 105, 97, 0.95),
      0 0 14px 3px rgba(255, 105, 97, 0.4);
  }
  50% {
    opacity: 0.6;
    box-shadow:
      0 0 3px 0.5px rgba(255, 105, 97, 0.45),
      0 0 8px 1.5px rgba(255, 105, 97, 0.18);
  }
}
@keyframes overalltokenspeed-pulse-mid {
  0%, 100% {
    opacity: 1;
    box-shadow:
      0 0 5px 1px rgba(255, 178, 82, 0.95),
      0 0 14px 3px rgba(255, 178, 82, 0.4);
  }
  50% {
    opacity: 0.6;
    box-shadow:
      0 0 3px 0.5px rgba(255, 178, 82, 0.45),
      0 0 8px 1.5px rgba(255, 178, 82, 0.18);
  }
}
.overalltokenspeed-val--slow {
  color: rgb(255, 146, 138);
}
.overalltokenspeed-val--mid {
  color: rgb(255, 196, 120);
}
@keyframes overalltokenspeed-pulse {
  0%, 100% {
    opacity: 1;
    box-shadow:
      0 0 5px 1px rgba(126, 231, 163, 0.95),
      0 0 14px 3px rgba(126, 231, 163, 0.4);
  }
  50% {
    opacity: 0.6;
    box-shadow:
      0 0 3px 0.5px rgba(126, 231, 163, 0.45),
      0 0 8px 1.5px rgba(126, 231, 163, 0.18);
  }
}
`,Nt=ye.Plugin.define({icons:{gauge:st,pulse:nt,chart:ot,back:rt,down:it,up:at},i18n:{en:{"speed.title":"Token Speed","speed.more":"more models","speed.summary.title":"Tokens per second — rolling average per model, all running tasks","speed.pill.session.title":"tok/s of the current session","speed.graph.title":"tok/s over time","speed.graph.now":"now","speed.graph.empty":"no measurements yet","speed.back":"All models","speed.scope.session":"Session","speed.scope.show":"Show overall Ø","speed.scope.hide":"Hide overall Ø","speed.session":"Session","speed.status":"Status","speed.sessions":"sessions","speed.state.streaming":"streaming","speed.state.running":"running","speed.state.idle":"idle","speed.state.pending":"…","speed.peak":"max","speed.tokens.sum":"sum"},de:{"speed.title":"Token-Speed","speed.more":"weitere Modelle","speed.summary.title":"Tokens pro Sekunde — Rolling-Ø je Modell, alle laufenden Aufgaben","speed.pill.session.title":"tok/s der aktuellen Session","speed.graph.title":"tok/s über Zeit","speed.graph.now":"jetzt","speed.graph.empty":"noch keine Messwerte","speed.back":"Alle Modelle","speed.scope.session":"Session","speed.scope.show":"Ø Overall zeigen","speed.scope.hide":"Ø Overall ausblenden","speed.session":"Session","speed.status":"Status","speed.sessions":"Sessions","speed.state.streaming":"streamt","speed.state.running":"läuft","speed.state.idle":"inaktiv","speed.state.pending":"…","speed.peak":"max","speed.tokens.sum":"Summe"},fr:{"speed.title":"Vitesse tokens","speed.more":"autres modèles","speed.summary.title":"Tokens par seconde — moyenne glissante par modèle, toutes les tâches en cours","speed.pill.session.title":"tok/s de la session actuelle","speed.graph.title":"tok/s dans le temps","speed.graph.now":"maintenant","speed.graph.empty":"aucune mesure pour l'instant","speed.back":"Tous les modèles","speed.scope.session":"Session","speed.scope.show":"Afficher la moyenne globale","speed.scope.hide":"Masquer la moyenne globale","speed.session":"Session","speed.status":"Statut","speed.sessions":"sessions","speed.state.streaming":"en streaming","speed.state.running":"en cours","speed.state.idle":"inactif","speed.state.pending":"…","speed.peak":"max","speed.tokens.sum":"somme"},es:{"speed.title":"Velocidad tokens","speed.more":"más modelos","speed.summary.title":"Tokens por segundo — media móvil por modelo, todas las tareas en ejecución","speed.pill.session.title":"tok/s de la sesión actual","speed.graph.title":"tok/s a lo largo del tiempo","speed.graph.now":"ahora","speed.graph.empty":"aún sin mediciones","speed.back":"Todos los modelos","speed.scope.session":"Sesión","speed.scope.show":"Mostrar media global","speed.scope.hide":"Ocultar media global","speed.session":"Sesión","speed.status":"Estado","speed.sessions":"sesiones","speed.state.streaming":"en streaming","speed.state.running":"en ejecución","speed.state.idle":"inactivo","speed.state.pending":"…","speed.peak":"max","speed.tokens.sum":"suma"}},setup(l){const k=l.options??{},j=typeof k.steps=="number"&&k.steps>=1?Math.floor(k.steps):5,A=k.window==="total"?"total":"generation",D=k.scope==="overall"?"overall":"session",U=k.subagents!==!1,J=typeof k.graphMinutes=="number"&&k.graphMinutes>=1?Math.min(720,Math.floor(k.graphMinutes)):30,le=typeof k.digits=="number"&&k.digits>=0&&k.digits<=3?Math.floor(k.digits):1,ue=typeof k.models=="number"&&k.models>=1?Math.floor(k.models):6,G=typeof k.minMs=="number"&&k.minMs>=0?k.minMs:200,pe=typeof k.minTokens=="number"&&k.minTokens>=0?k.minTokens:5,se=r=>r.toFixed(le),xe=["en","de","fr","es"].includes(String(k.language??"auto"))?String(k.language??"auto"):"auto",Se={en:{"speed.title":"Token Speed","speed.more":"more models","speed.summary.title":"Tokens per second — rolling average per model, all running tasks","speed.pill.session.title":"tok/s of the current session","speed.graph.title":"tok/s over time","speed.graph.now":"now","speed.graph.empty":"no measurements yet","speed.back":"All models","speed.scope.session":"Session","speed.scope.show":"Show overall Ø","speed.scope.hide":"Hide overall Ø","speed.session":"Session","speed.status":"Status","speed.sessions":"sessions","speed.state.streaming":"streaming","speed.state.running":"running","speed.state.idle":"idle","speed.state.pending":"…","speed.peak":"max","speed.tokens.sum":"sum"},de:{"speed.title":"Token-Speed","speed.more":"weitere Modelle","speed.summary.title":"Tokens pro Sekunde — Rolling-Ø je Modell, alle laufenden Aufgaben","speed.pill.session.title":"tok/s der aktuellen Session","speed.graph.title":"tok/s über Zeit","speed.graph.now":"jetzt","speed.graph.empty":"noch keine Messwerte","speed.back":"Alle Modelle","speed.scope.session":"Session","speed.scope.show":"Ø Overall zeigen","speed.scope.hide":"Ø Overall ausblenden","speed.session":"Session","speed.status":"Status","speed.sessions":"Sessions","speed.state.streaming":"streamt","speed.state.running":"läuft","speed.state.idle":"inaktiv","speed.state.pending":"…","speed.peak":"max","speed.tokens.sum":"Summe"},fr:{"speed.title":"Vitesse tokens","speed.more":"autres modèles","speed.summary.title":"Tokens par seconde — moyenne glissante par modèle, toutes les tâches en cours","speed.pill.session.title":"tok/s de la session actuelle","speed.graph.title":"tok/s dans le temps","speed.graph.now":"maintenant","speed.graph.empty":"aucune mesure pour l'instant","speed.back":"Tous les modèles","speed.scope.session":"Session","speed.scope.show":"Afficher la moyenne globale","speed.scope.hide":"Masquer la moyenne globale","speed.session":"Session","speed.status":"Statut","speed.sessions":"sessions","speed.state.streaming":"en streaming","speed.state.running":"en cours","speed.state.idle":"inactif","speed.state.pending":"…","speed.peak":"max","speed.tokens.sum":"somme"},es:{"speed.title":"Velocidad tokens","speed.more":"más modelos","speed.summary.title":"Tokens por segundo — media móvil por modelo, todas las tareas en ejecución","speed.pill.session.title":"tok/s de la sesión actual","speed.graph.title":"tok/s a lo largo del tiempo","speed.graph.now":"ahora","speed.graph.empty":"aún sin mediciones","speed.back":"Todos los modelos","speed.scope.session":"Sesión","speed.scope.show":"Mostrar media global","speed.scope.hide":"Ocultar media global","speed.session":"Sesión","speed.status":"Estado","speed.sessions":"sesiones","speed.state.streaming":"en streaming","speed.state.running":"en ejecución","speed.state.idle":"inactivo","speed.state.pending":"…","speed.peak":"max","speed.tokens.sum":"suma"}},S=r=>{if(xe!=="auto"){const a=Se[xe]?.[r];if(a!==void 0)return a}try{return l.t(r)}catch{return Se.en?.[r]??r}},Ce=typeof k.slowBelow=="number"&&k.slowBelow>=0?k.slowBelow:15,Me=typeof k.midBelow=="number"&&k.midBelow>=0?k.midBelow:40,ne=r=>r>0&&r<Ce?"slow":r>0&&r<Me?"mid":"fast",ge=k.debug===!0,oe=r=>{if(ge)try{const a=l.main(Ge).log(r);a&&typeof a.catch=="function"&&a.catch(()=>{})}catch{}};let $e="",Ie=0;const De=r=>{if(!ge)return;const a=Date.now();r===$e&&a-Ie<3e4||($e=r,Ie=a,oe(r))},O=At({window:A,steps:j,minMs:G,minTokens:pe,sessionTtlMs:Math.max(30,J)*6e4}),he="M-BSquared.overall-token-speed.history.v1";try{O.restore(JSON.parse(window.localStorage.getItem(he)??"null")?.data)}catch{}let re;const Ae=()=>{re&&(window.clearTimeout(re),re=void 0);try{const r=Date.now()-(J+5)*6e4,a=O.dump(),n={models:a.models.map(t=>({...t,hist:t.hist.filter(o=>o.at>=r)})).filter(t=>t.hist.length>0||Date.now()-t.lastAt<5*6e4),sessions:a.sessions.filter(t=>Date.now()-t.lastAt<=(J+5)*6e4).sort((t,o)=>o.lastAt-t.lastAt).slice(0,60)};window.localStorage.setItem(he,JSON.stringify({at:Date.now(),data:n}))}catch{}},p=()=>{re||(re=window.setTimeout(Ae,1500))};w.onCleanup(()=>{Ae()});const[s,d]=w.createSignal(O.compute(ue)),g=()=>{d(O.compute(ue)),p()};ye.createKeyed(()=>l.servers.list().join("|"),()=>{const a=l.servers.list().map(n=>{const t=l.servers.get(n);return t?{id:n,server:t}:void 0}).filter(n=>!!n).map(n=>{const{id:t,server:o}=n,c=o.data;if(!c)return;const v=[c.on("session.execution.started",i=>{O.execStarted(String(i?.data?.sessionID??"")),g()}),c.on("session.execution.succeeded",i=>{O.execEnded(String(i?.data?.sessionID??"")),g()}),c.on("session.execution.failed",i=>{O.execEnded(String(i?.data?.sessionID??"")),g()}),c.on("session.execution.interrupted",i=>{O.execEnded(String(i?.data?.sessionID??"")),g()}),c.on("session.step.started",i=>{O.stepStarted(i),g(),oe(`ev[server=${String(t)}]: step.started session=…${String(i?.data?.sessionID??"").slice(-8)} msg=…${String(i?.data?.assistantMessageID??"").slice(-8)}`)}),c.on("session.text.delta",i=>{O.delta(i)}),c.on("session.reasoning.delta",i=>{O.delta(i)}),c.on("session.tool.input.delta",i=>{O.delta(i)}),c.on("session.step.ended",i=>{O.stepEnded(i),g(),ge&&oe(`ev[server=${String(t)}]: step.ended session=…${String(i?.data?.sessionID??"").slice(-8)}`)}),c.on("session.step.failed",i=>{O.stepEnded(i),g()})];return()=>{for(const i of v)i()}});w.onCleanup(()=>{for(const n of a)n?.()})}),l.add(ye.Style,Tt);const h=window.setInterval(()=>te(),3e3);w.onCleanup(()=>{window.clearInterval(h)});const[E,f]=w.createSignal({}),[m,$]=w.createSignal({}),[K,q]=w.createSignal({}),[z,M]=w.createSignal({}),B=()=>{try{const r=l.servers.get("sidecar")?.data,a=typeof r?.session?.list=="function"?r.session.list()??[]:[],n={},t={},o={};for(const c of a)c?.id&&(typeof c.title=="string"&&c.title&&(n[c.id]=c.title),c.parentID&&(t[c.id]=!0,o[c.id]=c.parentID));Object.keys(n).length>0&&f(n),$(t),q(o)}catch{}},F=r=>{if(!U)return[];const a=K(),n=[];for(const[t,o]of Object.entries(a))o===r&&n.push(t);return n},H=r=>{const a=z(),n=F(r),t={};for(const o of[r,...n]){const c=a[o];c&&(t[o]=c)}return t};let ee=0;const te=(r=!1)=>{const a=Date.now();!r&&a-ee<2500||(ee=a,(async()=>{let n=!1;try{const o=(await l.client.rpc(tt).families({}))?.sessions??[];if(o.length>0){const c={},v={};for(const i of o)i?.id&&(i.parentID&&(c[i.id]=i.parentID),v[i.id]={tokens:{in:Number(i.tokens?.in??0),out:Number(i.tokens?.out??0),reasoning:Number(i.tokens?.reasoning??0)},created:Number(i.created??0),updated:Number(i.updated??0),busy:i.busy?Number(i.busy):void 0});Object.keys(c).length>0&&(q(i=>({...i,...c})),M(i=>({...i,...v})),n=!0)}}catch{}if(!n)try{const t=l.servers.get("sidecar")?.data,o=typeof t?.session?.list=="function"?t.session.list()??[]:[],c={};for(const v of o)!v?.id||!v.parentID||(c[v.id]=v.parentID);Object.keys(c).length>0&&q(v=>({...v,...c}))}catch{}})())},fe=r=>{const a=E()[r];return a||`…${r.slice(-8)}`},y=(r,a)=>a.filter(t=>t.modelID===r.modelID).length>1?`${r.providerID}/${r.modelID}`:r.modelID;l.add(ye.ComposerPill,()=>({id:"speed",order:60,show:r=>{const a=s();if(!a.has)return;B(),te();const n=String(r?.session?.id??""),t=(o,c)=>c?ne(o)==="slow"?"danger":ne(o)==="mid"?"warning":"success":void 0;if(D==="session"){const o=O.familySummary(n,F(n),H(n));De(`pill: session=…${n.slice(-8)} kids=${F(n).length} members=${o.members.length} hasData=${o.hasData} avg=${o.avg.toFixed(1)} streaming=${o.streaming} running=${o.running} parentsKnown=${Object.keys(K()).length}`);const c=o.streaming||o.running,v=o.hasRuntime?`${se(o.avg)} tok/s`:o.tokensAll>0?`${we(o.tokensAll)} Tokens`:"… tok/s";return De(`pill: session=…${n.slice(-8)} kids=${F(n).length} members=${o.members.length} runtime=${o.hasRuntime} avg=${o.avg.toFixed(1)} Σtokens=${o.tokensAll} streaming=${o.streaming} running=${o.running} parentsKnown=${Object.keys(K()).length}`),{icon:c?l.icons.pulse:l.icons.gauge,tone:o.hasRuntime?t(o.avg,!0):void 0,label:v,title:S("speed.pill.session.title")}}return{icon:a.streaming||a.running?l.icons.pulse:l.icons.gauge,tone:t(a.total,a.has),label:`${se(a.total)} tok/s`,title:S("speed.summary.title")}},menu:r=>{const a=String(r?.session?.id??"");B(),te();const[n,t]=w.createSignal(D==="overall"),[o,c]=w.createSignal(void 0);return ge&&window.setTimeout(()=>{const v=document.querySelector(".overalltokenspeed-popov");if(!v)return;const i=[];let x=v;for(let b=0;b<4&&x;b+=1,x=x.parentElement){const T=x.getBoundingClientRect(),_=String(x.className||x.tagName).slice(0,44);i.push(`${x.tagName} cls="${_}" ${Math.round(T.width)}x${Math.round(T.height)} @x=${Math.round(T.x)}`)}const u=document.querySelector(".overalltokenspeed-popov svg.overalltokenspeed-chart");oe(`popover-geometrie: ${i.join(" | ")} | svg=${u?`${Math.round(u.getBoundingClientRect().width)}x${Math.round(u.getBoundingClientRect().height)}`:"?"}`)},250),(()=>{var v=pt(),i=v.firstChild,x=i.firstChild;return e.insert(i,e.createComponent(l.ui.Icon,{get name(){return l.icons.gauge},size:"small"}),x),e.insert(x,()=>S("speed.title")),e.insert(i,e.createComponent(w.Show,{get when(){return s().running>0},get children(){var u=lt(),b=u.firstChild;return e.insert(u,()=>s().running,b),e.insert(u,()=>S("speed.running"),null),u}}),null),e.insert(v,e.createComponent(w.Show,{get when(){return o()},keyed:!0,get fallback(){return[D==="session"?e.createComponent(ie,{sessionID:a}):e.createComponent(me,{}),e.createComponent(w.Show,{when:D==="session",get children(){return e.createComponent(ke,{sessionID:a})}}),e.createComponent(w.Show,{when:D==="session",get children(){return e.createComponent(ve,{sessionID:a})}}),(()=>{var u=dt(),b=u.firstChild;return u.$$click=()=>t(T=>!T),e.insert(u,e.createComponent(l.ui.Icon,{get name(){return e.memo(()=>!!n())()?l.icons.up:l.icons.down},size:"small"}),b),e.insert(b,(()=>{var T=e.memo(()=>!!n());return()=>T()?S("speed.scope.hide"):S("speed.scope.show")})()),e.effect(()=>e.setAttribute(u,"title",n()?S("speed.scope.hide"):S("speed.scope.show"))),u})(),e.createComponent(w.Show,{get when(){return n()},get children(){return e.createComponent(qe,{onOpen:u=>{B(),c(u)}})}})]},children:u=>e.createComponent(Ve,{modelKey:u,onBack:()=>{c(void 0),t(!0)}})}),null),v})()}}));const I=(r,a)=>{const n=a?r.findIndex(t=>t.key===a):-1;return n<0?be[0]:be[n%be.length]},V=r=>{const a=Date.now(),n=a-J*6e4,t=r.series,o=Math.max(1,...t.flatMap(u=>u.points.map(b=>b.tps))),c=o*1.15,v=u=>Z.l+(u-n)/(a-n)*(_e-Z.l-Z.r),i=u=>Le-Z.b-Math.max(0,u)/c*(Le-Z.t-Z.b),x=t.reduce((u,b)=>u+b.points.length,0)>=2;return e.createComponent(w.Show,{when:x,get fallback(){return(()=>{var u=je();return e.insert(u,()=>r.empty),u})()},get children(){var u=ct(),b=u.firstChild,T=b.nextSibling,_=T.firstChild,X=T.nextSibling,R=X.firstChild,P=R.nextSibling;P.nextSibling;var de=X.nextSibling;return e.insert(u,e.createComponent(w.For,{each:[.25,.5,.75],children:C=>(()=>{var W=ut();return e.effect(N=>{var L=Z.l,Y=_e-Z.r,Q=i(c*C),ae=i(c*C);return L!==N.e&&e.setAttribute(W,"x1",N.e=L),Y!==N.t&&e.setAttribute(W,"x2",N.t=Y),Q!==N.a&&e.setAttribute(W,"y1",N.a=Q),ae!==N.o&&e.setAttribute(W,"y2",N.o=ae),N},{e:void 0,t:void 0,a:void 0,o:void 0}),W})()}),b),e.insert(T,()=>Math.round(o),_),e.insert(X,J,P),e.insert(de,()=>S("speed.graph.now")),e.insert(u,e.createComponent(w.For,{each:t,children:C=>[e.createComponent(w.Show,{get when(){return C.points.length>=2},get children(){var W=gt();return e.effect(N=>{var L=C.points.map(Q=>`${v(Q.at)},${i(Q.tps)}`).join(" "),Y=C.color;return L!==N.e&&e.setAttribute(W,"points",N.e=L),Y!==N.t&&e.setAttribute(W,"stroke",N.t=Y),N},{e:void 0,t:void 0}),W}}),e.createComponent(w.For,{get each(){return C.points},children:W=>(()=>{var N=mt();return e.effect(L=>{var Y=v(W.at),Q=i(W.tps),ae=C.color;return Y!==L.e&&e.setAttribute(N,"cx",L.e=Y),Q!==L.t&&e.setAttribute(N,"cy",L.t=Q),ae!==L.a&&e.setAttribute(N,"fill",L.a=ae),L},{e:void 0,t:void 0,a:void 0}),N})()})]}),null),e.effect(C=>{var W=Z.l,N=_e-Z.r,L=i(0),Y=i(0),Q=Z.l,ae=Z.t-5,Ee=Z.l,ze=_e-Z.r;return W!==C.e&&e.setAttribute(b,"x1",C.e=W),N!==C.t&&e.setAttribute(b,"x2",C.t=N),L!==C.a&&e.setAttribute(b,"y1",C.a=L),Y!==C.o&&e.setAttribute(b,"y2",C.o=Y),Q!==C.i&&e.setAttribute(T,"x",C.i=Q),ae!==C.n&&e.setAttribute(T,"y",C.n=ae),Ee!==C.s&&e.setAttribute(X,"x",C.s=Ee),ze!==C.h&&e.setAttribute(de,"x",C.h=ze),C},{e:void 0,t:void 0,a:void 0,o:void 0,i:void 0,n:void 0,s:void 0,h:void 0}),u}})},me=()=>{const r=s(),a=Date.now()-J*6e4;return[(()=>{var n=Be(),t=n.firstChild;return e.insert(n,e.createComponent(l.ui.Icon,{get name(){return l.icons.chart},size:"small"}),t),e.insert(t,()=>S("speed.graph.title")),n})(),e.createComponent(V,{get empty(){return S("speed.graph.empty")},get series(){return r.models.map((n,t)=>({color:be[t%be.length],points:n.hist.filter(o=>o.at>=a)}))}})]},ie=r=>{const a=s(),n=r.sessionID?O.familySummary(r.sessionID,F(r.sessionID),H(r.sessionID)):void 0,t=r.sessionID?O.sessionView(r.sessionID):void 0,o=Date.now()-J*6e4,c=(n?.hist??[]).filter(i=>i.at>=o),v=I(a.models,t?.modelKey);return[(()=>{var i=Be(),x=i.firstChild;return e.insert(i,e.createComponent(l.ui.Icon,{get name(){return l.icons.chart},size:"small"}),x),e.insert(x,()=>S("speed.graph.title")),e.insert(i,e.createComponent(w.Show,{when:t,get children(){var u=ht(),b=u.firstChild;return e.setStyleProperty(b,"background",v),e.insert(u,()=>S("speed.scope.session"),null),u}}),null),i})(),e.createComponent(V,{get empty(){return S("speed.graph.empty")},series:[{color:v,points:c}]})]},ke=r=>{const a=r.sessionID?O.familySummary(r.sessionID,F(r.sessionID),H(r.sessionID)):void 0;return!a||!a.members.length?null:(()=>{var n=ft(),t=n.firstChild;t.firstChild;var o=t.nextSibling;o.firstChild;var c=o.nextSibling;c.firstChild;var v=c.nextSibling,i=v.firstChild;return e.insert(t,()=>we(a.tokensIn),null),e.insert(o,()=>we(a.tokensOut),null),e.insert(c,()=>we(a.tokensReasoning),null),e.insert(i,()=>S("speed.tokens.sum")),e.insert(v,()=>we(a.tokensIn+a.tokensOut+a.tokensReasoning),null),n})()},ve=r=>{const a=r.sessionID?O.familySummary(r.sessionID,F(r.sessionID),H(r.sessionID)):void 0;if(!a)return null;const n=a.members.filter(t=>t.sessionID!==r.sessionID);return e.createComponent(w.Show,{get when(){return n.length>0},get children(){return e.createComponent(w.For,{each:n,children:t=>{const o=ne(t.avg),c=t.streaming||t.running,v=o==="fast"?"":` overalltokenspeed-dot--live--${o}`,i=o==="fast"?"":` overalltokenspeed-val--${o}`;a.members.find(u=>u.sessionID===t.sessionID);const x=(O.sessionView(t.sessionID)?.hist??[]).reduce((u,b)=>b.tps>u?b.tps:u,0);return(()=>{var u=kt(),b=u.firstChild,T=b.nextSibling,_=T.nextSibling,X=_.firstChild,R=X.firstChild;return e.insert(u,e.createComponent(w.Show,{when:c,get children(){var P=Te();return e.className(P,"overalltokenspeed-dot overalltokenspeed-dot--live"+v),P}}),b),e.insert(b,()=>t.agent||"subagent"),e.insert(T,()=>fe(t.sessionID)),e.className(_,"overalltokenspeed-pop-val"+i),e.insert(X,(()=>{var P=e.memo(()=>t.avg<0);return()=>P()?"…":se(t.avg)})(),R),e.insert(_,e.createComponent(w.Show,{when:x>0,get children(){var P=Pe(),de=P.firstChild;return e.insert(P,()=>S("speed.peak"),de),e.insert(P,()=>se(x),null),P}}),null),e.effect(()=>e.setAttribute(u,"title",t.sessionID)),u})()}})}})},qe=r=>{const a=s();return[e.createComponent(w.For,{get each(){return a.models},children:n=>{const t=ne(n.avg),o=n.streaming||n.running,c=t==="fast"?"":` overalltokenspeed-dot--live--${t}`,v=t==="fast"?"":` overalltokenspeed-val--${t}`,i=n.hist.reduce((x,u)=>u.tps>x?u.tps:x,0);return(()=>{var x=wt(),u=x.firstChild,b=u.nextSibling,T=b.nextSibling,_=T.firstChild,X=_.firstChild;return x.$$click=()=>r.onOpen(n.key),e.insert(x,e.createComponent(w.Show,{when:o,get children(){var R=Te();return e.className(R,"overalltokenspeed-dot overalltokenspeed-dot--live"+c),R}}),b),e.insert(b,()=>y(n,a.models)),e.insert(x,e.createComponent(w.Show,{get when(){return n.tasks>1},get children(){var R=bt();return R.firstChild,e.insert(R,()=>n.tasks,null),R}}),T),e.className(T,"overalltokenspeed-pop-val"+v),e.insert(_,()=>se(n.avg),X),e.insert(T,e.createComponent(w.Show,{when:i>0,get children(){var R=Pe(),P=R.firstChild;return e.insert(R,()=>S("speed.peak"),P),e.insert(R,()=>se(i),null),R}}),null),e.effect(R=>{var P=`${n.providerID}/${n.modelID} — ${n.sessions.length} ${S("speed.sessions")}`,de=I(a.models,n.key);return P!==R.e&&e.setAttribute(x,"title",R.e=P),de!==R.t&&e.setStyleProperty(u,"background",R.t=de),R},{e:void 0,t:void 0}),x})()}}),e.createComponent(w.Show,{get when(){return a.hidden>0},get children(){var n=vt(),t=n.firstChild,o=t.nextSibling;return o.nextSibling,e.insert(n,()=>a.hidden,o),e.insert(n,()=>S("speed.more"),null),n}})]},Ve=r=>{const a=()=>s().models.find(n=>n.key===r.modelKey);return e.createComponent(w.Show,{get when(){return a()},children:n=>[(()=>{var t=yt(),o=t.firstChild;return t.$$click=()=>r.onBack(),e.insert(t,e.createComponent(l.ui.Icon,{get name(){return l.icons.back},size:"small"}),o),e.insert(o,()=>S("speed.back")),e.effect(()=>e.setAttribute(t,"title",`${n().providerID}/${n().modelID}`)),t})(),(()=>{var t=xt(),o=t.firstChild,c=o.nextSibling,v=c.nextSibling;return e.insert(o,()=>S("speed.session")),e.insert(v,()=>S("speed.status")),t})(),e.createComponent(w.For,{get each(){return n().sessions},children:t=>{const o=t.avg>0?ne(t.avg):"fast";t.streaming||t.running;const c=t.streaming&&o!=="fast"?` overalltokenspeed-dot--live--${o}`:"",v=t.avg>0&&o!=="fast"?` overalltokenspeed-val--${o}`:"";return(()=>{var i=St(),x=i.firstChild,u=x.firstChild,b=x.nextSibling,T=b.nextSibling;return e.insert(u,()=>fe(t.sessionID)),e.insert(x,(()=>{var _=e.memo(()=>!!m()[t.sessionID]);return()=>_()?(()=>{var X=$t();return e.insert(X,()=>t.agent||"subagent"),X})():void 0})(),null),e.className(b,"overalltokenspeed-col-val"+v),e.insert(b,(()=>{var _=e.memo(()=>t.avg<0);return()=>_()?S("speed.state.pending"):se(t.avg)})()),e.insert(T,()=>t.streaming?[(()=>{var _=Te();return e.className(_,"overalltokenspeed-dot overalltokenspeed-dot--live"+c),_})(),(()=>{var _=Ne();return e.insert(_,()=>S("speed.state.streaming")),_})()]:t.running?[It(),(()=>{var _=Ne();return e.insert(_,()=>S("speed.state.running")),_})()]:[Dt(),(()=>{var _=Ne();return e.insert(_,()=>S("speed.state.idle")),_})()]),e.effect(()=>e.setAttribute(u,"title",t.sessionID)),i})()}}),e.createComponent(w.Show,{get when(){return n().sessions.length===0},get children(){var t=je();return e.insert(t,()=>S("speed.graph.empty")),t}})]})}},main(l){(l.options??{}).debug===!0&&l.provide(Ge,{log:k=>{try{import("node:fs").then(j=>{const A="/tmp/opencode/overalltokenspeed-window.log";try{j.statSync(A).size>1e6&&j.unlinkSync(A)}catch{}j.appendFileSync(A,`${k}
`)})}catch{}}})}});e.delegateEvents(["click"]);exports.default=Nt;
