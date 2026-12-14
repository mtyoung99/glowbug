/* Small helpers and saved settings shared by every screen. */
const $=id=>document.getElementById(id);
const fmt=t=>{t=Math.max(0,Math.floor(t));const m=(t/60)|0,s=t%60;return m+':'+String(s).padStart(2,'0')};
const gid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>Number(x).toLocaleString('en-US');
const store={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const today=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function shiftDay(d,k){const[y,m,dd]=d.split('-').map(Number);return today(new Date(y,m-1,dd+k))}
function dayDiff(a,b){const p=x=>{const[y,m,d]=x.split('-').map(Number);return Date.UTC(y,m-1,d)};return Math.round((p(b)-p(a))/864e5)}

/* ---------- options ---------- */
// look
let OPT=Object.assign({style:'night',glow:'gold',bg:'',bgmove:true},store.get('gb-style-v1',{}));
// sound
let SO=Object.assign({sfx:true,music:true,vol:.4,mute:false},store.get('gb-sound-v1',{}));
// how you play: swipe anywhere, or a pad of arrows under the maze; difficulty per game
let PLAY=Object.assign({controls:'swipe',vib:true,diff:'normal',swipe:'normal',seenTut:false},store.get('gb-play-v1',{}));
const saveOPT=()=>store.set('gb-style-v1',OPT),saveSO=()=>store.set('gb-sound-v1',SO),savePLAY=()=>store.set('gb-play-v1',PLAY);

/* How big the phone's text setting makes text (1 = normal). */
function textScale(){
  const s=document.createElement('span');s.textContent='0';s.style.cssText='position:absolute;visibility:hidden;font:100px/1 Outfit,system-ui,sans-serif;white-space:nowrap';
  document.body.appendChild(s);const h=s.getBoundingClientRect().height;s.remove();
  return Math.max(1,Math.min(2.5,h/100||1));
}
