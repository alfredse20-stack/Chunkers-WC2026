const DEFAULT_TEAMS = ['Mexico','South Africa','Czechia','Korea Republic','Canada','Switzerland','Bosnia and Herzegovina','Qatar','Scotland','Brazil','Morocco','Haiti','USA','Türkiye','Paraguay','Australia','Curaçao','Côte d’Ivoire','Ecuador','Germany','Japan','Sweden','Tunisia','Netherlands','Belgium','IR Iran','New Zealand','Egypt','Cabo Verde','Saudi Arabia','Uruguay','Spain','Norway','Senegal','France','Iraq','Argentina','Austria','Jordan','Algeria','Portugal','Uzbekistan','Colombia','Congo DR','England','Ghana','Panama','Croatia'];
const DEFAULT_PLAYERS = Array.from({length:11},(_,i)=>`Player ${i+1}`);
let state = JSON.parse(localStorage.getItem('wcSweepstake')||'null') || { players: DEFAULT_PLAYERS.map(name=>({name,active:true})), teams: DEFAULT_TEAMS.map(name=>({name,include:true})), allocations: [], matches: [], entryFee: 5, api: { key:'', leagueId:'', season:'2026' }, selectedPlayer: '' };
if (!('selectedPlayer' in state)) state.selectedPlayer = '';
const $ = id => document.getElementById(id);
const money = n => `£${Number(n||0).toFixed(2).replace('.00','')}`;
function save(){ localStorage.setItem('wcSweepstake', JSON.stringify(state)); render(); }
function activePlayers(){ return state.players.filter(p=>p.active && p.name.trim()); }
function includedTeams(){ return state.teams.filter(t=>t.include && t.name.trim()); }
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a; }
function normalise(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,''); }
function escapeHtml(s){ return String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function renderLists(){
  $('playersList').innerHTML = state.players.map((p,i)=>`<div class="row"><input type="checkbox" ${p.active?'checked':''} onchange="state.players[${i}].active=this.checked;save()"><input type="text" value="${escapeHtml(p.name)}" onchange="state.players[${i}].name=this.value;save()"><button onclick="state.players.splice(${i},1);save()">Remove</button></div>`).join('');
  $('teamsList').innerHTML = state.teams.map((t,i)=>`<div class="row"><input type="checkbox" ${t.include?'checked':''} onchange="state.teams[${i}].include=this.checked;save()"><input type="text" value="${escapeHtml(t.name)}" onchange="state.teams[${i}].name=this.value;save()"><button onclick="state.teams.splice(${i},1);save()">Remove</button></div>`).join('');
}
function runDraw(){
  const players = activePlayers().map(p=>p.name.trim()); const teams = shuffle(includedTeams().map(t=>t.name.trim()));
  if(!players.length || teams.length < players.length){ alert('You need at least one active player and at least as many included teams as players.'); return; }
  const each = Math.floor(teams.length / players.length); const used = teams.slice(0, each*players.length);
  state.allocations = []; let idx=0; players.forEach(player=>{ for(let i=0;i<each;i++) state.allocations.push({player,team:used[idx++]}); });
  state.selectedPlayer = players[0] || ''; save();
}
function teamStats(){
  const stats = {}; includedTeams().forEach(t=>stats[t.name]={wins:0,draws:0,losses:0,points:0,played:0,bonus:0});
  for(const m of state.matches){
    if(!['FT','AET','PEN','Match Finished'].includes(m.status)) continue;
    const home=m.home, away=m.away, hg=Number(m.homeGoals), ag=Number(m.awayGoals);
    if(!home || !away || Number.isNaN(hg) || Number.isNaN(ag)) continue;
    stats[home] ||= {wins:0,draws:0,losses:0,points:0,played:0,bonus:0}; stats[away] ||= {wins:0,draws:0,losses:0,points:0,played:0,bonus:0};
    stats[home].played++; stats[away].played++;
    if(hg>ag){ stats[home].wins++; stats[away].losses++; stats[home].points += 3; }
    else if(ag>hg){ stats[away].wins++; stats[home].losses++; stats[away].points += 3; }
    else { stats[home].draws++; stats[away].draws++; stats[home].points += 1; stats[away].points += 1; }
    const round = String(m.round||'').toLowerCase();
    if(round.includes('final') && !round.includes('semi') && !round.includes('third')){ if(hg>ag){ stats[home].bonus += 2; stats[home].points += 2; } else if(ag>hg){ stats[away].bonus += 2; stats[away].points += 2; } }
  }
  return stats;
}
function pointsByTeam(){ const s=teamStats(); return Object.fromEntries(Object.entries(s).map(([team,v])=>[team,v.points])); }
function leaderboard(){
  const teamPts=pointsByTeam(); const people={}; activePlayers().forEach(p=>people[p.name]=0);
  state.allocations.forEach(a=>{ people[a.player]=(people[a.player]||0)+(teamPts[a.team]||0); });
  return Object.entries(people).map(([player,points])=>({player,points})).sort((a,b)=>b.points-a.points || a.player.localeCompare(b.player));
}
function renderDraw(){
  const players=activePlayers().length, teams=includedTeams().length, each=players?Math.floor(teams/players):0, reserves=players?teams%players:teams;
  $('drawSummary').textContent = `${players} active players, ${teams} included teams: ${each} team(s) each, ${reserves} reserve team(s) not drawn.`;
  const grouped={}; state.allocations.forEach(a=>{ (grouped[a.player] ||= []).push(a.team); });
  $('allocations').innerHTML = Object.keys(grouped).map(p=>`<div class="bucket"><h3>${escapeHtml(p)}</h3><ul>${grouped[p].map(t=>`<li>${escapeHtml(t)}</li>`).join('')}</ul></div>`).join('') || '<p class="hint">No draw yet.</p>';
}
function renderLeaderboard(){
  const rows=leaderboard(); const pool = activePlayers().length * Number(state.entryFee||0); const prizes=[pool*.6,pool*.3,pool*.1];
  $('poolTotal').textContent=money(pool); $('p1').textContent=money(prizes[0]); $('p2').textContent=money(prizes[1]); $('p3').textContent=money(prizes[2]);
  $('leaderboardBody').innerHTML = rows.map((r,i)=>`<tr class="rank-${i+1}"><td>${i+1}</td><td>${escapeHtml(r.player)}</td><td>${r.points}</td><td>${i<3?money(prizes[i]):''}</td></tr>`).join('');
}
function renderPlayerDropdown(){
  const players = activePlayers().map(p=>p.name); if(state.selectedPlayer && !players.includes(state.selectedPlayer)) state.selectedPlayer = players[0] || '';
  $('playerFilter').innerHTML = `<option value="">Select player</option>` + players.map(p=>`<option value="${escapeHtml(p)}" ${p===state.selectedPlayer?'selected':''}>${escapeHtml(p)}</option>`).join('');
}
function renderPlayerTeams(){
  const selected = state.selectedPlayer; const box = $('playerTeamsView');
  if(!selected){ box.innerHTML = '<p class="hint">Select a player after running the draw.</p>'; return; }
  const stats = teamStats(); const teams = state.allocations.filter(a=>a.player === selected);
  if(!teams.length){ box.innerHTML = `<p class="hint">${escapeHtml(selected)} has no teams allocated yet. Run the draw first.</p>`; return; }
  const total = teams.reduce((sum,a)=>sum+(stats[a.team]?.points||0),0);
  box.innerHTML = `<h3>${escapeHtml(selected)}'s teams — ${total} point${total===1?'':'s'} total</h3><table><thead><tr><th>Team</th><th>Played</th><th>Wins</th><th>Draws</th><th>Losses</th><th>Final bonus</th><th>Points</th></tr></thead><tbody>${teams.map(a=>{ const s=stats[a.team] || {played:0,wins:0,draws:0,losses:0,bonus:0,points:0}; return `<tr><td>${escapeHtml(a.team)}</td><td>${s.played}</td><td>${s.wins}</td><td>${s.draws}</td><td>${s.losses}</td><td>${s.bonus}</td><td><strong>${s.points}</strong></td></tr>`; }).join('')}</tbody></table>`;
}
function renderMatches(){
  $('matchesBody').innerHTML = state.matches.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).map(m=>`<tr><td>${escapeHtml((m.date||'').slice(0,10))}</td><td>${escapeHtml(m.round||'')}</td><td>${escapeHtml(m.home)} v ${escapeHtml(m.away)}</td><td>${m.homeGoals ?? ''} - ${m.awayGoals ?? ''}</td><td>${escapeHtml(m.status||'')}</td></tr>`).join('');
  $('apiKey').value=state.api.key||''; $('leagueId').value=state.api.leagueId||''; $('season').value=state.api.season||'2026'; $('entryFee').value=state.entryFee;
}
function render(){ renderLists(); renderDraw(); renderLeaderboard(); renderPlayerDropdown(); renderPlayerTeams(); renderMatches(); }
async function fetchApiFootball(){
  if(!state.api.key || !state.api.leagueId){ $('apiStatus').textContent='Add your API key and league ID first.'; return; }
  $('apiStatus').textContent='Fetching results...';
  const url=`https://v3.football.api-sports.io/fixtures?league=${encodeURIComponent(state.api.leagueId)}&season=${encodeURIComponent(state.api.season||'2026')}`;
  const res=await fetch(url,{headers:{'x-apisports-key':state.api.key}}); if(!res.ok) throw new Error(`API returned ${res.status}`);
  const data=await res.json(); state.matches = (data.response||[]).map(x=>({ id:x.fixture?.id, date:x.fixture?.date, round:x.league?.round || '', home: mapTeam(x.teams?.home?.name), away: mapTeam(x.teams?.away?.name), homeGoals:x.goals?.home, awayGoals:x.goals?.away, status:x.fixture?.status?.short || x.fixture?.status?.long || '' })).filter(m=>m.home && m.away);
  $('apiStatus').textContent=`Loaded ${state.matches.length} matches.`; save();
}
function mapTeam(name){ const n=normalise(name); const found=state.teams.find(t=>normalise(t.name)===n); return found ? found.name : name; }
function loadSample(){ state.matches=[{date:'2026-06-11',round:'Group A',home:'Mexico',away:'South Africa',homeGoals:2,awayGoals:1,status:'FT'},{date:'2026-06-12',round:'Group B',home:'Canada',away:'Bosnia and Herzegovina',homeGoals:1,awayGoals:1,status:'FT'},{date:'2026-07-19',round:'Final',home:'Brazil',away:'France',homeGoals:3,awayGoals:2,status:'FT'}]; save(); $('apiStatus').textContent='Sample results loaded.'; }
$('addPlayerBtn').onclick=()=>{state.players.push({name:`Player ${state.players.length+1}`,active:true});save();};
$('addTeamBtn').onclick=()=>{state.teams.push({name:'New team',include:true});save();};
$('runDrawBtn').onclick=runDraw; $('clearDrawBtn').onclick=()=>{state.allocations=[];save();};
$('entryFee').onchange=e=>{state.entryFee=Number(e.target.value||0);save();};
$('playerFilter').onchange=e=>{state.selectedPlayer=e.target.value;save();};
$('saveApiBtn').onclick=()=>{state.api={key:$('apiKey').value.trim(),leagueId:$('leagueId').value.trim(),season:$('season').value.trim()||'2026'};save();$('apiStatus').textContent='API settings saved.'};
$('fetchBtn').onclick=()=>fetchApiFootball().catch(e=>{$('apiStatus').textContent=`Fetch failed: ${e.message}`});
$('sampleBtn').onclick=loadSample;
setInterval(()=>{ if(state.api.key && state.api.leagueId) fetchApiFootball().catch(()=>{}); }, 15*60*1000);
render();
