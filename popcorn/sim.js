// Balance check: node popcorn/sim.js [runs per policy] [file]
// Bots play the real rules from index.html. Each policy always prefers its own ingredients.
const fs=require('fs'), path=require('path'), os=require('os');
const {Worker,isMainThread,parentPort,workerData}=require('worker_threads');
const POL={
  random:[],
  score:['salt','butter','beat','gold','last','mix'],
  saltOnly:['salt'],
  crowd:['handful','twice','refill','caramel','king','snow'],
  fire:['heat','lid','chili','cheese','snow','mirror'],
  special:['mix','gold','chili','butter','cheese','caramel'],
  sweep:['sweep','heat','finger','lid','last'],
  blend:null,
};
function load(file){
  const js=fs.readFileSync(file,'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
  return new Function(js+';return {UPS,UP,newRun,Round,luckOf,draw,targetOf};')();
}
function playRun(G,policy,skill,unlocked,cap){
  const run=G.newRun(), log={emptyLoss:0,w:360,h:520};
  for(;;){
    let rd=new G.Round(run,360,520), idle=0, t=0;
    while(!rd.done&&t<120){
      if(!rd.busy&&rd.taps>0){
        if(++idle>20){ idle=0;
          let best=-1,bx=0,by=0;
          const tries=skill>.5?30:8, R=rd.tapRadius(1,false);
          for(let i=0;i<tries;i++){ const c=rd.corn[Math.floor(Math.random()*rd.corn.length)]; if(!c) break; let n=0; for(const o of rd.corn) if(Math.hypot(o.x-c.x,o.y-c.y)<R) n++; if(n>best){best=n;bx=c.x;by=c.y;} }
          const p=Math.random()<skill; rd.tap(bx,by,p?1:.6+Math.random()*.4,p);
        }
      }
      rd.step(1/60,null); rd.ev.length=0; t+=1/60;
    }
    log.time=(log.time||0)+t;
    if(rd.done!=='win'){ if(rd.taps>0) log.emptyLoss=1;
      if(run.up.second&&!run.used){ run.used=true; delete run.up.second; continue; }
      break; }
    if(run.round>=cap) break;
    const luck=G.luckOf(rd.score/rd.target);
    const val=u=>{ if(policy==='blend'){ const n=run.up[u.id]||0; return u.tier*1.2-n*.5+Math.random()*.5; } const i=POL[policy].indexOf(u.id); return i<0?0:10-i+(u.tier||0); };
    let c=G.draw(run,unlocked,luck).sort((a,b)=>val(b)-val(a));
    if(val(c[0])===0&&policy!=='random') c=G.draw(run,unlocked,luck,Math.random,c).sort((a,b)=>val(b)-val(a));
    run.up[c[0].id]=(run.up[c[0].id]||0)+1; run.round++;
  }
  log.round=run.round; log.chain=run.chain; return log;
}
if(isMainThread){
  const N=+process.argv[2]||60, file=path.resolve(process.argv[3]||path.join(__dirname,'index.html')), cap=60, jobs=[];
  for(const [skill,un] of [[.25,0],[.65,20000]]) for(const p of Object.keys(POL)) jobs.push({p,skill,un});
  const res=[]; let left=jobs.length;
  const next=()=>{ const j=jobs.shift(); if(!j) return; const w=new Worker(__filename,{workerData:{...j,N,file,cap}});
    w.on('message',m=>{ res.push(m); if(!--left){ res.sort((a,b)=>a.skill-b.skill||b.med-a.med); for(const r of res) console.log(r.skill<.5?'처음':'익숙',r.p.padEnd(9),`10%:${r.p10} 가운데:${r.med} 90%:${r.p90} | 터치 남기고 짐 ${r.empty}% | 연쇄 ${r.chain} | 한 판 ${r.sec}초`); } });
    w.on('exit',next); };
  for(let i=0;i<os.cpus().length;i++) next();
}else{
  const {p,skill,un,N,file,cap}=workerData, G=load(file), a=[];
  for(let i=0;i<N;i++) a.push(playRun(G,p,skill,un,cap));
  const q=(k,f)=>a.map(x=>x[k]).sort((x,y)=>x-y)[Math.floor((N-1)*f)];
  parentPort.postMessage({p,skill,med:q('round',.5),p10:q('round',.1),p90:q('round',.9),chain:q('chain',.5),empty:Math.round(a.filter(x=>x.emptyLoss).length/N*100),sec:(a.reduce((s,x)=>s+x.time,0)/a.reduce((s,x)=>s+x.round,0)).toFixed(1)});
}
