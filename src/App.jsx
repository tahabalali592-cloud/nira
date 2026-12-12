
import { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import "./App.css";

const WORKSPACE_ID = "637391ae-9d33-4690-945d-33a024fd0204";

const palettes = [
  ["sage","سبز مریم‌گلی","#829b87"],
  ["lavender","یاسی","#9588b8"],
  ["ocean","آبی اقیانوسی","#6395a5"],
  ["rose","صورتی ملایم","#c17f91"],
  ["sand","شنی","#b89b72"],
  ["olive","زیتونی","#92966b"],
  ["sky","آبی آسمانی","#78a5bd"],
  ["peach","هلویی","#c99579"],
  ["mint","نعنایی","#75a99a"],
  ["plum","آلویی","#a17d9c"],
];

const navigation = [
  ["overview","نمای کلی","⌂"],
  ["projects","پروژه‌ها","▦"],
  ["tasks","وظایف","☑"],
  ["calendar","تقویم","▦"],
  ["study","مطالعه و درس","◷"],
  ["health","سلامت","♡"],
  ["profile","پروفایل","◎"],
  ["settings","تنظیمات","⚙"],
];

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};

const faDate = value => value
  ? new Intl.DateTimeFormat("fa-IR-u-ca-persian",{year:"numeric",month:"long",day:"numeric"}).format(new Date(`${value}T12:00:00`))
  : "بدون تاریخ";

const faClock = value => new Intl.DateTimeFormat("fa-IR",{hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(value);

const dateDiff = (a,b) => Math.floor((new Date(`${b}T12:00:00`)-new Date(`${a}T12:00:00`))/86400000);

const phaseInfo = (record,settings) => {
  if (!record) return null;
  const length = Math.max(20,Math.min(45,Number(settings?.cycle_length)||28));
  const period = Math.max(2,Math.min(10,Number(settings?.period_length)||5));
  const day = dateDiff(record.start_date,todayISO())+1;
  if (day < 1) return null;
  const ovulation = Math.max(1,length-14);
  let phase = "فاز لوتئال";
  if (day <= period) phase = "قاعدگی";
  else if (day >= ovulation-1 && day <= ovulation+1) phase = "تخمک‌گذاری";
  else if (day < ovulation-1) phase = "فاز فولیکولی";
  return {
    day,
    phase,
    next: new Date(new Date(`${record.start_date}T12:00:00`).getTime()+length*86400000).toISOString().slice(0,10),
    ovulationDate: new Date(new Date(`${record.start_date}T12:00:00`).getTime()+(ovulation-1)*86400000).toISOString().slice(0,10),
    length,
    period,
  };
};

function App() {
  const [session,setSession] = useState(null);
  const [authLoading,setAuthLoading] = useState(true);
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [authError,setAuthError] = useState("");
  const [authBusy,setAuthBusy] = useState(false);

  const [page,setPage] = useState("overview");
  const [menuOpen,setMenuOpen] = useState(false);
  const [dark,setDark] = useState(false);
  const [palette,setPalette] = useState("sage");
  const [clock,setClock] = useState(new Date());
  const [notice,setNotice] = useState("");
  const [dbError,setDbError] = useState("");
  const [loading,setLoading] = useState(false);

  const [profile,setProfile] = useState(null);
  const [displayName,setDisplayName] = useState("");
  const [role,setRole] = useState("member");
  const [members,setMembers] = useState([]);
  const [femaleMemberId,setFemaleMemberId] = useState(null);

  const [projects,setProjects] = useState([]);
  const [tasks,setTasks] = useState([]);
  const [announcements,setAnnouncements] = useState([]);
  const [events,setEvents] = useState([]);
  const [studySessions,setStudySessions] = useState([]);
  const [plans,setPlans] = useState([]);
  const [planItems,setPlanItems] = useState([]);
  const [planProgress,setPlanProgress] = useState([]);
  const [healthRecords,setHealthRecords] = useState([]);
  const [dailyStatuses,setDailyStatuses] = useState([]);
  const [cycleRecords,setCycleRecords] = useState([]);
  const [cycleSettings,setCycleSettings] = useState(null);

  const [projectTitle,setProjectTitle] = useState("");
  const [projectDescription,setProjectDescription] = useState("");
  const [projectDate,setProjectDate] = useState(todayISO());
  const [taskTitle,setTaskTitle] = useState("");
  const [taskDate,setTaskDate] = useState(todayISO());
  const [eventTitle,setEventTitle] = useState("");
  const [eventDate,setEventDate] = useState(todayISO());

  const [subject,setSubject] = useState("");
  const [studyMinutes,setStudyMinutes] = useState("25");
  const [studyPart,setStudyPart] = useState("focus");
  const [timerSeconds,setTimerSeconds] = useState(0);
  const [timerRunning,setTimerRunning] = useState(false);

  const [planDate,setPlanDate] = useState(todayISO());
  const [planTitle,setPlanTitle] = useState("برنامه مطالعه روزانه");
  const [planItemTitle,setPlanItemTitle] = useState("");
  const [planSubject,setPlanSubject] = useState("");

  const [healthTitle,setHealthTitle] = useState("");
  const [healthDescription,setHealthDescription] = useState("");
  const [mentalStatus,setMentalStatus] = useState("خوب");
  const [mentalDescription,setMentalDescription] = useState("");

  const [cycleStart,setCycleStart] = useState(todayISO());
  const [cycleLength,setCycleLength] = useState("28");
  const [periodLength,setPeriodLength] = useState("5");

  const user = session?.user;
  const isAdmin = role === "admin";
  const pageTitle = navigation.find(x=>x[0]===page)?.[1] || "NIRA";

  const timerText = `${String(Math.floor(timerSeconds/3600)).padStart(2,"0")}:${String(Math.floor(timerSeconds%3600/60)).padStart(2,"0")}:${String(timerSeconds%60).padStart(2,"0")}`;

  const ownCycle = cycleRecords
    .filter(x=>x.user_id===user?.id)
    .sort((a,b)=>b.start_date.localeCompare(a.start_date))[0];

  const partnerCycle = cycleRecords
    .filter(x=>x.user_id===femaleMemberId)
    .sort((a,b)=>b.start_date.localeCompare(a.start_date))[0];

  const cycleSummary = phaseInfo(partnerCycle,cycleSettings);

  const todayPlan = plans.find(x=>x.plan_date===todayISO());
  const todayItems = planItems.filter(x=>x.plan_id===todayPlan?.id);

  const completedTasks = tasks.filter(x=>x.completed).length;
  const totalStudyMinutes = studySessions.reduce((s,x)=>s+(Number(x.duration_minutes)||0),0);

  useEffect(()=>{
    const t=setInterval(()=>setClock(new Date()),1000);
    return ()=>clearInterval(t);
  },[]);

  useEffect(()=>{
    const saved=localStorage.getItem("nira_preferences");
    if(saved){
      try{
        const p=JSON.parse(saved);
        setDark(!!p.dark);
        setPalette(p.palette||"sage");
      }catch{}
    }
  },[]);

  useEffect(()=>{
    localStorage.setItem("nira_preferences",JSON.stringify({dark,palette}));
  },[dark,palette]);

  useEffect(()=>{
    let mounted=true;
    supabase.auth.getSession().then(({data,error})=>{
      if(!mounted)return;
      if(error)setAuthError(error.message);
      setSession(data?.session||null);
      setAuthLoading(false);
    });
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{
      setSession(next);
      setAuthError("");
    });
    return ()=>{
      mounted=false;
      subscription.unsubscribe();
    };
  },[]);

  useEffect(()=>{
    if(!user)return;
    loadAll();
  },[user?.id]);

  useEffect(()=>{
    if(!timerRunning)return;
    const t=setInterval(()=>setTimerSeconds(s=>s+1),1000);
    return ()=>clearInterval(t);
  },[timerRunning]);

  async function loadAll(){
    if(!user)return;
    setLoading(true);
    setDbError("");

    const roleResult=await supabase.from("workspace_members")
      .select("user_id,role")
      .eq("workspace_id",WORKSPACE_ID);

    if(roleResult.error){
      setDbError("خطای دریافت اعضا: "+roleResult.error.message);
      setLoading(false);
      return;
    }

    const memberRows=roleResult.data||[];
    setMembers(memberRows);
    const mine=memberRows.find(x=>x.user_id===user.id);
    setRole(mine?.role||"member");
    const female=memberRows.find(x=>x.role!=="admin");
    setFemaleMemberId(female?.user_id||null);

    const results=await Promise.all([
      supabase.from("profiles").select("id,display_name").in("id",memberRows.map(x=>x.user_id)),
      supabase.from("projects").select("*").eq("workspace_id",WORKSPACE_ID).order("created_at",{ascending:false}),
      supabase.from("tasks").select("*").eq("workspace_id",WORKSPACE_ID).order("created_at",{ascending:false}),
      supabase.from("announcements").select("*").eq("workspace_id",WORKSPACE_ID).order("created_at",{ascending:false}),
      supabase.from("calendar_events").select("*").eq("workspace_id",WORKSPACE_ID).order("event_date"),
      supabase.from("study_sessions").select("*").eq("workspace_id",WORKSPACE_ID).order("created_at",{ascending:false}),
      supabase.from("study_plans").select("*").eq("workspace_id",WORKSPACE_ID).order("plan_date",{ascending:false}),
      supabase.from("study_plan_items").select("*").eq("workspace_id",WORKSPACE_ID).order("sort_order"),
      supabase.from("study_plan_progress").select("*").eq("workspace_id",WORKSPACE_ID),
      supabase.from("daily_status").select("*").order("status_date",{ascending:false}),
      supabase.from("health_records").select("*").eq("workspace_id",WORKSPACE_ID).order("created_at",{ascending:false}),
      supabase.from("cycle_records").select("*").eq("workspace_id",WORKSPACE_ID).order("start_date",{ascending:false}),
      supabase.from("cycle_settings").select("*").eq("workspace_id",WORKSPACE_ID),
    ]);

    const errors=results.filter(x=>x.error);
    if(errors.length)setDbError(errors.map(x=>x.error.message).join(" | "));

    const [pr,projectsR,tasksR,annR,eventsR,sessionsR,plansR,itemsR,progressR,statusR,healthR,cyclesR,settingsR]=results;

    setProfile(pr.data?.find(x=>x.id===user.id)||null);
    setDisplayName(pr.data?.find(x=>x.id===user.id)?.display_name||user.email?.split("@")[0]||"عضو نیرا");
    setProjects(projectsR.data||[]);
    setTasks(tasksR.data||[]);
    setAnnouncements(annR.data||[]);
    setEvents(eventsR.data||[]);
    setStudySessions(sessionsR.data||[]);
    setPlans(plansR.data||[]);
    setPlanItems(itemsR.data||[]);
    setPlanProgress(progressR.data||[]);
    setDailyStatuses(statusR.data||[]);
    setHealthRecords(healthR.data||[]);
    setCycleRecords(cyclesR.data||[]);

    const partnerSettings=(settingsR.data||[]).find(x=>x.user_id===female?.user_id);
    setCycleSettings(partnerSettings||null);
    setCycleLength(String(partnerSettings?.cycle_length||28));
    setPeriodLength(String(partnerSettings?.period_length||5));
    setLoading(false);
  }

  async function signIn(e){
    e.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
    if(error)setAuthError(error.message);
    setAuthBusy(false);
  }

  async function signOut(){
    const {error}=await supabase.auth.signOut();
    if(error)setNotice("خروج ناموفق بود: "+error.message);
    else{
      setPage("overview");
      setPassword("");
    }
  }

  async function saveProfile(e){
    e.preventDefault();
    const {data,error}=await supabase.from("profiles").upsert({
      id:user.id,
      display_name:displayName.trim()
    },{onConflict:"id"}).select().single();
    if(error){setNotice("ذخیره پروفایل ناموفق بود: "+error.message);return;}
    setProfile(data);
    setNotice("پروفایل ذخیره شد.");
    loadAll();
  }

  async function addProject(e){
    e.preventDefault();
    if(!projectTitle.trim())return;
    const {error}=await supabase.from("projects").insert({
      workspace_id:WORKSPACE_ID,
      user_id:user.id,
      title:projectTitle.trim(),
      description:projectDescription.trim(),
      project_date:projectDate||null,
      status:"active",
      progress:0
    });
    if(error){setNotice("ثبت پروژه ناموفق بود: "+error.message);return;}
    setProjectTitle("");
    setProjectDescription("");
    setNotice("پروژه اضافه شد.");
    loadAll();
  }

  async function editProject(p){
    const title=prompt("عنوان پروژه:",p.title);
    if(title===null)return;
    const description=prompt("توضیحات پروژه:",p.description||"");
    if(description===null)return;
    const {error}=await supabase.from("projects").update({title:title.trim(),description}).eq("id",p.id);
    if(error){setNotice(error.message);return;}
    setNotice("پروژه ویرایش شد.");
    loadAll();
  }

  async function deleteProject(p){
    if(!confirm("پروژه حذف شود؟"))return;
    const {error}=await supabase.from("projects").delete().eq("id",p.id);
    if(error){setNotice(error.message);return;}
    setNotice("پروژه حذف شد.");
    loadAll();
  }

  async function addTask(e){
    e.preventDefault();
    if(!taskTitle.trim())return;
    const {error}=await supabase.from("tasks").insert({
      workspace_id:WORKSPACE_ID,
      user_id:user.id,
      title:taskTitle.trim(),
      due_date:taskDate||null,
      completed:false
    });
    if(error){setNotice("ثبت وظیفه ناموفق بود: "+error.message);return;}
    setTaskTitle("");
    setNotice("وظیفه اضافه شد.");
    loadAll();
  }

  async function toggleTask(task){
    const {error}=await supabase.from("tasks").update({completed:!task.completed}).eq("id",task.id);
    if(error){setNotice(error.message);return;}
    setTasks(old=>old.map(x=>x.id===task.id?{...x,completed:!task.completed}:x));
  }

  async function deleteTask(task){
    if(!confirm("این وظیفه حذف شود؟"))return;
    const {error}=await supabase.from("tasks").delete().eq("id",task.id);
    if(error){setNotice(error.message);return;}
    loadAll();
  }

  async function addEvent(e){
    e.preventDefault();
    if(!eventTitle.trim())return;
    const {error}=await supabase.from("calendar_events").insert({
      workspace_id:WORKSPACE_ID,
      user_id:user.id,
      title:eventTitle.trim(),
      event_date:eventDate,
      source_type:"manual"
    });
    if(error){setNotice(error.message);return;}
    setEventTitle("");
    setNotice("رویداد ثبت شد.");
    loadAll();
  }

  async function addAnnouncement(e){
    e.preventDefault();
    if(!isAdmin)return;
    const text=prompt("متن پیام کوتاه داشبورد را وارد کن:");
    if(!text?.trim())return;
    const {error}=await supabase.from("announcements").insert({
      workspace_id:WORKSPACE_ID,
      user_id:user.id,
      title:"پیام نیرا",
      message:text.trim(),
      publish_date:todayISO()
    });
    if(error){setNotice(error.message);return;}
    setNotice("پیام داشبورد منتشر شد.");
    loadAll();
  }

  async function addStudySession(){
    if(!subject.trim()){setNotice("نام درس را وارد کن.");return;}
    const duration=Math.max(1,Math.round(timerSeconds/60)||Number(studyMinutes)||25);
    const {error}=await supabase.from("study_sessions").insert({
      workspace_id:WORKSPACE_ID,
      user_id:user.id,
      subject_title:subject.trim(),
      duration_minutes:duration,
      part_type:studyPart,
      session_date:todayISO()
    });
    if(error){setNotice("ثبت جلسه ناموفق بود: "+error.message);return;}
    setTimerRunning(false);
    setTimerSeconds(0);
    setNotice("جلسه مطالعه ثبت شد.");
    loadAll();
  }

  async function editStudySession(item){
    const title=prompt("نام درس:",item.subject_title||"");
    if(title===null)return;
    const minutes=prompt("مدت به دقیقه:",String(item.duration_minutes));
    if(minutes===null)return;
    const {error}=await supabase.from("study_sessions").update({
      subject_title:title.trim(),
      duration_minutes:Math.max(1,Number(minutes)||1)
    }).eq("id",item.id);
    if(error){setNotice(error.message);return;}
    loadAll();
  }

  async function deleteStudySession(item){
    if(!confirm("جلسه مطالعه حذف شود؟"))return;
    const {error}=await supabase.from("study_sessions").delete().eq("id",item.id);
    if(error){setNotice(error.message);return;}
    loadAll();
  }

  async function addPlanItem(e){
    e.preventDefault();
    if(!isAdmin||!planItemTitle.trim())return;
    let plan=plans.find(x=>x.plan_date===planDate);
    if(!plan){
      const {data,error}=await supabase.from("study_plans").insert({
        workspace_id:WORKSPACE_ID,
        created_by:user.id,
        plan_date:planDate,
        title:planTitle.trim()
      }).select().single();
      if(error){setNotice("ساخت برنامه ناموفق بود: "+error.message);return;}
      plan=data;
    }
    const {error}=await supabase.from("study_plan_items").insert({
      plan_id:plan.id,
      workspace_id:WORKSPACE_ID,
      title:planItemTitle.trim(),
      subject_title:planSubject.trim()||null,
      sort_order:planItems.length+1
    });
    if(error){setNotice("افزودن مورد برنامه ناموفق بود: "+error.message);return;}
    setPlanItemTitle("");
    setPlanSubject("");
    setNotice("مورد به برنامه مطالعاتی اضافه شد.");
    loadAll();
  }

  async function togglePlanItem(item){
    const existing=planProgress.find(x=>x.item_id===item.id&&x.user_id===user.id);
    let result;
    if(existing){
      result=await supabase.from("study_plan_progress").update({
        completed:!existing.completed
      }).eq("id",existing.id);
    }else{
      result=await supabase.from("study_plan_progress").insert({
        item_id:item.id,
        workspace_id:WORKSPACE_ID,
        user_id:user.id,
        completed:true
      });
    }
    if(result.error){setNotice("ثبت پیشرفت ناموفق بود: "+result.error.message);return;}
    loadAll();
  }

  async function deletePlanItem(item){
    if(!isAdmin||!confirm("این مورد از برنامه حذف شود؟"))return;
    const {error}=await supabase.from("study_plan_items").delete().eq("id",item.id);
    if(error){setNotice(error.message);return;}
    loadAll();
  }

  async function saveMentalStatus(e){
    e.preventDefault();
    const {error}=await supabase.from("daily_status").insert({
      user_id:user.id,
      status:mentalStatus,
      description:mentalDescription.trim(),
      status_date:todayISO()
    });
    if(error){setNotice("ثبت وضعیت روحی ناموفق بود: "+error.message);return;}
    setMentalDescription("");
    setNotice("وضعیت روحی ثبت شد.");
    loadAll();
  }

  async function addHealthRecord(e){
    e.preventDefault();
    if(!healthTitle.trim())return;
    const {error}=await supabase.from("health_records").insert({
      workspace_id:WORKSPACE_ID,
      user_id:user.id,
      title:healthTitle.trim(),
      description:healthDescription.trim()
    });
    if(error){setNotice("ثبت وضعیت جسمی ناموفق بود: "+error.message);return;}
    setHealthTitle("");
    setHealthDescription("");
    setNotice("وضعیت جسمی ثبت شد.");
    loadAll();
  }

  async function deleteHealthRecord(item){
    if(!confirm("این مورد حذف شود؟"))return;
    const {error}=await supabase.from("health_records").delete().eq("id",item.id);
    if(error){setNotice(error.message);return;}
    loadAll();
  }

  async function saveCycleSettings(e){
    e.preventDefault();
    if(user.id!==femaleMemberId){setNotice("فقط عضو دوم می‌تواند تنظیمات چرخه را تغییر دهد.");return;}
    const values={
      cycle_length:Math.max(20,Math.min(45,Number(cycleLength)||28)),
      period_length:Math.max(2,Math.min(10,Number(periodLength)||5))
    };
    const existing=cycleSettings?.user_id===user.id;
    let result;
    if(existing){
      result=await supabase.from("cycle_settings").update({...values,updated_at:new Date().toISOString()}).eq("id",cycleSettings.id);
    }else{
      result=await supabase.from("cycle_settings").insert({
        workspace_id:WORKSPACE_ID,user_id:user.id,...values
      });
    }
    if(result.error){setNotice("ذخیره تنظیمات چرخه ناموفق بود: "+result.error.message);return;}
    setNotice("تنظیمات چرخه ذخیره شد.");
    loadAll();
  }

  async function addCycleRecord(e){
    e.preventDefault();
    if(user.id!==femaleMemberId){setNotice("فقط عضو دوم می‌تواند اطلاعات چرخه را ثبت کند.");return;}
    const {error}=await supabase.from("cycle_records").insert({
      workspace_id:WORKSPACE_ID,
      user_id:user.id,
      start_date:cycleStart
    });
    if(error){setNotice("ثبت تاریخ شروع قاعدگی ناموفق بود: "+error.message);return;}
    setNotice("تاریخ شروع چرخه ثبت شد.");
    loadAll();
  }

  async function deleteCycleRecord(record){
    if(user.id!==femaleMemberId||!confirm("این تاریخ حذف شود؟"))return;
    const {error}=await supabase.from("cycle_records").delete().eq("id",record.id);
    if(error){setNotice(error.message);return;}
    loadAll();
  }

  const calendarItems=[
    ...events.map(x=>({date:x.event_date,title:x.title,type:"رویداد"})),
    ...projects.filter(x=>x.project_date).map(x=>({date:x.project_date,title:x.title,type:"پروژه"})),
    ...tasks.filter(x=>x.due_date).map(x=>({date:x.due_date,title:x.title,type:"وظیفه"})),
    ...plans.map(x=>({date:x.plan_date,title:x.title||"برنامه مطالعه",type:"برنامه مطالعاتی"}))
  ].sort((a,b)=>a.date.localeCompare(b.date));

  if(authLoading)return <div className="loading-screen" dir="rtl"><div className="loading-mark">N</div><p>در حال آماده‌سازی فضای NIRA...</p></div>;

  if(!user)return (
    <div className="login-screen" dir="rtl">
      <div className="login-decoration decoration-one"/>
      <div className="login-decoration decoration-two"/>
      <form className="login-card" onSubmit={signIn}>
        <div className="login-brand"><div className="brand-mark">N</div><span>NIRA</span></div>
        <div className="login-welcome"><span className="eyebrow">YOUR SHARED SPACE</span><h1>به نیرا خوش آمدید</h1><p>فضای مشترک شما برای برنامه‌ریزی، رشد و ساختن روزهای بهتر.</p></div>
        <label>ایمیل<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label>
        <label>رمز عبور<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label>
        {authError&&<div className="error-message">{authError}</div>}
        <button className="primary-button login-submit" disabled={authBusy}>{authBusy?"در حال ورود...":"ورود به فضای نیرا"}</button>
        <div className="login-footer">این فضا به‌صورت خصوصی برای اعضای NIRA ساخته شده است.</div>
      </form>
    </div>
  );

  return (
    <div className={`app ${dark?"dark":""} palette-${palette}`} dir="rtl">
      {menuOpen&&<button className="mobile-backdrop" onClick={()=>setMenuOpen(false)} aria-label="بستن منو"/>}
      <aside className={`sidebar ${menuOpen?"sidebar-open":""}`}>
        <div className="brand">
          <div className="brand-mark">N</div>
          <div><strong>NIRA</strong><span>فضای مشترک شما</span></div>
          <button className="mobile-close" onClick={()=>setMenuOpen(false)}>×</button>
        </div>
        <div className="workspace-label">فضای کاری</div>
        <nav>
          {navigation.map(([key,title,icon])=><button key={key} className={`nav-item ${page===key?"active":""}`} onClick={()=>{setPage(key);setMenuOpen(false);}}>
            <span className="nav-icon">{icon}</span>{title}
          </button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="member-row"><div className="avatar">{(displayName||"ن")[0]}</div><div><b>{displayName||"عضو نیرا"}</b><small>{isAdmin?"مدیر فضای مشترک":"عضو فضای مشترک"}</small></div></div>
          <button className="settings-button logout-button" onClick={signOut}>↪ خروج از حساب</button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-right">
            <button className="menu-toggle" onClick={()=>setMenuOpen(true)}>☰</button>
            <div className="breadcrumb">NIRA <span>/</span> {pageTitle}</div>
          </div>
          <div className="top-actions">
            <div className="clock-area"><strong>{faClock(clock)}</strong><span>{new Intl.DateTimeFormat("fa-IR-u-ca-persian",{weekday:"long",year:"numeric",month:"long",day:"numeric"}).format(clock)}</span></div>
            <button className="icon-button" onClick={()=>setDark(!dark)}>{dark?"☀":"☾"}</button>
            <div className="avatar top-avatar">{(displayName||"ن")[0]}</div>
          </div>
        </header>

        <div className="content">
          {notice&&<div className="notice-bar"><span>{notice}</span><button onClick={()=>setNotice("")}>×</button></div>}
          {dbError&&<div className="error-message database-error">خطای دریافت اطلاعات: {dbError}</div>}

          {page==="overview"&&<>
            <section className="welcome-row">
              <div><div className="eyebrow">YOUR SPACE, YOUR STORY</div><h1>سلام، {displayName} <span>✦</span></h1><p>امروز برای ساختن یک روز خوب آماده‌ای؟</p></div>
              <button className="primary-button" onClick={loadAll}>↻ به‌روزرسانی</button>
            </section>

            <section className="stats-grid">
              <StatCard title="پروژه‌ها" value={projects.length} icon="▦"/>
              <StatCard title="وظایف انجام‌شده" value={completedTasks} icon="✓"/>
              <StatCard title="جلسات مطالعه" value={studySessions.length} icon="◷"/>
              <StatCard title="دقایق مطالعه" value={totalStudyMinutes} icon="⌁"/>
            </section>

            {announcements[0]&&<div className="panel announcement-strip"><b>{announcements[0].title||"پیام نیرا"}</b><p>{announcements[0].message}</p><small>{faDate(announcements[0].publish_date)}</small></div>}
            {isAdmin&&<button className="text-button announcement-create" onClick={addAnnouncement}>＋ ثبت پیام کوتاه داشبورد</button>}

            <section className="dashboard-grid">
              <div className="panel">
                <div className="panel-heading"><div><h2>برنامه مطالعه امروز</h2><p>برنامه مشترک و پیشرفت هر دو نفر</p></div><button className="text-button" onClick={()=>setPage("study")}>مشاهده</button></div>
                {todayItems.length?todayItems.map(item=>{
                  const progress=planProgress.filter(x=>x.item_id===item.id);
                  const mine=progress.find(x=>x.user_id===user.id)?.completed;
                  return <div className="plan-row" key={item.id}>
                    <label className="plan-check"><input type="checkbox" checked={!!mine} onChange={()=>togglePlanItem(item)}/><span><b>{item.title}</b><small>{item.subject_title||"بدون عنوان درس"}</small></span></label>
                    <small>انجام‌شده: {progress.filter(x=>x.completed).length} از {members.length}</small>
                  </div>;
                }):<EmptyState text="برای امروز برنامه‌ای ثبت نشده است."/>}
              </div>

              <div className="panel">
                <div className="panel-heading"><div><h2>وضعیت چرخه قاعدگی</h2><p>خلاصه وضعیت عضو دوم</p></div><span className="soft-badge">خصوصی</span></div>
                {cycleSummary?<div className="cycle-summary">
                  <h3>{cycleSummary.phase}</h3>
                  <p>روز {cycleSummary.day} چرخه</p>
                  <small>شروع احتمالی دوره بعد: {faDate(cycleSummary.next)}</small>
                  <small>تخمک‌گذاری تخمینی: {faDate(cycleSummary.ovulationDate)}</small>
                  <p className="helper-text">این محاسبات تخمینی هستند و برای تشخیص پزشکی یا پیشگیری از بارداری قابل اتکا نیستند.</p>
                </div>:<EmptyState text="هنوز اطلاعات چرخه عضو دوم ثبت نشده است."/>}
              </div>

              <div className="panel">
                <div className="panel-heading"><div><h2>تایمر مطالعه</h2><p>زمان مطالعه‌ات را ثبت کن</p></div><span className="soft-badge">تایمر آزاد</span></div>
                <div className="timer-display">{timerText}</div>
                <div className="timer-fields">
                  <label>نام درس<input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="مثلاً زیست‌شناسی"/></label>
                  <label>نوع جلسه<select value={studyPart} onChange={e=>setStudyPart(e.target.value)}><option value="focus">مطالعه</option><option value="break">استراحت</option><option value="review">مرور</option></select></label>
                </div>
                <div className="timer-actions">
                  <button className="primary-button" onClick={()=>setTimerRunning(!timerRunning)}>{timerRunning?"توقف":"شروع"}</button>
                  <button className="secondary-button" onClick={()=>{setTimerRunning(false);setTimerSeconds(0);}}>بازنشانی</button>
                  <button className="secondary-button" onClick={addStudySession}>ثبت جلسه</button>
                </div>
              </div>

              <div className="panel">
                <div className="panel-heading"><div><h2>پروژه‌های فعال</h2><p>مسیرهایی که با هم پیش می‌برید</p></div><button className="text-button" onClick={()=>setPage("projects")}>مشاهده همه</button></div>
                <ProjectList projects={projects.slice(0,4)} onEdit={editProject} onDelete={deleteProject}/>
              </div>
            </section>
          </>}

          {page==="projects"&&<PageSection title="پروژه‌ها" description="پروژه‌های فضای مشترک NIRA">
            <div className="panel">
              <form className="stack-form" onSubmit={addProject}>
                <input value={projectTitle} onChange={e=>setProjectTitle(e.target.value)} placeholder="نام پروژه جدید" required/>
                <textarea value={projectDescription} onChange={e=>setProjectDescription(e.target.value)} placeholder="توضیحات پروژه"/>
                <label>تاریخ پروژه<input type="date" value={projectDate} onChange={e=>setProjectDate(e.target.value)}/></label>
                <button className="primary-button">افزودن پروژه</button>
              </form>
              <ProjectList projects={projects} onEdit={editProject} onDelete={deleteProject}/>
              {!projects.length&&<EmptyState text="هنوز پروژه‌ای ثبت نشده است."/>}
            </div>
          </PageSection>}

          {page==="tasks"&&<PageSection title="وظایف" description="کارهای روزانه و برنامه‌های مشترک">
            <div className="panel">
              <form className="inline-form" onSubmit={addTask}>
                <input value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="عنوان وظیفه" required/>
                <input type="date" value={taskDate} onChange={e=>setTaskDate(e.target.value)}/>
                <button className="primary-button">افزودن</button>
              </form>
              <TaskList tasks={tasks} onToggle={toggleTask} onDelete={deleteTask}/>
              {!tasks.length&&<EmptyState text="هنوز وظیفه‌ای ثبت نشده است."/>}
            </div>
          </PageSection>}

          {page==="calendar"&&<PageSection title="تقویم نیرا" description="رویدادها، پروژه‌ها، وظایف و برنامه‌های مطالعاتی">
            <div className="panel">
              <form className="inline-form" onSubmit={addEvent}>
                <input value={eventTitle} onChange={e=>setEventTitle(e.target.value)} placeholder="عنوان رویداد" required/>
                <input type="date" value={eventDate} onChange={e=>setEventDate(e.target.value)} required/>
                <button className="primary-button">ثبت رویداد</button>
              </form>
              <div className="event-list">{calendarItems.map((item,i)=><div className="event-item" key={`${item.type}-${i}`}>
                <div className="event-date">{faDate(item.date)}</div><div><b>{item.title}</b><small>{item.type}</small></div>
              </div>)}
              {!calendarItems.length&&<EmptyState text="هنوز موردی در تقویم نیست."/>}</div>
            </div>
          </PageSection>}

          {page==="study"&&<PageSection title="مطالعه و درس" description="برنامه روزانه، پیشرفت مشترک و گزارش مطالعه">
            <div className="panel">
              <h2>تایمر مطالعه</h2>
              <div className="timer-display">{timerText}</div>
              <div className="timer-fields">
                <label>نام درس<input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="نام درس"/></label>
                <label>مدت پیش‌فرض به دقیقه<input type="number" min="1" value={studyMinutes} onChange={e=>setStudyMinutes(e.target.value)}/></label>
                <label>نوع جلسه<select value={studyPart} onChange={e=>setStudyPart(e.target.value)}><option value="focus">مطالعه</option><option value="break">استراحت</option><option value="review">مرور</option></select></label>
              </div>
              <div className="timer-actions">
                <button className="primary-button" onClick={()=>setTimerRunning(!timerRunning)}>{timerRunning?"توقف":"شروع"}</button>
                <button className="secondary-button" onClick={()=>{setTimerRunning(false);setTimerSeconds(0);}}>بازنشانی</button>
                <button className="secondary-button" onClick={addStudySession}>ثبت جلسه</button>
              </div>
            </div>

            <div className="panel">
              <div className="panel-heading"><div><h2>برنامه مطالعاتی روزانه</h2><p>ایجاد برنامه توسط ادمین، ثبت پیشرفت جداگانه توسط هر نفر</p></div></div>
              {isAdmin&&<form className="stack-form" onSubmit={addPlanItem}>
                <label>تاریخ برنامه<input type="date" value={planDate} onChange={e=>setPlanDate(e.target.value)}/></label>
                <input value={planTitle} onChange={e=>setPlanTitle(e.target.value)} placeholder="عنوان برنامه"/>
                <input value={planSubject} onChange={e=>setPlanSubject(e.target.value)} placeholder="نام درس (اختیاری)"/>
                <input value={planItemTitle} onChange={e=>setPlanItemTitle(e.target.value)} placeholder="عنوان فعالیت یا مبحث" required/>
                <button className="primary-button">افزودن به برنامه</button>
              </form>}
              {plans.map(plan=><div className="plan-block" key={plan.id}>
                <h3>{faDate(plan.plan_date)} — {plan.title}</h3>
                {planItems.filter(x=>x.plan_id===plan.id).map(item=>{
                  const rows=planProgress.filter(x=>x.item_id===item.id);
                  const mine=rows.find(x=>x.user_id===user.id)?.completed;
                  return <div className="plan-row" key={item.id}>
                    <label className="plan-check"><input type="checkbox" checked={!!mine} onChange={()=>togglePlanItem(item)}/><span><b>{item.title}</b><small>{item.subject_title||"بدون عنوان درس"}</small></span></label>
                    <small>{rows.filter(x=>x.completed).length} از {members.length} نفر</small>
                    {isAdmin&&<button className="text-button" onClick={()=>deletePlanItem(item)}>حذف</button>}
                  </div>;
                })}
              </div>)}
              {!plans.length&&<EmptyState text="هنوز برنامه مطالعاتی ثبت نشده است."/>}
            </div>

            <div className="panel">
              <h2>جلسات مطالعه</h2>
              <div className="session-list">{studySessions.map(item=><div className="event-item" key={item.id}>
                <div className="event-date">{item.duration_minutes} دقیقه</div>
                <div><b>{item.subject_title||"جلسه مطالعه"}</b><small>{faDate(item.session_date)}</small></div>
                <button className="text-button" onClick={()=>editStudySession(item)}>ویرایش</button>
                <button className="text-button" onClick={()=>deleteStudySession(item)}>حذف</button>
              </div>)}
              {!studySessions.length&&<EmptyState text="هنوز جلسه‌ای ثبت نشده است."/>}</div>
            </div>
          </PageSection>}

          {page==="health"&&<PageSection title="سلامت" description="وضعیت روحی و جسمی اعضای فضای مشترک">
            <div className="panel">
              <h2>وضعیت روحی من</h2>
              <form className="stack-form" onSubmit={saveMentalStatus}>
                <label>حال امروز<select value={mentalStatus} onChange={e=>setMentalStatus(e.target.value)}><option>عالی</option><option>خوب</option><option>معمولی</option><option>خسته</option><option>ناراحت</option><option>پراسترس</option></select></label>
                <textarea value={mentalDescription} onChange={e=>setMentalDescription(e.target.value)} placeholder="اگر دوست داری توضیح بیشتری بنویس..."/>
                <button className="primary-button">ثبت وضعیت روحی</button>
              </form>
            </div>

            <div className="panel">
              <h2>وضعیت جسمی من</h2>
              <form className="stack-form" onSubmit={addHealthRecord}>
                <input value={healthTitle} onChange={e=>setHealthTitle(e.target.value)} placeholder="عنوان وضعیت جسمی" required/>
                <textarea value={healthDescription} onChange={e=>setHealthDescription(e.target.value)} placeholder="توضیحات"/>
                <button className="primary-button">ثبت وضعیت جسمی</button>
              </form>
              {healthRecords.filter(x=>x.user_id===user.id).map(item=><div className="event-item" key={item.id}>
                <div><b>{item.title}</b><small>{item.description}</small></div>
                <button className="text-button" onClick={()=>deleteHealthRecord(item)}>حذف</button>
              </div>)}
            </div>

            {user.id===femaleMemberId&&<div className="panel">
              <h2>چرخه قاعدگی من</h2>
              <p className="helper-text">اطلاعات چرخه فقط توسط خودت قابل ثبت و مدیریت است. محاسبات صرفاً تخمینی هستند.</p>
              <form className="stack-form" onSubmit={saveCycleSettings}>
                <label>میانگین طول چرخه (روز)<input type="number" min="20" max="45" value={cycleLength} onChange={e=>setCycleLength(e.target.value)}/></label>
                <label>مدت قاعدگی (روز)<input type="number" min="2" max="10" value={periodLength} onChange={e=>setPeriodLength(e.target.value)}/></label>
                <button className="secondary-button">ذخیره تنظیمات چرخه</button>
              </form>
              <form className="inline-form" onSubmit={addCycleRecord}>
                <label>تاریخ شروع قاعدگی<input type="date" value={cycleStart} onChange={e=>setCycleStart(e.target.value)}/></label>
                <button className="primary-button">ثبت تاریخ شروع</button>
              </form>
              {ownCycle&&<div className="cycle-summary">
                <h3>{phaseInfo(ownCycle,cycleSettings)?.phase}</h3>
                <p>روز {phaseInfo(ownCycle,cycleSettings)?.day} چرخه</p>
                <small>شروع احتمالی دوره بعد: {faDate(phaseInfo(ownCycle,cycleSettings)?.next)}</small>
              </div>}
              {cycleRecords.filter(x=>x.user_id===user.id).map(record=><div className="event-item" key={record.id}>
                <div><b>شروع چرخه: {faDate(record.start_date)}</b></div>
                <button className="text-button" onClick={()=>deleteCycleRecord(record)}>حذف</button>
              </div>)}
            </div>}

            <div className="panel">
              <h2>وضعیت‌های ثبت‌شده اعضا</h2>
              {dailyStatuses.slice(0,10).map(item=><div className="event-item" key={item.id}>
                <div><b>{members.find(x=>x.user_id===item.user_id)?.role==="admin"?"ادمین":"عضو دوم"} — {item.status}</b><small>{faDate(item.status_date)} {item.description}</small></div>
              </div>)}
              {!dailyStatuses.length&&<EmptyState text="هنوز وضعیت روحی ثبت نشده است."/>}
            </div>
          </PageSection>}

          {page==="profile"&&<PageSection title="پروفایل من" description="اطلاعات حساب کاربری و ظاهر شخصی">
            <div className="panel profile-panel">
              <div className="profile-heading"><div className="avatar profile-avatar">{(displayName||"ن")[0]}</div><div><h2>{displayName}</h2><p>{user.email}</p></div></div>
              <form className="stack-form" onSubmit={saveProfile}>
                <label>نام نمایشی<input value={displayName} onChange={e=>setDisplayName(e.target.value)} required/></label>
                <button className="primary-button">ذخیره پروفایل</button>
              </form>
              <h2>رنگ‌بندی سایت</h2>
              <div className="palette-grid">{palettes.map(([key,title,color])=><button key={key} className={`palette-option ${palette===key?"chosen":""}`} onClick={()=>setPalette(key)}><span className="palette-swatch" style={{background:color}}/><b>{title}</b></button>)}</div>
              <div className="theme-row"><b>حالت تاریک</b><button className="secondary-button" onClick={()=>setDark(!dark)}>{dark?"روشن":"تاریک"}</button></div>
              <button className="logout-button" onClick={signOut}>خروج از حساب کاربری</button>
            </div>
          </PageSection>}

          {page==="settings"&&<PageSection title="تنظیمات" description="شخصی‌سازی تجربه کاربری">
            <div className="panel settings-panel">
              <h2>انتخاب تم رنگی</h2>
              <div className="palette-grid">{palettes.map(([key,title,color])=><button key={key} className={`palette-option ${palette===key?"chosen":""}`} onClick={()=>setPalette(key)}><span className="palette-swatch" style={{background:color}}/><b>{title}</b></button>)}</div>
              <div className="theme-row"><div><b>حالت تاریک</b><small>تغییر ظاهر روشن و تاریک</small></div><button className="secondary-button" onClick={()=>setDark(!dark)}>{dark?"روشن":"تاریک"}</button></div>
              <button className="logout-button" onClick={signOut}>↪ خروج از حساب</button>
            </div>
          </PageSection>}

          {loading&&<div className="loading-inline">در حال دریافت اطلاعات...</div>}
        </div>
        <footer className="footer">NIRA <span>•</span> فضای مشترک شما</footer>
      </main>
    </div>
  );
}

function StatCard({title,value,icon}){
  return <div className="stat-card"><div className="stat-top"><span>{title}</span><i>{icon}</i></div><strong>{value}</strong></div>;
}

function PageSection({title,description,children}){
  return <><div className="section-title"><h1>{title}</h1><p>{description}</p></div>{children}</>;
}

function EmptyState({text}){
  return <div className="empty-state"><p>{text}</p></div>;
}

function TaskList({tasks,onToggle,onDelete}){
  return <div className="task-list">{tasks.map(task=><div className={`task ${task.completed?"completed":""}`} key={task.id}>
    <button className="task-main" onClick={()=>onToggle(task)}><span className="check">{task.completed?"✓":""}</span><span className="task-copy"><b>{task.title}</b><small>{task.due_date?faDate(task.due_date):"بدون تاریخ"}</small></span></button>
    <button className="text-button" onClick={()=>onDelete(task)}>حذف</button>
  </div>)}</div>;
}

function ProjectList({projects,onEdit,onDelete}){
  return <div className="project-list">{projects.map(project=><div className="project-item" key={project.id}>
    <div className="project-top"><b>{project.title}</b><span className="soft-badge">{project.status||"فعال"}</span></div>
    <p>{project.description||"بدون توضیحات"}</p>
    {project.project_date&&<small>{faDate(project.project_date)}</small>}
    <div className="progress-track"><span style={{width:`${Math.min(100,Math.max(0,project.progress||0))}%`}}/></div>
    <small>{project.progress||0}% پیشرفت</small>
    <div className="project-actions"><button className="text-button" onClick={()=>onEdit(project)}>ویرایش</button><button className="text-button" onClick={()=>onDelete(project)}>حذف</button></div>
  </div>)}</div>;
}

export default App;
