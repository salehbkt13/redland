(function(){
 if(window.__rlApp)return;window.__rlApp=true;
 var d=document,root=d.documentElement;
 root.classList.add('rl-app');

 // بدون صفحه‌ی خوش‌آمد و بدون موسیقی
 try{var w=d.getElementById('welcome');if(w)w.remove()}catch(e){}
 try{melodyStarted=true}catch(e){}
 try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}

 // دکمه‌ی نمایش/مخفی رمز عبور
 function eye(id){
  var i=d.getElementById(id);
  if(!i||i.parentNode.classList.contains('pw-wrap'))return;
  var wrap=d.createElement('div');wrap.className='pw-wrap';
  i.parentNode.insertBefore(wrap,i);wrap.appendChild(i);
  var b=d.createElement('button');b.type='button';b.className='pw-eye';b.textContent='👁';b.title='نمایش رمز';b.tabIndex=-1;
  b.addEventListener('click',function(){var s=i.type==='password';i.type=s?'text':'password';b.textContent=s?'🙈':'👁'});
  wrap.appendChild(b);
 }
 eye('authPassword');eye('authConfirm');

 // پیام قطع و وصل شدن اینترنت
 function say(t){try{if(typeof toast==='function')toast(t)}catch(e){}}
 window.addEventListener('offline',function(){say('اینترنت قطع شد')});
 window.addEventListener('online',function(){say('اینترنت وصل شد ✅')});
})();
