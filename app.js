const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const toast = message => { const el=$('#toast'); el.textContent=message; el.classList.add('show'); clearTimeout(window.toastTimer); window.toastTimer=setTimeout(()=>el.classList.remove('show'),2800); };
$('#menuToggle').addEventListener('click',()=>$('#mainNav').classList.toggle('open'));
$$('#mainNav a').forEach(a=>a.addEventListener('click',()=>$('#mainNav').classList.remove('open')));
const gradeChoices={'الإعدادية':['الصف الأول الإعدادي','الصف الثاني الإعدادي','الصف الثالث الإعدادي'],'الثانوية':['الصف الأول الثانوي','الصف الثاني الثانوي','الصف الثالث الثانوي'],'الجامعة':['الفرقة الأولى','الفرقة الثانية','الفرقة الثالثة','الفرقة الرابعة','دراسات عليا']};
$$('.stage-card').forEach(card=>card.addEventListener('click',()=>{
 const stage=card.dataset.stage; $('#stageTitle').textContent=`مرحلة ${stage}`;
 $('#gradeChoices').innerHTML=gradeChoices[stage].map(g=>`<button type="button">${g}</button>`).join('');
 $$('#gradeChoices button').forEach(b=>b.addEventListener('click',()=>{
  $('#authGrade').value=b.textContent;
  $('#stageDialog').close();
  toast(`اخترت ${b.textContent}. أنشئ حسابك لحفظ صفك ومتابعة المحتوى.`);
  $('#loginDialog').showModal();
 }));
 $('#stageDialog').showModal();
}));
$$('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
$$('.answer').forEach(btn=>btn.addEventListener('click',()=>{
 $$('.answer').forEach(b=>b.classList.remove('correct','wrong'));
 if(btn.dataset.answer==='correct'){btn.classList.add('correct');$('#quizFeedback').textContent='إجابة صحيحة! ممتاز 👏';$('#quizFeedback').style.color='#168454';}
 else{btn.classList.add('wrong');$('#quizFeedback').textContent='مش دي الإجابة الصحيحة. حاول تاني!';$('#quizFeedback').style.color='#bd4a43';}
}));
$('#sampleExamBtn').addEventListener('click',()=>$('#exams').scrollIntoView({behavior:'smooth'}));
let seconds=1500, interval=null;
function renderTimer(){ $('#timer').textContent=`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`; }
$('#timerStart').addEventListener('click',()=>{
 if(interval){clearInterval(interval);interval=null;$('#timerStart').textContent='استكمال';return;}
 $('#timerStart').textContent='إيقاف مؤقت'; interval=setInterval(()=>{seconds--;renderTimer();if(seconds<=0){clearInterval(interval);interval=null;seconds=1500;renderTimer();$('#timerStart').textContent='ابدأ';toast('أحسنت! خلصت جلسة التركيز 🎉');}},1000);
});
$('#timerReset').addEventListener('click',()=>{clearInterval(interval);interval=null;seconds=1500;renderTimer();$('#timerStart').textContent='ابدأ';});
$('#goalForm').addEventListener('submit',e=>{e.preventDefault();const input=$('#goalInput'),v=input.value.trim();if(!v)return;const empty=$('.empty-goal');if(empty)empty.remove();const item=document.createElement('div');item.className='goal-item';item.textContent='✓ '+v;$('#goalList').appendChild(item);input.value='';toast('تمت إضافة هدفك 🎯');});

// Authentication and student data (Supabase)
const cfg=window.HAYTHAM_CONFIG||{};
const configured=cfg.supabaseUrl?.startsWith('https://') && cfg.supabaseAnonKey && !cfg.supabaseAnonKey.includes('PASTE_');
const sb=configured && window.supabase ? window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey) : null;
let authMode='login';
function authView(mode){
 authMode=mode;$('#authTitle').textContent=mode==='signup'?'إنشاء حساب جديد':'تسجيل الدخول';
 $('#authHint').textContent=mode==='signup'?'أنشئ حسابك لمتابعة دراستك ونتائجك.':'ادخل بيانات حسابك للمتابعة.';
 $('#authName').parentElement.style.display=mode==='signup'?'grid':'none';
 $('#authGradeWrap').style.display=mode==='signup'?'grid':'none';
 $('#authSubmit').textContent=mode==='signup'?'إنشاء الحساب':'دخول';
 $('#authSwitch').textContent=mode==='signup'?'عندي حساب بالفعل — تسجيل الدخول':'إنشاء حساب جديد';
 $('#authPassword').autocomplete=mode==='signup'?'new-password':'current-password';
}
authView('login');
$('#loginBtn').addEventListener('click',()=>$('#loginDialog').showModal());
$('#authSwitch').addEventListener('click',()=>authView(authMode==='login'?'signup':'login'));
$('#loginForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(!sb){$('#authStatus').textContent='إعداد الاتصال غير مكتمل. راجع ملف SETUP_AR.md لإضافة بيانات Supabase.';toast('الموقع يحتاج إعداد قاعدة البيانات أولاً.');return;}
 const email=$('#authEmail').value.trim(),password=$('#authPassword').value;
 $('#authSubmit').disabled=true;$('#authStatus').textContent='جارٍ الاتصال...';
 try{
  if(authMode==='signup'){
   const name=$('#authName').value.trim(); if(!name)throw new Error('اكتب اسمك الكامل.');
   const {data,error}=await sb.auth.signUp({email,password,options:{data:{full_name:name,grade:$('#authGrade').value}}});if(error)throw error;
   if(data.session){toast('تم إنشاء الحساب بنجاح!');$('#loginDialog').close();await loadStudent();}
   else $('#authStatus').textContent='تم إنشاء الحساب. راجع بريدك الإلكتروني لتأكيده ثم سجّل الدخول.';
  }else{
   const {error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;
   $('#loginDialog').close();toast('أهلاً بيك من جديد!');await loadStudent();
  }
 }catch(err){$('#authStatus').textContent=err.message||'حصل خطأ، حاول مرة تانية.';}
 finally{$('#authSubmit').disabled=false;}
});
async function loadStudent(){
 if(!sb)return;
 const {data:{user}}=await sb.auth.getUser();if(!user){$('#studentArea').style.display='none';return;}
 $('#studentArea').style.display='block';$('#studentWelcome').textContent=`أهلاً ${user.user_metadata?.full_name||user.email} — دي مساحتك التعليمية.`;
 const {data:exams,error}=await sb.from('exams').select('id,title,stage,grade,subject,duration_minutes').eq('published',true).order('created_at',{ascending:false});
 const wrap=$('#availableExams');wrap.innerHTML='';
 if(error){$('#studentMessage').textContent='تعذر تحميل الامتحانات. تأكد من إعداد قاعدة البيانات.';return;}
 if(!exams?.length){$('#studentMessage').textContent='مفيش امتحانات منشورة لحد دلوقتي. تابعنا قريباً!';return;}
 $('#studentMessage').textContent='الامتحانات المتاحة حالياً:';
 exams.forEach(ex=>{const card=document.createElement('article');card.className='feature-card';card.innerHTML=`<span class="feature-icon">📝</span><h3></h3><p></p><a href="#" class="exam-open">عرض تفاصيل الامتحان ←</a>`;card.querySelector('h3').textContent=ex.title;card.querySelector('p').textContent=`${ex.stage} · ${ex.grade} · ${ex.subject} · ${ex.duration_minutes} دقيقة`;card.querySelector('a').addEventListener('click',e=>{e.preventDefault();toast('واجهة حل الامتحان التفصيلية ضمن خطوة التطوير التالية.');});wrap.appendChild(card);});
}
$('#logoutBtn').addEventListener('click',async()=>{if(sb)await sb.auth.signOut();$('#studentArea').style.display='none';toast('تم تسجيل الخروج.');});
if(sb){sb.auth.onAuthStateChange((_event,session)=>{if(session)setTimeout(loadStudent,0);else $('#studentArea').style.display='none';});loadStudent();}
