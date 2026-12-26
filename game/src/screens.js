import { DISTRICTS, MAJOR_LANDMARKS, POIS, ROADS, CONTENT_COUNTS, LANDMARKS, WORLD_BOUNDS, LOW_CAUSEWAY_ROUTE, HIGH_TERRACE_ROUTE } from './world-data.js';
import { riverZ } from './terrain.js';

// polyline length in world meters; route ETAs are computed from this, never hardcoded
const routeLen = pts => { let acc = 0; for (let i = 1; i < pts.length; i++) acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); return acc; };

export function createScreens() {
  const byId=id=>document.getElementById(id);
  const strip=byId('content-strip'), cTitle=byId('contract-title'), cCopy=byId('contract-copy');
  const overlay=byId('screen-overlay'), sTitle=byId('screen-title'), sBody=byId('screen-body'), hookEl=byId('hook-line');
  let screen=null, lastState=null, lastRender=0, stripSet=false;
  function update(state){ lastState=state;
    if(strip&&!stripSet){strip.textContent=`${CONTENT_COUNTS.districts} DISTRICTS · ${CONTENT_COUNTS.landmarks} LANDMARKS · ${CONTENT_COUNTS.contracts} CONTRACTS · ${CONTENT_COUNTS.vehicles} VEHICLES · ${CONTENT_COUNTS.shards} SHARDS`;stripSet=true;}
    const c=state.activeContract, counts=state.contracts||{};
    if(hookEl){hookEl.textContent=state.hint||''; hookEl.style.display=state.hint?'block':'none';}
    if(cTitle&&c){cTitle.textContent=c.title||''; const dist=c.to?Math.round(Math.hypot(c.to.x-state.player.x,c.to.z-state.player.z)):0;
      cCopy.innerHTML=`Deliver <b>${c.item}</b> → ${c.to?c.to.name:''} · ${dist} m<br>Reward ${c.rewardCoins} coins · +${c.rewardSeconds}s · ${'★'.repeat(c.stars||1)}<br>${counts.contractsDone||0}/${CONTENT_COUNTS.contracts} contracts · ◆ ${counts.shards||0}/${CONTENT_COUNTS.shards} shards`;}
    if(screen && state.elapsed-lastRender>0.6){render();lastRender=state.elapsed;}
  }
  function toggle(name){ screen=(screen===name||!name)?null:name; render(); }
  function render(){ if(!overlay)return; if(!screen){overlay.classList.remove('open');return;} overlay.classList.add('open');
    const s=lastState||{}; const counts=s.contracts||{};
    if(screen==='map'){ sTitle.textContent=`CONTINENT ATLAS — ${CONTENT_COUNTS.districts} DISTRICTS · ${CONTENT_COUNTS.landmarks} LANDMARKS · ${CONTENT_COUNTS.contracts} CONTRACTS`;
      sBody.innerHTML='<canvas id="bigmap" width="920" height="500"></canvas>';
      drawBigMap(s); }
    else if(screen==='board'){ sTitle.textContent=`CONTRACT BOARD — ${counts.contractsDone||0}/${CONTENT_COUNTS.contracts} DONE · ACTIVE ROUTE`;
      const all=(s.contractList||[]).map((c,i)=>({...c,origNum:i+1}));
      const active=all.filter(c=>c.status==='active');
      const available=all.filter(c=>c.status!=='active'&&c.status!=='done');
      const done=all.filter(c=>c.status==='done');
      const displayed=[...active,...available,...done].slice(0,16);
      const rows=displayed.map(c=>`<div class="contract-row ${c.status}" data-id="${c.id}"><span>#${c.origNum} <b>${c.title}</b> — ${c.item}<br><small>${c.fromName} → ${c.toName}</small></span><span>${c.rewardCoins}c · +${c.rewardSeconds}s<br>${'★'.repeat(c.stars||1)} ${c.status==='done'?'✓':c.status==='active'?'●':''}</span></div>`).join('');
      sBody.innerHTML=`<div class="cols">${rows}</div><div style="margin-top:8px;font-size:13px">Showing ${displayed.length} of ${all.length||CONTENT_COUNTS.contracts} contracts · Amber row is your active route · Click a contract to accept · B or Esc to close</div>`;
      sBody.querySelectorAll('.contract-row').forEach(r=>r.addEventListener('click',()=>{ if(!r.classList.contains('done')){window.dispatchEvent(new CustomEvent('select-contract',{detail:r.dataset.id})); toggle(null);} }));
    }
    else if(screen==='ledger'){ sTitle.textContent='THE VALLEY LEDGER';
      const disc=typeof s.discovered==='number'?s.discovered:0;
      const card=(v,l)=>`<div class="stat-card"><b>${v}</b>${l}</div>`;
      const ach=(ok,t)=>`<div>${ok?'✓':'○'} ${t}</div>`;
      sBody.innerHTML=`<div class="stat-grid">${card(`${s.litCount||0}/5`,'Lantern shores lit')}${card(`${counts.contractsDone||0}/${CONTENT_COUNTS.contracts}`,'Contracts done')}${card(`${counts.shards||0}/${CONTENT_COUNTS.shards}`,'Memory shards')}${card(`${disc}/${CONTENT_COUNTS.landmarks}`,'Landmarks discovered')}${card(s.coins||0,'Coins')}${card(DISTRICTS.find(d=>d.id===s.district)?.name||s.district||'—','Current district')}</div>
      <h3 style="color:#7a4512;margin:16px 0 6px">Vehicles</h3><div>River Skiff — 6 docks on the canal<br>Sky Gondola — Bellwood ⇄ Glass Heights<br>Ember Cart — Ember Market ⇄ Paper Harbor<br>Horse — stables at Lantern Fork, Ember Market, Paper Harbor, Sunspire Steppe (E mount, Shift gallop)</div>
      <h3 style="color:#7a4512;margin:16px 0 6px">Achievements</h3>${ach((s.litCount||0)>=1,'First Light — light a shore')}${ach((counts.contractsDone||0)>=5,'Contract Runner — 5 contracts')}${ach((counts.shards||0)>=40,'Shard Hunter — 40 shards')}${ach(disc>=24,'Continent Walker — discover 24 landmarks')}${ach((s.litCount||0)>=5,'Five Shores — beat the tide')}`;
    }
  }
  function drawBigMap(s){ const cv=byId('bigmap'); if(!cv||!s||typeof s!=='object')return; const g=cv.getContext('2d');
    const width=cv.width, height=cv.height;
    const plotX=18, plotY=14, plotW=650, plotH=472; // map plot; side panel x684..902 y14..486 reserved
    if(!WORLD_BOUNDS)return;
    const worldW=WORLD_BOUNDS.maxX-WORLD_BOUNDS.minX, worldH=WORLD_BOUNDS.maxZ-WORLD_BOUNDS.minZ;
    const scale=Math.min((plotW-52)/worldW,(plotH-52)/worldH); // WORLD_BOUNDS fit with padding>=26
    const offX=(plotW-worldW*scale)/2, offY=(plotH-worldH*scale)/2;
    const X=x=>plotX+offX+(x-WORLD_BOUNDS.minX)*scale, Y=z=>plotY+offY+(z-WORLD_BOUNDS.minZ)*scale;
    // base parchment gradient
    const grad=g.createLinearGradient(plotX,plotY,plotX,plotY+plotH);
    grad.addColorStop(0,'#f6e9c6'); grad.addColorStop(.5,'#f0dcb2'); grad.addColorStop(1,'#e7d1a4');
    g.fillStyle=grad; g.fillRect(plotX,plotY,plotW,plotH);
    g.strokeStyle='#8a6f45'; g.lineWidth=2; g.strokeRect(plotX,plotY,plotW,plotH);
    // deterministic parchment speckles (sin/cos hashes, alpha .05-.1)
    for(let i=0;i<260;i++){
      const sx=plotX+8+(((Math.sin(i*127.1)*43758.5453)%1+1)%1)*(plotW-16);
      const sy=plotY+8+(((Math.cos(i*311.7)*24634.6244)%1+1)%1)*(plotH-16);
      g.globalAlpha=.05+((i*37)%26)/26*.05; g.fillStyle='#6b543a';
      if(i%5===0){g.strokeStyle='#6b543a'; g.lineWidth=1; g.beginPath(); g.moveTo(sx,sy); g.lineTo(sx+2+(i%4),sy+1); g.stroke();}
      else{g.beginPath(); g.arc(sx,sy,.7+(i%3)*.5,0,Math.PI*2); g.fill();}
    }
    g.globalAlpha=1;
    // district blob regions: 12 vertices, deterministic jitter .78-1.08*radius*scale, clamped plot inset 8
    const DISP={reedmarsh:'#71813c','windmill-terraces':'#9a8f62','glass-heights':'#63b8ad','lantern-fork':'#a8b457'};
    (DISTRICTS||[]).forEach((d,di)=>{
      const cx=X(d.x), cy=Y(d.z), R=d.radius*scale, css=DISP[d.id]||('#'+d.color.toString(16).padStart(6,'0'));
      g.beginPath();
      for(let v=0;v<12;v++){
        const a=v/12*Math.PI*2, jr=R*(.78+.30*(((Math.sin((di+1)*91.7+v*47.3)*43758.5453)%1+1)%1));
        const vx=Math.max(plotX+8,Math.min(plotX+plotW-8,cx+Math.cos(a)*jr));
        const vy=Math.max(plotY+8,Math.min(plotY+plotH-8,cy+Math.sin(a)*jr));
        v?g.lineTo(vx,vy):g.moveTo(vx,vy);
      }
      g.closePath();
      g.fillStyle=css+'a9'; g.fill();
      g.strokeStyle='rgba(255,246,214,.75)'; g.lineWidth=2; g.stroke();
    });
    // river: teal ribbon around riverZ ±22 + pale center line
    const rs=44;
    g.fillStyle='rgba(10,110,120,.5)'; g.beginPath();
    for(let i=0;i<=rs;i++){const wx=WORLD_BOUNDS.minX+i*worldW/rs;i?g.lineTo(X(wx),Y(riverZ(wx)-22)):g.moveTo(X(wx),Y(riverZ(wx)-22));}
    for(let i=rs;i>=0;i--){const wx=WORLD_BOUNDS.minX+i*worldW/rs;g.lineTo(X(wx),Y(riverZ(wx)+22));}
    g.closePath(); g.fill();
    g.strokeStyle='rgba(226,250,244,.8)'; g.lineWidth=1.5; g.beginPath();
    for(let i=0;i<=rs;i++){const wx=WORLD_BOUNDS.minX+i*worldW/rs;i?g.lineTo(X(wx),Y(riverZ(wx))):g.moveTo(X(wx),Y(riverZ(wx)));}
    g.stroke();
    // roads: cream dashed
    g.strokeStyle='#f3e2b3'; g.lineWidth=3; g.setLineDash([7,5]);
    (ROADS||[]).forEach(r=>{g.beginPath();(r.points||[]).forEach((p,i)=>i?g.lineTo(X(p.x),Y(p.z)):g.moveTo(X(p.x),Y(p.z)));g.stroke();});
    g.setLineDash([]);
    // route decision lines: LOW_CAUSEWAY (coral when flooded/rising, amber when dry) and
    // HIGH_TERRACE (green when the low road is wet, amber when dry) — thick, over districts
    const tideState=(s.tide&&typeof s.tide==='object')?s.tide:null;
    const lowWet=!tideState||(tideState.flooded===true||tideState.phase==='flooded'||tideState.phase==='rising');
    const routeLine=(pts,color)=>{g.lineCap='round'; g.lineJoin='round'; g.lineWidth=6; g.strokeStyle=color; g.beginPath();
      pts.forEach((p,i)=>i?g.lineTo(X(p.x),Y(p.z)):g.moveTo(X(p.x),Y(p.z))); g.stroke(); g.lineCap='butt';};
    routeLine(LOW_CAUSEWAY_ROUTE, lowWet?'#ff5148':'#e8a33d');
    routeLine(HIGH_TERRACE_ROUTE, lowWet?'#3fae49':'#e8a33d');
    // POI dots only, no text
    (POIS||[]).forEach(p=>{g.beginPath(); g.arc(X(p.x),Y(p.z),3,0,Math.PI*2); g.fillStyle='#fff6da'; g.fill(); g.strokeStyle='#6b543a'; g.lineWidth=1; g.stroke();});
    // major landmarks: gold dots
    (MAJOR_LANDMARKS||[]).forEach(p=>{g.beginPath(); g.arc(X(p.x),Y(p.z),5.5,0,Math.PI*2); g.fillStyle='#ffb84d'; g.fill(); g.strokeStyle='#fff3d6'; g.lineWidth=1.5; g.stroke();});
    // north arrow
    g.fillStyle='#30291e'; g.font='bold 17px Georgia'; g.textAlign='left'; g.textBaseline='alphabetic';
    g.fillText('N ↑',plotX+10,plotY+26);
    // side panel: parchment card + border + heading (contents next batch)
    const rr=(x,y,w,h,r)=>{g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath();};
    rr(684,14,218,472,10);
    g.fillStyle='#f2e2b8'; g.fill();
    g.strokeStyle='#8a6f45'; g.lineWidth=2; g.stroke();
    g.fillStyle='#7a4512'; g.font='bold 15px Georgia'; g.textAlign='center'; g.textBaseline='top';
    g.fillText('VALLEY LEDGER',684+109,14+8);
    g.strokeStyle='rgba(122,69,18,.35)'; g.lineWidth=1;
    g.beginPath(); g.moveTo(696,48); g.lineTo(890,48); g.stroke();
    g.textBaseline='middle';
    // district labels: all 11 guaranteed, explicit offsets, dark stroke 4px + cream fill; drawn last
    const districtLabels=[
      ['lantern-fork','LANTERN FORK',0,42,16],
      ['ember-market','EMBER MARKET',58,30,16],
      ['paper-harbor','PAPER HARBOR',-62,-30,16],
      ['bellwood','BELLWOOD',-58,-34,16],
      ['windmill-terraces','WINDMILL|TERRACES',64,-38,14.5],
      ['glass-heights','GLASS HEIGHTS',0,-48,16],
      ['crystal-quarry','CRYSTAL QUARRY',-10,54,16],
      ['frostmere-peak','FROSTMERE PEAK',18,58,16],
      ['reedmarsh','REEDMARSH',0,-46,16],
      ['sunspire-steppe','SUNSPIRE|STEPPE',-28,-50,14.5],
      ['pearlwater-lagoon','PEARLWATER|LAGOON',34,-50,14.5]
    ];
    const labelRects=[]; // approx district label rects, for later major-label collision
    const dmap=Object.fromEntries((DISTRICTS||[]).map(d=>[d.id,d]));
    districtLabels.forEach(([id,txt,dx,dy,fs])=>{
      const d=dmap[id]; if(!d)return;
      const lines=txt.split('|');
      const cx=Math.max(plotX+70,Math.min(plotX+plotW-70,X(d.x)+dx));
      const cy=Math.max(38,Math.min(462,Y(d.z)+dy));
      g.font=`bold ${fs}px Georgia`; g.textAlign='center'; g.textBaseline='middle';
      g.lineWidth=4; g.strokeStyle='rgba(24,30,20,.9)'; g.fillStyle='#fff4cf';
      const gap=fs*1.15;
      lines.forEach((ln,i)=>{const ly=cy+(i-(lines.length-1)/2)*gap; g.strokeText(ln,cx,ly); g.fillText(ln,cx,ly);});
      const tw=Math.max(...lines.map(l=>g.measureText(l).width));
      labelRects.push({left:cx-tw/2-5,right:cx+tw/2+5,top:cy-(lines.length*gap)/2-6,bottom:cy+(lines.length*gap)/2+6});
    });
    // major landmark labels (the 5 named beacons): 12px bold Georgia, cream fill + dark stroke, above dot; skip on district-label collision
    const MAJ_LABELS=['Crystal Spire','Frostmere Shrine','Reedmarsh Gate','Sunspire Monolith','Pearlwater Beacon'];
    (MAJOR_LANDMARKS||[]).forEach(p=>{
      if(!MAJ_LABELS.includes(p.name))return;
      const px=X(p.x), py=Y(p.z)-19;
      g.font='bold 12px Georgia'; g.textAlign='center'; g.textBaseline='middle';
      const tw=g.measureText(p.name).width;
      const box={left:px-tw/2-4,right:px+tw/2+4,top:py-9,bottom:py+9};
      if(labelRects.some(r=>box.left<r.right&&box.right>r.left&&box.top<r.bottom&&box.bottom>r.top))return;
      g.lineWidth=3.5; g.strokeStyle='rgba(24,30,20,.85)'; g.fillStyle='#fff4cf';
      g.strokeText(p.name,px,py); g.fillText(p.name,px,py);
    });
    // route labels near the fork: 'LOW FLOODED'/'TERRACE DRY' when the low road is wet,
    // neutral 'LOW ROAD'/'TERRACE' when dry; nudged vertically off district labels
    const routeLabels=[
      {txt:lowWet?'LOW FLOODED':'LOW ROAD',cx:X(LOW_CAUSEWAY_ROUTE[2].x),cy:Y(LOW_CAUSEWAY_ROUTE[2].z)+20,color:lowWet?'#ff5148':'#9a6a15',dir:1},
      {txt:lowWet?'TERRACE DRY':'TERRACE',cx:X(HIGH_TERRACE_ROUTE[2].x),cy:Y(HIGH_TERRACE_ROUTE[2].z)-20,color:lowWet?'#2e8f3e':'#7a6a45',dir:-1}
    ];
    g.font='bold 12px Georgia'; g.textAlign='center'; g.textBaseline='middle';
    const placedRouteBoxes=[];
    routeLabels.forEach(l=>{
      const half=g.measureText(l.txt).width/2+4;
      const clampX=v=>Math.max(plotX+14+half,Math.min(plotX+plotW-14-half,v));
      const clampY=v=>Math.max(plotY+18,Math.min(plotY+plotH-14,v));
      let cx=clampX(l.cx), cy=clampY(l.cy), n=0;
      const hit=(bx,by)=>labelRects.some(r=>bx-half<r.right&&bx+half>r.left&&by-9<r.bottom&&by+9>r.top)
        ||placedRouteBoxes.some(b=>bx-half<b.right&&bx+half>b.left&&by-9<b.bottom&&by+9>b.top);
      while(hit(cx,cy)&&n<6){cy+=l.dir*9; cy=clampY(cy); if(cy===clampY(l.cy)){cy=clampY(l.cy);break;} n++;}
      placedRouteBoxes.push({left:cx-half,right:cx+half,top:cy-9,bottom:cy+9});
      g.lineWidth=4; g.strokeStyle='rgba(24,30,20,.9)'; g.fillStyle=l.color;
      g.strokeText(l.txt,cx,cy); g.fillText(l.txt,cx,cy);
    });
    // active contract route: amber dashed 4px player->target + filled amber target dot (drawn after district labels so it reads)
    if(s.player&&s.activeContract&&s.activeContract.to){
      g.strokeStyle='#ffbc63'; g.lineWidth=4; g.setLineDash([9,7]); g.lineCap='round';
      g.beginPath(); g.moveTo(X(s.player.x),Y(s.player.z)); g.lineTo(X(s.activeContract.to.x),Y(s.activeContract.to.z)); g.stroke();
      g.setLineDash([]); g.lineCap='butt';
      g.beginPath(); g.arc(X(s.activeContract.to.x),Y(s.activeContract.to.z),5,0,Math.PI*2);
      g.fillStyle='#ffb84d'; g.fill(); g.strokeStyle='#fff3d6'; g.lineWidth=2; g.stroke();
    }
    // NEXT (gold ring r10) / THEN (hollow cream ring r9) lantern markers, cap labels above
    g.font='bold 12px Georgia'; g.textAlign='center'; g.textBaseline='middle';
    if(s.nextIndex>=0&&LANDMARKS[s.nextIndex]){
      const p=LANDMARKS[s.nextIndex], mx=X(p.x), my=Y(p.z);
      g.beginPath(); g.arc(mx,my,10,0,Math.PI*2); g.strokeStyle='#d99a1b'; g.lineWidth=3; g.stroke();
      g.lineWidth=3.5; g.strokeStyle='rgba(24,30,20,.85)'; g.strokeText('NEXT',mx,my-18); g.fillStyle='#d99a1b'; g.fillText('NEXT',mx,my-18);
    }
    if(s.thenIndex>=0&&LANDMARKS[s.thenIndex]){
      const p=LANDMARKS[s.thenIndex], mx=X(p.x), my=Y(p.z);
      g.beginPath(); g.arc(mx,my,9,0,Math.PI*2); g.strokeStyle='#fff6da'; g.lineWidth=3; g.stroke();
      g.lineWidth=3.5; g.strokeStyle='rgba(24,30,20,.85)'; g.strokeText('THEN',mx,my-17); g.fillStyle='#8a6f45'; g.fillText('THEN',mx,my-17);
    }
    // player: white arrow polygon rotated by -yaw, dark stroke, 'YOU' below
    if(s.player){
      const px=X(s.player.x), py=Y(s.player.z);
      g.save(); g.translate(px,py); g.rotate(-(s.yaw||0));
      g.beginPath(); g.moveTo(0,-10); g.lineTo(-7,6.5); g.lineTo(0,0); g.lineTo(7,6.5); g.closePath();
      g.fillStyle='#ffffff'; g.fill(); g.strokeStyle='#2d2418'; g.lineWidth=1.5; g.stroke();
      g.restore();
      g.font='bold 12px Georgia'; g.lineWidth=3.5; g.strokeStyle='rgba(24,30,20,.85)';
      g.strokeText('YOU',px,py+16); g.fillStyle='#fff4cf'; g.fillText('YOU',px,py+16);
    }
    // ---- side panel contents (panel + VALLEY LEDGER heading already drawn; fits 684..902 x 14..486) ----
    g.textAlign='left'; g.textBaseline='middle';
    const PL=702, PR=890, PC=684+109;
    const pCounts=s.contracts||{};
    const disc=Array.isArray(s.discovered)?s.discovered.length:(s.discovered||0);
    const rows=[['Lantern shores lit',`${s.litCount||0}/5`],['Contracts done',`${pCounts.contractsDone||0}/${CONTENT_COUNTS.contracts}`],['Memory shards',`${pCounts.shards||0}/${CONTENT_COUNTS.shards}`],['Landmarks found',`${disc}/${CONTENT_COUNTS.landmarks}`],['Coins',`${s.coins||0}`]];
    rows.forEach((r,i)=>{
      const ry=78+i*24;
      g.font='13px Georgia'; g.fillStyle='#2d2418'; g.fillText(r[0],PL,ry);
      g.font='bold 17px Georgia'; g.textAlign='right'; g.fillStyle='#7a4512'; g.fillText(r[1],PR,ry);
      g.textAlign='left';
      if(i<rows.length-1){g.strokeStyle='rgba(138,111,69,.3)'; g.lineWidth=1; g.beginPath(); g.moveTo(PL,ry+12); g.lineTo(PR,ry+12); g.stroke();}
    });
    g.strokeStyle='rgba(138,111,69,.45)'; g.lineWidth=1;
    g.beginPath(); g.moveTo(PL,192); g.lineTo(PR,192); g.stroke();
    g.font='bold 15px Georgia'; g.fillStyle='#7a4512'; g.textAlign='left';
    g.fillText(`${CONTENT_COUNTS.vehicles} VEHICLES`,PL,214);
    g.font='12.5px Georgia'; g.fillStyle='#2d2418';
    ['River Skiff — 6 canal docks','Sky Gondola — Bellwood to','Glass Heights','Ember Cart — Market to Harbor','Horse — 4 stables, Shift gallop'].forEach((v,i)=>g.fillText(v,i===2?PL+14:PL,234+i*18));
    // compact route-decision block: low length + flooded ETA vs terrace length + dry ETA,
    // computed from route data at gallop 86 m/s, flood-current multiplier 0.35;
    // rows sit at y321/334, clear of every neighbor: 'Horse' vehicles row (306, ends 312.3) above,
    // divider at 344 below, NEXT nameLine (362, starts ~355.5) clear
    const G=86, FC=0.35;
    const lowLen=routeLen(LOW_CAUSEWAY_ROUTE), highLen=routeLen(HIGH_TERRACE_ROUTE);
    const lowFloodEta=Math.round(lowLen/(G*FC)), highDryEta=Math.round(highLen/G);
    g.font='bold 11px Georgia'; g.textAlign='left'; g.textBaseline='middle';
    g.fillStyle=lowWet?'#c53a2e':'#8a6f45';
    g.fillText(`LOW ${Math.round(lowLen)}m · ≈${lowFloodEta}s FLOOD`,PL,321);
    g.fillStyle=lowWet?'#2e7d36':'#8a6f45';
    g.fillText(`TERRACE ${Math.round(highLen)}m · ≈${highDryEta}s DRY`,PL,334);
    g.strokeStyle='rgba(138,111,69,.45)'; g.lineWidth=1;
    g.beginPath(); g.moveTo(PL,344); g.lineTo(PR,344); g.stroke();
    const nameLine=(y,cap,txt,capColor)=>{
      let fs=13, cf=Math.round(fs*.85);
      g.font=`bold ${cf}px Georgia`; let cw=g.measureText(cap).width;
      g.font=`bold ${fs}px Georgia`;
      while(g.measureText(txt).width+cw+3>184&&fs>11){fs--; cf=Math.round(fs*.85); g.font=`bold ${cf}px Georgia`; cw=g.measureText(cap).width; g.font=`bold ${fs}px Georgia`;}
      g.fillStyle=capColor; g.font=`bold ${cf}px Georgia`; g.fillText(cap,PL,y);
      g.fillStyle='#2d2418'; g.font=`bold ${fs}px Georgia`; g.fillText(txt,PL+cw+3,y);
    };
    nameLine(362,'NEXT',LANDMARKS[s.nextIndex]?.name||'All shores lit','#b8722c');
    nameLine(384,'THEN',LANDMARKS[s.thenIndex]?.name||'Beat the tide home','#8a6f45');
    g.strokeStyle='rgba(138,111,69,.45)'; g.lineWidth=1;
    g.beginPath(); g.moveTo(PL,398); g.lineTo(PR,398); g.stroke();
    g.font='12px Georgia'; g.fillStyle='#2d2418'; g.textAlign='left';
    g.strokeStyle='#ffbc63'; g.lineWidth=3; g.setLineDash([6,4]);
    g.beginPath(); g.moveTo(PL,416); g.lineTo(PL+26,416); g.stroke(); g.setLineDash([]);
    g.fillText('route',PL+32,416);
    g.beginPath(); g.arc(806,416,5,0,Math.PI*2); g.strokeStyle='#d99a1b'; g.lineWidth=2.5; g.stroke();
    g.fillText('NEXT',816,416);
    g.beginPath(); g.arc(PL+5,436,5,0,Math.PI*2); g.strokeStyle='#fff6da'; g.lineWidth=2.5; g.stroke();
    g.strokeStyle='rgba(45,36,24,.5)'; g.lineWidth=.75; g.stroke();
    g.fillText('THEN',PL+32,436);
    g.beginPath(); g.moveTo(806,430.5); g.lineTo(802,438.5); g.lineTo(810,438.5); g.closePath();
    g.fillStyle='#ffffff'; g.fill(); g.strokeStyle='#2d2418'; g.lineWidth=1; g.stroke();
    g.fillText('you',816,436);
    g.strokeStyle='rgba(138,111,69,.45)'; g.lineWidth=1;
    g.beginPath(); g.moveTo(PL,450); g.lineTo(PR,450); g.stroke();
    g.textAlign='center'; g.fillStyle='#7a4512';
    const footerLine=(txt,y)=>{let fs=11.5; g.font=`bold ${fs}px Georgia`; while(g.measureText(txt).width>196&&fs>9){fs-=.5; g.font=`bold ${fs}px Georgia`;} g.fillText(txt,PC,y);};
    footerLine(`${CONTENT_COUNTS.districts} districts · ${CONTENT_COUNTS.landmarks} landmarks`,459);
    footerLine(`${CONTENT_COUNTS.contracts} contracts · ${CONTENT_COUNTS.vehicles} vehicles`,475);
  }
  return { update, toggle, isOpen:()=>!!screen };
}
