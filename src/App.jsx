
import { useEffect, useMemo, useState } from "react";
import "./index.css";
import { supabase } from "./lib/supabase";

const navItems = [
  ["overview", "نمای کلی", "⌂"],
  ["projects", "پروژه‌ها", "▦"],
  ["planning", "برنامه‌ریزی", "▤"],
  ["study", "مطالعه و درس", "◷"],
  ["goals", "اهداف", "◎"],
  ["life", "وضعیت زندگی", "♡"],
  ["finance", "مدیریت مالی", "↗"],
  ["habits", "عادت‌ها", "✳"],
  ["journal", "دفتر روزانه", "▧"],
  ["notes", "یادداشت‌ها", "✎"],
  ["profile", "پروفایل من", "♙"]
];

const palettes = [
  { id: "lavender", name: "یاسی آرام", color: "#7776c9", soft: "#efefff" },
  { id: "sage", name: "سبز مریم‌گلی", color: "#668b78", soft: "#edf5ef" },
  { id: "ocean", name: "آبی اقیانوسی", color: "#4e83a5", soft: "#eaf3f8" },
  { id: "rose", name: "رز ملایم", color: "#bd788b", soft: "#faeef2" },
  { id: "sand", name: "شن و ماسه", color: "#a78355", soft: "#f7f1e8" },
  { id: "slate", name: "خاکستری مینیمال", color: "#697786", soft: "#edf0f3" }
];

const initialTasks = [
  { id: 1, title: "مرور برنامه هفتگی", meta: "امروز · برنامه‌ریزی", done: true },
  { id: 2, title: "تکمیل ساختار پروژه NIRA", meta: "امروز · پروژه شخصی", done: false },
  { id: 3, title: "مطالعه فصل اول", meta: "امروز · مطالعه", done: false }
];

const projects = [
  { name: "راه‌اندازی NIRA", detail: "طراحی و توسعه فضای کاری دونفره", progress: 42, tag: "شخصی" },
  { name: "برنامه مطالعاتی", detail: "سامان‌دهی درس‌ها و جلسات مطالعه", progress: 68, tag: "مشترک" },
  { name: "برنامه مالی", detail: "ثبت هزینه‌ها و هدف‌گذاری مالی", progress: 25, tag: "مشترک" }
];

const moods = ["خوب", "آرام", "متمرکز", "خسته", "پراسترس", "نیازمند استراحت"];

function App() {
  const [active, setActive] = useState("overview");
  const [dark, setDark] = useState(false);
  const [palette, setPalette] = useState("lavender");

  const [tasks, setTasks] = useState(initialTasks);

  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);

  const [subject, setSubject] = useState("زیست‌شناسی");
  const [part, setPart] = useState("پارت اول");
  const [topic, setTopic] = useState("");

  const [profile, setProfile] = useState({
    name: "کاربر اول",
    age: "",
    height: "",
    weight: "",
    mood: "متمرکز"
  });

  const [savedProfile, setSavedProfile] = useState(false);

  // وضعیت اتصال دیتابیس
  const [dbStatus, setDbStatus] = useState("در حال بررسی اتصال...");
  const [dbMessage, setDbMessage] = useState("");

  // بررسی اتصال به Supabase
  useEffect(() => {
    let cancelled = false;

    async function checkDatabase() {
      try {
        setDbStatus("در حال بررسی اتصال...");
        setDbMessage("");

        const { data, error } = await supabase
          .from("nira_connection_test")
          .select("message")
          .eq("id", 1)
          .maybeSingle();

        if (cancelled) return;

        if (error) {
          setDbStatus("خطا در اتصال");
          setDbMessage(error.message);
          return;
        }

        if (!data) {
          setDbStatus("اتصال برقرار است؛ اطلاعات آزمایشی پیدا نشد");
          return;
        }

        setDbStatus("اتصال موفق است");
        setDbMessage(data.message);

      } catch (error) {
        if (cancelled) return;

        setDbStatus("خطا در بررسی دیتابیس");
        setDbMessage(error?.message || "خطای ناشناخته");
      }
    }

    checkDatabase();

    return () => {
      cancelled = true;
    };
  }, []);

  // تایمر مطالعه
  useEffect(() => {
    if (!running) return;

    const id = window.setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);

    return () => window.clearInterval(id);
  }, [running]);

  const today = useMemo(() => {
    return new Intl.DateTimeFormat("fa-IR", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    }).format(new Date());
  }, []);

  const formatTime = value => {
    const h = String(Math.floor(value / 3600)).padStart(2, "0");
    const m = String(Math.floor((value % 3600) / 60)).padStart(2, "0");
    const s = String(value % 60).padStart(2, "0");

    return `${h}:${m}:${s}`;
  };

  const pageTitle =
    navItems.find(([key]) => key === active)?.[1] || "تنظیمات";

  const selectedPalette =
    palettes.find(p => p.id === palette) || palettes[0];

  const updateProfile = (key, value) => {
    setProfile(old => ({
      ...old,
      [key]: value
    }));
  };

  return (
    <div
      className={`app ${dark ? "dark" : ""}`}
      data-palette={palette}
      dir="rtl"
      style={{
        "--accent": selectedPalette.color,
        "--accent-soft": selectedPalette.soft
      }}
    >
      <aside className="sidebar">

        <div className="brand">
          <div className="brand-mark">N</div>
          <div>
            <strong>NIRA</strong>
            <span>فضای کاری مشترک</span>
          </div>
        </div>

        <div className="workspace-label">
          فضای دونفره شما
        </div>

        <nav>
          {navItems.map(([key, label, icon]) => (
            <button
              key={key}
              className={`nav-item ${active === key ? "active" : ""}`}
              onClick={() => setActive(key)}
            >
              <span className="nav-icon">{icon}</span>
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">

          <div className="member-row">
            <div className="avatar avatar-one">
              {profile.name.trim().charAt(0) || "ک"}
            </div>

            <div>
              <b>{profile.name || "کاربر اول"}</b>
              <small>عضو فضای NIRA</small>
            </div>

            <i className="online-dot" />
          </div>

          <div className="member-row">
            <div className="avatar avatar-two">+</div>
            <div>
              <b>کاربر دوم</b>
              <small>دعوت پس از راه‌اندازی</small>
            </div>
          </div>

          <button
            className="settings-button"
            onClick={() => setActive("settings")}
          >
            ⚙ <span>تنظیمات</span>
          </button>

        </div>
      </aside>

      <main className="main">

        <header className="topbar">
          <div className="breadcrumb">
            NIRA <span>/</span> {pageTitle}
          </div>

          <div className="top-actions">
            <span className="today">{today}</span>

            <button
              className="icon-button"
              aria-label="تغییر تم"
              onClick={() => setDark(!dark)}
            >
              {dark ? "☀" : "☾"}
            </button>

            <button
              className="avatar avatar-one top-avatar"
              onClick={() => setActive("profile")}
            >
              {profile.name.trim().charAt(0) || "ک"}
            </button>
          </div>
        </header>

        {/* داشبورد */}
        {active === "overview" && (
          <section className="content">

            <div className="welcome-row">
              <div>
                <div className="eyebrow">داشبورد شما</div>
                <h1>روزت بخیر <span>✦</span></h1>
                <p>
                  اینجا می‌تونی تصویر کلی برنامه‌ها و مسیر پیشرفتتون رو ببینی.
                </p>
              </div>

              <button
                className="primary-button"
                onClick={() => setActive("planning")}
              >
                ＋ افزودن برنامه
              </button>
            </div>

            {/* وضعیت اتصال دیتابیس */}
            <section className="panel" style={{ marginBottom: 20 }}>
              <div className="panel-heading">
                <div>
                  <h2>وضعیت دیتابیس NIRA</h2>
                  <p>بررسی ارتباط سایت با پایگاه داده</p>
                </div>

                <span className="soft-badge">
                  Supabase
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <i
                  className={
                    dbStatus === "اتصال موفق است"
                      ? "online-dot"
                      : "offline-dot"
                  }
                />

                <b>{dbStatus}</b>
              </div>

              {dbMessage && (
                <small
                  style={{
                    display: "block",
                    marginTop: 10,
                    opacity: 0.75
                  }}
                >
                  {dbMessage}
                </small>
              )}
            </section>

            {/* وضعیت اعضا */}
            <section className="presence-panel panel">

              <div className="presence-user">
                <div className="avatar avatar-one large-avatar">
                  {profile.name.trim().charAt(0) || "ک"}
                </div>

                <div className="presence-copy">
                  <b>{profile.name || "کاربر اول"}</b>
                  <span>
                    <i className="online-dot" />
                    آنلاین · حال روحی: {profile.mood}
                  </span>

                  <small>
                    {running
                      ? `در حال درس خواندن · ${subject}، ${part}`
                      : "در حال حاضر مشغول مطالعه نیست"}
                  </small>
                </div>

                <button
                  className="tiny-edit"
                  onClick={() => setActive("profile")}
                >
                  ویرایش پروفایل
                </button>
              </div>

              <div className="presence-divider" />

              <div className="presence-user other-user">
                <div className="avatar avatar-two large-avatar">ن</div>

                <div className="presence-copy">
                  <b>کاربر دوم</b>
                  <span>
                    <i className="offline-dot" />
                    آفلاین · حال روحی: ثبت نشده
                  </span>

                  <small>
                    آخرین وضعیت پس از اتصال حساب دوم نمایش داده می‌شود
                  </small>
                </div>

                <span className="demo-label">
                  نمایش آزمایشی
                </span>
              </div>

            </section>

            {/* آمار */}
            <div className="stats-grid">
              <Stat
                label="پروژه‌های فعال"
                value="۰۳"
                hint="۲ پروژه مشترک"
                icon="▦"
              />

              <Stat
                label="کارهای باقی‌مانده"
                value={String(tasks.filter(t => !t.done).length).padStart(2, "0")}
                hint="برای امروز"
                icon="☷"
              />

              <Stat
                label="مطالعه امروز"
                value={running ? formatTime(seconds) : "۰:۰۰"}
                hint="زمان جلسه جاری"
                icon="◷"
              />

              <Stat
                label="اهداف در حال پیگیری"
                value="۰۴"
                hint="در بازه‌های مختلف"
                icon="◎"
              />
            </div>

            <div className="dashboard-grid">

              {/* کارهای امروز */}
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>کارهای امروز</h2>
                    <p>قدم‌های کوچک، پیشرفت‌های بزرگ</p>
                  </div>

                  <button
                    className="text-button"
                    onClick={() => setActive("planning")}
                  >
                    مشاهده برنامه‌ها ←
                  </button>
                </div>

                <div className="task-list">
                  {tasks.map(task => (
                    <button
                      key={task.id}
                      className={`task ${task.done ? "completed" : ""}`}
                      onClick={() =>
                        setTasks(old =>
                          old.map(t =>
                            t.id === task.id
                              ? { ...t, done: !t.done }
                              : t
                          )
                        )
                      }
                    >
                      <span className="check">
                        {task.done ? "✓" : ""}
                      </span>

                      <span className="task-copy">
                        <b>{task.title}</b>
                        <small>{task.meta}</small>
                      </span>

                      <span className="task-arrow">‹</span>
                    </button>
                  ))}
                </div>

                <div className="task-footer">
                  {tasks.filter(t => t.done).length} از {tasks.length} کار انجام شده
                </div>
              </section>

              {/* تایمر مطالعه */}
              <section className="panel study-panel">
                <div className="panel-heading">
                  <div>
                    <h2>تایمر مطالعه</h2>
                    <p>جلسه مطالعه‌ات رو ثبت کن</p>
                  </div>

                  <span className="soft-badge">
                    Study Tracker
                  </span>
                </div>

                <div className="timer-display">
                  {formatTime(seconds)}
                </div>

                <div className="timer-fields">
                  <label>
                    درس
                    <select
                      value={subject}
                      onChange={e => setSubject(e.target.value)}
                    >
                      <option>زیست‌شناسی</option>
                      <option>ریاضی</option>
                      <option>فیزیک</option>
                      <option>شیمی</option>
                      <option>ادبیات</option>
                      <option>زبان</option>
                    </select>
                  </label>

                  <label>
                    پارت
                    <select
                      value={part}
                      onChange={e => setPart(e.target.value)}
                    >
                      <option>پارت اول</option>
                      <option>پارت دوم</option>
                      <option>پارت سوم</option>
                      <option>عنوان اختصاصی</option>
                    </select>
                  </label>
                </div>

                <label className="topic-label">
                  مبحث (اختیاری)
                  <input
                    value={topic}
                    onChange={e => setTopic(e.target.value)}
                    placeholder="مثلاً فصل ژنتیک"
                  />
                </label>

                <div className="timer-actions">
                  <button
                    className="primary-button"
                    onClick={() => setRunning(!running)}
                  >
                    {running ? "توقف موقت" : "شروع مطالعه"}
                  </button>

                  <button
                    className="secondary-button"
                    onClick={() => {
                      setRunning(false);
                      setSeconds(0);
                    }}
                  >
                    پایان / صفر کردن
                  </button>
                </div>

                <small className="helper-text">
                  تایمر فعلاً در همین مرورگر کار می‌کند؛ ثبت دائمی جلسه‌ها
                  در مرحله بعدی فعال می‌شود.
                </small>
              </section>

              {/* پروژه‌ها */}
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>پروژه‌های در جریان</h2>
                    <p>نمایی از کارهایی که دنبال می‌کنید</p>
                  </div>

                  <button
                    className="text-button"
                    onClick={() => setActive("projects")}
                  >
                    همه پروژه‌ها ←
                  </button>
                </div>

                <div className="project-list">
                  {projects.map(p => (
                    <div className="project-item" key={p.name}>
                      <div className="project-top">
                        <div>
                          <b>{p.name}</b>
                          <small>{p.detail}</small>
                        </div>

                        <span className="soft-badge">
                          {p.tag}
                        </span>
                      </div>

                      <div className="progress-track">
                        <span style={{ width: `${p.progress}%` }} />
                      </div>

                      <div className="progress-label">
                        <span>پیشرفت</span>
                        <b>{p.progress}٪</b>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* دسترسی سریع */}
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>دسترسی سریع</h2>
                    <p>برای شروع یک کار تازه</p>
                  </div>
                </div>

                <div className="quick-grid">
                  <Quick
                    label="پروژه جدید"
                    icon="＋"
                    onClick={() => setActive("projects")}
                  />

                  <Quick
                    label="ثبت هزینه"
                    icon="↗"
                    onClick={() => setActive("finance")}
                  />

                  <Quick
                    label="ثبت عادت"
                    icon="✳"
                    onClick={() => setActive("habits")}
                  />

                  <Quick
                    label="یادداشت جدید"
                    icon="✎"
                    onClick={() => setActive("notes")}
                  />
                </div>
              </section>

            </div>
          </section>
        )}

        {/* پروفایل */}
        {active === "profile" && (
          <section className="content">

            <div className="section-title">
              <div className="eyebrow">حساب کاربری</div>
              <h1>پروفایل من</h1>
              <p>اطلاعات نمایشی و حال‌وهوای امروزت را مدیریت کن.</p>
            </div>

            <div className="panel profile-panel">

              <div className="profile-heading">
                <div className="avatar avatar-one profile-avatar">
                  {profile.name.trim().charAt(0) || "ک"}
                </div>

                <div>
                  <h2>{profile.name || "نام کاربر"}</h2>
                  <p>عضو فضای مشترک NIRA</p>
                </div>
              </div>

              <div className="form-grid">

                <label>
                  نام نمایشی
                  <input
                    value={profile.name}
                    onChange={e => updateProfile("name", e.target.value)}
                    placeholder="نامی که نمایش داده می‌شود"
                  />
                </label>

                <label>
                  سن
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={profile.age}
                    onChange={e => updateProfile("age", e.target.value)}
                    placeholder="اختیاری"
                  />
                </label>

                <label>
                  قد (سانتی‌متر)
                  <input
                    type="number"
                    min="1"
                    max="300"
                    value={profile.height}
                    onChange={e => updateProfile("height", e.target.value)}
                    placeholder="اختیاری"
                  />
                </label>

                <label>
                  وزن (کیلوگرم)
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={profile.weight}
                    onChange={e => updateProfile("weight", e.target.value)}
                    placeholder="اختیاری"
                  />
                </label>

                <label className="full-field">
                  حال روحی امروز
                  <select
                    value={profile.mood}
                    onChange={e => updateProfile("mood", e.target.value)}
                  >
                    {moods.map(m => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>

              </div>

              <div className="privacy-note">
                اطلاعات سن، قد و وزن اختیاری‌اند. قبل از انتشار نسخه آنلاین،
                تعیین می‌کنیم هر فیلد فقط برای خودت باشد یا با کاربر دوم
                به اشتراک گذاشته شود.
              </div>

              <button
                className="primary-button save-button"
                onClick={() => {
                  setSavedProfile(true);
                  window.setTimeout(() => setSavedProfile(false), 2500);
                }}
              >
                ذخیره تغییرات
              </button>

              {savedProfile && (
                <span className="saved-message">
                  تغییرات فعلاً در همین صفحه اعمال شد؛
                  ذخیره دائمی بعد از پیاده‌سازی پروفایل فعال می‌شود.
                </span>
              )}

            </div>
          </section>
        )}

        {/* تنظیمات */}
        {active === "settings" && (
          <section className="content">

            <div className="section-title">
              <div className="eyebrow">شخصی‌سازی</div>
              <h1>تنظیمات ظاهر</h1>
              <p>تم و پالت رنگی موردعلاقه‌ات را انتخاب کن.</p>
            </div>

            <div className="panel palette-panel">
              <h2>پالت رنگی NIRA</h2>

              <p className="muted">
                هر پالت رنگ تأکیدی و پس‌زمینه‌های ملایم خودش را دارد.
              </p>

              <div className="palette-grid">
                {palettes.map(p => (
                  <button
                    key={p.id}
                    className={`palette-option ${palette === p.id ? "chosen" : ""}`}
                    onClick={() => setPalette(p.id)}
                  >
                    <span
                      className="palette-swatch"
                      style={{ background: p.color }}
                    />

                    <span>
                      <b>{p.name}</b>
                      <small>
                        {p.id === palette ? "انتخاب شده" : "انتخاب پالت"}
                      </small>
                    </span>

                    {palette === p.id && <strong>✓</strong>}
                  </button>
                ))}
              </div>

              <div className="theme-row">
                <div>
                  <b>حالت نمایش</b>
                  <small>روشن یا تاریک</small>
                </div>

                <button
                  className="secondary-button"
                  onClick={() => setDark(!dark)}
                >
                  {dark ? "فعال‌کردن تم روشن" : "فعال‌کردن تم تاریک"}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* سایر بخش‌ها */}
        {!["overview", "profile", "settings"].includes(active) && (
          <section className="content empty-state">

            <div className="empty-icon">
              {navItems.find(([key]) => key === active)?.[2] || "✦"}
            </div>

            <div className="eyebrow">NIRA Workspace</div>

            <h1>{pageTitle}</h1>

            <p>
              بخش «{pageTitle}» در نقشه ساخت NIRA قرار دارد
              و در مرحله بعدی پیاده‌سازی می‌شود.
            </p>

            <button
              className="secondary-button"
              onClick={() => setActive("overview")}
            >
              بازگشت به داشبورد
            </button>

          </section>
        )}

        <footer className="footer">
          NIRA <span>·</span> فضای خصوصی برنامه‌ریزی و مدیریت زندگی
        </footer>

      </main>
    </div>
  );
}

function Stat({ label, value, hint, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <i>{icon}</i>
      </div>

      <strong>{value}</strong>
      <small>{hint}</small>
    </div>
  );
}

function Quick({ label, icon, onClick }) {
  return (
    <button className="quick-action" onClick={onClick}>
      <span>{icon}</span>
      <b>{label}</b>
    </button>
  );
}

export default App;
