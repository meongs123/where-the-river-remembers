import { DISTRICTS, MAJOR_LANDMARKS, POIS, ROADS, CONTENT_COUNTS, LANDMARKS } from './world-data.js';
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
      cCopy.innerHTML=`Deliver <b>${c.item}</b> → ${c.to?c.to.name:''} · ${dist} m<br>Reward ${c.rewardCoins} coins · +${c.rewardSeconds}s · ${'★'.repeat(c.stars||1)}<br>${counts.contractsDone||0}/36 contracts · ◆ ${counts.shards||0}/90 shards`;}
    if(screen && state.elapsed-lastRender>0.6){render();lastRender=state.elapsed;}
  }
  function toggle(name){ screen=(screen===name||!name)?null:name; render(); }
  function render(){ if(!overlay)return; if(!screen){overlay.classList.remove('open');return;} overlay.classList.add('open');
    const s=lastState||{}; const counts=s.contracts||{};
    if(screen==='map'){ sTitle.textContent='CONTINENT MAP — 9 DISTRICTS · 36 LANDMARKS';
      sBody.innerHTML='<canvas id="bigmap" width="920" height="600"></canvas><div style="margin-top:8px;font-size:13px">Amber dashed line: active contract route · Gold dots: major landmarks · Cream dots: points of interest · Press M or Esc to close</div>';
      drawBigMap(s); }
    else if(screen==='board'){ sTitle.textContent=`CONTRACT BOARD — ${counts.contractsDone||0}/36 DONE`;
      const rows=(s.contractList||[]).map((c,i)=>`<div class="contract-row ${c.status}" data-id="${c.id}"><span>#${i+1} <b>${c.title}</b> — ${c.item}<br><small>${c.fromName} → ${c.toName}</small></span><span>${c.rewardCoins}c · +${c.rewardSeconds}s<br>${'★'.repeat(c.stars||1)} ${c.status==='done'?'✓':c.status==='active'?'●':''}</span></div>`).join('');
      sBody.innerHTML=`<div class="cols">${rows}</div><div style="margin-top:8px;font-size:13px">Click a contract to accept it · B or Esc to close</div>`;
      sBody.querySelectorAll('.contract-row').forEach(r=>r.addEventListener('click',()=>{ if(!r.classList.contains('done')){window.dispatchEvent(new CustomEvent('select-contract',{detail:r.dataset.id})); toggle(null);} }));
    }
    else if(screen==='ledger'){ sTitle.textContent='THE VALLEY LEDGER';
      const disc=typeof s.discovered==='number'?s.discovered:0;
      const card=(v,l)=>`<div class="stat-card"><b>${v}</b>${l}</div>`;
      const ach=(ok,t)=>`<div>${ok?'✓':'○'} ${t}</div>`;
      sBody.innerHTML=`<div class="stat-grid">${card(`${s.litCount||0}/5`,'Lantern shores lit')}${card(`${counts.contractsDone||0}/36`,'Contracts done')}${card(`${counts.shards||0}/90`,'Memory shards')}${card(`${disc}/36`,'Landmarks discovered')}${card(s.coins||0,'Coins')}${card(DISTRICTS.find(d=>d.id===s.district)?.name||s.district||'—','Current district')}</div>
      <h3 style="color:#ffd98a;margin:16px 0 6px">Vehicles</h3><div>River Skiff — 6 docks on the canal<br>Sky Gondola — Bellwood ⇄ Glass Heights<br>Ember Cart — Ember Market ⇄ Paper Harbor</div>
      <h3 style="color:#ffd98a;margin:16px 0 6px">Achievements</h3>${ach((s.litCount||0)>=1,'First Light — light a shore')}${ach((counts.contractsDone||0)>=5,'Contract Runner — 5 contracts')}${ach((counts.shards||0)>=30,'Shard Hunter — 30 shards')}${ach(disc>=20,'Continent Walker — discover 20 landmarks')}${ach((s.litCount||0)>=5,'Five Shores — beat the tide')}`;
    }
  }
  function drawBigMap(s){ const cv=byId('bigmap'); if(!cv)return; const g=cv.getContext('2d');
    const X=x=>20+(x+760)/1520*880, Y=z=>16+(z+560)/1120*552, SX=880/1520;
    g.fillStyle='#7fae66'; g.fillRect(0,0,920,600);
    DISTRICTS.forEach(d=>{const css='#'+d.color.toString(16).padStart(6,'0');g.beginPath();g.arc(X(d.x),Y(d.z),d.radius*SX,0,7);g.fillStyle=css+'55';g.fill();g.strokeStyle=css;g.lineWidth=1.5;g.stroke();
      g.fillStyle='#24301f';g.font='bold 15px Georgia';g.textAlign='center';g.fillText(d.name.toUpperCase(),X(d.x),Y(d.z)-d.radius*SX+18);});
    g.fillStyle='#1b8a8f';g.beginPath();for(let i=0;i<=48;i++){const x=-760+i*1520/48;const px=X(x),py=Y(riverZ(x)-22);i?g.lineTo(px,py):g.moveTo(px,py);}for(let i=48;i>=0;i--){const x=-760+i*1520/48;g.lineTo(X(x),Y(riverZ(x)+22));}g.closePath();g.fill();
    ROADS.forEach(r=>{g.beginPath();r.points.forEach((p,i)=>i?g.lineTo(X(p.x),Y(p.z)):g.moveTo(X(p.x),Y(p.z)));g.strokeStyle='#f3e2b3';g.lineWidth=3;g.setLineDash([7,5]);g.stroke();g.setLineDash([]);});
    POIS.forEach(p=>{g.beginPath();g.arc(X(p.x),Y(p.z),3,0,7);g.fillStyle='#fff6da';g.fill();g.strokeStyle='#6b543a';g.lineWidth=1;g.stroke();
      g.fillStyle='rgba(30,40,28,.85)';g.font='9.5px Georgia';g.textAlign='left';g.fillText(p.name,X(p.x)+5,Y(p.z)+3);});
    MAJOR_LANDMARKS.forEach(p=>{g.beginPath();g.arc(X(p.x),Y(p.z),7,0,7);g.fillStyle='#ffb84d';g.fill();g.strokeStyle='#fff3d6';g.lineWidth=2;g.stroke();
      g.fillStyle='#3a2a12';g.font='bold 13px Georgia';g.textAlign='center';g.fillText(p.name,X(p.x),Y(p.z)-12);});
    if(s.player&&s.activeContract&&s.activeContract.to){g.beginPath();g.moveTo(X(s.player.x),Y(s.player.z));g.lineTo(X(s.activeContract.to.x),Y(s.activeContract.to.z));g.strokeStyle='#ff9d2e';g.lineWidth=3.5;g.setLineDash([10,7]);g.stroke();g.setLineDash([]);}
    if(s.player){const x=X(s.player.x),y=Y(s.player.z);g.save();g.translate(x,y);g.rotate(-(s.yaw||0));g.beginPath();g.moveTo(0,-13);g.lineTo(-9,9);g.lineTo(0,3);g.lineTo(9,9);g.closePath();g.fillStyle='#fff';g.fill();g.strokeStyle='#30291e';g.lineWidth=2.4;g.stroke();g.restore();
      g.fillStyle='#24301f';g.font='bold 12px Georgia';g.textAlign='center';g.fillText('YOU',x,y+26);}
    g.fillStyle='#24301f';g.font='bold 17px Georgia';g.textAlign='left';g.fillText('N ↑',24,34);
    g.font='bold 14px Georgia';g.textAlign='center';g.fillText('9 DISTRICTS · 36 LANDMARKS · 36 CONTRACTS · 3 VEHICLES · 90 SHARDS',460,592);
  }
  return { update, toggle, isOpen:()=>!!screen };
}
