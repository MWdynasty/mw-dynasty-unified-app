(function(){
  var key='mwCoachSupabaseSession';
  function session(){try{return JSON.parse(localStorage.getItem(key)||sessionStorage.getItem(key)||'null')}catch(e){return null}}
  async function check(){
    if(!document.body||!document.body.innerText.includes('Choose what fits your program.'))return;
    var s=session(); if(!s||!s.access_token)return;
    try{var r=await fetch('/api/coach/access',{headers:{Authorization:'Bearer '+s.access_token}});var d=await r.json();if(r.ok&&d.clubStaff){location.reload()}}catch(e){}
  }
  setInterval(check,800); check();
})();