/* Refresh once when returning after five minutes away. */
(function(window){
 const document=window.document;
 const awayLimit=5*60*1000;
 let hiddenSince=document.hidden?Date.now():null;
 let reloading=false;
 function onVisibility(){
  if(document.hidden){hiddenSince??=Date.now();return;}
  if(hiddenSince===null||reloading)return;
  const away=Date.now()-hiddenSince;
  hiddenSince=null;
  if(away<awayLimit)return;
  const saved=window.saveGameNow?.();
  if(saved?.ok===false)return;
  reloading=true;
  window.location.reload();
 }
 document.addEventListener('visibilitychange',onVisibility);
 window.addEventListener('pageshow',onVisibility);
})(window);
