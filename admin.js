const $=s=>document.querySelector(s);
const cfg=window.HAYTHAM_CONFIG||{};
const ready=cfg.supabaseUrl?.startsWith('https://')&&cfg.supabaseAnonKey&&!cfg.supabaseAnonKey.includes('PASTE_');
const sb=ready&&window.supabase?window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey):null;
let exams=[],materials=[];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function message(t){$('#adminStatus').textContent=t;}
async function boot(){
 if(!sb){message('أضف بيانات مشروع Supabase في config.js ثم أعد تحميل الصفحة.');return;}
 const {data:{user}}=await sb.auth.getUser();
 if(!user){$('#adminGate').style.display='block';$('#adminApp').style.display='none';return;}
 const {data:profile}=await sb.from('profiles').select('role').eq('id',user.id).maybeSingle();
 if(profile?.role!=='admin'){message('هذا الحساب ليس لديه صلاحية مدير. امنح الدور admin من لوحة Supabase حسب دليل الإعداد.');await sb.auth.signOut();return;}
 $('#adminGate').style.display='none';$('#adminApp').style.display='block';await refresh();
}
$('#adminLogin').addEventListener('submit',async e=>{e.preventDefault();if(!sb){message('إعداد Supabase غير مكتمل.');return;}message('جارٍ تسجيل الدخول...');const {error}=await sb.auth.signInWithPassword({email:$('#adminEmail').value,password:$('#adminPassword').value});if(error){message(error.message);return;}await boot();});
async function refresh(){
 const [er,mr]=await Promise.all([sb.from('exams').select('*').order('created_at',{ascending:false}),sb.from('resources').select('*').order('created_at',{ascending:false})]);
 if(er.error||mr.error){message('تعذر تحميل البيانات: '+(er.error||mr.error).message);return;}
 exams=er.data||[];materials=mr.data||[];
 $('#examCount').textContent=exams.length;$('#materialCount').textContent=materials.length;
 $('#examRows').innerHTML=exams.length?exams.map(x=>`<tr><td>${esc(x.title)}</td><td>${esc(x.stage)}</td><td>${esc(x.grade)}</td><td>${esc(x.subject)}</td><td><button class="delete" data-exam="${x.id}">حذف</button></td></tr>`).join(''):'<tr><td colspan="5" class="empty">لا توجد امتحانات.</td></tr>';
 $('#materialRows').innerHTML=materials.length?materials.map(x=>`<div class="material-item"><span><b>${esc(x.title)}</b><small>${esc(x.kind)}</small></span><span><a href="${esc(x.url)}" target="_blank" rel="noopener">فتح الرابط ↗</a>　<button class="delete" data-material="${x.id}">حذف</button></span></div>`).join(''):'<p class="empty">لا توجد مواد.</p>';
 document.querySelectorAll('[data-exam]').forEach(b=>b.onclick=async()=>{if(confirm('حذف الامتحان؟')){const {error}=await sb.from('exams').delete().eq('id',b.dataset.exam);if(error)alert(error.message);await refresh();}});
 document.querySelectorAll('[data-material]').forEach(b=>b.onclick=async()=>{if(confirm('حذف المحتوى؟')){const {error}=await sb.from('resources').delete().eq('id',b.dataset.material);if(error)alert(error.message);await refresh();}});
}
$('#examForm').addEventListener('submit',async e=>{e.preventDefault();const row={title:$('#examName').value,stage:$('#examStage').value,grade:$('#examGrade').value,subject:$('#examSubject').value,published:false,duration_minutes:30};const {error}=await sb.from('exams').insert(row);if(error){alert(error.message);return;}e.target.reset();await refresh();});
$('#materialForm').addEventListener('submit',async e=>{e.preventDefault();const row={title:$('#materialName').value,kind:$('#materialType').value,url:$('#materialUrl').value};const {error}=await sb.from('resources').insert(row);if(error){alert(error.message);return;}e.target.reset();await refresh();});
boot();
