// Transforma a fala em tempos. Sem voz: pelos segundos do roteiro. Com gravação: pelas pausas da voz, casadas com a pontuação.
import {spawnSync} from 'node:child_process';
const U=' um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove'.split(' '),D='  vinte trinta quarenta cinquenta sessenta setenta oitenta noventa'.split(' '),C=' cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos'.split(' ');
export function extenso(n){if(n===0)return'zero';if(n===100)return'cem';
 if(n>=1000){const m=Math.floor(n/1000),r=n%1000;return(m>1?extenso(m)+' ':'')+'mil'+(r?(r<100||r%100===0?' e ':' ')+extenso(r):'')}
 if(n>=100)return C[Math.floor(n/100)]+(n%100?' e '+extenso(n%100):'');if(n>=20)return D[Math.floor(n/10)]+(n%10?' e '+U[n%10]:'');return U[n]}
const SIGLA={CDB:'cêdêbê',CDI:'cêdêí',FGC:'éfegêcê',IOF:'iôéfe'};
const falado=t=>t.replace(/CDB|CDI|FGC|IOF/g,s=>SIGLA[s]).replace(/\d+(?:\.\d{3})*(?:,\d+)?/g,x=>{const[a,b]=x.replaceAll('.','').split(',');return extenso(+a)+(b?' vírgula '+extenso(+b):'')}).replace(/%/g,' por cento').replace(/\b[A-Z]{2,4}\b/g,s=>/[AEIOU].*[AEIOU]|[AEIOU].$/.test(s)?s:[...s].map(()=>'cê').join(' '));
// Tamanho falado de cada letra do texto: número pesa pelo que se diz, não pelo que se escreve.
function pesos(t){const p=new Float64Array(t.length+1);let i=0;for(const m of t.matchAll(/\d[\d.,]*\d%?|\d%?|[A-Za-zÀ-ÿ]+|[^\dA-Za-zÀ-ÿ]/g)){const w=falado(m[0]).replace(/[^A-Za-zÀ-ÿ]/g,'').length||(m[0]===' '?.5:0);for(let k=0;k<m[0].length;k++)p[m.index+k+1]=w/m[0].length;i=m.index}
 for(let k=1;k<=t.length;k++)p[k]+=p[k-1];return p}

/* Uma parte: textos das cenas e, se houver, a gravação. Devolve começo e fim de cada cena e a hora de cada letra. */
export function tempos(cenas,{segundos,voz,marcas={},pausaFinal=1}){
 const ps=cenas.map(pesos),base=[0];ps.forEach((p,i)=>base.push(base[i]+p.at(-1)));const avisos=[];
 if(!voz){ // pausas estimadas na pontuação
  let t=0;const ini=segundos.map(s=>{const a=t;t+=s;return a}),pp=cenas.map((c,i)=>{const p=Float64Array.from(ps[i]);let e=0;for(let k=0;k<c.length;k++){p[k]+=e;if(k<c.length-1)e+=/[.?!:]/.test(c[k])&&c[k+1]===' '?7:c[k]===','&&c[k+1]===' '?3:0}p[c.length]+=e;return p});
  const h=(i,k)=>ini[i]+.1+(segundos[i]-.35)*pp[i][k]/pp[i].at(-1);
  return{inicio:ini,duracao:t+pausaFinal,comeca:h,acaba:h,avisos}}
 // candidatos: cada pontuação. Quem fecha frase quase sempre tem pausa.
 const B=[{w:0,forte:true}];cenas.forEach((c,i)=>{for(let k=0;k<c.length;k++)if(/[.,;:?!]/.test(c[k])&&(k===c.length-1||c[k+1]===' '))B.push({w:base[i]+ps[i][k+1],forte:/[.?!]/.test(c[k]),cena:k===c.length-1?i+1:undefined})});
 const S=pausas(voz),dur=S.duracao,Q=[{a:0,b:S.inicio},...S.lista,{a:S.fim,b:dur}];
 const presa={};for(const n in marcas){const i=+n-1,t=marcas[n],b=B.findIndex(x=>x.cena===i);if(b<0)throw Error(`marca de cena que não existe: ${n}`);let q=Q.findIndex(x=>Math.abs(x.b-t)<.25);if(q<0){q=Q.findIndex(x=>x.a>t);Q.splice(q,0,{a:t,b:t});for(const k in presa)if(presa[k].i>=q)presa[k].i++}presa[b]={i:q,t}}
 const mudo=[0];Q.forEach((q,i)=>mudo.push(mudo[i]+q.b-q.a));const somFala=dur-mudo.at(-1),ritmo=B.at(-1).w/somFala;
 const nb=B.length,nq=Q.length,custo=Array.from({length:nb},()=>new Float64Array(nq).fill(1e18)),de=Array.from({length:nb},()=>[]);custo[0][0]=0;
 for(let b=1;b<nb;b++)for(let q=1;q<nq;q++){if((b===nb-1)!==(q===nq-1)||(presa[b]&&presa[b].i!==q))continue;let pula=0;
  for(let b2=b-1;b2>=0;b2--){if(b2<b-1){if(presa[b2+1])break;pula+=B[b2+1].forte?5:.25}if(pula>40)break;
   for(let q2=q-1;q2>=Math.max(0,q-14);q2--){if(custo[b2][q2]>1e17)continue;const T=Q[q].a-Q[q2].b-(mudo[q]-mudo[q2+1]),E=(B[b].w-B[b2].w)/ritmo,z=(T-E)/(.18+.13*E);let sil=0;for(let x=q2+1;x<q;x++){const l=Q[x].b-Q[x].a;sil+=l>.3?l*6:.2}
    const c=custo[b2][q2]+z*z+pula+sil;if(c<custo[b][q]){custo[b][q]=c;de[b][q]=[b2,q2]}}}}
 if(custo[nb-1][nq-1]>1e17)throw Object.assign(Error('não consegui casar a gravação com a fala'),{conteudo:true});
 const seg=[],usados=new Set([nb-1]);for(let b=nb-1,q=nq-1;b;){const[b2,q2]=de[b][q];seg.unshift({w0:B[b2].w,w1:B[b].w,t0:Q[q2].b,t1:Q[q].a});usados.add(b2);b=b2;q=q2}
 for(const s of seg){const r=(s.t1-s.t0)*ritmo/(s.w1-s.w0);if(s.w1-s.w0>ritmo*1.5&&(r<.6||r>1.6))avisos.push(`a voz entre ${s.t0.toFixed(1)} e ${s.t1.toFixed(1)} s não combina com o tamanho da fala`)}
 const hora=(w,fim)=>{const s=seg.find(s=>fim?w>s.w0-1e-9&&w<=s.w1+1e-9:w>=s.w0-1e-9&&w<s.w1-1e-9)??seg.at(-1);return s.t0+(s.t1-s.t0)*(w-s.w0)/(s.w1-s.w0)};
 const inicio=cenas.map((_,i)=>{if(!i)return 0;const b=B.findIndex(x=>x.cena===i);if(!usados.has(b))avisos.push(`cena ${i+1}: não achei a pausa antes dela; confira o tempo (${hora(base[i]).toFixed(2)} s)`);return presa[b]?.t??hora(base[i])});
 return{inicio,duracao:dur,comeca:(i,k)=>hora(base[i]+ps[i][k]),acaba:(i,k)=>hora(base[i]+ps[i][k],true),avisos}}
export function pausas(arq){ // silêncios de 0,12 s ou mais, medidos em relação ao volume da própria voz
 const rodar=af=>spawnSync('ffmpeg',['-hide_banner','-nostats','-i',arq,'-map','0:a:0','-af',af,'-f','null','-'],{encoding:'utf8',maxBuffer:1<<26}).stderr;
 const media=+/mean_volume: (\S+) dB/.exec(rodar('volumedetect'))?.[1];if(!(media>-60))throw Object.assign(Error('a gravação está sem som ou muda'),{conteudo:true});
 const r=rodar(`silencedetect=noise=${(media-17).toFixed(1)}dB:d=0.12`),h=/Duration: (\d+):(\d+):([\d.]+)/.exec(r),duracao=+h[1]*3600+ +h[2]*60+ +h[3],lista=[];
 for(const m of r.matchAll(/silence_(start|end): (-?[\d.]+)/g))m[1]==='start'?lista.push({a:Math.max(0,+m[2]),b:duracao}):lista.at(-1).b=+m[2];
 // respiração: som curto e fraco entre duas pausas é pausa também
 if(lista.length>1){const R=8000,x=spawnSync('ffmpeg',['-v','error','-i',arq,'-map','0:a:0','-ac','1','-ar',''+R,'-f','s16le','-'],{maxBuffer:1<<28}).stdout,forte=(a,b)=>{let m=0;for(let t=a;t<b;t+=.04){let e=0,n=0;for(let i=Math.floor(t*R);i<Math.min(b,t+.04)*R&&2*i+1<x.length;i++){e+=(x.readInt16LE(2*i)/32768)**2;n++}if(n)m=Math.max(m,e/n)}return 10*Math.log10(m+1e-12)};
  for(let i=lista.length-1;i;i--){const p=lista[i-1],q=lista[i];if(q.a-p.b<.6&&forte(p.b+.02,q.a-.02)<media-17){p.b=q.b;lista.splice(i,1)}}}
 const inicio=lista[0]?.a<.05?lista.shift().b:0,fim=lista.at(-1)?.b>duracao-.05?lista.pop().a:duracao;return{duracao,inicio,fim,lista}}

const FRACAS=/^(a|o|as|os|e|ou|de|do|da|dos|das|em|no|na|nos|nas|um|uma|que|com|por|para|se|ao|à|não|mais|cerca|até|ele|ela|é|já)$/i;
/* Corta a fala em blocos de legenda de até `max` letras. Prefere pontuação; evita terminar em palavra solta. */
export function blocos(fala,max){const r=[];for(const m of fala.matchAll(/[^.?!:]+(?:[.?!:]+(?=\s|$)|[.:](?=\S)[^.?!:]*)*\s*/g)){const ini=m.index+(m[0].length-m[0].trimStart().length),f=m[0].trim();if(!f)continue;
  const pal=[...f.matchAll(/\S+/g)],n=Math.ceil(f.length/max),ideal=f.length/n,melhor=[{c:0}];
  for(let j=1;j<=pal.length;j++){melhor[j]={c:Infinity};for(let i=j-1;i>=0;i--){const l=pal[j-1].index+pal[j-1][0].length-pal[i].index;if(l>max&&i<j-1)break;const p=pal[j-1][0];
   const c=melhor[i].c+((l-ideal)/ideal)**2*2+1+(j===pal.length?0:/[,;]$/.test(p)?-.5:FRACAS.test(p)?1.5:0);if(c<melhor[j].c)melhor[j]={c,i}}}
  const g=[];for(let j=pal.length;j;j=melhor[j].i)g.unshift([ini+pal[melhor[j].i].index,ini+pal[j-1].index+pal[j-1][0].length]);r.push(...g)}
 return r.map(([a,b])=>({a,b,texto:fala.slice(a,b)}))}
/* Legenda curta: no máximo `max` palavras. Não junta frases, evita palavra solta, bloco rápido demais e corte depois de "de", "o", "e". dura(a,b) = segundos do trecho. */
export function blocosCurtos(fala,max,dura){const r=[];for(const m of fala.matchAll(/[^.?!:]+(?:[.?!:]+(?=\s|$)|[.:](?=\S)[^.?!:]*)*\s*/g)){const pal=[...m[0].matchAll(/\S+/g)].map(x=>({a:m.index+x.index,b:m.index+x.index+x[0].length,p:x[0],fraca:FRACAS.test(x[0].replace(/[.,;:?!]/g,''))})),melhor=[{c:0}];if(!pal.length)continue;
  for(let j=1;j<=pal.length;j++){melhor[j]={c:Infinity};for(let i=j-1;i>=Math.max(0,j-max);i--){const g=pal.slice(i,j),fim=g.at(-1),d=dura?.(g[0].a,fim.b)??1;
   const c=melhor[i].c+1+(g.length===1?(g[0].fraca||g[0].p.length<6?6:2):0)+(j<pal.length&&fim.fraca&&fim.p!=='é'?3.5:0)+(g.slice(1).some(x=>x.p==='e')?2:0)+((fim.b-g[0].a)/16)**2*.5+8*g.slice(0,-1).filter(x=>/[,;]$/.test(x.p)).length+(d<.5?(.5-d)*10:0);if(c<melhor[j].c)melhor[j]={c,i}}}
  const g=[];for(let j=pal.length;j;j=melhor[j].i)g.unshift({a:pal[melhor[j].i].a,b:pal[j-1].b});r.push(...g)}
 return r.map(({a,b})=>({a,b,texto:fala.slice(a,b)}))}
