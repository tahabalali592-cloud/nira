
import { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import "./App.css";

const WORKSPACE_ID = "637391ae-9d33-4690-945d-33a024fd0204";

const navigation = [
  ["overview", "نمای کلی", "⌂"],
  ["projects", "پروژه‌ها", "▦"],
  ["tasks", "وظایف", "☑"],
  ["calendar", "تقویم", "▦"],
  ["study", "مطالعه و درس", "◷"],
  ["finance", "امور مالی", "◇"],
  ["habits", "عادت‌ها", "✳"],
  ["journal", "ژورنال", "▤"],
  ["notes", "یادداشت‌ها", "✎"],
  ["profile", "پروفایل", "◎"],
  ["settings", "تنظیمات", "⚙"],
];

const faDate = (date = new Date()) =>
  new Intl.DateTimeFormat("fa-IR", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);

const faTime = (date = new Date()) =>
  new Intl.DateTimeFormat("fa-IR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [page, setPage] = useState("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [palette, setPalette] = useState("sage");
  const [clock, setClock] = useState(new Date());
  const [profile, setProfile] = useState(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dbError, setDbError] = useState("");

  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [events, setEvents] = useState([]);
  const [studySessions, setStudySessions] = useState([]);

  const [messageTitle, setMessageTitle] = useState("");
  const [messageText, setMessageText] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDate, setTaskDate] = useState(todayISO());
  const [projectTitle, setProjectTitle] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(todayISO());
  const [subject, setSubject] = useState("");
  const [studyMinutes, setStudyMinutes] = useState("25");
  const [studyPart, setStudyPart] = useState("focus");

  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState("free");

  const [notice, setNotice] = useState("");

  const user = session?.user;

  const pageTitle = useMemo(
    () => navigation.find(([key]) => key === page)?.[1] || "NIRA",
    [page]
  );

  useEffect(() => {
    const interval = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) setAuthError(error.message);
      setSession(data?.session ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthError("");
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }

    loadProfile();
    loadWorkspaceData();
  }, [user?.id]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds((seconds) => seconds + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  async function loadProfile() {
    if (!user) return;

    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      setDbError("خطا در دریافت پروفایل: " + error.message);
      return;
    }

    setProfile(data);
    setDisplayName(
      data?.display_name || user.email?.split("@")[0] || "عضو نیرا"
    );
  }

  async function loadWorkspaceData() {
    if (!user) return;

    setLoading(true);
    setDbError("");

    const results = await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .eq("workspace_id", WORKSPACE_ID)
        .order("created_at", { ascending: false }),

      supabase
        .from("tasks")
        .select("*")
        .eq("workspace_id", WORKSPACE_ID)
        .order("created_at", { ascending: false }),

      supabase
        .from("announcements")
        .select("*")
        .eq("workspace_id", WORKSPACE_ID)
        .order("created_at", { ascending: false }),

      supabase
        .from("calendar_events")
        .select("*")
        .eq("workspace_id", WORKSPACE_ID)
        .order("event_date", { ascending: true }),

      supabase
        .from("study_sessions")
        .select("*")
        .eq("workspace_id", WORKSPACE_ID)
        .order("created_at", { ascending: false }),
    ]);

    const [projectResult, taskResult, announcementResult, eventResult, studyResult] =
      results;

    const firstError = results.find((result) => result.error)?.error;
    if (firstError) setDbError(firstError.message);

    setProjects(projectResult.data || []);
    setTasks(taskResult.data || []);
    setAnnouncements(announcementResult.data || []);
    setEvents(eventResult.data || []);
    setStudySessions(studyResult.data || []);

    setLoading(false);
  }

  async function signIn(event) {
    event.preventDefault();
    setAuthError("");
    setAuthBusy(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) setAuthError(error.message);
    setAuthBusy(false);
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) setNotice("خروج ناموفق بود: " + error.message);
    else {
      setPage("overview");
      setPassword("");
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    if (!user) return;

    const { data, error } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          display_name: displayName.trim(),
        },
        { onConflict: "id" }
      )
      .select()
      .single();

    if (error) {
      setNotice("ذخیره پروفایل ناموفق بود: " + error.message);
      return;
    }

    setProfile(data);
    setNotice("پروفایل ذخیره شد.");
  }

  async function addAnnouncement(event) {
    event.preventDefault();
    if (!messageText.trim()) return;

    const { error } = await supabase.from("announcements").insert({
      workspace_id: WORKSPACE_ID,
      user_id: user.id,
      title: messageTitle.trim() || "پیام جدید",
      message: messageText.trim(),
      publish_date: todayISO(),
    });

    if (error) {
      setNotice("ارسال پیام ناموفق بود: " + error.message);
      return;
    }

    setMessageTitle("");
    setMessageText("");
    setNotice("پیام در فضای مشترک منتشر شد.");
    loadWorkspaceData();
  }

  async function addTask(event) {
    event.preventDefault();
    if (!taskTitle.trim()) return;

    const { error } = await supabase.from("tasks").insert({
      workspace_id: WORKSPACE_ID,
      user_id: user.id,
      title: taskTitle.trim(),
      due_date: taskDate || null,
      completed: false,
    });

    if (error) {
      setNotice("ثبت وظیفه ناموفق بود: " + error.message);
      return;
    }

    setTaskTitle("");
    setNotice("وظیفه اضافه شد.");
    loadWorkspaceData();
  }

  async function toggleTask(task) {
    const { error } = await supabase
      .from("tasks")
      .update({ completed: !task.completed })
      .eq("id", task.id);

    if (error) {
      setNotice("تغییر وضعیت وظیفه ناموفق بود: " + error.message);
      return;
    }

    setTasks((items) =>
      items.map((item) =>
        item.id === task.id ? { ...item, completed: !task.completed } : item
      )
    );
  }

  async function addProject(event) {
    event.preventDefault();
    if (!projectTitle.trim()) return;

    const { error } = await supabase.from("projects").insert({
      workspace_id: WORKSPACE_ID,
      user_id: user.id,
      title: projectTitle.trim(),
      status: "active",
      progress: 0,
    });

    if (error) {
      setNotice("ثبت پروژه ناموفق بود: " + error.message);
      return;
    }

    setProjectTitle("");
    setNotice("پروژه جدید ساخته شد.");
    loadWorkspaceData();
  }

  async function addCalendarEvent(event) {
    event.preventDefault();
    if (!eventTitle.trim()) return;

    const { error } = await supabase.from("calendar_events").insert({
      workspace_id: WORKSPACE_ID,
      user_id: user.id,
      title: eventTitle.trim(),
      event_date: eventDate,
      source_type: "manual",
    });

    if (error) {
      setNotice("ثبت رویداد ناموفق بود: " + error.message);
      return;
    }

    setEventTitle("");
    setNotice("رویداد به تقویم اضافه شد.");
    loadWorkspaceData();
  }

  async function saveStudySession() {
    if (!subject.trim()) {
      setNotice("ابتدا نام درس را وارد کن.");
      return;
    }

    const duration = Math.max(1, Number(studyMinutes) || 25);

    const { error } = await supabase.from("study_sessions").insert({
      workspace_id: WORKSPACE_ID,
      user_id: user.id,
      duration_minutes: duration,
      part_type: studyPart,
      session_date: todayISO(),
    });

    if (error) {
      setNotice("ثبت جلسه مطالعه ناموفق بود: " + error.message);
      return;
    }

    setNotice("جلسه مطالعه ثبت شد.");
    loadWorkspaceData();
  }

  function resetTimer() {
    setTimerRunning(false);
    setTimerSeconds(0);
  }

  const completedTasks = tasks.filter((task) => task.completed).length;
  const totalStudyMinutes = studySessions.reduce(
    (total, item) => total + (item.duration_minutes || 0),
    0
  );

  const timerText = `${String(Math.floor(timerSeconds / 3600)).padStart(2, "0")}:${String(
    Math.floor((timerSeconds % 3600) / 60)
  ).padStart(2, "0")}:${String(timerSeconds % 60).padStart(2, "0")}`;

  if (authLoading) {
    return (
      <div className="loading-screen" dir="rtl">
        <div className="loading-mark">N</div>
        <p>در حال آماده‌سازی فضای NIRA...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="login-screen" dir="rtl">
        <div className="login-decoration decoration-one" />
        <div className="login-decoration decoration-two" />

        <form className="login-card" onSubmit={signIn}>
          <div className="login-brand">
            <div className="brand-mark">N</div>
            <span>NIRA</span>
          </div>

          <div className="login-welcome">
            <span className="eyebrow">YOUR SHARED SPACE</span>
            <h1>به نیرا خوش آمدید</h1>
            <p>فضای مشترک شما برای برنامه‌ریزی، رشد و ساختن روزهای بهتر.</p>
          </div>

          <label>
            ایمیل
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ایمیل حساب کاربری"
              autoComplete="email"
              required
            />
          </label>

          <label>
            رمز عبور
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="رمز عبور"
              autoComplete="current-password"
              required
            />
          </label>

          {authError && <div className="error-message">{authError}</div>}

          <button className="primary-button login-submit" disabled={authBusy}>
            {authBusy ? "در حال ورود..." : "ورود به فضای نیرا"}
          </button>

          <div className="login-footer">
            این فضا به‌صورت خصوصی برای اعضای NIRA ساخته شده است.
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className={`app ${dark ? "dark" : ""} palette-${palette}`} dir="rtl">
      {menuOpen && (
        <button
          className="mobile-backdrop"
          aria-label="بستن منو"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">N</div>
          <div>
            <strong>NIRA</strong>
            <span>فضای مشترک شما</span>
          </div>
          <button
            className="mobile-close"
            onClick={() => setMenuOpen(false)}
            aria-label="بستن"
          >
            ×
          </button>
        </div>

        <div className="workspace-label">فضای کاری</div>

        <nav>
          {navigation.map(([key, title, icon]) => (
            <button
              key={key}
              className={`nav-item ${page === key ? "active" : ""}`}
              onClick={() => {
                setPage(key);
                setMenuOpen(false);
              }}
            >
              <span className="nav-icon">{icon}</span>
              {title}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="member-row">
            <div className="avatar">{(displayName || "ن")[0]}</div>
            <div>
              <b>{displayName || "عضو نیرا"}</b>
              <small>عضو فضای مشترک</small>
            </div>
          </div>
          <button className="settings-button" onClick={signOut}>
            ↪ خروج از حساب
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-right">
            <button
              className="menu-toggle"
              onClick={() => setMenuOpen(true)}
              aria-label="باز کردن منو"
            >
              ☰
            </button>
            <div className="breadcrumb">
              NIRA <span>/</span> {pageTitle}
            </div>
          </div>

          <div className="top-actions">
            <div className="clock-area">
              <strong>{faTime(clock)}</strong>
              <span>{faDate(clock)}</span>
            </div>
            <button
              className="icon-button"
              onClick={() => setDark(!dark)}
              title="تغییر حالت نمایش"
            >
              {dark ? "☀" : "☾"}
            </button>
            <div className="avatar top-avatar">
              {(displayName || "ن")[0]}
            </div>
          </div>
        </header>

        <div className="content">
          {notice && (
            <div className="notice-bar">
              <span>{notice}</span>
              <button onClick={() => setNotice("")}>×</button>
            </div>
          )}

          {dbError && (
            <div className="error-message database-error">
              خطای دریافت اطلاعات: {dbError}
            </div>
          )}

          {page === "overview" && (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow">YOUR SPACE, YOUR STORY</div>
                  <h1>سلام، {displayName} <span>✦</span></h1>
                  <p>امروز برای ساختن یک روز خوب آماده‌ای؟</p>
                </div>
                <button className="primary-button" onClick={loadWorkspaceData}>
                  ↻ به‌روزرسانی
                </button>
              </section>

              <section className="stats-grid">
                <StatCard title="پروژه‌ها" value={projects.length} icon="▦" />
                <StatCard title="وظایف انجام‌شده" value={completedTasks} icon="✓" />
                <StatCard title="جلسات مطالعه" value={studySessions.length} icon="◷" />
                <StatCard title="دقایق مطالعه" value={totalStudyMinutes} icon="⌁" />
              </section>

              <section className="dashboard-grid">
                <div className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>پیام مشترک</h2>
                      <p>چیزی برای گفتن یا ثبت کردن داری؟</p>
                    </div>
                  </div>

                  <form className="stack-form" onSubmit={addAnnouncement}>
                    <input
                      value={messageTitle}
                      onChange={(e) => setMessageTitle(e.target.value)}
                      placeholder="عنوان پیام (اختیاری)"
                    />
                    <textarea
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder="پیامت رو اینجا بنویس..."
                      rows="3"
                      required
                    />
                    <button className="primary-button">انتشار پیام</button>
                  </form>

                  <div className="announcement-list">
                    {announcements.slice(0, 5).map((item) => (
                      <article className="announcement-item" key={item.id}>
                        <b>{item.title || "پیام نیرا"}</b>
                        <p>{item.message}</p>
                        <small>{item.publish_date || ""}</small>
                      </article>
                    ))}
                    {!announcements.length && (
                      <EmptyState text="هنوز پیامی ثبت نشده است." />
                    )}
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>وظایف پیش رو</h2>
                      <p>کارهایی که باید انجام بدی</p>
                    </div>
                    <button className="text-button" onClick={() => setPage("tasks")}>
                      همه وظایف
                    </button>
                  </div>
                  <TaskList tasks={tasks.slice(0, 5)} onToggle={toggleTask} />
                </div>

                <div className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>تایمر مطالعه</h2>
                      <p>زمان مطالعه‌ات رو ثبت کن</p>
                    </div>
                    <span className="soft-badge">تایمر آزاد</span>
                  </div>
                  <div className="timer-display">{timerText}</div>
                  <div className="timer-fields">
                    <label>
                      نام درس
                      <input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="مثلاً زیست‌شناسی"
                      />
                    </label>
                    <label>
                      نوع جلسه
                      <select
                        value={studyPart}
                        onChange={(e) => setStudyPart(e.target.value)}
                      >
                        <option value="focus">مطالعه</option>
                        <option value="break">استراحت</option>
                        <option value="review">مرور</option>
                      </select>
                    </label>
                  </div>
                  <div className="timer-actions">
                    <button
                      className="primary-button"
                      onClick={() => setTimerRunning(!timerRunning)}
                    >
                      {timerRunning ? "توقف" : "شروع"}
                    </button>
                    <button className="secondary-button" onClick={resetTimer}>
                      بازنشانی
                    </button>
                    <button className="secondary-button" onClick={saveStudySession}>
                      ثبت جلسه
                    </button>
                  </div>
                  <small className="helper-text">
                    مدت جلسه را در بخش مطالعه مشخص کن. ثبت جلسه، اطلاعات را در فضای مشترک ذخیره می‌کند.
                  </small>
                </div>

                <div className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>پروژه‌های فعال</h2>
                      <p>مسیرهایی که با هم پیش می‌برید</p>
                    </div>
                    <button className="text-button" onClick={() => setPage("projects")}>
                      مشاهده همه
                    </button>
                  </div>
                  <ProjectList projects={projects.slice(0, 5)} />
                </div>
              </section>
            </>
          )}

          {page === "projects" && (
            <PageSection title="پروژه‌ها" description="پروژه‌های فضای مشترک NIRA">
              <div className="panel">
                <form className="inline-form" onSubmit={addProject}>
                  <input
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    placeholder="نام پروژه جدید"
                    required
                  />
                  <button className="primary-button">افزودن پروژه</button>
                </form>
                <ProjectList projects={projects} />
                {!projects.length && <EmptyState text="هنوز پروژه‌ای ثبت نشده است." />}
              </div>
            </PageSection>
          )}

          {page === "tasks" && (
            <PageSection title="وظایف" description="کارهای روزانه و برنامه‌های مشترک">
              <div className="panel">
                <form className="inline-form" onSubmit={addTask}>
                  <input
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="عنوان وظیفه"
                    required
                  />
                  <input
                    type="date"
                    value={taskDate}
                    onChange={(e) => setTaskDate(e.target.value)}
                  />
                  <button className="primary-button">افزودن</button>
                </form>
                <TaskList tasks={tasks} onToggle={toggleTask} />
                {!tasks.length && <EmptyState text="هنوز وظیفه‌ای ثبت نشده است." />}
              </div>
            </PageSection>
          )}

          {page === "calendar" && (
            <PageSection title="تقویم نیرا" description="رویدادهای فضای مشترک">
              <div className="panel">
                <form className="inline-form" onSubmit={addCalendarEvent}>
                  <input
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    placeholder="عنوان رویداد"
                    required
                  />
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    required
                  />
                  <button className="primary-button">ثبت رویداد</button>
                </form>
                <div className="event-list">
                  {events.map((event) => (
                    <div className="event-item" key={event.id}>
                      <div className="event-date">{event.event_date}</div>
                      <div>
                        <b>{event.title}</b>
                        <small>{event.description || "رویداد فضای مشترک"}</small>
                      </div>
                    </div>
                  ))}
                  {!events.length && <EmptyState text="هنوز رویدادی در تقویم نیست." />}
                </div>
              </div>
            </PageSection>
          )}

          {page === "study" && (
            <PageSection title="مطالعه و درس" description="گزارش جلسات مطالعه">
              <div className="panel">
                <div className="inline-form">
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="نام درس"
                  />
                  <input
                    type="number"
                    min="1"
                    value={studyMinutes}
                    onChange={(e) => setStudyMinutes(e.target.value)}
                    placeholder="مدت به دقیقه"
                  />
                  <select
                    value={studyPart}
                    onChange={(e) => setStudyPart(e.target.value)}
                  >
                    <option value="focus">مطالعه</option>
                    <option value="break">استراحت</option>
                    <option value="review">مرور</option>
                  </select>
                  <button className="primary-button" onClick={saveStudySession}>
                    ثبت جلسه
                  </button>
                </div>
                <div className="session-list">
                  {studySessions.map((item) => (
                    <div className="event-item" key={item.id}>
                      <div className="event-date">{item.duration_minutes} دقیقه</div>
                      <div>
                        <b>{item.subject || "جلسه مطالعه"}</b>
                        <small>{item.session_date || item.created_at}</small>
                      </div>
                    </div>
                  ))}
                  {!studySessions.length && <EmptyState text="هنوز جلسه‌ای ثبت نشده است." />}
                </div>
              </div>
            </PageSection>
          )}

          {page === "profile" && (
            <PageSection title="پروفایل من" description="اطلاعات حساب کاربری">
              <div className="panel profile-panel">
                <div className="profile-heading">
                  <div className="avatar profile-avatar">
                    {(displayName || "ن")[0]}
                  </div>
                  <div>
                    <h2>{displayName}</h2>
                    <p>{user.email}</p>
                  </div>
                </div>
                <form className="stack-form" onSubmit={saveProfile}>
                  <label>
                    نام نمایشی
                    <input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="نامی که نمایش داده می‌شود"
                    />
                  </label>
                  <button className="primary-button">ذخیره پروفایل</button>
                </form>
              </div>
            </PageSection>
          )}

          {page === "settings" && (
            <PageSection title="تنظیمات" description="ظاهر و تجربه کاربری نیرا">
              <div className="panel settings-panel">
                <h2>انتخاب رنگ</h2>
                <div className="palette-grid">
                  {[
                    ["sage", "سبز مریم‌گلی", "#829b87"],
                    ["lavender", "یاسی", "#8d82bb"],
                    ["ocean", "آبی اقیانوسی", "#5b91a2"],
                    ["rose", "صورتی ملایم", "#c17f91"],
                    ["sand", "شنی", "#b89b72"],
                  ].map(([key, title, color]) => (
                    <button
                      key={key}
                      className={`palette-option ${palette === key ? "chosen" : ""}`}
                      onClick={() => setPalette(key)}
                    >
                      <span className="palette-swatch" style={{ background: color }} />
                      <b>{title}</b>
                    </button>
                  ))}
                </div>
                <div className="theme-row">
                  <div>
                    <b>حالت تاریک</b>
                    <small>تغییر ظاهر روشن و تاریک</small>
                  </div>
                  <button
                    className="secondary-button"
                    onClick={() => setDark(!dark)}
                  >
                    {dark ? "فعال" : "غیرفعال"}
                  </button>
                </div>
              </div>
            </PageSection>
          )}

          {["finance", "habits", "journal", "notes"].includes(page) && (
            <PageSection
              title={pageTitle}
              description="این بخش در مرحله بعد به امکانات کامل و ذخیره‌سازی متصل می‌شود."
            >
              <div className="panel">
                <EmptyState text="زیرساخت این بخش در حال آماده‌سازی است." />
              </div>
            </PageSection>
          )}

          {loading && <div className="loading-inline">در حال دریافت اطلاعات...</div>}
        </div>

        <footer className="footer">NIRA <span>•</span> فضای مشترک شما</footer>
      </main>
    </div>
  );
}

function StatCard({ title, value, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <i>{icon}</i>
      </div>
      <strong>{value}</strong>
    </div>
  );
}

function PageSection({ title, description, children }) {
  return (
    <>
      <div className="section-title">
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </>
  );
}

function TaskList({ tasks, onToggle }) {
  return (
    <div className="task-list">
      {tasks.map((task) => (
        <button
          key={task.id}
          className={`task ${task.completed ? "completed" : ""}`}
          onClick={() => onToggle(task)}
        >
          <span className="check">{task.completed ? "✓" : ""}</span>
          <span className="task-copy">
            <b>{task.title}</b>
            <small>{task.due_date || "بدون تاریخ"}</small>
          </span>
          <span className="task-arrow">‹</span>
        </button>
      ))}
    </div>
  );
}

function ProjectList({ projects }) {
  return (
    <div className="project-list">
      {projects.map((project) => (
        <div className="project-item" key={project.id}>
          <div className="project-top">
            <b>{project.title}</b>
            <span className="soft-badge">{project.status || "فعال"}</span>
          </div>
          <p>{project.description || "بدون توضیحات"}</p>
          <div className="progress-track">
            <span style={{ width: `${Math.min(100, Math.max(0, project.progress || 0))}%` }} />
          </div>
          <small>{project.progress || 0}% پیشرفت</small>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ text }) {
  return <div className="empty-state"><p>{text}</p></div>;
}

export default App;
