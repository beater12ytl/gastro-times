"use strict";
const Avatar=(()=>{
 const options=[[0,gtL('Кофе',"Coffee")],[1,gtL('Торт',"Cake")],[3,gtL('Паста',"Pasta")],[5,gtL('Пицца',"Pizza")],[12,gtL('Бургер',"Burger")],[15,gtL('Бистро',"Bistro")]];
 function src(value){
  if(/^art:(?:[0-9]|1[0-7])$/.test(value))return 'assets/'+value.slice(4)+'.webp';
  if(typeof value==='string'&&value.length<=28530&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value))return value;
  return '';
 }
 function pictureOf(user){
  const photo=src(user.avatar);
  return photo?'<img class="gt-portrait" src="'+photo+'" alt="">':safe(user.login[0].toUpperCase());
 }
 function button(user){
  return btn('account-avatar','<span class="gt-stamp">'+pictureOf(user)+'</span><span class="gt-camera">'+icon('camera',16)+'</span>','gt-avatar-btn','',gtL('Изменить аватарку',"Change profile picture"));
 }
 function editor(user,save){
  const original=src(user.avatar)?user.avatar:'';
  let selected=original,photo=null,offsetX=0,offsetY=0,last,loading=false;
  popup(`<div class="eyebrow">${gtL("Мой профиль","My profile")}</div><h2>${gtL("Аватарка","Profile picture")}</h2>
   <div class="portrait-box"><div class="gt-stamp">${pictureOf(user)}</div><canvas width="192" height="192" hidden></canvas></div>
   <div class="photo-adjust" hidden><label>${gtL("Масштаб","Zoom")} <input type="range" min="1" max="3" value="1" step=".05"></label><small>${gtL("Потяните фото, чтобы выбрать фрагмент.","Drag your photo to adjust the crop.")}</small></div>
   <label class="btn load-portrait">${icon('camera',19)}${gtL("Выбрать фото","Choose photo")}<input class="sr" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"></label>
   <div class="portrait-list">${options.map(([id,label])=>`<button type="button" aria-label="${label}" aria-pressed="${original==='art:'+id}" data-art="art:${id}"><img src="assets/${id}.webp" alt=""></button>`).join('')}</div>
   <p role="alert" class="gt-error"></p>
   <div class="row"><button type="button" class="btn primary" data-commit disabled>${gtL("Сохранить","Save")}</button><button type="button" class="textlink" data-reset ${original?'':'hidden'}>${gtL("Убрать аватарку","Remove picture")}</button></div>`,'gt-portrait-dialog');
  const box=$('.portrait-box',dialog),canvas=$('canvas',box),ctx=canvas.getContext('2d',{alpha:false});
  const preview=$('.gt-stamp',box),upload=$('input[type=file]',dialog),zoom=$('input[type=range]',dialog);
  const commit=$('[data-commit]',dialog),reset=$('[data-reset]',dialog),msg=$('.gt-error',dialog);
  const adjust=$('.photo-adjust',dialog),buttons=$$('[data-art]',dialog);
  function paint(){
    if(!photo)return;
    const k=192/Math.min(photo.width,photo.height)*Number(zoom.value);
    const w=photo.width*k,h=photo.height*k;
    const clamp=(n,d)=>Math.min((d-192)/2,Math.max((192-d)/2,n));
    offsetX=clamp(offsetX,w);offsetY=clamp(offsetY,h);
    ctx.fillStyle='#fffcf4';ctx.fillRect(0,0,192,192);
    ctx.drawImage(photo,(192-w)/2+offsetX,(192-h)/2+offsetY,w,h);
  }
  function display(value){
    selected=value;msg.textContent='';
    if(value!=='image'){photo?.close?.();photo=null;preview.innerHTML=pictureOf({login:user.login,avatar:value})}
    canvas.hidden=adjust.hidden=!photo;preview.hidden=!!photo;
    reset.hidden=!value;commit.disabled=selected===original;
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.art===value));
    paint();
  }
  for(const b of buttons)b.onclick=()=>{if(!loading)display(b.dataset.art)};
  reset.onclick=()=>{if(!loading)display('')};
  zoom.oninput=paint;
  canvas.onpointerdown=e=>{last={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{
    if(!last||!canvas.hasPointerCapture(e.pointerId))return;
    const sc=192/canvas.getBoundingClientRect().width;
    offsetX+=(e.clientX-last.x)*sc;offsetY+=(e.clientY-last.y)*sc;last={x:e.clientX,y:e.clientY};paint();
  };
  canvas.onlostpointercapture=()=>{last=null};
  upload.onchange=async()=>{
    const file=upload.files[0];upload.value='';
    if(!file||loading)return;
    if(file.size>15*1024*1024){msg.textContent=gtL('Выберите фото размером до 15 МБ.',"Select a photo up to 15 MB.");return}
    if(!/^image\/(jpeg|png|webp|avif|heic|heif)$/.test(file.type)){msg.textContent=gtL('Выберите фотографию в формате JPG, PNG или WebP.',"Select a photo in JPG, PNG or WebP.");return}
    loading=true;commit.disabled=true;
    const url=URL.createObjectURL(file);
    try{
      const image=new Image();image.src=url;await image.decode();
      if(!canvas.isConnected||!dialog.open)return;
      photo=image;zoom.value='1';offsetX=offsetY=0;display('image');
    }catch{msg.textContent=gtL('Не удалось открыть фото. Попробуйте JPG или PNG.',"Could not open this photo. Try JPG or PNG.")}
    finally{URL.revokeObjectURL(url);loading=false;commit.disabled=selected===original}
  };
  commit.onclick=async()=>{
    if(loading)return;
    let value=selected;
    if(value==='image'){
      for(const q of [.86,.74,.62,.48,.34,.23]){
        value=canvas.toDataURL('image/jpeg',q);
        if(value.length<=28000)break;
      }
      if(!src(value)){msg.textContent=gtL('Не удалось уменьшить фото. Выберите другое.',"Could not resize the photo. Try another one.");return}
    }
    loading=true;commit.disabled=true;
    try{await save(value)}
    catch(e){msg.textContent=e.message;commit.disabled=false}
    finally{loading=false}
  };
 }
 return {button,pictureOf,editor};
})();
