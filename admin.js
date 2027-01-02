const $ = (s) => document.querySelector(s);
const previewButton = document.createElement('button');
previewButton.type = 'button';
previewButton.className = 'secondary';
previewButton.textContent = 'Открыть предпросмотр ↗';
document.querySelector('.dialog-foot')?.prepend(previewButton);
previewButton.onclick = () => {
  const id = $('#event-id').value;
  if (!id) return toast('Сначала сохраните событие, чтобы открыть предпросмотр.');
  window.open(`event?id=${encodeURIComponent(id)}`, '_blank', 'noopener');
};
const typeNames = { performances:'Сцена', talks:'Разговор', practice:'Практика' };
const month = ['ЯНВ','ФЕВ','МАР','АПР','МАЙ','ИЮН','ИЮЛ','АВГ','СЕН','ОКТ','НОЯ','ДЕК'];
let events = [], editing = null, galleryDraft = [];
const api = async (url, options={}) => { const response = await fetch(url, { ...options, headers: { ...(options.body instanceof FormData ? {} : {'Content-Type':'application/json'}), ...(options.headers||{}) }}); const data = await response.json().catch(()=>({})); if (!response.ok) throw new Error(data.message || 'Ошибка сервера.'); return data; };
const toast = (message) => { const node=$('#toast'); node.textContent=message; node.classList.add('show'); setTimeout(()=>node.classList.remove('show'),2400); };
async function loadEvents(){ events=await api('/api/admin/events'); render(); }
function render(){ const query=$('#search').value.toLowerCase(), status=$('#status-filter').value, type=$('#type-filter').value; const list=events.filter(e=>(e.title+e.description).toLowerCase().includes(query)&&(status==='all'||(status==='published'?e.published:!e.published))&&(type==='all'||e.type===type)); $('#count').textContent=events.length; $('#draft-count').textContent=events.filter(e=>!e.published).length; $('#event-list').innerHTML=list.length?list.map(e=>{const d=new Date(e.date+'T12:00');return `<article class="event-row"><div class="row-date"><b>${String(d.getDate()).padStart(2,'0')}</b><span>${month[d.getMonth()]}</span></div><div class="row-main"><h3>${e.title}</h3><p>${e.description||'Описание пока не добавлено'}</p><div class="row-meta"><span>${escapeSchedule(scheduleText(e))}</span><span>${(typeNames[e.type]||e.type)}</span><span class="badge ${e.published?'published':'draft'}">${e.published?'Опубликовано':'Черновик'}</span></div></div><div class="row-actions"><button class="icon-btn" data-edit="${e.id}" aria-label="Редактировать">✎</button><button class="icon-btn" data-copy="${e.id}" aria-label="Дублировать">⧉</button><button class="icon-btn" data-delete="${e.id}" aria-label="Удалить">×</button></div></article>`}).join(''):'<div class="empty">Событий не найдено.<br>Создайте первое — оно появится здесь.</div>'; }
function resetForm(e={}){ $('#event-id').value=e.id||''; $('#time-slots').replaceChildren(); (e.times?.length?e.times:[{time:e.time||'',age:''}]).forEach(addTimeSlot); ['title','shortTitle','date','price','places','summary','description'].forEach(k=>$('#'+k).value=e[k]||''); document.querySelectorAll('[name="audience"]').forEach(box=>{box.checked=(e.audience||[]).includes(box.value)}); $('#type').value=e.type||'performances'; $('#published').checked=e.published!==false; $('#dialog-title').textContent=e.id?'Редактировать событие':'Новое событие'; }
function drawGallery(){const box=$('#gallery-preview');box.innerHTML=galleryDraft.map((src,i)=>`<div class=\"gallery-item\"><img src=\"${src}\" alt=\"Фото ${i+1}\"><div><button type=\"button\" data-left=\"${i}\" aria-label=\"Влево\">←</button><button type=\"button\" data-right=\"${i}\" aria-label=\"Вправо\">→</button><button type=\"button\" data-remove=\"${i}\" aria-label=\"Удалить\">×</button></div></div>`).join('');$('#gallery-label').textContent=galleryDraft.length?`Сохранено фотографий: ${galleryDraft.length} из 15`:'＋ Добавить фотографии галереи'}function openEditor(e){editing=e;galleryDraft=[...(e?.gallery||[])];resetForm(e||{});drawGallery();$('#gallery').value='';$('#event-dialog').showModal();}
$('#login-form').addEventListener('submit',async (event)=>{event.preventDefault();$('#login-error').textContent='';try{await api('/api/auth/login',{method:'POST',body:JSON.stringify({login:$('#login-name').value,password:$('#login-password').value})});$('#login').hidden=true;$('#app').hidden=false;await loadEvents();}catch(error){$('#login-error').textContent=error.message;}});
$('#toggle-pass').onclick=()=>$('#login-password').type=$('#login-password').type==='password'?'text':'password';
$('#logout').onclick=async()=>{try{await api('/api/auth/logout',{method:'POST'})}finally{location.reload()}};
$('#new-event').onclick=()=>openEditor(); ['search','status-filter','type-filter'].forEach(id=>$('#'+id).addEventListener('input',render));
$('#gallery').addEventListener('change',()=>{const files=[...$('#gallery').files].slice(0,Math.max(0,15-galleryDraft.length));$('#gallery-label').textContent=files.length?`Новых фотографий: ${files.length}. После сохранения будет ${galleryDraft.length+files.length} из 15`:(galleryDraft.length?`Сохранено фотографий: ${galleryDraft.length} из 15`:'＋ Добавить фотографии галереи');files.forEach(file=>{const img=document.createElement('img');img.alt=file.name;img.src=URL.createObjectURL(file);img.className='pending-image';$('#gallery-preview').append(img);});});$('#gallery-preview').addEventListener('click',event=>{const i=Number(event.target.dataset.remove??event.target.dataset.left??event.target.dataset.right);if(!Number.isInteger(i))return;if(event.target.dataset.remove!==undefined)galleryDraft.splice(i,1);if(event.target.dataset.left!==undefined&&i>0)[galleryDraft[i-1],galleryDraft[i]]=[galleryDraft[i],galleryDraft[i-1]];if(event.target.dataset.right!==undefined&&i<galleryDraft.length-1)[galleryDraft[i+1],galleryDraft[i]]=[galleryDraft[i],galleryDraft[i+1]];drawGallery();});
$('#event-list').addEventListener('click',async (event)=>{const id=event.target.dataset.edit||event.target.dataset.copy||event.target.dataset.delete;if(!id)return;const found=events.find(e=>e.id===id);try{if(event.target.dataset.edit)openEditor(found);if(event.target.dataset.copy){const copy={...found};delete copy.id;copy.title+=' · копия';copy.published=false;await api('/api/admin/events',{method:'POST',body:JSON.stringify(copy)});await loadEvents();toast('Событие продублировано');}if(event.target.dataset.delete&&confirm('Удалить это событие?')){await api('/api/admin/events/'+id,{method:'DELETE'});await loadEvents();toast('Событие удалено');}}catch(error){toast(error.message)}});
$('#event-form').addEventListener('submit',async(event)=>{event.preventDefault();if(!$('#event-form').reportValidity())return;const saveButton=$('#save-event');saveButton.disabled=true;const originalLabel=saveButton.textContent;saveButton.textContent='Сохраняем…';const file=$('#image').files[0];try{let image=editing?.image||'', gallery=[...galleryDraft];if(file){const form=new FormData();form.append('images',await prepareCoverFile(file));image=(await api('/api/admin/upload',{method:'POST',body:form})).urls[0];}const galleryFiles=[...$('#gallery').files].slice(0,15);if(galleryFiles.length){const form=new FormData();galleryFiles.forEach(item=>form.append('images',item));gallery=[...gallery,...(await api('/api/admin/upload',{method:'POST',body:form})).urls].slice(0,15);}const item={title:$('#title').value,date:$('#date').value,times:readTimeSlots(),time:readTimeSlots()[0].time,type:$('#type').value,price:$('#price').value,places:Number($('#places').value)||0,description:$('#description').value,shortTitle:$('#shortTitle').value,summary:$('#summary').value,audience:[...document.querySelectorAll('[name="audience"]:checked')].map(box=>box.value),published:$('#published').checked,gallery,image};const id=$('#event-id').value;await api(id?'/api/admin/events/'+id:'/api/admin/events',{method:id?'PUT':'POST',body:JSON.stringify(item)});$('#event-dialog').close();$('#event-form').reset();editing=null;await loadEvents();toast('Событие сохранено');}catch(error){toast(error.message)}finally{saveButton.disabled=false;saveButton.textContent=originalLabel}});
api('/api/auth/session').then(()=>{ $('#login').hidden=true; $('#app').hidden=false; return loadEvents(); }).catch(()=>{});

function escapeSchedule(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function scheduleText(event){return (event.times?.length?event.times:[{time:event.time}]).map(slot=>slot.time+(slot.endTime?'–'+slot.endTime:'')+(slot.age?' · '+slot.age:'')).join(' / ');}
function readTimeSlots(){return [...document.querySelectorAll('.time-slot')].map(row=>({time:row.querySelector('[data-time]').value,endTime:row.querySelector('[data-end-time]').value,age:row.querySelector('[data-age]').value.trim()}));}
function addTimeSlot(slot={}){
 const row=document.createElement('div');row.className='time-slot';
 row.innerHTML='<label>Время начала<input data-time type="time" required></label><label>Время окончания<input data-end-time type="time"></label><label>Для какого возраста<input data-age maxlength="100" placeholder="Например, 3–5 лет"></label><button type="button" class="secondary" data-remove-time aria-label="Удалить вариант времени">Удалить</button>';
 row.querySelector('[data-time]').value=slot.time||'';row.querySelector('[data-end-time]').value=slot.endTime||'';row.querySelector('[data-age]').value=slot.age||'';
 const start=row.querySelector('[data-time]'),end=row.querySelector('[data-end-time]');
 const validate=()=>end.setCustomValidity(end.value&&start.value&&end.value<=start.value?'Время окончания должно быть позже времени начала.':'');
 start.addEventListener('input',validate);end.addEventListener('input',validate);validate();
 row.querySelector('button').onclick=()=>{row.remove();updateTimeButtons();};
 $('#time-slots').append(row);updateTimeButtons();
}
function updateTimeButtons(){const rows=[...document.querySelectorAll('.time-slot')];rows.forEach(row=>row.querySelector('button').disabled=rows.length===1);}
$('#add-time').onclick=()=>{addTimeSlot();$('#time-slots').lastElementChild.querySelector('input').focus();};
document.querySelectorAll('[data-close-editor]').forEach(button=>button.onclick=()=>$('#event-dialog').close());

async function prepareCoverFile(file){
  if(!$('#crop-image').checked)return file;
  const source=await createImageBitmap(file);
  const targetRatio=4/5;
  let width=source.width,height=Math.round(width/targetRatio);
  if(height>source.height){height=source.height;width=Math.round(height*targetRatio)}
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  canvas.getContext('2d').drawImage(source,Math.round((source.width-width)/2),Math.round((source.height-height)/2),width,height,0,0,width,height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));
  return new File([blob],file.name.replace(/\.[^.]+$/i,'.jpg'),{type:'image/jpeg',lastModified:Date.now()});
}
