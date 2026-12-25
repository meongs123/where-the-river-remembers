import { DISTRICTS, MAJOR_LANDMARKS, POIS, ROADS, CONTENT_COUNTS, LANDMARKS, WORLD_BOUNDS } from './world-data.js';
import { riverZ } from './terrain.js';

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
    if(screen==='map'){ sTitle.textContent=`CONTINENT MAP — ${CONTENT_COUNTS.districts} DISTRICTS · ${CONTENT_COUNTS.landmarks} LANDMARKS · ${CONTENT_COUNTS.contracts} CONTRACTS`;
      sBody.innerHTML='<canvas id="bigmap" width="920" height="600"></canvas><div style="margin-top:8px;font-size:13px">Amber dashed line: active contract route · Gold dots: major landmarks · Cream dots: points of interest · Drag to orbit · Wheel zoom · C reset view · Press M or Esc to close</div>';
      drawBigMap(s); }
    else if(screen==='board'){ sTitle.textContent=`CONTRACT BOARD — ${counts.contractsDone||0}/${CONTENT_COUNTS.contracts} DONE`;
      const rows=(s.contractList||[]).map((c,i)=>`<div class="contract-row ${c.status}" data-id="${c.id}"><span>#${i+1} <b>${c.title}</b> — ${c.item}<br><small>${c.fromName} → ${c.toName}</small></span><span>${c.rewardCoins}c · +${c.rewardSeconds}s<br>${'★'.repeat(c.stars||1)} ${c.status==='done'?'✓':c.status==='active'?'●':''}</span></div>`).join('');
      sBody.innerHTML=`<div class="cols">${rows}</div><div style="margin-top:8px;font-size:13px">Click a contract to accept it · B or Esc to close</div>`;
      sBody.querySelectorAll('.contract-row').forEach(r=>r.addEventListener('click',()=>{ if(!r.classList.contains('done')){window.dispatchEvent(new CustomEvent('select-contract',{detail:r.dataset.id})); toggle(null);} }));
    }
    else if(screen==='ledger'){ sTitle.textContent='THE VALLEY LEDGER';
      const disc=typeof s.discovered==='number'?s.discovered:0;
      const card=(v,l)=>`<div class="stat-card"><b>${v}</b>${l}</div>`;
      const ach=(ok,t)=>`<div>${ok?'✓':'○'} ${t}</div>`;
      sBody.innerHTML=`<div class="stat-grid">${card(`${s.litCount||0}/5`,'Lantern shores lit')}${card(`${counts.contractsDone||0}/${CONTENT_COUNTS.contracts}`,'Contracts done')}${card(`${counts.shards||0}/${CONTENT_COUNTS.shards}`,'Memory shards')}${card(`${disc}/${CONTENT_COUNTS.landmarks}`,'Landmarks discovered')}${card(s.coins||0,'Coins')}${card(DISTRICTS.find(d=>d.id===s.district)?.name||s.district||'—','Current district')}</div>
      <h3 style="color:#ffd98a;margin:16px 0 6px">Vehicles</h3><div>River Skiff — 6 docks on the canal<br>Sky Gondola — Bellwood ⇄ Glass Heights<br>Ember Cart — Ember Market ⇄ Paper Harbor<br>Horse — stables at Lantern Fork, Ember Market, Paper Harbor, Sunspire Steppe (E mount, Shift gallop)</div>
      <h3 style="color:#ffd98a;margin:16px 0 6px">Achievements</h3>${ach((s.litCount||0)>=1,'First Light — light a shore')}${ach((counts.contractsDone||0)>=5,'Contract Runner — 5 contracts')}${ach((counts.shards||0)>=40,'Shard Hunter — 40 shards')}${ach(disc>=24,'Continent Walker — discover 24 landmarks')}${ach((s.litCount||0)>=5,'Five Shores — beat the tide')}`;
    }
  }
  function drawBigMap(s){ const cv=byId('bigmap'); if(!cv)return; const g=cv.getContext('2d');
    const width=cv.width, height=cv.height, margin=24;
    const worldWidth=WORLD_BOUNDS.maxX-WORLD_BOUNDS.minX, worldHeight=WORLD_BOUNDS.maxZ-WORLD_BOUNDS.minZ;
    const plotHeight=height-margin*2, plotWidth=Math.min(width-margin*2, plotHeight*worldWidth/worldHeight);
    const plotX=(width-plotWidth)/2, plotY=margin, scale=plotHeight/worldHeight;
    const X=x=>plotX+(x-WORLD_BOUNDS.minX)*scale, Y=z=>plotY+(z-WORLD_BOUNDS.minZ)*scale;
    const labelRects=[];
    const addRect=(x,y,w,h)=>labelRects.push({left:x-w/2,right:x+w/2,top:y-h/2,bottom:y+h/2});
    const overlaps=(rect,pad=0)=>labelRects.some(r=>rect.left<r.right+pad&&rect.right>r.left-pad&&rect.top<r.bottom+pad&&rect.bottom>r.top-pad);
    const textRect=(text,x,y,font)=>{g.font=font;const width=g.measureText(text).width;return {left:x-width/2,right:x+width/2,top:y-7,bottom:y+7,width,height:14};};
    const districtText=(text,centerY,x,font)=>{g.font=font;const m=g.measureText(text),ascent=m.actualBoundingBoxAscent||10,descent=m.actualBoundingBoxDescent||4,baseline=Math.max(10+ascent,Math.min(height-10-descent,centerY+(ascent-descent)/2)),width=m.width;return {x,baseline,rect:{left:x-width/2,right:x+width/2,top:baseline-ascent,bottom:baseline+descent,width,height:ascent+descent}};};
    g.fillStyle='#7fae66';g.fillRect(0,0,width,height);
    DISTRICTS.forEach(d=>{const css='#'+d.color.toString(16).padStart(6,'0');g.beginPath();g.arc(X(d.x),Y(d.z),d.radius*scale,0,Math.PI*2);g.fillStyle=css+'55';g.fill();g.strokeStyle=css;g.lineWidth=1.5;g.stroke();});
    g.fillStyle='#1b8a8f';g.beginPath();const riverSteps=48;
    for(let i=0;i<=riverSteps;i++){const x=WORLD_BOUNDS.minX+i*worldWidth/riverSteps;const px=X(x),py=Y(riverZ(x)-22);i?g.lineTo(px,py):g.moveTo(px,py);}
    for(let i=riverSteps;i>=0;i--){const x=WORLD_BOUNDS.minX+i*worldWidth/riverSteps;g.lineTo(X(x),Y(riverZ(x)+22));}g.closePath();g.fill();
    ROADS.forEach(r=>{g.beginPath();r.points.forEach((p,i)=>i?g.lineTo(X(p.x),Y(p.z)):g.moveTo(X(p.x),Y(p.z)));g.strokeStyle='#f3e2b3';g.lineWidth=3;g.setLineDash([7,5]);g.stroke();g.setLineDash([]);});
    // Major names take priority: reserve their space before fitting district and POI labels.
    MAJOR_LANDMARKS.forEach(p=>{
      const x=X(p.x),y=Y(p.z),labelY=y-13,font='bold 12.5px Georgia',rect=textRect(p.name,x,labelY,font);
      g.beginPath();g.arc(x,y,7,0,Math.PI*2);g.fillStyle='#ffb84d';g.fill();g.strokeStyle='#fff3d6';g.lineWidth=2;g.stroke();
      if(!overlaps(rect,2)){
        g.font=font;g.textAlign='center';g.textBaseline='middle';g.lineWidth=3.5;g.strokeStyle='rgba(24,30,20,.9)';g.strokeText(p.name,x,labelY);g.fillStyle='#fff0c9';g.fillText(p.name,x,labelY);addRect(x,labelY,rect.width,rect.height);
      }
    });
    const districtOffsets={
      'lantern-fork':[[-52,27],[-72,0],[0,52],[68,34],[0,-52]],
      'ember-market':[[51,18],[72,0],[0,54],[55,-38]],
      'paper-harbor':[[-56,-38],[-76,0],[-56,-20],[0,54]],
      bellwood:[[-45,-20],[-66,-4],[0,-54],[-58,38]],
      'windmill-terraces':[[51,-20],[72,-2],[0,-54],[58,38]],
      'glass-heights':[[0,-42],[0,-62],[54,-24],[-56,-24]],
      'crystal-quarry':[[0,22],[0,-22],[52,0],[-52,0]],
      'frostmere-peak':[[0,22],[0,-22],[52,0],[-52,0]],
      reedmarsh:[[0,-24],[0,-52],[60,-24],[-60,-24]],
      'sunspire-steppe':[[0,-22],[0,-52],[60,-24],[-60,-24]],
      'pearlwater-lagoon':[[0,-22],[0,-52],[60,-24],[-60,-24]],
    };
    DISTRICTS.forEach(d=>{
      const label=d.name.toUpperCase(), font='bold 14px Georgia', candidates=districtOffsets[d.id]||[[0,-d.radius*scale-10]];
      for(const [dx,dy] of candidates){
        const x=X(d.x)+dx,{baseline,rect}=districtText(label,Y(d.z)+dy,x,font);
        if(overlaps(rect,2)||rect.left<8||rect.right>width-8||rect.top<10||rect.bottom>height-10)continue;
        g.font=font;g.textAlign='center';g.textBaseline='alphabetic';g.lineWidth=4;g.strokeStyle='rgba(24,30,20,.9)';g.strokeText(label,x,baseline);g.fillStyle='#fff4cf';g.fillText(label,x,baseline);addRect(x,(rect.top+rect.bottom)/2,rect.width,rect.height);break;
      }
    });
    POIS.forEach(p=>{
      const x=X(p.x),y=Y(p.z);g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fillStyle='#fff6da';g.fill();g.strokeStyle='#6b543a';g.lineWidth=1;g.stroke();
      g.font='9px Georgia';const labelWidth=g.measureText(p.name).width,labelX=x+5+labelWidth/2,labelY=y+3;
      const rect={left:labelX-23,right:labelX+23,top:labelY-5.5,bottom:labelY+5.5,width:46,height:11};
      if(!overlaps(rect)){g.textAlign='left';g.textBaseline='middle';g.lineWidth=2.5;g.strokeStyle='rgba(24,30,20,.86)';g.strokeText(p.name,x+5,labelY);g.fillStyle='#fff4d5';g.fillText(p.name,x+5,labelY);addRect(labelX,labelY,rect.width,rect.height);}
    });
    if(s.player&&s.activeContract&&s.activeContract.to){g.beginPath();g.moveTo(X(s.player.x),Y(s.player.z));g.lineTo(X(s.activeContract.to.x),Y(s.activeContract.to.z));g.strokeStyle='#ff9d2e';g.lineWidth=3.5;g.setLineDash([10,7]);g.stroke();g.setLineDash([]);}
    if(s.player){const x=X(s.player.x),y=Y(s.player.z);g.save();g.translate(x,y);g.rotate(-(s.yaw||0));g.beginPath();g.moveTo(0,-13);g.lineTo(-9,9);g.lineTo(0,3);g.lineTo(9,9);g.closePath();g.fillStyle='#fff';g.fill();g.strokeStyle='#30291e';g.lineWidth=2.4;g.stroke();g.restore();
      g.fillStyle='#24301f';g.font='bold 12px Georgia';g.textAlign='center';g.fillText('YOU',x,y+26);}
    g.fillStyle='#24301f';g.font='bold 17px Georgia';g.textAlign='left';g.fillText('N ↑',24,34);
    g.font='bold 11px Georgia';g.textAlign='center';g.fillText(`${CONTENT_COUNTS.districts} DISTRICTS · ${CONTENT_COUNTS.landmarks} LANDMARKS · ${CONTENT_COUNTS.contracts} CONTRACTS · ${CONTENT_COUNTS.vehicles} VEHICLES · ${CONTENT_COUNTS.shards} SHARDS · Drag to orbit · Wheel zoom · C reset view`,width/2,height-8);
  }
  return { update, toggle, isOpen:()=>!!screen };
}
