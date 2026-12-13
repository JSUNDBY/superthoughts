// Light is drawn as overlapping bundles of fine curves. No mic or audio analysis.
window.makeStudio = function (stage, hero, player) {
  const canvas=stage.querySelector('canvas'), ctx=canvas.getContext('2d'), photo=stage.querySelector('#photo');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let freeze=reduced.matches, w=0,h=0, active=true, frame=0, last=0, time=0, kind='', color=0;
  let aimX=0,aimY=0,x=0,y=0;
  const {PI,cos,sin,exp}=Math;
  const colors=[
    ['#912e1c','#ed6737','#ffbe77','#fff2c9','#c3efdc','#4cb1bd','#155965'],
    ['#164856','#3e9aa5','#9fe4dd','#f3fff4','#b6d8fc','#577eaa','#203648'],
    ['#58382b','#bd7953','#fde3ab','#ffdab4','#938cbd','#5d709c','#2a476a']
  ];
  const isStill=()=>freeze||!active||document.hidden||kind!=='light';
  function resize(){
    const a=stage.getBoundingClientRect();
    if(!a.width||!a.height)return;
    w=a.width;h=a.height;
    const scale=Math.min(window.devicePixelRatio||1,1.65,1860/w,1450/h);
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    paint();run();
  }
  function bloom(px,py,sx,sy,c,opacity){
    ctx.save();ctx.translate(px,py);ctx.scale(sx,sy);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,c);g.addColorStop(.52,c+'5a');g.addColorStop(1,c+'00');
    ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function light(t){
    const p=colors[color], mobile=w<=760;
    const mid=h*.50, amp=Math.min(h*.298,w*.28), pulse=sin(t*.61);
    const path=ctx.createLinearGradient(0,0,w,0);
    p.forEach((c,i)=>path.addColorStop([0,.18,.34,.475,.57,.76,1][i],c));
    ctx.globalCompositeOperation='lighter';
    bloom(w*.24,mid-amp*.12,w*.44,amp*1.34,p[1],.114);
    bloom(w*.77,mid+amp*.12,w*.43,amp*1.37,p[5],.15);
    bloom(w*(.5+x*.03),mid,w*.28,amp*.54,p[3],.09+pulse*.025);
    // Drape each bundle around a shifting central fold. Near-strands cross twice.
    for(let layer=0;layer<3;layer++){
      const count=[105,65,38][layer];
      const lift=(layer===2?-.26:layer===1?.26:0);
      const phase=t*.24+layer*1.8;
      const freq=(mobile?1.34:1.46)+.085*sin(phase*.7);
      const points=mobile?69:105;
      for(let i=0;i<count;i++){
        const a=i/(count-1), k=a-.5;
        const bright=Math.pow(1-Math.abs(k*2),.7);
        const jitter=.022*sin(i*5764.44+layer*19);
        const spread=(k+jitter)*(layer===0?1:.72);
        ctx.strokeStyle=path;
        ctx.lineWidth=i%15===0?1.08:.55;
        ctx.globalAlpha=(.055+bright*.2)*(.71+.29*cos(i*5.21))*(layer===0?1:.58);
        ctx.beginPath();
        for(let j=0;j<=points;j++){
          const u=j/points,d=u-.5;
          const z=d*2*PI*freq+x*.31;
          const angle=z+spread*1.47+.38*sin(phase+u*3.1)+lift*2.6;
          const edge=.32+.68*Math.pow(Math.abs(d)*2,.75);
          const fold=.49*sin(angle)+.28*sin(angle*1.92+phase*.58+2.5*spread)+.12*cos(phase+z*.46);
          const curl=spread*(.76+.62*sin(z*1.35+phase*.56+2*spread)) + lift;
          const form=fold*(.94+.105*pulse)+curl;
          const v=mid+amp*(form*edge+y*.19*cos(d*PI));
          const px=w*(u+.018*sin(angle*1.4+k*4)*sin(u*PI));
          if(j===0)ctx.moveTo(px,v);else ctx.lineTo(px,v);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  function paint(){
    if(!w||!h)return;
    ctx.clearRect(0,0,w,h);
    if(kind==='light')light(time);
  }
  function tick(now){
    frame=0;if(isStill())return;
    const gap=now-last;
    if(gap>(kind==='light'?52:85)){
      time+=Math.min(gap,115)*.001; last=now;
      x+=(aimX-x)*.13;y+=(aimY-y)*.13;
      paint();
    }
    frame=requestAnimationFrame(tick);
  }
  function run(){if(!frame&&!isStill())frame=requestAnimationFrame(tick)}
  function buttons(){
    document.querySelectorAll('[data-action=motion]').forEach(btn=>{
      btn.setAttribute('aria-label',freeze?'Play motion':'Pause motion');
      btn.title=btn.getAttribute('aria-label');btn.innerHTML=window.icon(freeze?'play':'pause')+'<span>Motion</span>';
    });
  }
  const ro=new ResizeObserver(resize);ro.observe(stage);
  new IntersectionObserver(entries=>{active=entries[0].isIntersecting;run()}).observe(stage);
  document.addEventListener('visibilitychange',run);
  reduced.addEventListener('change',()=>{freeze=reduced.matches;buttons();run()});
  for(const el of [hero,player]){
    el.addEventListener('pointermove',e=>{if(kind!=='light'||freeze)return;const r=el.getBoundingClientRect();aimX=(e.clientX-r.left)/r.width*2-1;aimY=(e.clientY-r.top)/r.height*2-1},{passive:true});
    el.addEventListener('pointerleave',()=>{aimX=aimY=0});
  }
  buttons();
  return {
    toggle(){freeze=!freeze;buttons();run()},
    show(next,url='',tone=0){
      kind=next;color=tone;stage.dataset.visual=kind;
      photo.style.backgroundImage=url?'url("'+url+'")':'none';
      if(kind)resize();else ctx.clearRect(0,0,w,h);
    }
  };
};
