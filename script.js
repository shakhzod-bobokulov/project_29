// ===== Config (Frankfurter API) =====
// Docs & endpoints:
// - Latest: /v1/latest?base=USD&symbols=EUR
// - Currencies: /v1/currencies
// - Timeseries: /v1/2024-01-01..2024-02-01?base=USD&symbols=EUR
// Source: frankfurter.dev (free, no key; daily ~16:00 CET) 
const API = "https://api.frankfurter.dev/v1";

const form = document.getElementById("form");
const amountEl = document.getElementById("amount");
const fromEl = document.getElementById("from");
const toEl = document.getElementById("to");
const swapBtn = document.getElementById("swap");
const useTJS = document.getElementById("useTJS");
const themeBtn = document.getElementById("themeBtn");

const outAmount = document.getElementById("outAmount");
const outRate = document.getElementById("outRate");
const outMeta = document.getElementById("outMeta");
const errorEl = document.getElementById("error");
const copyBtn = document.getElementById("copyBtn");

const chartEl = document.getElementById("chart");
let chart;

// ===== Theme =====
(function initTheme(){
  const saved = localStorage.getItem("cc-theme");
  if (saved === "light") {
    document.documentElement.classList.add("light");
    themeBtn.textContent = "🌚";
  } else {
    themeBtn.textContent = "🌙";
  }
})();
themeBtn.addEventListener("click", ()=>{
  const r = document.documentElement;
  r.classList.toggle("light");
  const light = r.classList.contains("light");
  themeBtn.textContent = light ? "🌚" : "🌙";
  localStorage.setItem("cc-theme", light ? "light" : "dark");
});

// ===== Helpers =====
const fmtAmount = (v) => Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 });
const fmtRate = (v) => Number(v).toLocaleString(undefined, { maximumFractionDigits: 6 });
function showError(msg){
  errorEl.textContent = msg;
  errorEl.classList.remove("hidden");
  setTimeout(()=> errorEl.classList.add("hidden"), 4000);
}

// cache (for offline fallback)
function cacheKey(from, to){ return `cc-${from}-${to}`; }
function saveCache(from, to, payload){ localStorage.setItem(cacheKey(from,to), JSON.stringify(payload)); }
function loadCache(from, to){
  try { return JSON.parse(localStorage.getItem(cacheKey(from,to)) || "null"); }
  catch { return null; }
}

// ===== Load currency list =====
async function loadCurrencies(){
  const res = await fetch(`${API}/currencies`);
  const map = await res.json(); // { "USD": "United States Dollar", ... }
  const entries = Object.entries(map).sort((a,b)=> a[0].localeCompare(b[0]));
  for (const [code, name] of entries){
    const opt1 = new Option(`${code} — ${name}`, code);
    const opt2 = new Option(`${code} — ${name}`, code);
    fromEl.add(opt1); toEl.add(opt2);
  }
  fromEl.value = "USD";
  toEl.value = "UZS"; // o‘zbek so‘mi foydali bo‘lishi uchun
}
loadCurrencies().then(()=> convert()); // initial render

// ===== Convert =====
async function convert(e){
  if (e) e.preventDefault();
  const amount = parseFloat(amountEl.value);
  const from = fromEl.value;
  const to = toEl.value;
  if (!amount || amount <= 0) { showError("Iltimos, miqdorni kiriting."); return; }
  if (from === to){ outAmount.textContent = fmtAmount(amount) + ` ${to}`; outRate.textContent = "Rate: 1.000000"; outMeta.textContent = "Same currency"; drawChart([],[]); return; }

  try{
    // Latest rate
    // Docs: /v1/latest?base=<FROM>&symbols=<TO>
    const url = `${API}/latest?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("API xatosi");
    const data = await res.json();
    const rate = data.rates[to];
    const converted = amount * rate;

    outAmount.textContent = `${fmtAmount(converted)} ${to}`;
    outRate.textContent = `Rate: 1 ${from} = ${fmtRate(rate)} ${to}`;
    outMeta.textContent = `Date: ${data.date} • Base: ${data.base}`;

    saveCache(from, to, { rate, date: data.date });

    // History (last 30 days)
    const end = new Date();
    const start = new Date(end); start.setDate(end.getDate() - 30);
    const s = start.toISOString().slice(0,10), e2 = end.toISOString().slice(0,10);
    // Docs: /v1/<start>..<end>?base=FROM&symbols=TO
    const hres = await fetch(`${API}/${s}..${e2}?base=${from}&symbols=${to}`);
    const hist = await hres.json();
    const labels = Object.keys(hist.rates).sort();
    const values = labels.map(d => hist.rates[d][to]);
    drawChart(labels, values);
  }catch(err){
    // fallback to cache if available
    const cached = loadCache(from, to);
    if (cached){
      outAmount.textContent = `${fmtAmount(amount * cached.rate)} ${to}`;
      outRate.textContent = `Rate (cached): 1 ${from} = ${fmtRate(cached.rate)} ${to}`;
      outMeta.textContent = `Cached on: ${cached.date}`;
      drawChart([],[]);
      showError("Offline yoki API muammosi — cache ishlatildi.");
    } else {
      showError("Ulanish xatosi. Keyinroq urinib ko‘ring.");
    }
  }
}
form.addEventListener("submit", convert);

// quick button (UZS ⇄ USD)
useTJS.addEventListener("click", ()=>{
  if (fromEl.value === "USD" && toEl.value === "UZS"){ fromEl.value = "UZS"; toEl.value = "USD"; }
  else { fromEl.value = "USD"; toEl.value = "UZS"; }
  convert();
});

// swap
swapBtn.addEventListener("click", ()=>{
  const a = fromEl.value; fromEl.value = toEl.value; toEl.value = a;
  convert();
});

// live recompute on changes
[fromEl, toEl, amountEl].forEach(el => el.addEventListener("change", convert));

// copy result
copyBtn.addEventListener("click", async ()=>{
  const txt = `${outAmount.textContent} (${outRate.textContent})`;
  try{ await navigator.clipboard.writeText(txt); }catch{}
});

// ===== Chart =====
function drawChart(labels, values){
  if (chart){ chart.destroy(); chart = null; }
  if (!labels.length){ // no data, clear canvas
    const ctx = chartEl.getContext("2d");
    ctx.clearRect(0,0,chartEl.width, chartEl.height);
    return;
  }
  chart = new Chart(chartEl, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "Rate",
        data: values,
        tension: 0.25,
        pointRadius: 0,
        borderWidth: 2,
        fill: false
      }]
    },
    options: {
      responsive: true,
      interaction: { mode: "index", intersect: false },
      plugins: { legend: { display:false } },
      scales: {
        x: { ticks: { maxTicksLimit: 6 } },
        y: { ticks: { callback: v => fmtRate(v) } }
      }
    }
  });
}
