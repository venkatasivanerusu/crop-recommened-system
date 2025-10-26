// Database of crops with ideal soil ranges
const CROP_DB = [
  {name:'Wheat', ph:[6,7.5], n:[40,140], p:[20,80], k:[50,200], info:'Cool-season cereal; prefers well-drained loamy soils.'},
  {name:'Rice', ph:[5.2,7], n:[30,150], p:[15,90], k:[40,200], info:'Paddy rice thrives in wet, slightly acidic soils.'},
  {name:'Maize', ph:[5.8,7.5], n:[30,130], p:[15,70], k:[40,180], info:'Warm-season cereal; responds well to N fertilization.'},
  {name:'Sugarcane', ph:[6,7.5], n:[60,160], p:[30,80], k:[60,220], info:'High nutrient demand; ensure sufficient K for sucrose.'},
  {name:'Chickpea', ph:[6,9], n:[8,60], p:[10,40], k:[20,120], info:'Legume; fixes nitrogen and tolerates slightly alkaline soils.'},
  {name:'Groundnut', ph:[5.5,7.5], n:[20,80], p:[15,60], k:[30,160], info:'Good for light soils; responds well to P and K.'}
];

// Utilities
function clamp(value, min, max){ return Math.max(min, Math.min(max, value)); }
function withinRange(val, range){ return val >= range[0] && val <= range[1]; }

function nutrientScore(value, range){
  if(isNaN(value)) return 0;
  const [min,max] = range;
  if(value < min) return 50 * (value / Math.max(min,1));
  if(value > max) return Math.max(0, 80 - ((value-max)/Math.max(max,1))*40);
  const mid = (min+max)/2;
  const dist = Math.abs(value-mid);
  const maxDist = (max-min)/2 || Math.max(1, mid*0.2);
  return clamp(100 - (dist/maxDist)*20, 60, 100);
}

function computeFertility(n,p,k,ph,moist,ec){
  const sN = nutrientScore(n,[20,120]);
  const sP = nutrientScore(p,[10,80]);
  const sK = nutrientScore(k,[20,150]);
  const phScore = Math.max(0,100 - Math.abs(ph-6.5)*18);

  let moistScore = 70;
  if(!isNaN(moist)){
    if(moist < 5) moistScore = 30;
    else if(moist < 15) moistScore = 60;
    else if(moist <= 40) moistScore = 90;
    else moistScore = 70;
  }

  let ecPenalty = 0;
  if(!isNaN(ec) && ec > 4) ecPenalty = Math.min(30,(ec-4)*6);

  const base = (sN*0.28+sP*0.22+sK*0.22+phScore*0.18+moistScore*0.10)/(0.28+0.22+0.22+0.18+0.10);
  return clamp(Math.round(base - ecPenalty),0,100);
}

function recommendCrops(n,p,k,ph){
  return CROP_DB.map(c => {
    let score = 0;
    score += withinRange(ph,c.ph)?2:0;
    score += withinRange(n,c.n)?1:0;
    score += withinRange(p,c.p)?1:0;
    score += withinRange(k,c.k)?1:0;
    return {...c, score};
  }).sort((a,b)=>b.score-a.score || a.name.localeCompare(b.name));
}

// UI actions
window.resetForm = function(){
  ['nitrogen','phosphorus','potassium','ph','moist','ec'].forEach(id=>{
    const el = document.getElementById(id);
    if(el) el.value='';
  });
  document.getElementById('resultBox').style.display='none';
  document.getElementById('recContent').innerText='Perform a soil analysis to see tailored recommendations here.';
  document.getElementById('cropDetails').innerHTML='';
}

window.analyzeSoil = function(){
  const n = parseFloat(document.getElementById('nitrogen').value);
  const p = parseFloat(document.getElementById('phosphorus').value);
  const k = parseFloat(document.getElementById('potassium').value);
  const ph = parseFloat(document.getElementById('ph').value);
  const moist = parseFloat(document.getElementById('moist').value);
  const ec = parseFloat(document.getElementById('ec').value);

  const resultBox = document.getElementById('resultBox');

  if(isNaN(n) || isNaN(p) || isNaN(k) || isNaN(ph)){
    resultBox.style.display='block';
    resultBox.innerHTML='<strong style="color:#b45309">Please enter N, P, K and pH values.</strong>';
    return;
  }

  const fertility = computeFertility(n,p,k,ph,moist,ec);
  const crops = recommendCrops(n,p,k,ph);
  const topCrops = crops.filter(c=>c.score >= 3);

  resultBox.style.display = 'block';
  resultBox.innerHTML = `<div><span class="score">${fertility}</span> / 100 — <span class="small muted">Fertility Score</span></div>
  <div style="margin-top:8px" class="small muted">Interpretation: ${fertility>=75?'Highly suitable':fertility>=55?'Moderately suitable':'Poor/marginal soil'}</div>`;

  const recDiv = document.getElementById('recContent');

  if(topCrops.length === 0){
    recDiv.innerHTML='<div class="small muted">No good matches found. Consider improving soil with balanced fertilizers, liming if pH too low, or legume rotations.</div>';
  } else {
    let html = '<div class="small muted">Top recommended crops:</div><div class="crop-list">';
    topCrops.slice(0,4).forEach(c=>{
      html += `<div class="crop-card"><strong>${c.name}</strong> — match score ${c.score}/5
      <div class="small muted">${c.info}</div>
      <div style="margin-top:6px"><button onclick="showCropDetail('${c.name}')" class="secondary">More</button></div></div>`;
    });
    html += '</div>';
    recDiv.innerHTML = html;
  }

  document.getElementById('cropDetails').innerHTML = '';
}

window.analyzeSoilServer = async function(){
  const n = parseFloat(document.getElementById('nitrogen').value);
  const p = parseFloat(document.getElementById('phosphorus').value);
  const k = parseFloat(document.getElementById('potassium').value);
  const ph = parseFloat(document.getElementById('ph').value);

  const resultBox = document.getElementById('resultBox');
  resultBox.style.display='block';

  if(isNaN(n) || isNaN(p) || isNaN(k) || isNaN(ph)){
    resultBox.innerHTML='<strong style="color:#b45309">Please enter N, P, K and pH values.</strong>';
    return;
  }

  try{
    const res = await fetch('http://localhost:3000/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ n, p, k, ph })
    });
    if(!res.ok){
      const msg = await res.text();
      throw new Error(msg || 'Server error');
    }
    const data = await res.json();
    resultBox.innerHTML = `<div><strong>Server score:</strong> ${data.score}</div><div class="small muted">(Example response from backend)</div>`;
  } catch(err){
    resultBox.innerHTML = `<strong style="color:#b91c1c">Backend request failed:</strong> <span class="small muted">${err.message}</span>`;
  }
}

window.showCropDetail = function(name){
  const crop = CROP_DB.find(c=>c.name === name);
  if(!crop) return;
  const el = document.getElementById('cropDetails');
  el.innerHTML = `<div style="padding:10px;border-radius:8px;background:#fff;border:1px solid rgba(0,0,0,0.04)">
    <h4 style="margin:0">${crop.name}</h4>
    <div class="small muted" style="margin-top:6px">
      <strong>pH:</strong> ${crop.ph[0]}-${crop.ph[1]} | 
      <strong>N:</strong> ${crop.n[0]}-${crop.n[1]} ppm | 
      <strong>P:</strong> ${crop.p[0]}-${crop.p[1]} ppm | 
      <strong>K:</strong> ${crop.k[0]}-${crop.k[1]} ppm
    </div>
    <p class="small muted" style="margin-top:8px">${crop.info}</p>
    <p class="small muted">Tips: Maintain balanced NPK, monitor moisture, use compost, rotate with legumes.</p>
  </div>`;
}

// Intersection Observer to reveal cards
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if(entry.isIntersecting){
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

// Optional: ping backend health if server is running
fetch('http://localhost:3000/health').then(r => r.ok ? r.json() : null).then(data => {
  if(data){
    const api = document.getElementById('apiStatus');
    if(api) api.textContent = `API: healthy (${data.status})`;
  }
}).catch(() => {
  const api = document.getElementById('apiStatus');
  if(api) api.textContent = 'API: not connected';
});

// Save current result to backend (ephemeral)
window.saveCurrentResult = async function(){
  const n = parseFloat(document.getElementById('nitrogen').value);
  const p = parseFloat(document.getElementById('phosphorus').value);
  const k = parseFloat(document.getElementById('potassium').value);
  const ph = parseFloat(document.getElementById('ph').value);
  const moist = parseFloat(document.getElementById('moist').value);
  const ec = parseFloat(document.getElementById('ec').value);

  if([n,p,k,ph].some(v => Number.isNaN(v))){
    alert('Enter N, P, K, pH before saving.');
    return;
  }

  const fertility = computeFertility(n,p,k,ph,moist,ec);
  const crops = recommendCrops(n,p,k,ph);
  const topCrops = crops.filter(c=>c.score >= 3).slice(0,4).map(c=>c.name);

  try{
    const res = await fetch('http://localhost:3000/api/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ n,p,k,ph,moist,ec,fertility, topCrops })
    });
    if(!res.ok){
      const msg = await res.text();
      throw new Error(msg || 'Failed to save');
    }
    const data = await res.json();
    alert(`Saved result #${data.id}`);
  } catch(err){
    alert(`Save failed: ${err.message}`);
  }
}


