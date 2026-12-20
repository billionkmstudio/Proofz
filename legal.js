// Language toggle for /privacy and /terms. Shares the choice with the main page.
(()=>{
  let lang='en';
  try{const v=localStorage.getItem('proofz-lang');if(v==='zh'||v==='en')lang=v}catch(e){}
  const apply=()=>{
    document.documentElement.lang=lang==='zh'?'zh-Hant':'en-GB';
    document.querySelectorAll('[data-l]').forEach(a=>{a.hidden=a.dataset.l!==lang});
    document.querySelectorAll('[data-en]').forEach(a=>{a.textContent=a.dataset[lang]});
    document.querySelectorAll('.lang button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));
    const h=document.querySelector(`[data-l="${lang}"] h1`);if(h)document.title=h.textContent+' – Proofz';
  };
  document.querySelectorAll('.lang button').forEach(b=>b.addEventListener('click',()=>{lang=b.dataset.lang;try{localStorage.setItem('proofz-lang',lang)}catch(e){}apply()}));
  apply();
})();
