
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import "./App.css";
const WORKSPACE_ID = "637391ae-9d33-4690-945d-33a024fd0204";
const navItems = [
  ["overview", "داشبورد", "⌂"],
  ["projects", "پروژه‌ها", "▦"],
  ["tasks", "وظایف", "☷"],
  ["calendar", "تقویم", "▦"],
  ["study", "مطالعه و درس", "✎"],
  ["health", "سلامتی", "♡"],
  ["profile", "پروفایل", "◉"],
];
const palettes = [
  ["sage", "سبز آرام", "#829b87"],
  ["lavender", "یاسی", "#9888b5"],
  ["ocean", "اقیانوسی", "#668fa5"],
  ["rose", "رز", "#bd8290"],
  ["sand", "شنی", "#b39a75"],
  ["olive", "زیتونی", "#89936b"],
  ["sky", "آسمانی", "#78a5bd"],
  ["peach", "هلویی", "#c58e76"],
  ["mint", "نعنایی", "#72a99a"],
  ["plum", "آلویی", "#967b9e"],
];
const todayISO = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};
const jalali = (value) => {
  if (!value) return "—";
  const parts = String(value).slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return "—";
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12));
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
};
const errorText = (error) => error?.message || "خطای نامشخص";
function Panel({ title, children, action }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <h3>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Empty({ children = "هنوز اطلاعاتی ثبت نشده است." }) {
  return <div className="empty-state">{children}</div>;
}
export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [page, setPage] = useState("overview");
  const [dark, setDark] = useState(localStorage.getItem("nira-dark") === "true");
  const [palette, setPalette] = useState(localStorage.getItem("nira-palette") || "sage");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [members, setMembers] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [memberDebug, setMemberDebug] = useState("در حال بررسی...");
  const [cycleUserId, setCycleUserId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [plans, setPlans] = useState([]);
  const [planItems, setPlanItems] = useState([]);
  const [progress, setProgress] = useState([]);
  const [healthRecords, setHealthRecords] = useState([]);
  const [dailyStatuses, setDailyStatuses] = useState([]);
  const [cycleRecords, setCycleRecords] = useState([]);
  const [cycleSettings, setCycleSettings] = useState(null);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [projectDate, setProjectDate] = useState(todayISO());
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDate, setTaskDate] = useState(todayISO());
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(todayISO());
  const [studyTitle, setStudyTitle] = useState("");
  const [studyDate, setStudyDate] = useState(todayISO());
  const [studyMinutes, setStudyMinutes] = useState("25");
  const [partType, setPartType] = useState("focus");
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [planTitle, setPlanTitle] = useState("");
  const [planDate, setPlanDate] = useState(todayISO());
  const [planItemTitle, setPlanItemTitle] = useState("");
  const [healthTitle, setHealthTitle] = useState("");
  const [healthDescription, setHealthDescription] = useState("");
  const [mentalStatus, setMentalStatus] = useState("خوب");
  const [mentalDescription, setMentalDescription] = useState("");
  const [cycleStart, setCycleStart] = useState(todayISO());
  const [cycleLength, setCycleLength] = useState("28");
  const [periodLength, setPeriodLength] = useState("5");
  const [displayName, setDisplayName] = useState("");
  const currentUserId = session?.user?.id;
  const say = (message) => {
    setNotice(message);
    setError("");
  };
  const fail = (message) => {
    setError(message);
    setNotice("");
  };
  const loadData = useCallback(async (uid) => {
    if (!uid) return;
    setLoading(true);
    setError("");
    setMemberDebug("در حال دریافت اطلاعات اعضا از Supabase...");
    try {
      const memberResult = await supabase
        .from("workspace_members")
        .select("workspace_id,user_id,role")
        .eq("workspace_id", WORKSPACE_ID);
      if (memberResult.error) {
        setMemberDebug("خطای دریافت اعضا:\n" + memberResult.error.message);
        throw memberResult.error;
      }
      const memberRows = memberResult.data || [];
      setMembers(memberRows);
      const normalizedUid = String(uid).trim().toLowerCase();
      const myMembership = memberRows.find((m) =>
        String(m.user_id || "").trim().toLowerCase() === normalizedUid
      );
      const normalizedRole = String(myMembership?.role || "").trim().toLowerCase();
      const admin = normalizedRole === "admin";
      setIsAdmin(admin);
      setMemberDebug(JSON.stringify({
        تعداد_اعضا: memberRows.length,
        شناسه_کاربر_فعلی: uid,
        عضویت_پیداشده: myMembership || null,
        نقش_دریافت_شده: myMembership?.role || "پیدا نشد",
        نقش_پس_از_تبدیل: normalizedRole || "خالی",
        ادمین_تشخیص_داده_شد: admin,
        اعضا: memberRows.map((m) => ({
          user_id: m.user_id,
          role: m.role,
          workspace_id: m.workspace_id
        }))
      }, null, 2));
      const otherMember = memberRows.find((m) => m.role !== "admin");
      setCycleUserId(otherMember?.user_id || null);
      const profileIds = memberRows.map((m) => m.user_id);
      const profileResult = profileIds.length
        ? await supabase.from("profiles").select("id,display_name").in("id", profileIds)
        : { data: [], error: null };
      if (!profileResult.error) {
        const mine = (profileResult.data || []).find((p) => p.id === uid);
        setProfile(mine || null);
        setDisplayName(mine?.display_name || "");
      }
      const results = await Promise.all([
        supabase.from("projects").select("*").eq("workspace_id", WORKSPACE_ID).order("created_at", { ascending: false }),
        supabase.from("tasks").select("*").eq("workspace_id", WORKSPACE_ID).order("created_at", { ascending: false }),
        supabase.from("calendar_events").select("*").eq("workspace_id", WORKSPACE_ID).order("event_date"),
        supabase.from("announcements").select("*").eq("workspace_id", WORKSPACE_ID).order("created_at", { ascending: false }),
        supabase.from("study_sessions").select("*").eq("workspace_id", WORKSPACE_ID).order("created_at", { ascending: false }),
        supabase.from("study_plans").select("*").eq("workspace_id", WORKSPACE_ID).order("plan_date"),
        supabase.from("study_plan_items").select("*").eq("workspace_id", WORKSPACE_ID).order("sort_order"),
        supabase.from("study_plan_progress").select("*").eq("workspace_id", WORKSPACE_ID),
        supabase.from("health_records").select("*").eq("workspace_id", WORKSPACE_ID).order("created_at", { ascending: false }),
        supabase.from("daily_status").select("*").order("status_date", { ascending: false }),
        supabase.from("cycle_records").select("*").eq("workspace_id", WORKSPACE_ID).order("start_date", { ascending: false }),
        supabase.from("cycle_settings").select("*").eq("workspace_id", WORKSPACE_ID),
      ]);
      const names = [
        "projects", "tasks", "calendar", "announcements", "study sessions",
        "study plans", "study plan items", "study progress", "health records",
        "daily status", "cycle records", "cycle settings",
      ];
      results.forEach((result, index) => {
        if (result.error) console.warn(`NIRA ${names[index]}:`, result.error.message);
      });
      const data = results.map((r) => r.data || []);
      setProjects(data[0]);
      setTasks(data[1]);
      setEvents(data[2]);
      setAnnouncements(data[3]);
      setSessions(data[4]);
      setPlans(data[5]);
      setPlanItems(data[6]);
      setProgress(data[7]);
      setHealthRecords(data[8]);
      setDailyStatuses(data[9]);
      setCycleRecords(data[10]);
      const ownSettings = data[11].find((item) => item.user_id === uid);
      setCycleSettings(ownSettings || null);
      if (ownSettings) {
        setCycleLength(String(ownSettings.cycle_length || 28));
        setPeriodLength(String(ownSettings.period_length || 5));
      }
    } catch (e) {
      fail(errorText(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setUser(null);
        setProfile(null);
        setLoading(false);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (session?.user) {
      setUser(session.user);
      loadData(session.user.id);
    }
  }, [session, loadData]);
  useEffect(() => {
    localStorage.setItem("nira-dark", String(dark));
    localStorage.setItem("nira-palette", palette);
  }, [dark, palette]);
  useEffect(() => {
    const clock = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(clock);
  }, []);
  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);
  const refresh = async () => {
    if (currentUserId) await loadData(currentUserId);
  };
  const run = async (operation, successMessage) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await operation();
      if (result?.error) throw result.error;
      if (successMessage) say(successMessage);
      await refresh();
      return true;
    } catch (e) {
      fail(errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const login = async (e) => {
    e.preventDefault();
    setBusy(true);
    fail("");
    const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
    if (loginError) fail(errorText(loginError));
    setBusy(false);
  };
  const logout = async () => {
    await supabase.auth.signOut();
    setPage("overview");
    setMobileMenuOpen(false);
  };
  const saveProfile = () => run(
    () => supabase.from("profiles").upsert({
      id: currentUserId,
      display_name: displayName.trim(),
    }, { onConflict: "id" }),
    "پروفایل ذخیره شد."
  );
  const addProject = (e) => {
    e.preventDefault();
    if (!projectTitle.trim()) return;
    run(() => supabase.from("projects").insert({
      workspace_id: WORKSPACE_ID,
      user_id: currentUserId,
      title: projectTitle.trim(),
      description: projectDescription.trim(),
      project_date: projectDate,
      status: "در حال انجام",
      progress: 0,
    }), "پروژه اضافه شد.").then((ok) => {
      if (ok) {
        setProjectTitle("");
        setProjectDescription("");
      }
    });
  };
  const editProject = async (item) => {
    const title = window.prompt("عنوان جدید پروژه:", item.title);
    if (title === null || !title.trim()) return;
    const description = window.prompt("توضیحات پروژه:", item.description || "");
    if (description === null) return;
    await run(() => supabase.from("projects").update({
      title: title.trim(),
      description,
    }).eq("id", item.id), "پروژه ویرایش شد.");
  };
  const deleteProject = (item) => {
    if (!window.confirm(`پروژه «${item.title}» حذف شود؟`)) return;
    run(() => supabase.from("projects").delete().eq("id", item.id), "پروژه حذف شد.");
  };
  const addTask = (e) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    run(() => supabase.from("tasks").insert({
      workspace_id: WORKSPACE_ID,
      user_id: currentUserId,
      title: taskTitle.trim(),
      due_date: taskDate,
      completed: false,
    }), "وظیفه اضافه شد.").then((ok) => {
      if (ok) setTaskTitle("");
    });
  };
  const toggleTask = (item) => run(
    () => supabase.from("tasks").update({ completed: !item.completed }).eq("id", item.id),
    "وضعیت وظیفه تغییر کرد."
  );
  const editTask = async (item) => {
    const title = window.prompt("عنوان وظیفه:", item.title);
    if (title === null || !title.trim()) return;
    await run(() => supabase.from("tasks").update({ title: title.trim() }).eq("id", item.id), "وظیفه ویرایش شد.");
  };
  const deleteTask = (item) => {
    if (!window.confirm("این وظیفه حذف شود؟")) return;
    run(() => supabase.from("tasks").delete().eq("id", item.id), "وظیفه حذف شد.");
  };
  const addEvent = (e) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;
    run(() => supabase.from("calendar_events").insert({
      workspace_id: WORKSPACE_ID,
      user_id: currentUserId,
      title: eventTitle.trim(),
      event_date: eventDate,
      source_type: "manual",
    }), "رویداد به تقویم اضافه شد.").then((ok) => {
      if (ok) setEventTitle("");
    });
  };
  const addStudySession = (e) => {
    e.preventDefault();
    if (!studyTitle.trim() || Number(studyMinutes) <= 0) return;
    const elapsedMinutes = timerSeconds > 0
      ? Math.max(1, Math.round(timerSeconds / 60))
      : Number(studyMinutes);
    run(() => supabase.from("study_sessions").insert({
      workspace_id: WORKSPACE_ID,
      user_id: currentUserId,
      subject_title: studyTitle.trim(),
      duration_minutes: elapsedMinutes,
      part_type: partType,
      session_date: studyDate,
    }), "زمان مطالعه ثبت شد.").then((ok) => {
      if (ok) {
        setStudyTitle("");
        setTimerSeconds(0);
        setTimerRunning(false);
      }
    });
  };
  const editSession = async (item) => {
    const title = window.prompt("عنوان درس:", item.subject_title || "");
    if (title === null || !title.trim()) return;
    const minutes = window.prompt("مدت مطالعه به دقیقه:", String(item.duration_minutes));
    if (minutes === null || Number(minutes) <= 0) return;
    await run(() => supabase.from("study_sessions").update({
      subject_title: title.trim(),
      duration_minutes: Number(minutes),
    }).eq("id", item.id), "جلسه مطالعه ویرایش شد.");
  };
  const deleteSession = (item) => {
    if (!window.confirm("این جلسه مطالعه حذف شود؟")) return;
    run(() => supabase.from("study_sessions").delete().eq("id", item.id), "جلسه حذف شد.");
  };
  const createPlan = async (e) => {
    e.preventDefault();
    if (!isAdmin || !planTitle.trim()) return;
    const result = await supabase.from("study_plans").insert({
      workspace_id: WORKSPACE_ID,
      created_by: currentUserId,
      plan_date: planDate,
      title: planTitle.trim(),
    }).select().single();
    if (result.error) return fail(errorText(result.error));
    setPlanTitle("");
    say("برنامه روزانه ساخته شد.");
    await refresh();
  };
  const addPlanItem = async (planId) => {
    if (!isAdmin || !planItemTitle.trim()) return;
    const result = await supabase.from("study_plan_items").insert({
      plan_id: planId,
      workspace_id: WORKSPACE_ID,
      title: planItemTitle.trim(),
      subject_title: planItemTitle.trim(),
      sort_order: planItems.filter((i) => i.plan_id === planId).length,
    });
    if (result.error) return fail(errorText(result.error));
    setPlanItemTitle("");
    say("مورد به برنامه اضافه شد.");
    await refresh();
  };
  const togglePlanProgress = async (itemId, checked) => {
    const existing = progress.find((p) => p.item_id === itemId && p.user_id === currentUserId);
    let result;
    if (existing) {
      result = await supabase.from("study_plan_progress")
        .update({ completed: checked, updated_at: new Date().toISOString() })
        .eq("id", existing.id);
    } else {
      result = await supabase.from("study_plan_progress").insert({
        item_id: itemId,
        workspace_id: WORKSPACE_ID,
        user_id: currentUserId,
        completed: checked,
      });
    }
    if (result.error) return fail(errorText(result.error));
    await refresh();
  };
  const editPlanItem = async (item) => {
    if (!isAdmin) return;
    const title = window.prompt("عنوان جدید:", item.title);
    if (title === null || !title.trim()) return;
    await run(() => supabase.from("study_plan_items").update({
      title: title.trim(),
      subject_title: title.trim(),
    }).eq("id", item.id), "برنامه ویرایش شد.");
  };
  const deletePlanItem = (item) => {
    if (!isAdmin || !window.confirm("این مورد از برنامه حذف شود؟")) return;
    run(() => supabase.from("study_plan_items").delete().eq("id", item.id), "مورد حذف شد.");
  };
  const deletePlan = (plan) => {
    if (!isAdmin || !window.confirm("کل برنامه این روز حذف شود؟")) return;
    run(async () => {
      const items = planItems.filter((i) => i.plan_id === plan.id);
      for (const item of items) {
        const deleted = await supabase.from("study_plan_items").delete().eq("id", item.id);
        if (deleted.error) throw deleted.error;
      }
      return supabase.from("study_plans").delete().eq("id", plan.id);
    }, "برنامه حذف شد.");
  };
  const saveHealth = (e) => {
    e.preventDefault();
    if (!healthTitle.trim()) return;
    run(() => supabase.from("health_records").insert({
      workspace_id: WORKSPACE_ID,
      user_id: currentUserId,
      title: healthTitle.trim(),
      description: healthDescription.trim(),
    }), "اطلاعات سلامتی ثبت شد.").then((ok) => {
      if (ok) {
        setHealthTitle("");
        setHealthDescription("");
      }
    });
  };
  const editHealth = async (item) => {
    if (item.user_id !== currentUserId) return;
    const title = window.prompt("عنوان:", item.title);
    if (title === null || !title.trim()) return;
    const description = window.prompt("توضیحات:", item.description || "");
    if (description === null) return;
    await run(() => supabase.from("health_records").update({
      title: title.trim(),
      description,
    }).eq("id", item.id).eq("user_id", currentUserId), "اطلاعات سلامتی ویرایش شد.");
  };
  const deleteHealth = (item) => {
    if (item.user_id !== currentUserId || !window.confirm("این مورد حذف شود؟")) return;
    run(() => supabase.from("health_records").delete()
      .eq("id", item.id).eq("user_id", currentUserId), "اطلاعات حذف شد.");
  };
  const saveMentalStatus = async (e) => {
    e.preventDefault();
    const existing = dailyStatuses.find((s) =>
      s.user_id === currentUserId && s.status_date === todayISO()
    );
    let result;
    if (existing) {
      result = await supabase.from("daily_status").update({
        status: mentalStatus,
        description: mentalDescription,
      }).eq("id", existing.id).eq("user_id", currentUserId);
    } else {
      result = await supabase.from("daily_status").insert({
        user_id: currentUserId,
        status: mentalStatus,
        description: mentalDescription,
        status_date: todayISO(),
      });
    }
    if (result.error) return fail(errorText(result.error));
    say("وضعیت روحی امروز ثبت شد.");
    await refresh();
  };
  const saveCycleSettings = async () => {
    if (currentUserId !== cycleUserId) return;
    const values = {
      workspace_id: WORKSPACE_ID,
      user_id: currentUserId,
      cycle_length: Number(cycleLength),
      period_length: Number(periodLength),
      updated_at: new Date().toISOString(),
    };
    const existing = cycleSettings;
    const result = existing
      ? await supabase.from("cycle_settings").update(values).eq("id", existing.id)
      : await supabase.from("cycle_settings").insert(values);
    if (result.error) return fail(errorText(result.error));
    say("تنظیمات چرخه ذخیره شد.");
    await refresh();
  };
  const addCycleRecord = (e) => {
    e.preventDefault();
    if (currentUserId !== cycleUserId) return;
    run(() => supabase.from("cycle_records").insert({
      workspace_id: WORKSPACE_ID,
      user_id: currentUserId,
      start_date: cycleStart,
    }), "تاریخ شروع قاعدگی ثبت شد.");
  };
  const deleteCycleRecord = (item) => {
    if (currentUserId !== cycleUserId || !window.confirm("این تاریخ حذف شود؟")) return;
    run(() => supabase.from("cycle_records").delete()
      .eq("id", item.id).eq("user_id", currentUserId), "تاریخ حذف شد.");
  };
  const cycleInfo = useMemo(() => {
    if (!cycleUserId) return null;
    const records = cycleRecords
      .filter((r) => r.user_id === cycleUserId)
      .sort((a, b) => b.start_date.localeCompare(a.start_date));
    const latest = records[0];
    if (!latest) return null;
    const length = Number(cycleSettings?.cycle_length || 28);
    const period = Number(cycleSettings?.period_length || 5);
    const start = new Date(`${latest.start_date}T12:00:00`);
    const now = new Date();
    const day = Math.max(1, Math.floor((now - start) / 86400000) + 1);
    const next = new Date(start);
    next.setDate(next.getDate() + length);
    const ovulation = new Date(start);
    ovulation.setDate(ovulation.getDate() + length - 14);
    let phase = "فاز لوتئال";
    if (day <= period) phase = "قاعدگی";
    else if (day < Math.max(1, length - 14)) phase = "فاز فولیکولار";
    else if (day <= length - 12) phase = "تخمک‌گذاری تقریبی";
    return {
      day,
      phase,
      nextDate: next.toISOString().slice(0, 10),
      ovulationDate: ovulation.toISOString().slice(0, 10),
      length,
      period,
    };
  }, [cycleRecords, cycleSettings, cycleUserId]);
  const myMental = dailyStatuses.find((s) =>
    s.user_id === currentUserId && s.status_date === todayISO()
  );
  const totalStudyMinutes = sessions
    .filter((s) => s.user_id === currentUserId)
    .reduce((sum, s) => sum + Number(s.duration_minutes || 0), 0);
  const timerDisplay = `${String(Math.floor(timerSeconds / 60)).padStart(2, "0")}:${String(timerSeconds % 60).padStart(2, "0")}`;
  const clockDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(currentTime);
  const clockTime = new Intl.DateTimeFormat("fa-IR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(currentTime);
  const calendarItems = [
    ...events.map((e) => ({ date: e.event_date, title: e.title, type: "رویداد" })),
    ...projects.filter((p) => p.project_date).map((p) => ({ date: p.project_date, title: p.title, type: "پروژه" })),
    ...tasks.filter((t) => t.due_date).map((t) => ({ date: t.due_date, title: t.title, type: "وظیفه" })),
    ...plans.map((p) => ({ date: p.plan_date, title: p.title, type: "برنامه مطالعه" })),
  ].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!session) {
    return (
      <main className="login-page">
        <form className="login-card" onSubmit={login}>
          <div className="login-brand">NIRA</div>
          <h1>به فضای مشترک خودتان خوش آمدید</h1>
          <p>فضای مشترک برنامه‌ریزی و زندگی</p>
          <Field label="ایمیل">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="رمز عبور">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          {error && <p className="error-message">{error}</p>}
          <button className="primary-button" disabled={busy}>
            {busy ? "در حال ورود..." : "ورود به NIRA"}
          </button>
        </form>
      </main>
    );
  }
  return (
    <div className={`app ${dark ? "dark" : ""} palette-${palette}`} dir="rtl" style={{ colorScheme: dark ? "dark" : "light" }}>
      <style>{`
        .app:not(.dark){
          --page:#f5f7f4;
          --surface:#ffffff;
          --surface-soft:#fafbf9;
          --text:#303a34;
          --muted:#858d89;
          --border:#e7ebe5;
          color:#303a34;
          color-scheme:light;
        }
        .app.dark{color-scheme:dark}
        .menu-toggle{
          display:none;
          width:42px;
          height:42px;
          flex-shrink:0;
          align-items:center;
          justify-content:center;
          border:1px solid var(--border);
          border-radius:12px;
          background:var(--surface-soft);
          color:var(--text);
          font-size:23px;
          cursor:pointer;
        }
        .mobile-menu-backdrop{display:none}
        @media(max-width:760px){
          .topbar{justify-content:flex-start;gap:12px}
          .topbar>div{flex:1;min-width:0}
          .topbar .menu-toggle{display:flex}
          .sidebar{
            position:fixed!important;
            right:0!important;
            top:0!important;
            bottom:0!important;
            width:275px!important;
            max-width:85vw;
            height:100dvh!important;
            overflow-y:auto;
            z-index:1002;
            background:var(--surface)!important;
            transform:translateX(110%);
            transition:transform .25s ease;
            box-shadow:none;
          }
          .sidebar.sidebar-open{
            transform:translateX(0);
            box-shadow:0 0 35px rgba(0,0,0,.18);
          }
          .mobile-menu-backdrop{
            display:block;
            position:fixed;
            inset:0;
            width:100%;
            height:100%;
            padding:0;
            border:0;
            border-radius:0;
            background:rgba(0,0,0,.38);
            z-index:1001;
          }
          .app.dark .mobile-menu-backdrop{background:rgba(0,0,0,.58)}
        }
      `}</style>
      {mobileMenuOpen && (
        <button
          className="mobile-menu-backdrop"
          aria-label="بستن منو"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <h2>NIRA</h2>
          <span>فضای مشترک شما</span>
        </div>
        <nav>
          {navItems.map(([id, label, icon]) => (
            <button
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => {
                setPage(id);
                setMobileMenuOpen(false);
              }}
            >
              <span>{icon}</span>
              {label}
            </button>
          ))}
        </nav>
        <button className="logout-button" onClick={logout}>خروج از حساب</button>
      </aside>
      <main className="main">
        <header className="topbar">
          <button
            className="menu-toggle"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="باز کردن منو"
            aria-expanded={mobileMenuOpen}
          >
            ☰
          </button>
          <div>
            <h2>{navItems.find((n) => n[0] === page)?.[1] || "NIRA"}</h2>
            <span>{jalali(todayISO())}</span>
          </div>
          <button className="theme-toggle" onClick={() => setDark(!dark)}>
            {dark ? "☀️" : "🌙"}
          </button>
        </header>
        <div className="content">
          {error && <div className="error-message">{error}</div>}
          {notice && <div className="success-message">{notice}</div>}
          {loading && <div className="loading">در حال دریافت اطلاعات...</div>}
          {!loading && page === "overview" && (
            <>
              <section className="welcome-panel">
                <h2>سلام {profile?.display_name || "رفیق"} 🌱</h2>
                <p>به فضای مشترک NIRA خوش آمدی.</p>
              </section>
              <section className="clock-card">
                <div className="clock-date">{clockDate}</div>
                <div className="clock-time" dir="ltr">{clockTime}</div>
                <div className="clock-caption">زمان محلی دستگاه شما</div>
              </section>
              <div className="stats-grid">
                <div className="stat-card">
                  <strong>{projects.length}</strong>
                  <span>پروژه‌ها</span>
                </div>
                <div className="stat-card">
                  <strong>{tasks.filter((t) => !t.completed).length}</strong>
                  <span>وظایف باقی‌مانده</span>
                </div>
                <div className="stat-card">
                  <strong>{Math.floor(totalStudyMinutes / 60)}:{String(totalStudyMinutes % 60).padStart(2, "0")}</strong>
                  <span>ساعت مطالعه من</span>
                </div>
              </div>
              <Panel title="اعلان‌ها">
                {announcements.length ? announcements.map((a) => (
                  <article className="announcement-strip" key={a.id}>
                    <strong>{a.title || "اعلان"}</strong>
                    <p>{a.message}</p>
                    <small>{a.publish_date ? jalali(a.publish_date) : ""}</small>
                  </article>
                )) : <Empty>اعلانی ثبت نشده است.</Empty>}
              </Panel>
              <Panel title="وظایف نزدیک">
                {tasks.filter((t) => !t.completed).slice(0, 5).map((t) => (
                  <div className="task" key={t.id}>
                    <span>{t.title}</span>
                    <small>{jalali(t.due_date)}</small>
                  </div>
                ))}
                {!tasks.some((t) => !t.completed) && <Empty>وظیفه بازی باقی نمانده است.</Empty>}
              </Panel>
              <Panel title="برنامه مطالعاتی امروز">
                {plans.filter((p) => p.plan_date === todayISO()).map((p) => (
                  <div key={p.id} className="plan-block">
                    <strong>{p.title}</strong>
                    {planItems.filter((i) => i.plan_id === p.id).map((item) => {
                      const mine = progress.find((x) => x.item_id === item.id && x.user_id === currentUserId);
                      const theirs = progress.find((x) => x.item_id === item.id && x.user_id !== currentUserId);
                      return (
                        <div className="plan-item" key={item.id}>
                          <span>{item.title}</span>
                          <small>
                            من: {mine?.completed ? "انجام شد" : "انجام نشده"} |
                            نفر دوم: {theirs?.completed ? "انجام شد" : "انجام نشده"}
                          </small>
                        </div>
                      );
                    })}
                  </div>
                ))}
                {!plans.some((p) => p.plan_date === todayISO()) && <Empty>برای امروز برنامه‌ای ثبت نشده است.</Empty>}
              </Panel>
              {cycleUserId && cycleInfo && (
                <Panel title="وضعیت چرخه قاعدگی">
                  <div className="cycle-summary">
                    <strong>{cycleInfo.phase}</strong>
                    <p>روز {cycleInfo.day} چرخه</p>
                    <small>شروع احتمالی دوره بعد: {jalali(cycleInfo.nextDate)}</small>
                  </div>
                  <small>این محاسبات تقریبی هستند و برای تشخیص پزشکی یا پیشگیری از بارداری کاربرد ندارند.</small>
                </Panel>
              )}
            </>
          )}
          {!loading && page === "projects" && (
            <>
              <Panel title="افزودن پروژه">
                <form onSubmit={addProject} className="form-grid">
                  <Field label="عنوان پروژه">
                    <input value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} required />
                  </Field>
                  <Field label="تاریخ">
                    <input type="date" value={projectDate} onChange={(e) => setProjectDate(e.target.value)} />
                  </Field>
                  <Field label="توضیحات">
                    <textarea value={projectDescription} onChange={(e) => setProjectDescription(e.target.value)} />
                  </Field>
                  <button className="primary-button" disabled={busy}>ثبت پروژه</button>
                </form>
              </Panel>
              <Panel title="پروژه‌ها">
                {projects.length ? projects.map((p) => (
                  <article className="list-card" key={p.id}>
                    <div>
                      <strong>{p.title}</strong>
                      <p>{p.description}</p>
                      <small>{jalali(p.project_date)}</small>
                    </div>
                    <div className="item-actions">
                      <button onClick={() => editProject(p)}>ویرایش</button>
                      <button onClick={() => deleteProject(p)}>حذف</button>
                    </div>
                  </article>
                )) : <Empty />}
              </Panel>
            </>
          )}
          {!loading && page === "tasks" && (
            <>
              <Panel title="افزودن وظیفه">
                <form onSubmit={addTask} className="form-grid">
                  <Field label="عنوان وظیفه">
                    <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required />
                  </Field>
                  <Field label="موعد انجام">
                    <input type="date" value={taskDate} onChange={(e) => setTaskDate(e.target.value)} />
                  </Field>
                  <button className="primary-button" disabled={busy}>افزودن</button>
                </form>
              </Panel>
              <Panel title="همه وظایف">
                {tasks.map((t) => (
                  <article className="list-card" key={t.id}>
                    <label className="task-check">
                      <input type="checkbox" checked={!!t.completed} onChange={() => toggleTask(t)} />
                      <span className={t.completed ? "completed" : ""}>{t.title}</span>
                    </label>
                    <small>{jalali(t.due_date)}</small>
                    <div className="item-actions">
                      <button onClick={() => editTask(t)}>ویرایش</button>
                      <button onClick={() => deleteTask(t)}>حذف</button>
                    </div>
                  </article>
                ))}
                {!tasks.length && <Empty />}
              </Panel>
            </>
          )}
          {!loading && page === "calendar" && (
            <>
              <Panel title="افزودن رویداد">
                <form onSubmit={addEvent} className="form-grid">
                  <Field label="عنوان رویداد">
                    <input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} required />
                  </Field>
                  <Field label="تاریخ">
                    <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
                    <small className="date-hint">تاریخ انتخاب‌شده: {jalali(eventDate)}</small>
                  </Field>
                  <button className="primary-button" disabled={busy}>ثبت رویداد</button>
                </form>
              </Panel>
              <Panel title="رویدادها و برنامه‌ها">
                {calendarItems.length ? calendarItems.map((item, index) => (
                  <div className="calendar-row" key={`${item.type}-${item.title}-${index}`}>
                    <div>
                      <strong>{item.title}</strong>
                      <small>{item.type}</small>
                    </div>
                    <span className="calendar-date">{jalali(item.date)}</span>
                  </div>
                )) : <Empty />}
              </Panel>
            </>
          )}
          {!loading && page === "study" && (
            <>
              <Panel title="تایمر مطالعه">
                <div className="timer-card">
                  <div className="timer-topline">
                    <span className={`timer-dot ${timerRunning ? "running" : ""}`}></span>
                    <span>{timerRunning ? "در حال تمرکز" : "آماده شروع"}</span>
                  </div>
                  <div className="timer-display" dir="ltr">{timerDisplay}</div>
                  <div className="timer-caption">
                    {timerRunning ? "روی کار خودت تمرکز کن..." : "زمان مخصوص خودت را شروع کن"}
                  </div>
                  <div className="timer-controls">
                    <button className="timer-start" onClick={() => setTimerRunning(!timerRunning)}>
                      {timerRunning ? "توقف تایمر" : "شروع تمرکز"}
                    </button>
                    <button className="timer-reset" onClick={() => {
                      setTimerRunning(false);
                      setTimerSeconds(0);
                    }}>
                      بازنشانی
                    </button>
                  </div>
                </div>
                <form onSubmit={addStudySession} className="form-grid">
                  <Field label="عنوان درس">
                    <input value={studyTitle} onChange={(e) => setStudyTitle(e.target.value)} placeholder="مثلاً زیست‌شناسی" required />
                  </Field>
                  <Field label="تاریخ مطالعه">
                    <input type="date" value={studyDate} onChange={(e) => setStudyDate(e.target.value)} />
                  </Field>
                  <Field label="مدت (دقیقه) در صورت استفاده نکردن از تایمر">
                    <input type="number" min="1" value={studyMinutes} onChange={(e) => setStudyMinutes(e.target.value)} />
                  </Field>
                  <Field label="نوع بخش">
                    <select value={partType} onChange={(e) => setPartType(e.target.value)}>
                      <option value="focus">مطالعه</option>
                      <option value="break">استراحت</option>
                      <option value="review">مرور</option>
                    </select>
                  </Field>
                  <button className="primary-button" disabled={busy}>ثبت جلسه مطالعه</button>
                </form>
              </Panel>
              <Panel title="برنامه روزانه مشترک">
                {isAdmin && (
                  <form onSubmit={createPlan} className="form-grid">
                    <Field label="عنوان برنامه">
                      <input value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} required />
                    </Field>
                    <Field label="تاریخ برنامه">
                      <input type="date" value={planDate} onChange={(e) => setPlanDate(e.target.value)} />
                    </Field>
                    <button className="primary-button">ساخت برنامه</button>
                  </form>
                )}
                {plans.map((plan) => (
                  <div className="plan-block" key={plan.id}>
                    <div className="plan-heading">
                      <div>
                        <strong>{plan.title}</strong>
                        <small>{jalali(plan.plan_date)}</small>
                      </div>
                      {isAdmin && <button onClick={() => deletePlan(plan)}>حذف برنامه</button>}
                    </div>
                    {planItems.filter((i) => i.plan_id === plan.id).map((item) => {
                      const mine = progress.find((p) => p.item_id === item.id && p.user_id === currentUserId);
                      const other = progress.find((p) => p.item_id === item.id && p.user_id !== currentUserId);
                      return (
                        <div className="plan-item" key={item.id}>
                          <label>
                            <input type="checkbox" checked={!!mine?.completed} onChange={(e) => togglePlanProgress(item.id, e.target.checked)} />
                            {item.title}
                          </label>
                          <small>
                            پیشرفت من: {mine?.completed ? "انجام شد" : "باقی‌مانده"} |
                            نفر دوم: {other?.completed ? "انجام شد" : "باقی‌مانده"}
                          </small>
                          {isAdmin && (
                            <div className="item-actions">
                              <button onClick={() => editPlanItem(item)}>ویرایش</button>
                              <button onClick={() => deletePlanItem(item)}>حذف</button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {isAdmin && (
                      <div className="inline-form">
                        <input value={planItemTitle} onChange={(e) => setPlanItemTitle(e.target.value)} placeholder="عنوان درس یا فعالیت" />
                        <button onClick={() => addPlanItem(plan.id)}>افزودن مورد</button>
                      </div>
                    )}
                  </div>
                ))}
                {!plans.length && <Empty>هنوز برنامه مطالعاتی ساخته نشده است.</Empty>}
              </Panel>
              <Panel title="جلسات مطالعه من">
                {sessions.filter((s) => s.user_id === currentUserId).map((s) => (
                  <article className="list-card" key={s.id}>
                    <div>
                      <strong>{s.subject_title || "جلسه مطالعه"}</strong>
                      <small>{jalali(s.session_date)} · {s.duration_minutes} دقیقه</small>
                    </div>
                    <div className="item-actions">
                      <button onClick={() => editSession(s)}>ویرایش</button>
                      <button onClick={() => deleteSession(s)}>حذف</button>
                    </div>
                  </article>
                ))}
                {!sessions.some((s) => s.user_id === currentUserId) && <Empty />}
              </Panel>
            </>
          )}
          {!loading && page === "health" && (
            <>
              <Panel title="وضعیت روحی امروز من">
                <form onSubmit={saveMentalStatus} className="form-grid">
                  <Field label="حال امروز">
                    <select value={mentalStatus} onChange={(e) => setMentalStatus(e.target.value)}>
                      <option>عالی</option>
                      <option>خوب</option>
                      <option>معمولی</option>
                      <option>خسته</option>
                      <option>ناراحت</option>
                      <option>مضطرب</option>
                    </select>
                  </Field>
                  <Field label="توضیحات">
                    <textarea value={mentalDescription} onChange={(e) => setMentalDescription(e.target.value)} />
                  </Field>
                  <button className="primary-button">ثبت وضعیت امروز</button>
                </form>
                {myMental && <p>وضعیت ثبت‌شده امروز: {myMental.status} — {myMental.description}</p>}
              </Panel>
              <Panel title="ثبت اطلاعات سلامت جسمی">
                <form onSubmit={saveHealth} className="form-grid">
                  <Field label="عنوان">
                    <input value={healthTitle} onChange={(e) => setHealthTitle(e.target.value)} required placeholder="مثلاً وضعیت خواب" />
                  </Field>
                  <Field label="توضیحات">
                    <textarea value={healthDescription} onChange={(e) => setHealthDescription(e.target.value)} />
                  </Field>
                  <button className="primary-button" disabled={busy}>ثبت اطلاعات</button>
                </form>
              </Panel>
              <Panel title="اطلاعات سلامت هر دو نفر">
                {healthRecords.map((item) => (
                  <article className="list-card" key={item.id}>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.description}</p>
                      <small>ثبت‌کننده: {item.user_id === currentUserId ? "من" : "نفر دیگر"} · {jalali(item.created_at?.slice(0, 10))}</small>
                    </div>
                    {item.user_id === currentUserId && (
                      <div className="item-actions">
                        <button onClick={() => editHealth(item)}>ویرایش</button>
                        <button onClick={() => deleteHealth(item)}>حذف</button>
                      </div>
                    )}
                  </article>
                ))}
                {!healthRecords.length && <Empty />}
              </Panel>
              <Panel title="وضعیت روحی هر دو نفر">
                {dailyStatuses.slice(0, 20).map((item) => (
                  <div className="list-card" key={item.id}>
                    <div>
                      <strong>{item.user_id === currentUserId ? "من" : "نفر دیگر"}: {item.status}</strong>
                      <p>{item.description}</p>
                    </div>
                    <small>{jalali(item.status_date)}</small>
                  </div>
                ))}
                {!dailyStatuses.length && <Empty />}
              </Panel>
              {currentUserId === cycleUserId && (
                <Panel title="مدیریت چرخه قاعدگی">
                  <p className="muted">این اطلاعات فقط توسط صاحب چرخه قابل ثبت و ویرایش است.</p>
                  <form onSubmit={addCycleRecord} className="form-grid">
                    <Field label="تاریخ شروع قاعدگی">
                      <input type="date" value={cycleStart} onChange={(e) => setCycleStart(e.target.value)} required />
                    </Field>
                    <button className="primary-button">ثبت تاریخ شروع</button>
                  </form>
                  <div className="form-grid">
                    <Field label="طول معمول چرخه (روز)">
                      <input type="number" min="20" max="45" value={cycleLength} onChange={(e) => setCycleLength(e.target.value)} />
                    </Field>
                    <Field label="مدت قاعدگی (روز)">
                      <input type="number" min="2" max="10" value={periodLength} onChange={(e) => setPeriodLength(e.target.value)} />
                    </Field>
                    <button onClick={saveCycleSettings} className="primary-button">ذخیره تنظیمات</button>
                  </div>
                  {cycleRecords.filter((r) => r.user_id === currentUserId).map((r) => (
                    <div className="list-card" key={r.id}>
                      <span>{jalali(r.start_date)}</span>
                      <button onClick={() => deleteCycleRecord(r)}>حذف</button>
                    </div>
                  ))}
                </Panel>
              )}
              {currentUserId !== cycleUserId && cycleInfo && (
                <Panel title="وضعیت چرخه قاعدگی نفر دوم">
                  <div className="cycle-summary">
                    <strong>{cycleInfo.phase}</strong>
                    <p>روز {cycleInfo.day} چرخه</p>
                    <p>شروع احتمالی دوره بعد: {jalali(cycleInfo.nextDate)}</p>
                    <p>تخمک‌گذاری تخمینی: {jalali(cycleInfo.ovulationDate)}</p>
                  </div>
                  <small>این محاسبات تقریبی‌اند و جایگزین نظر پزشک یا روش پیشگیری از بارداری نیستند.</small>
                </Panel>
              )}
            </>
          )}
          {!loading && page === "profile" && (
            <>
              <Panel title="اطلاعات پروفایل">
                <form onSubmit={(e) => { e.preventDefault(); saveProfile(); }} className="form-grid">
                  <Field label="نام نمایشی">
                    <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                  </Field>
                  <Field label="ایمیل حساب">
                    <input value={user?.email || ""} disabled />
                  </Field>
                  <button className="primary-button">ذخیره پروفایل</button>
                </form>
              </Panel>
              <Panel title="انتخاب رنگ‌بندی">
                <div className="palette-grid">
                  {palettes.map(([id, name, color]) => (
                    <button key={id} className={palette === id ? "selected" : ""} onClick={() => setPalette(id)}>
                      <span style={{ background: color }} />
                      {name}
                    </button>
                  ))}
                </div>
              </Panel>
              <Panel title="تنظیمات نمایش">
                <button className="secondary-button" onClick={() => setDark(!dark)}>
                  {dark ? "فعال‌کردن تم روشن" : "فعال‌کردن تم تاریک"}
                </button>
              </Panel>
              <button className="logout-button" onClick={logout}>خروج از حساب کاربری</button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
