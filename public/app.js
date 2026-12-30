const $=id=>document.getElementById(id);
const main=document.querySelector('main'),form=$('lookup'),qr=document.querySelector('canvas');
const success=$('success'),input=$('query'),error=$('error'),find=$('find');
let previous=null;
function drawTicketCode(code) {
  const {modules} = QRCode.create(code, {errorCorrectionLevel: 'H'});
  const scale = 12;
  qr.width = qr.height = (modules.size + 8) * scale;
  const ctx = qr.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, qr.width, qr.height);
  ctx.fillStyle = '#04022a';
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.get(y, x)) ctx.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
    }
  }
}

function configure(method){
  const phone=method==='phone';
  $('prompt').textContent=phone?'Registered phone number':'KLE code';
  input.type=phone?'tel':'text';
  input.placeholder=phone?'98765 43210':'KLEXXX';
  input.value='';
  $('hint').textContent=phone?'For numbers outside India, include + and the country code.':'Include the KLE prefix.';
  input.focus();
}
form.elements.method.forEach(radio=>radio.onchange=()=>{
  previous=null;
  error.textContent='';
  configure(radio.value);
});
function reset(){
  previous=null;
  form.reset();
  error.textContent='';
  success.hidden=true;
  qr.width=0;
  $('guest').textContent='';
  main.hidden=false;
  configure('employee');
}
form.onsubmit=async event=>{
  event.preventDefault();
  if(find.disabled)return;
  const method=form.elements.method.value,value=input.value.trim();
  if(!value){error.textContent='Enter your registration detail.';return;}
  await lookup({...previous,[method]:value});
};
async function lookup(payload){
  error.textContent='';
  find.disabled=input.disabled=form.querySelector('fieldset').disabled=true;
  find.firstChild.textContent='Finding ticket… ';
  try{
    const response=await fetch('/api/ticket',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(15000)});
    const data=await response.json();
    if(!response.ok){
      if(data.need){
        previous=payload;
        form.elements.method.value=data.need;
        configure(data.need);
      }
      error.textContent=data.error||'Please try again.';
      return;
    }
    if(!/^[A-Z0-9]{6}$/.test(data.code) || (payload.code && payload.code!==data.code))throw Error();
    drawTicketCode(data.code);
    $('guest').textContent=data.name;
    previous=null;
    form.reset();
    main.hidden=true;
    success.hidden=false;
    success.focus();
    window.scrollTo(0,0);
  }catch{
    error.textContent='Could not retrieve your ticket. Check your connection and try again.';
  }finally{
    find.disabled=input.disabled=form.querySelector('fieldset').disabled=false;
    find.firstChild.textContent='Show ticket ';
    if(!main.hidden)input.focus();
  }
}
$('print').onclick=()=>window.print();
$('again').onclick=()=>{
  history.replaceState(null,'','/');
  reset();
};
window.addEventListener('pagehide',reset);
function openDirect(){
  const match=location.pathname.match(/^\/([a-z0-9]{6})\/?$/i);
  if(match)lookup({code:match[1].toUpperCase()});
}
openDirect();
window.addEventListener('pageshow',event=>{if(event.persisted)openDirect();});
