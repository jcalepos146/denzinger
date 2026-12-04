(() => {
"use strict";
const $ = id => document.getElementById(id), view = $("view");
const el = (tag, text, cls) => {const e=document.createElement(tag); if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const link=(label,href)=>{const a=el("a",label);a.href=href;return a};
const tag=s=>el("span",s,"tag");
const lower=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const button=(s,fn)=>{const b=el("button",s);b.type="button";b.addEventListener("click",fn);return b};
function control(parent,label,options,onChange){const l=el("label",label);const x=el(options?"select":"input");if(options)for(const [v,t] of options){const o=el("option",t);o.value=v;x.append(o)}else{x.type="search";x.placeholder="Filter records…"}x.addEventListener(options?"change":"input",onChange);l.append(x);parent.append(l);return x}
const pageSize=25;
function paginate(root,rows,draw,page,go){const start=page*pageSize;root.replaceChildren(el("p",rows.length+" results","muted"));if(!rows.length)root.append(el("p","No matching records."));for(const x of rows.slice(start,start+pageSize))root.append(draw(x));const bar=el("div",null,"pagination"),prev=button("Previous",()=>go(page-1)),next=button("Next",()=>go(page+1));prev.disabled=page===0;next.disabled=start+pageSize>=rows.length;bar.append(prev,el("span",rows.length?"Page "+(page+1)+" of "+Math.ceil(rows.length/pageSize):"Page 0"),next);root.append(bar)}
fetch("data.json").then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{
 const nodes=new Map(d.nodes.map(n=>[n.id,n])), adj=new Map();
 for(const e of d.edges)for(const id of new Set([e.source,e.target])){if(!adj.has(id))adj.set(id,[]);adj.get(id).push(e)}
 $("stats").textContent=d.nodes.length+" nodes · "+d.edges.length+" relationships · "+d.propositions.length+" propositions · "+d.books.length+" catalogued volumes";
 const vocab=(k,v)=>d.vocab[k]?.[v]||v||"Not recorded";
 function graph(){
  const controls=el("div",null,"controls"), layout=el("div",null,"layout"), left=el("section",null,"panel"), right=el("section",null,"panel");
  view.append(el("h2","Theological knowledge graph"),el("p","Explore one node at a time. A topic index or thread connection denotes association; only labelled editorial relationships make a more specific claim.","muted"),controls,layout);layout.append(left,right);
  let q,kind,selected=d.nodes.find(n=>n.kind==="thread"),page=0;
  const nodeList=el("div"), update=()=>{const rows=d.nodes.filter(n=>(!kind.value||n.kind===kind.value)&&lower(n.label+" "+n.id).includes(lower(q.value)));paginate(nodeList,rows,n=>button(n.label+" · "+n.kind,()=>{selected=n;detail()}),page,p=>{page=p;update()})};
  q=control(controls,"Search graph",null,()=>{page=0;update()});kind=control(controls,"Node type",[["","All types"],...Array.from(new Set(d.nodes.map(n=>n.kind))).map(k=>[k,k])],()=>{page=0;update()});
  left.append(el("h2","Nodes"),nodeList);
  function detail(){right.replaceChildren();if(!selected)return;const n=selected;right.append(tag(n.kind),el("h2",n.label),link("Open source or research record",n.href));if(n.summary)right.append(el("p",n.summary));const all=adj.get(n.id)||[];right.append(el("h3",all.length+" connected relationships"));
   const unique=[...new Set(all.map(e=>e.source===n.id?e.target:e.source))].slice(0,8);
   const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 420 330");svg.setAttribute("role","img");svg.setAttribute("aria-label","Local graph; full relationship list follows");
   const shape=(name,attrs,text)=>{const x=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);if(text)x.textContent=text;svg.append(x)};
   const pos=unique.map((id,i)=>{const a=(i/unique.length)*Math.PI*2-Math.PI/2;return [id,210+142*Math.cos(a),165+119*Math.sin(a)]});
   for(const [id,x,y] of pos)shape("line",{x1:210,y1:165,x2:x,y2:y});
   for(const [id,x,y] of [[n.id,210,165],...pos]){shape("rect",{x:x-63,y:y-15,width:126,height:30,rx:6});const label=nodes.get(id)?.label||id;shape("text",{x,y:y+4,"text-anchor":"middle"},label.length>19?label.slice(0,18)+"…":label)}
   right.append(svg);if(all.length>8)right.append(el("small","Diagram shows up to eight neighbors; the complete list follows."));
   const ul=el("ul",null,"neighbors");for(const e of all){const other=nodes.get(e.source===n.id?e.target:e.source);if(!other)continue;const li=el("li");li.append(button((e.source===n.id?"→ ":"← ")+e.kind+" · "+other.label,()=>{selected=other;detail()}),el("small",e.origin));if(e.note)li.append(el("p",e.note));ul.append(li)}right.append(ul);
  }update();detail()
 }
 function propositions(){view.append(el("h2","Proposition register"),el("p","Individual statements and classifications inherited from public continuity cases. Evidence status and grade of assent are independent; these are editorial assessments, not new definitions.","muted"));
 const controls=el("div",null,"controls"),root=el("div");view.append(controls,root);let page=0,q,formal,evidence,assent;
 const options=k=>[["","All"],...Object.entries(d.vocab[k]).map(([k,v])=>[k,v.split(":")[0]])];
 const draw=p=>{const a=el("article");a.append(el("h3",p.id+" · "+p.case_title),el("p",p.says||"No statement recorded"));const meta=el("div",null,"meta");for(const [k,v] of [["formal_object",p.formal_object],["assent",p.assent],["binding_status",p.binding_status],["evidence",p.evidence]])meta.append(tag(vocab(k,v)));a.append(meta,el("p",p.note||""),el("small","Case-level primary-source verification: "+(p.source_verified?"marked complete":"incomplete")+" · "+vocab("verdict",p.case_verdict)),el("p"));a.append(link("Open proposition in case",p.href));if(p.ref)a.append(document.createTextNode(" · "),link("Denzinger "+p.ref,"../#n"+encodeURIComponent(p.ref)));return a};
 const update=()=>{const rows=d.propositions.filter(p=>(!formal.value||p.formal_object===formal.value)&&(!evidence.value||p.evidence===evidence.value)&&(!assent.value||p.assent===assent.value)&&lower([p.id,p.case_title,p.says,p.note,p.ref].join(" ")).includes(lower(q.value)));paginate(root,rows,draw,page,p=>{page=p;update()})};
 const reset=()=>{page=0;update()};q=control(controls,"Search propositions",null,reset);formal=control(controls,"Formal object",options("formal_object"),reset);assent=control(controls,"Assent",options("assent"),reset);evidence=control(controls,"Evidence",options("evidence"),reset);update()
 }
 function library(){view.append(el("h2","Preconciliar source library"),el("p","Historical printed editions, arranged by publication year. These records point to the existing scan reader; external OCR is not a verified transcription. Date of publication is distinct from the date of the original work.","muted"));const controls=el("div",null,"controls"),root=el("div");view.append(controls,root);let q,series,language,page=0;const options=(k)=>[["","All"],...Array.from(new Set(d.books.map(b=>b[k]).filter(Boolean))).sort().map(x=>[x,x])];const update=()=>{const rows=d.books.filter(b=>(!series.value||b.series===series.value)&&(!language.value||b.language===language.value)&&lower([b.title,b.series,b.year,b.id].join(" ")).includes(lower(q.value)));paginate(root,rows,b=>{const a=el("article");a.append(el("small",b.year+" · "+b.series),el("h3",b.title),el("p",[b.language,b.volume&&"Volume "+b.volume].filter(Boolean).join(" · "),"muted"),link("Open scan and OCR reader",b.href),document.createTextNode(" · "),link("Internet Archive item","https://archive.org/details/"+encodeURIComponent(b.id)));return a},page,p=>{page=p;update()})};const reset=()=>{page=0;update()};q=control(controls,"Search editions",null,reset);series=control(controls,"Collection",options("series"),reset);language=control(controls,"Language",options("language"),reset);update()}
 function route(){const t=["graph","propositions","library"].includes(location.hash.slice(1))?location.hash.slice(1):"graph";for(const a of document.querySelectorAll("nav [data-tab]"))if(a.dataset.tab===t)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");view.replaceChildren();({graph,propositions,library})[t]()}
 window.addEventListener("hashchange",route);route()
}).catch(e=>{view.replaceChildren(el("p","The research index could not be loaded. Try reloading or open the downloadable dataset."));console.error(e)})
})();