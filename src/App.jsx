
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import "./App.css";
const WORKSPACE_ID = "637391ae-9d33-4690-945d-33a024fd0204";
const navItems = [
  ["overview", "داشبورد", "⌂"],
  ["projects", "پروژه‌ها", "▦"],
  ["calendar", "تقویم", "▦"],
  ["study", "مطالعه و درس", "✎"],
  ["health", "وضعیت سلامت", "♡"],
  ["profile", "پروفایل", "◉"],
];
const palettes = [
  ["sage", "سبز آرام", "#829b87"], ["lavender", "یاسی", "#9888b5"],
  ["ocean", "اقیانوسی", "#668fa5"], ["rose", "رز", "#bd8290"],
  ["sand", "شنی", "#b39a75"], ["olive", "زیتونی", "#89936b"],
  ["sky", "آسمانی", "#78a5bd"], ["peach", "هلویی", "#c58e76"],
  ["mint", "نعنایی", "#72a99a"], ["plum", "آلویی", "#967b9e"],
];
const backgrounds = [
  ["turquoise", "فیروزه‌ای", "#d9eeee"], ["black", "مشکی", "#25272b"],
  ["blue", "آبی", "#dce8f8"], ["red", "قرمز", "#f4dddd"],
  ["green", "سبز", "#deeddf"], ["purple", "بنفش", "#e9e0f4"],
  ["pink", "صورتی", "#f6e1e9"], ["sand", "شنی", "#eee5d5"],
  ["lilac", "یاسی", "#eee5f5"], ["peach", "هلویی", "#f5e4d8"],
  ["mint", "نعنایی", "#dcefe8"],
];
const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const jalali = (value, options = {}) => {
  if (!value) return "—";
  const p = String(value).slice(0, 10).split("-").map(Number);
  if (p.length !== 3 || p.some(Number.isNaN)) return "—";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric", month: "long", day: "numeric", ...options,
  }).format(new Date(Date.UTC(p[0], p[1] - 1, p[2], 12)));
};
const jalaliParts = date => {
  const parts = new Intl.DateTimeFormat("en-US-u-ca-persian", {
    year: "numeric", month: "numeric", day: "numeric",
  }).formatToParts(date);
  return Object.fromEntries(parts.filter(p => p.type !== "literal").map(p => [p.type, Number(p.value)]));
};
const isoDate = date => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const addDays = (date, amount) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + amount);
  return isoDate(d);
};
const jalaliToISO = (jy, jm, jd) => {
  const start = new Date(jy + 621, 2, 19, 12);
  const end = new Date(jy + 622, 3, 2, 12);
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const p = jalaliParts(d);
    if (p.year === jy && p.month === jm && p.day === jd) return isoDate(d);
  }
  return "";
};
const errorText = error => error?.message || "خطای نامشخص";
const cycleMessages = [
  "امروز با خودت مهربان‌تر باش؛ استراحت و آرامش هم بخشی از مراقبت از خودته. 🌷",
  "بدنت ممکنه کمی انرژی کمتری داشته باشه؛ به نیازهاش گوش بده و عجله نکن. 🤍",
  "نوشیدن آب کافی و استراحت کوتاه می‌تونه حال امروزت رو بهتر کنه. 🌿",
  "لازم نیست امروز همه‌چیز رو با سرعت پیش ببری؛ قدم‌های کوچیک هم ارزشمندن. 🌸",
  "به خودت فرصت بده و اگر احساس خستگی داری، کمی بیشتر استراحت کن. ☁️",
  "امروز هم مراقبت از خودت اولویت داره؛ با خودت مهربون بمون. 💗",
  "یک روز دیگه از این مرحله گذشت؛ به بدنت فرصت بازیابی بده. 🌱",
];
const normalMessages = [
  "امروز رو با انرژی و توجه به حال خوبت شروع کن. 🌱",
  "یادت نره در کنار کارها و برنامه‌هات، زمانی هم برای خودت داشته باشی. ☀️",
  "به نیازهای بدنت توجه کن؛ خواب، آب کافی و تغذیه متعادل مهم‌اند. 🌿",
  "قرار نیست هر روز عالی باشه؛ همین که به خودت اهمیت می‌دی کافیه. 🤍",
  "برای خودت یک لحظه آرامش بساز؛ حتی چند دقیقه هم اثر داره. 🌸",
  "امروز فرصت خوبیه برای رسیدگی به خودت و کارهایی که دوست داری. ✨",
  "با آرامش پیش برو و به خودت برای تلاش‌هات فرصت نفس کشیدن بده. 🍃",
];
const getCycleMessage = info => {
  if (!info) return "مراقبت از خودت رو در اولویت قرار بده. 🌱";
  if (info.phase === "قاعدگی") return cycleMessages[Math.min(6, Math.max(0, info.day - 1))];
  if (info.phase === "PMS") return "ممکنه در این روزها تغییرات خلق‌وخو یا علائم جسمی رو تجربه کنی؛ استراحت، تغذیه مناسب و مهربانی با خودت رو فراموش نکن. 🤍";
  if (info.phase === "تخمک‌گذاری") return "در این بازه ممکنه تغییراتی در انرژی و ترشحات بدن دیده بشه؛ این زمان‌بندی تخمینیه و برای پیشگیری از بارداری قابل اتکا نیست. 🌼";
  const day = Math.floor((new Date(`${todayISO()}T12:00:00`) - new Date("2026-01-01T12:00:00")) / 86400000);
  return normalMessages[((day % normalMessages.length) + normalMessages.length) % normalMessages.length];
};
function Panel({ title, children, action, className = "" }) {
  return <section className={`panel ${className}`}>
    <div className="panel-heading"><h3>{title}</h3>{action}</div>
    {children}
  </section>;
}
function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}
function Empty({ children = "هنوز اطلاعاتی ثبت نشده است." }) {
  return <div className="empty-state">{children}</div>;
}
function JalaliDatePicker({ value, onChange, label = "انتخاب تاریخ" }) {
  const [open, setOpen] = useState(false);
  const initial = value ? new Date(`${value}T12:00:00`) : new Date();
  const parts = jalaliParts(initial);
  const [year, setYear] = useState(parts.year);
  const [month, setMonth] = useState(parts.month);
  const monthNames = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  const firstISO = jalaliToISO(year, month, 1);
  const firstDate = firstISO ? new Date(`${firstISO}T12:00:00`) : new Date();
  const offset = (firstDate.getDay() + 1) % 7;
  const daysInMonth = month <= 6 ? 31 : month <= 11 ? 30 : (jalaliToISO(year, 12, 30) ? 30 : 29);
  const weekdays = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
  const changeMonth = amount => {
    let m = month + amount, y = year;
    if (m > 12) { m = 1; y++; }
    if (m < 1) { m = 12; y--; }
    setMonth(m); setYear(y);
  };
  return <div className="jalali-date-picker">
    <button type="button" className="date-picker-trigger" onClick={() => setOpen(v => !v)}>
      <span>{value ? jalali(value) : label}</span><span>▦</span>
    </button>
    {open && <div className="jalali-date-popup">
      <div className="calendar-month-heading">
        <button type="button" className="secondary-button" onClick={() => changeMonth(-1)}>ماه قبل</button>
        <strong>{monthNames[month - 1]} {year.toLocaleString("fa-IR")}</strong>
        <button type="button" className="secondary-button" onClick={() => changeMonth(1)}>ماه بعد</button>
      </div>
      <div className="calendar-grid">
        {weekdays.map((d, i) => <div className="calendar-weekday" key={i}>{d}</div>)}
        {Array.from({ length: offset }, (_, i) => <span key={`empty-${i}`} />)}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const iso = jalaliToISO(year, month, day);
          return <button type="button" key={day} className={`calendar-day ${value === iso ? "selected" : ""} ${todayISO() === iso ? "today" : ""}`} onClick={() => { onChange(iso); setOpen(false); }}>
            {day.toLocaleString("fa-IR")}
          </button>;
        })}
      </div>
      <div className="date-picker-footer">
        <button type="button" className="secondary-button" onClick={() => { onChange(todayISO()); setOpen(false); }}>امروز</button>
        <button type="button" className="secondary-button" onClick={() => setOpen(false)}>بستن</button>
      </div>
    </div>}
  </div>;
}
function CycleChart({ info }) {
  if (!info) return <Empty>برای نمایش نمودار، ابتدا تاریخ شروع چرخه ثبت شود.</Empty>;
  const { length, period, day } = info;
  const ovulation = Math.max(period + 1, length - 14);
  const ovulationDays = Math.min(2, Math.max(1, length - ovulation + 1));
  const pmsStart = Math.max(period + 1, length - 5);
  const sections = [
    { name: "قاعدگی", days: Math.min(period, length), color: "#df6874" },
    { name: "تخمک‌گذاری", days: ovulationDays, color: "#65a5d6" },
    { name: "PMS", days: Math.max(1, length - pmsStart + 1), color: "#e7a05e" },
  ];
  const used = sections.reduce((sum, item) => sum + item.days, 0);
  const otherDays = Math.max(0, length - used);
  const all = [...sections, { name: "سایر روزها", days: otherDays, color: "rgba(130,145,135,.2)" }];
  const total = all.reduce((sum, item) => sum + item.days, 0) || length;
  let cursor = 0;
  const gradient = all.map(item => {
    const start = cursor / total * 100;
    cursor += item.days;
    return `${item.color} ${start}% ${cursor / total * 100}%`;
  }).join(", ");
  return <div className="cycle-chart-wrap">
    <div className="cycle-donut" style={{ background: `conic-gradient(${gradient})` }}>
      <div className="cycle-donut-center"><strong>{day > length ? "—" : `روز ${day}`}</strong><span>{info.phase}</span></div>
    </div>
    <div className="cycle-legend">{sections.map(item => <div className="cycle-legend-item" key={item.name}><span className="cycle-legend-dot" style={{ background: item.color }} /><span>{item.name}</span><small>{item.days} روز</small></div>)}</div>
    <p className="muted">این نمودار برآوردی است. زمان تخمک‌گذاری و علائم PMS ممکن است در افراد و چرخه‌های مختلف تغییر کنند.</p>
  </div>;
}
function CalendarView({ items, onDetails, onAddEvent }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const today = new Date(`${todayISO()}T12:00:00`);
  const monthAnchor = new Date(today);
  monthAnchor.setDate(1);
  monthAnchor.setMonth(monthAnchor.getMonth() + monthOffset);
  const currentParts = jalaliParts(monthAnchor);
  const monthTitle = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "long", year: "numeric" }).format(monthAnchor);
  const firstDay = new Date(monthAnchor);
  let guard = 0;
  while (jalaliParts(firstDay).day !== 1 && guard++ < 35) firstDay.setDate(firstDay.getDate() - 1);
  const cells = [];
  const cursor = new Date(firstDay);
  for (let i = 0; i < 42; i++) {
    const p = jalaliParts(cursor);
    cells.push({ iso: isoDate(cursor), day: p.day, inMonth: p.year === currentParts.year && p.month === currentParts.month });
    cursor.setDate(cursor.getDate() + 1);
    if (i >= 27 && jalaliParts(cursor).month !== currentParts.month) break;
  }
  const selectedItems = items.filter(item => item.date === selectedDate);
  const weekdays = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
  const submitEvent = e => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddEvent(selectedDate, newTitle.trim());
    setNewTitle("");
    setShowAdd(false);
  };
  return <div className="jalali-calendar">
    <div className="calendar-month-heading">
      <button className="secondary-button" onClick={() => setMonthOffset(x => x - 1)}>ماه قبل</button>
      <strong>{monthTitle}</strong>
      <button className="secondary-button" onClick={() => setMonthOffset(x => x + 1)}>ماه بعد</button>
    </div>
    <div className="calendar-grid">
      {weekdays.map((d, i) => <div className="calendar-weekday" key={i}>{d}</div>)}
      {cells.map(cell => {
        const dayItems = items.filter(item => item.date === cell.iso);
        return <button type="button" key={cell.iso} className={`calendar-day ${!cell.inMonth ? "outside" : ""} ${cell.iso === todayISO() ? "today" : ""} ${cell.iso === selectedDate ? "selected" : ""}`} onClick={() => { setSelectedDate(cell.iso); setShowAdd(false); }}>
          <span>{cell.day.toLocaleString("fa-IR")}</span>
          {dayItems.length > 0 && <i />}
          {dayItems.length > 1 && <small>{dayItems.length.toLocaleString("fa-IR")}</small>}
        </button>;
      })}
    </div>
    <div className="calendar-selected-heading"><strong>{jalali(selectedDate)}</strong><span>{selectedItems.length.toLocaleString("fa-IR")} مورد</span></div>
    {selectedItems.length ? selectedItems.map((item, i) => <div className="calendar-row" key={`${item.type}-${item.id || item.title}-${i}`}>
      <div><strong>{item.title}</strong><small>{item.type}</small></div>
      <button className="secondary-button" onClick={() => onDetails(item)}>بیشتر...</button>
    </div>) : <Empty>برای این روز موردی ثبت نشده است.</Empty>}
    <div className="calendar-add-event">
      {!showAdd ? <button type="button" className="primary-button" onClick={() => setShowAdd(true)}>＋ ثبت رویداد جدید</button> :
        <form className="form-grid" onSubmit={submitEvent}>
          <Field label="عنوان رویداد"><input autoFocus value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="عنوان رویداد جدید" required /></Field>
          <Field label="تاریخ رویداد"><JalaliDatePicker value={selectedDate} onChange={setSelectedDate} /></Field>
          <button className="primary-button" type="submit">ثبت رویداد</button>
          <button className="secondary-button" type="button" onClick={() => setShowAdd(false)}>انصراف</button>
        </form>}
    </div>
  </div>;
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
  const [background, setBackground] = useState(localStorage.getItem("nira-background") || "turquoise");
  const [glass, setGlass] = useState(Number(localStorage.getItem("nira-glass") ?? 35));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [members, setMembers] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [cycleUserId, setCycleUserId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [events, setEvents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [plans, setPlans] = useState([]);
  const [planItems, setPlanItems] = useState([]);
  const [progress, setProgress] = useState([]);
  const [healthRecords, setHealthRecords] = useState([]);
  const [dailyStatuses, setDailyStatuses] = useState([]);
  const [cycleRecords, setCycleRecords] = useState([]);
  const [cycleSettings, setCycleSettings] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [projectDate, setProjectDate] = useState(todayISO());
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(todayISO());
  const [studyTitle, setStudyTitle] = useState("");
  const [studyDate, setStudyDate] = useState(todayISO());
  const [studyViewDate, setStudyViewDate] = useState(todayISO());
  const [studyMinutes, setStudyMinutes] = useState("25");
  const [partType, setPartType] = useState("focus");
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [planTitle, setPlanTitle] = useState("");
  const [planDate, setPlanDate] = useState(todayISO());
  const [planItemTitle, setPlanItemTitle] = useState("");
  const [healthTitle, setHealthTitle] = useState("");
  const [healthDescription, setHealthDescription] = useState("");
  const [healthViewDate, setHealthViewDate] = useState(todayISO());
  const [mentalStatus, setMentalStatus] = useState("خوب");
  const [mentalDescription, setMentalDescription] = useState("");
  const [cycleStart, setCycleStart] = useState(todayISO());
  const [cyclePmsStart, setCyclePmsStart] = useState("");
  const [cycleEnd, setCycleEnd] = useState("");
  const [cycleLength, setCycleLength] = useState("28");
  const [periodLength, setPeriodLength] = useState("5");
  const [displayName, setDisplayName] = useState("");
  const [selectedDetail, setSelectedDetail] = useState(null);
  const currentUserId = session?.user?.id;
  const say = message => { setNotice(message); setError(""); };
  const fail = message => { setError(message); setNotice(""); };
  const tableLoaders = useMemo(() => ({
    projects: async () => {
      const r = await supabase.from("projects").select("*").eq("workspace_id", WORKSPACE_ID).order("created_at", { ascending: false });
      if (r.error) throw r.error;
      setProjects(r.data || []);
    },
    events: async () => {
      const r = await supabase.from("calendar_events").select("*").eq("workspace_id", WORKSPACE_ID).order("event_date");
      if (r.error) throw r.error;
      setEvents(r.data || []);
    },
    sessions: async () => {
      const r = await supabase.from("study_sessions").select("*").eq("workspace_id", WORKSPACE_ID).order("created_at", { ascending: false });
      if (r.error) throw r.error;
      setSessions(r.data || []);
    },
    plans: async () => {
      const r = await supabase.from("study_plans").select("*").eq("workspace_id", WORKSPACE_ID).order("plan_date");
      if (r.error) throw r.error;
      setPlans(r.data || []);
    },
    planItems: async () => {
      const r = await supabase.from("study_plan_items").select("*").eq("workspace_id", WORKSPACE_ID).order("sort_order");
      if (r.error) throw r.error;
      setPlanItems(r.data || []);
    },
    progress: async () => {
      const r = await supabase.from("study_plan_progress").select("*").eq("workspace_id", WORKSPACE_ID);
      if (r.error) throw r.error;
      setProgress(r.data || []);
    },
    health: async () => {
      const r = await supabase.from("health_records").select("*").eq("workspace_id", WORKSPACE_ID).order("record_date", { ascending: false });
      if (r.error) throw r.error;
      setHealthRecords(r.data || []);
    },
    daily: async () => {
      const r = await supabase.from("daily_status").select("*").order("status_date", { ascending: false });
      if (r.error) throw r.error;
      setDailyStatuses(r.data || []);
    },
    announcements: async () => {
      const r = await supabase.from("announcements").select("*").eq("workspace_id", WORKSPACE_ID).order("publish_date", { ascending: false });
      if (r.error) throw r.error;
      setAnnouncements(r.data || []);
    },
    cycle: async () => {
      const [r, s] = await Promise.all([
        supabase.from("cycle_records").select("*").eq("workspace_id", WORKSPACE_ID).order("start_date", { ascending: false }),
        supabase.from("cycle_settings").select("*").eq("workspace_id", WORKSPACE_ID),
      ]);
      if (r.error) throw r.error;
      if (s.error) throw s.error;
      setCycleRecords(r.data || []);
      const ownerSettings = (s.data || []).find(x => x.user_id === cycleUserId);
      setCycleSettings(ownerSettings || null);
      if (ownerSettings) {
        setCycleLength(String(ownerSettings.cycle_length || 28));
        setPeriodLength(String(ownerSettings.period_length || 5));
      }
    },
  }), [cycleUserId]);
  const loadData = useCallback(async uid => {
    if (!uid) return;
    setLoading(true);
    setError("");
    try {
      const mr = await supabase.from("workspace_members").select("workspace_id,user_id,role").eq("workspace_id", WORKSPACE_ID);
      if (mr.error) throw mr.error;
      const memberRows = mr.data || [];
      setMembers(memberRows);
      const mine = memberRows.find(m => String(m.user_id).toLowerCase() === String(uid).toLowerCase());
      setIsAdmin(String(mine?.role || "").toLowerCase() === "admin");
      const owner = memberRows.find(m => String(m.role || "").toLowerCase() !== "admin");
      setCycleUserId(owner?.user_id || null);
      const ids = memberRows.map(m => m.user_id);
      if (ids.length) {
        const pr = await supabase.from("profiles").select("id,display_name").in("id", ids);
        if (!pr.error) {
          const own = (pr.data || []).find(p => p.id === uid);
          setProfile(own || null);
          setDisplayName(own?.display_name || "");
        }
      }
      await Promise.all([
        tableLoaders.projects(), tableLoaders.events(), tableLoaders.sessions(),
        tableLoaders.plans(), tableLoaders.planItems(), tableLoaders.progress(),
        tableLoaders.health(), tableLoaders.daily(), tableLoaders.announcements(),
      ]);
    } catch (e) {
      fail(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [tableLoaders]);
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      if (!data.session) setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) {
        setUser(null); setProfile(null); setMembers([]); setLoading(false);
      }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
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
    localStorage.setItem("nira-background", background);
    localStorage.setItem("nira-glass", String(glass));
  }, [dark, palette, background, glass]);
  useEffect(() => {
    const clock = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(clock);
  }, []);
  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => setTimerSeconds(s => s + 1), 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);
  useEffect(() => {
    if (cycleUserId) tableLoaders.cycle().catch(e => fail(errorText(e)));
  }, [cycleUserId, tableLoaders]);
  useEffect(() => {
    const existing = dailyStatuses.find(s => s.user_id === currentUserId && s.status_date === healthViewDate);
    setMentalStatus(existing?.status || "خوب");
    setMentalDescription(existing?.description || "");
  }, [healthViewDate, dailyStatuses, currentUserId]);
  const refresh = async keys => {
    try {
      await Promise.all([...new Set(keys)].map(key => tableLoaders[key]?.()));
    } catch (e) { fail(errorText(e)); }
  };
  const run = async (operation, successMessage, keys = []) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await operation();
      if (result?.error) throw result.error;
      if (successMessage) say(successMessage);
      await refresh(keys);
      return true;
    } catch (e) {
      fail(errorText(e));
      return false;
    } finally { setBusy(false); }
  };
  const login = async e => {
    e.preventDefault(); setBusy(true); fail("");
    const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
    if (loginError) fail(errorText(loginError));
    setBusy(false);
  };
  const logout = async () => {
    await supabase.auth.signOut();
    setPage("overview"); setMobileMenuOpen(false);
  };
  const saveProfile = () => run(
    () => supabase.from("profiles").upsert({ id: currentUserId, display_name: displayName.trim() }, { onConflict: "id" }),
    "پروفایل ذخیره شد.", []
  ).then(ok => { if (ok) setProfile(p => ({ ...p, display_name: displayName.trim() })); });
  const addProject = e => {
    e.preventDefault();
    if (!projectTitle.trim()) return;
    run(() => supabase.from("projects").insert({
      workspace_id: WORKSPACE_ID, user_id: currentUserId, title: projectTitle.trim(),
      description: projectDescription.trim(), project_date: projectDate, status: "در حال انجام", progress: 0,
    }), "پروژه اضافه شد.", ["projects"]).then(ok => {
      if (ok) { setProjectTitle(""); setProjectDescription(""); }
    });
  };
  const editProject = async item => {
    const title = window.prompt("عنوان جدید پروژه:", item.title);
    if (title === null || !title.trim()) return;
    const description = window.prompt("توضیحات پروژه:", item.description || "");
    if (description === null) return;
    await run(() => supabase.from("projects").update({ title: title.trim(), description }).eq("id", item.id), "پروژه ویرایش شد.", ["projects"]);
  };
  const deleteProject = item => {
    if (!window.confirm(`پروژه «${item.title}» حذف شود؟`)) return;
    run(() => supabase.from("projects").delete().eq("id", item.id), "پروژه حذف شد.", ["projects"]);
  };
  const addEvent = e => {
    e.preventDefault();
    if (!eventTitle.trim()) return;
    run(() => supabase.from("calendar_events").insert({
      workspace_id: WORKSPACE_ID, user_id: currentUserId, title: eventTitle.trim(),
      event_date: eventDate, source_type: "manual",
    }), "رویداد به تقویم اضافه شد.", ["events"]).then(ok => { if (ok) setEventTitle(""); });
  };
  const addCalendarEvent = (date, title) => run(() => supabase.from("calendar_events").insert({
    workspace_id: WORKSPACE_ID, user_id: currentUserId, title,
    event_date: date, source_type: "manual",
  }), "رویداد به تقویم اضافه شد.", ["events"]);
  const addStudySession = e => {
    e.preventDefault();
    if (!studyTitle.trim() || Number(studyMinutes) <= 0) return;
    const minutes = timerSeconds > 0 ? Math.max(1, Math.round(timerSeconds / 60)) : Number(studyMinutes);
    run(() => supabase.from("study_sessions").insert({
      workspace_id: WORKSPACE_ID, user_id: currentUserId, subject_title: studyTitle.trim(),
      duration_minutes: minutes, part_type: partType, session_date: studyDate,
    }), "زمان مطالعه ثبت شد.", ["sessions"]).then(ok => {
      if (ok) { setStudyTitle(""); setTimerSeconds(0); setTimerRunning(false); }
    });
  };
  const editSession = async item => {
    const title = window.prompt("عنوان درس:", item.subject_title || "");
    if (title === null || !title.trim()) return;
    const minutes = window.prompt("مدت مطالعه به دقیقه:", String(item.duration_minutes));
    if (minutes === null || Number(minutes) <= 0) return;
    await run(() => supabase.from("study_sessions").update({
      subject_title: title.trim(), duration_minutes: Number(minutes),
    }).eq("id", item.id).eq("user_id", currentUserId), "جلسه مطالعه ویرایش شد.", ["sessions"]);
  };
  const deleteSession = item => {
    if (!window.confirm("این جلسه مطالعه حذف شود؟")) return;
    run(() => supabase.from("study_sessions").delete().eq("id", item.id).eq("user_id", currentUserId), "جلسه حذف شد.", ["sessions"]);
  };
  const createPlan = async e => {
    e.preventDefault();
    if (!isAdmin || !planTitle.trim()) return;
    const result = await supabase.from("study_plans").insert({
      workspace_id: WORKSPACE_ID, created_by: currentUserId, plan_date: planDate, title: planTitle.trim(),
    });
    if (result.error) return fail(errorText(result.error));
    setPlanTitle(""); say("برنامه روزانه ساخته شد."); await refresh(["plans"]);
  };
  const addPlanItem = async planId => {
    if (!isAdmin || !planItemTitle.trim()) return;
    const result = await supabase.from("study_plan_items").insert({
      plan_id: planId, workspace_id: WORKSPACE_ID, title: planItemTitle.trim(),
      subject_title: planItemTitle.trim(), sort_order: planItems.filter(i => i.plan_id === planId).length,
    });
    if (result.error) return fail(errorText(result.error));
    setPlanItemTitle(""); say("مورد به برنامه اضافه شد."); await refresh(["planItems"]);
  };
  const togglePlanProgress = async (itemId, checked) => {
    const existing = progress.find(p => p.item_id === itemId && p.user_id === currentUserId);
    const previous = progress;
    setProgress(old => existing
      ? old.map(p => p.id === existing.id ? { ...p, completed: checked } : p)
      : [...old, { item_id: itemId, workspace_id: WORKSPACE_ID, user_id: currentUserId, completed: checked, id: `temp-${itemId}` }]);
    const result = existing
      ? await supabase.from("study_plan_progress").update({ completed: checked, updated_at: new Date().toISOString() }).eq("id", existing.id)
      : await supabase.from("study_plan_progress").insert({ item_id: itemId, workspace_id: WORKSPACE_ID, user_id: currentUserId, completed: checked });
    if (result.error) { setProgress(previous); return fail(errorText(result.error)); }
    await refresh(["progress"]);
  };
  const editPlanItem = async item => {
    if (!isAdmin) return;
    const title = window.prompt("عنوان جدید:", item.title);
    if (title === null || !title.trim()) return;
    await run(() => supabase.from("study_plan_items").update({ title: title.trim(), subject_title: title.trim() }).eq("id", item.id), "برنامه ویرایش شد.", ["planItems"]);
  };
  const deletePlanItem = item => {
    if (!isAdmin || !window.confirm("این مورد از برنامه حذف شود؟")) return;
    run(() => supabase.from("study_plan_items").delete().eq("id", item.id), "مورد حذف شد.", ["planItems", "progress"]);
  };
  const deletePlan = plan => {
    if (!isAdmin || !window.confirm("کل برنامه این روز حذف شود؟")) return;
    run(async () => {
      for (const item of planItems.filter(i => i.plan_id === plan.id)) {
        const r = await supabase.from("study_plan_items").delete().eq("id", item.id);
        if (r.error) throw r.error;
      }
      return supabase.from("study_plans").delete().eq("id", plan.id);
    }, "برنامه حذف شد.", ["plans", "planItems", "progress"]);
  };
  const saveHealth = e => {
    e.preventDefault();
    if (!healthTitle.trim()) return;
    run(() => supabase.from("health_records").insert({
      workspace_id: WORKSPACE_ID, user_id: currentUserId, title: healthTitle.trim(),
      description: healthDescription.trim(), record_date: healthViewDate,
    }), "اطلاعات سلامت ثبت شد.", ["health"]).then(ok => {
      if (ok) { setHealthTitle(""); setHealthDescription(""); }
    });
  };
  const editHealth = async item => {
    if (item.user_id !== currentUserId) return;
    const title = window.prompt("عنوان:", item.title);
    if (title === null || !title.trim()) return;
    const description = window.prompt("توضیحات:", item.description || "");
    if (description === null) return;
    await run(() => supabase.from("health_records").update({ title: title.trim(), description }).eq("id", item.id).eq("user_id", currentUserId), "اطلاعات سلامت ویرایش شد.", ["health"]);
  };
  const deleteHealth = item => {
    if (item.user_id !== currentUserId || !window.confirm("این مورد حذف شود؟")) return;
    run(() => supabase.from("health_records").delete().eq("id", item.id).eq("user_id", currentUserId), "اطلاعات حذف شد.", ["health"]);
  };
  const saveMentalStatus = async e => {
    e.preventDefault();
    const existing = dailyStatuses.find(s => s.user_id === currentUserId && s.status_date === healthViewDate);
    const result = existing
      ? await supabase.from("daily_status").update({ status: mentalStatus, description: mentalDescription }).eq("id", existing.id).eq("user_id", currentUserId)
      : await supabase.from("daily_status").insert({ user_id: currentUserId, status: mentalStatus, description: mentalDescription, status_date: healthViewDate });
    if (result.error) return fail(errorText(result.error));
    say("وضعیت روحی این روز ثبت شد."); await refresh(["daily"]);
  };
  const saveCycleSettings = async () => {
    if (currentUserId !== cycleUserId) return;
    const values = {
      workspace_id: WORKSPACE_ID, user_id: currentUserId,
      cycle_length: Number(cycleLength), period_length: Number(periodLength),
      updated_at: new Date().toISOString(),
    };
    const result = cycleSettings
      ? await supabase.from("cycle_settings").update(values).eq("id", cycleSettings.id).eq("user_id", currentUserId)
      : await supabase.from("cycle_settings").insert(values);
    if (result.error) return fail(errorText(result.error));
    say("تنظیمات چرخه ذخیره شد."); await refresh(["cycle"]);
  };
  const addCycleRecord = e => {
    e.preventDefault();
    if (currentUserId !== cycleUserId) return;
    run(async () => {
      const existing = cycleRecords.find(r => r.user_id === currentUserId && r.start_date === cycleStart);
      const values = {
        workspace_id: WORKSPACE_ID, user_id: currentUserId, start_date: cycleStart,
        pms_start_date: cyclePmsStart || null, end_date: cycleEnd || null,
      };
      return existing
        ? supabase.from("cycle_records").update(values).eq("id", existing.id).eq("user_id", currentUserId)
        : supabase.from("cycle_records").insert(values);
    }, "اطلاعات چرخه ثبت شد.", ["cycle"]);
  };
  const deleteCycleRecord = item => {
    if (currentUserId !== cycleUserId || !window.confirm("این تاریخ‌ها حذف شوند؟")) return;
    run(() => supabase.from("cycle_records").delete().eq("id", item.id).eq("user_id", currentUserId), "اطلاعات چرخه حذف شد.", ["cycle"]);
  };
  const cycleInfo = useMemo(() => {
    if (!cycleUserId) return null;
    const records = cycleRecords.filter(r => r.user_id === cycleUserId).sort((a, b) => b.start_date.localeCompare(a.start_date));
    const latest = records[0];
    if (!latest) return null;
    const length = Math.min(45, Math.max(20, Number(cycleSettings?.cycle_length || 28)));
    const period = Math.min(10, Math.max(2, Number(cycleSettings?.period_length || 5)));
    const start = new Date(`${latest.start_date}T12:00:00`);
    const now = new Date(`${todayISO()}T12:00:00`);
    const elapsedDays = Math.max(1, Math.floor((now - start) / 86400000) + 1);
    const cycleNumber = Math.floor((elapsedDays - 1) / length);
    const day = ((elapsedDays - 1) % length) + 1;
    const currentCycleStart = addDays(latest.start_date, cycleNumber * length);
    const nextDate = addDays(currentCycleStart, length);
    const ovulationDate = addDays(currentCycleStart, Math.max(1, length - 14));
    const estimatedPmsDate = addDays(currentCycleStart, Math.max(period + 1, length - 5));
    const actualPmsDate = latest.pms_start_date && latest.pms_start_date >= currentCycleStart ? latest.pms_start_date : null;
    const pmsDate = actualPmsDate || estimatedPmsDate;
    let phase = "روزهای عادی";
    if (day <= period) phase = "قاعدگی";
    else if (now >= new Date(`${pmsDate}T00:00:00`) && now < new Date(`${nextDate}T00:00:00`)) phase = "PMS";
    else if (day >= length - 14 && day <= length - 13) phase = "تخمک‌گذاری";
    return {
      day, elapsedDays, phase, nextDate, ovulationDate, pmsDate,
      length, period, latest, currentCycleStart,
    };
  }, [cycleRecords, cycleSettings, cycleUserId]);
  const myMental = dailyStatuses.find(s => s.user_id === currentUserId && s.status_date === healthViewDate);
  const totalStudyMinutes = sessions.filter(s => s.user_id === currentUserId).reduce((sum, s) => sum + Number(s.duration_minutes || 0), 0);
  const timerDisplay = `${String(Math.floor(timerSeconds / 3600)).padStart(2, "0")}:${String(Math.floor((timerSeconds % 3600) / 60)).padStart(2, "0")}:${String(timerSeconds % 60).padStart(2, "0")}`;
  const clockDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(currentTime);
  const clockTime = new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(currentTime);
  const visibleAnnouncements = announcements.filter(item =>
    (!item.publish_date || item.publish_date <= todayISO()) &&
    (!item.expires_at || item.expires_at >= todayISO())
  );
  const calendarItems = useMemo(() => [
    ...events.map(e => ({ id: e.id, date: e.event_date, title: e.title, type: "رویداد", description: e.description || "رویداد ثبت‌شده در تقویم", source: e })),
    ...projects.filter(p => p.project_date).map(p => ({ id: p.id, date: p.project_date, title: p.title, type: "پروژه", description: p.description || "پروژه ثبت‌شده در NIRA", source: p })),
    ...plans.map(p => ({ id: p.id, date: p.plan_date, title: p.title, type: "برنامه مطالعه", description: "برنامه مطالعاتی مشترک", source: p })),
    ...cycleRecords.flatMap(r => [
      ...(r.pms_start_date ? [{ id: `${r.id}-pms`, date: r.pms_start_date, title: "شروع PMS", type: "چرخه قاعدگی", description: "تاریخ ثبت‌شده شروع علائم پیش از قاعدگی", source: r }] : []),
      ...(r.start_date ? [{ id: `${r.id}-start`, date: r.start_date, title: "شروع قاعدگی", type: "چرخه قاعدگی", description: "تاریخ ثبت‌شده شروع قاعدگی", source: r }] : []),
      ...(r.end_date ? [{ id: `${r.id}-end`, date: r.end_date, title: "پایان قاعدگی", type: "چرخه قاعدگی", description: "تاریخ ثبت‌شده پایان قاعدگی", source: r }] : []),
    ]),
  ].filter(item => item.date).sort((a, b) => String(a.date).localeCompare(String(b.date))), [events, projects, plans, cycleRecords]);
  const selectedPlan = selectedDetail?.type === "برنامه مطالعه" ? plans.find(p => p.id === selectedDetail.id) : null;
  const selectedPlanItems = selectedPlan ? planItems.filter(i => i.plan_id === selectedPlan.id) : [];
  const dayPlans = plans.filter(p => p.plan_date === studyViewDate);
  const daySessions = sessions.filter(s => s.user_id === currentUserId && s.session_date === studyViewDate);
  const dayHealthRecords = healthRecords.filter(item => (item.record_date || item.created_at?.slice(0, 10)) === healthViewDate);
  const dayStatuses = dailyStatuses.filter(item => item.status_date === healthViewDate);
  if (!session) {
    return <main className="login-page">
      <form className="login-card" onSubmit={login}>
        <div className="login-brand">NIRA</div>
        <h1>به فضای مشترک خودتان خوش آمدید</h1>
        <p>فضای مشترک برنامه‌ریزی و زندگی</p>
        <Field label="ایمیل"><input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></Field>
        <Field label="رمز عبور"><input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></Field>
        {error && <p className="error-message">{error}</p>}
        <button className="primary-button" disabled={busy}>{busy ? "در حال ورود..." : "ورود به NIRA"}</button>
      </form>
    </main>;
  }
  const bgColor = backgrounds.find(x => x[0] === background)?.[2] || "#d9eeee";
  return <div className={`app ${dark ? "dark" : ""} palette-${palette}`} dir="rtl" style={{ "--glass-strength": glass / 100, "--page": dark ? "#202328" : bgColor, colorScheme: dark ? "dark" : "light" }}>
    <style>{`
      .menu-toggle{display:none;width:42px;height:42px;flex-shrink:0;align-items:center;justify-content:center;border:1px solid var(--border);border-radius:13px;background:var(--surface-soft);color:var(--text);font-size:22px}
      .mobile-menu-backdrop{display:none}
      .jalali-date-picker{position:relative;width:100%}
      .date-picker-trigger{width:100%;min-height:44px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 13px;border:1px solid var(--border);border-radius:12px;background:var(--surface-soft);color:var(--text);font:inherit;text-align:right;cursor:pointer}
      .jalali-date-popup{position:absolute;z-index:80;top:calc(100% + 8px);right:0;width:min(330px,90vw);padding:14px;border:1px solid var(--border);border-radius:18px;background:var(--surface);box-shadow:0 15px 45px rgba(0,0,0,.18)}
      .jalali-date-popup .calendar-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin-top:12px}
      .jalali-date-popup .calendar-day{min-height:37px;padding:4px;border:1px solid transparent;border-radius:10px;background:var(--surface-soft);color:var(--text);cursor:pointer}
      .jalali-date-popup .calendar-day.selected{background:var(--accent);color:white}
      .jalali-date-popup .calendar-day.today{border-color:var(--accent)}
      .date-picker-footer{display:flex;justify-content:space-between;margin-top:12px}
      .calendar-add-event{margin-top:16px;padding-top:14px;border-top:1px solid var(--border)}
      .background-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:10px}
      .background-options button{display:flex;align-items:center;gap:8px;padding:10px;border:1px solid var(--border);border-radius:12px;background:var(--surface-soft);color:var(--text);cursor:pointer}
      .background-options button.selected{outline:2px solid var(--accent);border-color:var(--accent)}
      .background-options button span{width:22px;height:22px;flex-shrink:0;border-radius:50%;border:1px solid rgba(0,0,0,.12)}
      .detail-plan-items{margin:14px 0;padding:12px;border-radius:12px;background:var(--surface-soft)}
      .detail-plan-items .plan-item{padding:9px 0;border-bottom:1px solid var(--border)}
      .detail-plan-items .plan-item:last-child{border-bottom:0}
      .chatgpt-link{display:flex;align-items:center;gap:12px;width:100%;padding:13px 16px;margin-bottom:16px;border:1px solid var(--border);border-radius:17px;background:var(--surface);color:var(--text);text-decoration:none;box-shadow:0 5px 18px rgba(0,0,0,.05);transition:transform .2s,box-shadow .2s}
      .chatgpt-link:hover{transform:translateY(-2px);box-shadow:0 9px 24px rgba(0,0,0,.09)}
      .chatgpt-link-mark{display:grid;place-items:center;width:36px;height:36px;border-radius:12px;background:var(--surface-soft);font-size:23px}
      .chatgpt-link-text{display:flex;flex-direction:column;gap:3px}
      .chatgpt-link-text small{color:var(--muted)}
      .announcement-card{padding:13px 15px;margin-top:10px;border:1px solid var(--border);border-radius:14px;background:var(--surface-soft)}
      .announcement-card p{margin:7px 0 0;color:var(--muted);line-height:1.8}
      .cycle-message{padding:13px 15px;margin-top:12px;border-radius:14px;background:var(--surface-soft);line-height:1.9}
      .cycle-summary{margin-top:14px}
      .profile-version{text-align:center;margin:25px 0 8px;color:var(--muted);font-size:12px;letter-spacing:.3px}
      .date-filter{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}
      .date-filter>span{color:var(--muted);font-size:13px}
      @media(max-width:760px){
        .topbar{justify-content:flex-start;gap:12px}
        .topbar>div{flex:1;min-width:0}
        .topbar .menu-toggle{display:flex}
        .sidebar{position:fixed!important;right:0!important;top:0!important;bottom:0!important;width:275px!important;max-width:85vw;height:100dvh!important;overflow-y:auto;z-index:1002;background:var(--surface)!important;transform:translateX(110%);transition:transform .25s ease;box-shadow:none}
        .sidebar.sidebar-open{transform:translateX(0);box-shadow:0 0 35px rgba(0,0,0,.18)}
        .mobile-menu-backdrop{display:block;position:fixed;inset:0;width:100%;height:100%;padding:0;border:0;border-radius:0;background:rgba(0,0,0,.38);z-index:1001}
        .app.dark .mobile-menu-backdrop{background:rgba(0,0,0,.58)}
      }
    `}</style>
    {mobileMenuOpen && <button className="mobile-menu-backdrop" aria-label="بستن منو" onClick={() => setMobileMenuOpen(false)} />}
    <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
      <div className="brand"><div className="brand-mark"><span>ن</span></div><div><h2>NIRA</h2><span>فضای مشترک شما</span></div></div>
      <nav>{navItems.map(([id, label, icon]) => <button key={id} className={page === id ? "active" : ""} onClick={() => { setPage(id); setMobileMenuOpen(false); }}><span>{icon}</span>{label}</button>)}</nav>
      <button className="logout-button" onClick={logout}>خروج از حساب</button>
    </aside>
    <main className="main">
      <header className="topbar">
        <button className="menu-toggle" onClick={() => setMobileMenuOpen(true)} aria-label="باز کردن منو" aria-expanded={mobileMenuOpen}>☰</button>
        <div><h2>{navItems.find(n => n[0] === page)?.[1] || "NIRA"}</h2><span>{jalali(todayISO())}</span></div>
        <button className="theme-toggle" onClick={() => setDark(v => !v)}>{dark ? "☀️" : "🌙"}</button>
      </header>
      <div className="content">
        {error && <div className="error-message">{error}</div>}
        {notice && <div className="success-message">{notice}</div>}
        {loading && <div className="loading">در حال دریافت اطلاعات...</div>}
        {!loading && page === "overview" && <>
          <a className="chatgpt-link" href="https://chatgpt.com" target="_blank" rel="noreferrer">
            <span className="chatgpt-link-mark">✳</span>
            <span className="chatgpt-link-text"><strong>ChatGPT</strong><small>ورود به دستیار هوشمند</small></span>
            <span style={{ marginInlineStart: "auto" }}>↗</span>
          </a>
          <section className="welcome-panel"><h2>سلام {profile?.display_name || "رفیق"} 🌱</h2><p>به فضای مشترک NIRA خوش آمدی.</p></section>
          {visibleAnnouncements.length > 0 && <Panel title="اطلاعیه‌های مهم">
            {visibleAnnouncements.map(item => <article className="announcement-card" key={item.id}>
              {item.title && <strong>{item.title}</strong>}
              <p>{item.message}</p>
              <small className="muted">{jalali(item.publish_date)}</small>
            </article>)}
          </Panel>}
          {cycleUserId && <Panel title={currentUserId === cycleUserId ? "وضعیت چرخه شما" : "وضعیت چرخه نفر دوم"}>
            <CycleChart info={cycleInfo} />
            {cycleInfo && <div className="cycle-summary"><strong>{cycleInfo.phase}</strong><p>روز {cycleInfo.day} چرخه</p><small>شروع احتمالی دوره بعد: {jalali(cycleInfo.nextDate)}</small><div className="cycle-message">{getCycleMessage(cycleInfo)}</div></div>}
          </Panel>}
          <section className="clock-card"><div className="clock-date">{clockDate}</div><div className="clock-time" dir="ltr">{clockTime}</div><div className="clock-caption">زمان محلی دستگاه شما</div></section>
          <div className="stats-grid">
            <div className="stat-card"><strong>{projects.length}</strong><span>پروژه‌ها</span></div>
            <div className="stat-card"><strong>{Math.floor(totalStudyMinutes / 60)}:{String(totalStudyMinutes % 60).padStart(2, "0")}</strong><span>ساعت مطالعه من</span></div>
          </div>
          <Panel title="تقویم من"><CalendarView items={calendarItems} onDetails={setSelectedDetail} onAddEvent={addCalendarEvent} /></Panel>
          <Panel title="برنامه مطالعاتی امروز">
            {plans.filter(p => p.plan_date === todayISO()).map(p => <div key={p.id} className="plan-block">
              <strong>{p.title}</strong>
              {planItems.filter(i => i.plan_id === p.id).map(item => {
                const mine = progress.find(x => x.item_id === item.id && x.user_id === currentUserId);
                const theirs = progress.find(x => x.item_id === item.id && x.user_id !== currentUserId);
                return <div className="plan-item" key={item.id}><span>{item.title}</span><small>من: {mine?.completed ? "انجام شد" : "انجام نشده"} | نفر دوم: {theirs?.completed ? "انجام شد" : "انجام نشده"}</small></div>;
              })}
            </div>)}
            {!plans.some(p => p.plan_date === todayISO()) && <Empty>برای امروز برنامه‌ای ثبت نشده است.</Empty>}
          </Panel>
        </>}
        {!loading && page === "projects" && <>
          <Panel title="افزودن پروژه">
            <form onSubmit={addProject} className="form-grid">
              <Field label="عنوان پروژه"><input value={projectTitle} onChange={e => setProjectTitle(e.target.value)} required /></Field>
              <Field label="تاریخ"><JalaliDatePicker value={projectDate} onChange={setProjectDate} /></Field>
              <Field label="توضیحات"><textarea value={projectDescription} onChange={e => setProjectDescription(e.target.value)} /></Field>
              <button className="primary-button" disabled={busy}>ثبت پروژه</button>
            </form>
          </Panel>
          <Panel title="پروژه‌ها">
            {projects.length ? projects.map(p => <article className="list-card" key={p.id}>
              <div><strong>{p.title}</strong><p>{p.description}</p><small>{jalali(p.project_date)}</small></div>
              <div className="item-actions"><button onClick={() => setSelectedDetail({ id: p.id, title: p.title, type: "پروژه", date: p.project_date, description: p.description, source: p })}>جزئیات</button><button onClick={() => editProject(p)}>ویرایش</button><button onClick={() => deleteProject(p)}>حذف</button></div>
            </article>) : <Empty />}
          </Panel>
        </>}
        {!loading && page === "calendar" && <>
          <Panel title="افزودن رویداد">
            <form onSubmit={addEvent} className="form-grid">
              <Field label="عنوان رویداد"><input value={eventTitle} onChange={e => setEventTitle(e.target.value)} required /></Field>
              <Field label="تاریخ"><JalaliDatePicker value={eventDate} onChange={setEventDate} /></Field>
              <button className="primary-button" disabled={busy}>ثبت رویداد</button>
            </form>
          </Panel>
          <Panel title="تقویم شمسی"><CalendarView items={calendarItems} onDetails={setSelectedDetail} onAddEvent={addCalendarEvent} /></Panel>
          <Panel title="همه رویدادها و برنامه‌ها">
            {calendarItems.length ? calendarItems.map((item, i) => <div className="calendar-row" key={`${item.type}-${item.id}-${i}`}>
              <div><strong>{item.title}</strong><small>{item.type}</small></div>
              <span className="calendar-date">{jalali(item.date)}</span>
              <button className="secondary-button" onClick={() => setSelectedDetail(item)}>بیشتر...</button>
            </div>) : <Empty />}
          </Panel>
        </>}
        {!loading && page === "study" && <>
          <Panel title="تایمر مطالعه">
            <div className="timer-card">
              <div className="timer-topline"><span className={`timer-dot ${timerRunning ? "running" : ""}`} /><span>{timerRunning ? "در حال تمرکز" : "آماده شروع"}</span></div>
              <div className="timer-display" dir="ltr">{timerDisplay}</div>
              <div className="timer-caption">{timerRunning ? "روی کار خودت تمرکز کن..." : "زمان مخصوص خودت را شروع کن"}</div>
              <div className="timer-controls">
                <button className="timer-start" onClick={() => setTimerRunning(v => !v)}>{timerRunning ? "توقف تایمر" : "شروع تمرکز"}</button>
                <button className="timer-reset" onClick={() => { setTimerRunning(false); setTimerSeconds(0); }}>بازنشانی</button>
              </div>
            </div>
            <form onSubmit={addStudySession} className="form-grid">
              <Field label="عنوان درس"><input value={studyTitle} onChange={e => setStudyTitle(e.target.value)} placeholder="مثلاً زیست‌شناسی" required /></Field>
              <Field label="تاریخ مطالعه"><JalaliDatePicker value={studyDate} onChange={setStudyDate} /></Field>
              <Field label="مدت (دقیقه) در صورت استفاده نکردن از تایمر"><input type="number" min="1" value={studyMinutes} onChange={e => setStudyMinutes(e.target.value)} /></Field>
              <Field label="نوع بخش"><select value={partType} onChange={e => setPartType(e.target.value)}><option value="focus">مطالعه</option><option value="break">استراحت</option><option value="review">مرور</option></select></Field>
              <button className="primary-button" disabled={busy}>ثبت جلسه مطالعه</button>
            </form>
          </Panel>
          <Panel title="برنامه روزانه مشترک">
            <div className="date-filter"><span>نمایش برنامه‌های تاریخ:</span><JalaliDatePicker value={studyViewDate} onChange={setStudyViewDate} /></div>
            {isAdmin && <form onSubmit={createPlan} className="form-grid">
              <Field label="عنوان برنامه"><input value={planTitle} onChange={e => setPlanTitle(e.target.value)} required /></Field>
              <Field label="تاریخ برنامه"><JalaliDatePicker value={planDate} onChange={setPlanDate} /></Field>
              <button className="primary-button">ساخت برنامه</button>
            </form>}
            {dayPlans.map(plan => <div className="plan-block" key={plan.id}>
              <div className="plan-heading"><div><strong>{plan.title}</strong><small>{jalali(plan.plan_date)}</small></div><div className="item-actions"><button onClick={() => setSelectedDetail({ id: plan.id, title: plan.title, type: "برنامه مطالعه", date: plan.plan_date })}>جزئیات</button>{isAdmin && <button onClick={() => deletePlan(plan)}>حذف برنامه</button>}</div></div>
              {planItems.filter(i => i.plan_id === plan.id).map(item => {
                const mine = progress.find(p => p.item_id === item.id && p.user_id === currentUserId);
                const other = progress.find(p => p.item_id === item.id && p.user_id !== currentUserId);
                return <div className="plan-item" key={item.id}>
                  <label><input type="checkbox" checked={!!mine?.completed} onChange={e => togglePlanProgress(item.id, e.target.checked)} />{item.title}</label>
                  <small>پیشرفت من: {mine?.completed ? "انجام شد" : "باقی‌مانده"} | نفر دوم: {other?.completed ? "انجام شد" : "باقی‌مانده"}</small>
                  {isAdmin && <div className="item-actions"><button onClick={() => editPlanItem(item)}>ویرایش</button><button onClick={() => deletePlanItem(item)}>حذف</button></div>}
                </div>;
              })}
              {isAdmin && <div className="inline-form"><input value={planItemTitle} onChange={e => setPlanItemTitle(e.target.value)} placeholder="عنوان درس یا فعالیت" /><button onClick={() => addPlanItem(plan.id)}>افزودن مورد</button></div>}
            </div>)}
            {!dayPlans.length && <Empty>برای این تاریخ برنامه‌ای ثبت نشده است.</Empty>}
          </Panel>
          <Panel title="جلسات مطالعه من">
            <div className="date-filter"><span>جلسات تاریخ:</span><JalaliDatePicker value={studyViewDate} onChange={setStudyViewDate} /></div>
            {daySessions.map(item => <article className="list-card" key={item.id}>
              <div><strong>{item.subject_title || "جلسه مطالعه"}</strong><small>{jalali(item.session_date)} · {item.duration_minutes} دقیقه</small></div>
              <div className="item-actions"><button onClick={() => editSession(item)}>ویرایش</button><button onClick={() => deleteSession(item)}>حذف</button></div>
            </article>)}
            {!daySessions.length && <Empty>برای این تاریخ جلسه مطالعه‌ای ثبت نشده است.</Empty>}
          </Panel>
        </>}
        {!loading && page === "health" && <>
          <Panel title="وضعیت روزانه سلامت">
            <div className="date-filter"><span>مشاهده اطلاعات تاریخ:</span><JalaliDatePicker value={healthViewDate} onChange={setHealthViewDate} /></div>
            <form onSubmit={saveMentalStatus} className="form-grid">
              <Field label="حال این روز"><select value={mentalStatus} onChange={e => setMentalStatus(e.target.value)}><option>عالی</option><option>خوب</option><option>معمولی</option><option>خسته</option><option>ناراحت</option><option>مضطرب</option></select></Field>
              <Field label="توضیحات"><textarea value={mentalDescription} onChange={e => setMentalDescription(e.target.value)} /></Field>
              <button className="primary-button">ثبت وضعیت این روز</button>
            </form>
            {myMental && <p>وضعیت ثبت‌شده من: {myMental.status} — {myMental.description}</p>}
          </Panel>
          <Panel title="ثبت اطلاعات سلامت جسمی">
            <form onSubmit={saveHealth} className="form-grid">
              <Field label="عنوان"><input value={healthTitle} onChange={e => setHealthTitle(e.target.value)} required placeholder="مثلاً وضعیت خواب" /></Field>
              <Field label="توضیحات"><textarea value={healthDescription} onChange={e => setHealthDescription(e.target.value)} /></Field>
              <button className="primary-button" disabled={busy}>ثبت اطلاعات برای {jalali(healthViewDate)}</button>
            </form>
          </Panel>
          <Panel title="اطلاعات سلامت هر دو نفر">
            {dayHealthRecords.map(item => <article className="list-card" key={item.id}>
              <div><strong>{item.title}</strong><p>{item.description}</p><small>ثبت‌کننده: {item.user_id === currentUserId ? "من" : "نفر دیگر"} · {jalali(item.record_date || item.created_at?.slice(0, 10))}</small></div>
              {item.user_id === currentUserId && <div className="item-actions"><button onClick={() => editHealth(item)}>ویرایش</button><button onClick={() => deleteHealth(item)}>حذف</button></div>}
            </article>)}
            {!dayHealthRecords.length && <Empty>برای این تاریخ اطلاعات سلامت ثبت نشده است.</Empty>}
          </Panel>
          <Panel title="وضعیت روحی هر دو نفر">
            {dayStatuses.map(item => <div className="list-card" key={item.id}><div><strong>{item.user_id === currentUserId ? "من" : "نفر دوم"}: {item.status}</strong><p>{item.description}</p></div><small>{jalali(item.status_date)}</small></div>)}
            {!dayStatuses.length && <Empty>برای این تاریخ وضعیتی ثبت نشده است.</Empty>}
          </Panel>
          {currentUserId === cycleUserId && <Panel title="مدیریت چرخه قاعدگی">
            <p className="muted">این اطلاعات فقط توسط صاحب چرخه قابل ثبت و ویرایش است.</p>
            <form onSubmit={addCycleRecord} className="form-grid">
              <Field label="تاریخ شروع قاعدگی"><JalaliDatePicker value={cycleStart} onChange={setCycleStart} /></Field>
              <Field label="تاریخ شروع PMS"><JalaliDatePicker value={cyclePmsStart} onChange={setCyclePmsStart} label="در صورت مشخص بودن انتخاب کن" /></Field>
              <Field label="تاریخ پایان قاعدگی"><JalaliDatePicker value={cycleEnd} onChange={setCycleEnd} label="در صورت مشخص بودن انتخاب کن" /></Field>
              <button className="primary-button" disabled={busy}>ثبت تاریخ‌های چرخه</button>
            </form>
            <div className="form-grid">
              <Field label="طول معمول چرخه (روز)"><input type="number" min="20" max="45" value={cycleLength} onChange={e => setCycleLength(e.target.value)} /></Field>
              <Field label="مدت قاعدگی (روز)"><input type="number" min="2" max="10" value={periodLength} onChange={e => setPeriodLength(e.target.value)} /></Field>
              <button onClick={saveCycleSettings} className="primary-button">ذخیره تنظیمات</button>
            </div>
            {cycleRecords.filter(r => r.user_id === currentUserId).map(r => <div className="list-card" key={r.id}>
              <div><strong>شروع قاعدگی: {jalali(r.start_date)}</strong><small>شروع PMS: {jalali(r.pms_start_date)} · پایان قاعدگی: {jalali(r.end_date)}</small></div>
              <button onClick={() => deleteCycleRecord(r)}>حذف</button>
            </div>)}
          </Panel>}
          {currentUserId !== cycleUserId && cycleInfo && <Panel title="وضعیت چرخه قاعدگی نفر دوم">
            <CycleChart info={cycleInfo} />
            <div className="cycle-summary"><strong>{cycleInfo.phase}</strong><p>روز {cycleInfo.day} چرخه</p><p>شروع احتمالی دوره بعد: {jalali(cycleInfo.nextDate)}</p><p>تخمک‌گذاری تخمینی: {jalali(cycleInfo.ovulationDate)}</p><div className="cycle-message">{getCycleMessage(cycleInfo)}</div></div>
            <small>این محاسبات تقریبی‌اند و جایگزین نظر پزشک یا روش پیشگیری از بارداری نیستند.</small>
          </Panel>}
        </>}
        {!loading && page === "profile" && <>
          <Panel title="اطلاعات پروفایل">
            <form onSubmit={e => { e.preventDefault(); saveProfile(); }} className="form-grid">
              <Field label="نام نمایشی"><input value={displayName} onChange={e => setDisplayName(e.target.value)} /></Field>
              <Field label="ایمیل حساب"><input value={user?.email || ""} disabled /></Field>
              <button className="primary-button">ذخیره پروفایل</button>
            </form>
          </Panel>
          <Panel title="انتخاب رنگ‌بندی">
            <div className="palette-grid">{palettes.map(([id, name, color]) => <button key={id} className={palette === id ? "selected" : ""} onClick={() => setPalette(id)}><span style={{ background: color }} />{name}</button>)}</div>
          </Panel>
          <Panel title="رنگ پس‌زمینه">
            <p className="muted">این انتخاب مستقل از رنگ‌بندی اصلی سایت است و فقط رنگ پس‌زمینه را تغییر می‌دهد.</p>
            <div className="background-options">{backgrounds.map(([id, name, color]) => <button key={id} className={background === id ? "selected" : ""} onClick={() => setBackground(id)}><span style={{ background: color }} />{name}</button>)}</div>
          </Panel>
          <Panel title="شدت افکت Liquid Glass">
            <div className="glass-control">
              <div className="glass-control-heading"><strong>میزان شیشه‌ای بودن رابط</strong><strong>{glass.toLocaleString("fa-IR")}٪</strong></div>
              <input type="range" min="0" max="100" step="1" value={glass} onChange={e => setGlass(Number(e.target.value))} />
              <div className="glass-range-labels"><span>ساده</span><span>متعادل</span><span>شیشه‌ای</span></div>
              <p className="muted">با افزایش این مقدار، شفافیت و محوشدگی پنل‌ها بیشتر می‌شود. این تنظیم روی همین مرورگر ذخیره می‌شود.</p>
            </div>
          </Panel>
          <Panel title="تنظیمات نمایش"><button className="secondary-button" onClick={() => setDark(v => !v)}>{dark ? "فعال‌کردن تم روشن" : "فعال‌کردن تم تاریک"}</button></Panel>
          <button className="logout-button" onClick={logout}>خروج از حساب کاربری</button>
          <div className="profile-version">NIRA | Version 1.0.2</div>
        </>}
      </div>
    </main>
    {selectedDetail && <div className="detail-backdrop" onClick={() => setSelectedDetail(null)}>
      <section className="detail-modal" onClick={e => e.stopPropagation()}>
        <div className="panel-heading"><h3>جزئیات {selectedDetail.type}</h3><button onClick={() => setSelectedDetail(null)}>✕</button></div>
        <strong>{selectedDetail.title}</strong>
        <p>{selectedDetail.description || "توضیحات بیشتری برای این مورد ثبت نشده است."}</p>
        <small>{selectedDetail.type} · {jalali(selectedDetail.date)}</small>
        {selectedDetail.type === "پروژه" && selectedDetail.source && <div className="detail-plan-items">
          <p><strong>وضعیت:</strong> {selectedDetail.source.status || "ثبت نشده"}</p>
          <p><strong>پیشرفت:</strong> {Number(selectedDetail.source.progress || 0).toLocaleString("fa-IR")}٪</p>
          <p><strong>تاریخ:</strong> {jalali(selectedDetail.source.project_date)}</p>
          <p><strong>توضیحات:</strong> {selectedDetail.source.description || "بدون توضیحات"}</p>
        </div>}
        {selectedDetail.type === "برنامه مطالعه" && <div className="detail-plan-items">
          <strong>موارد این برنامه</strong>
          {selectedPlanItems.length ? selectedPlanItems.map(item => {
            const mine = progress.find(p => p.item_id === item.id && p.user_id === currentUserId);
            const other = progress.find(p => p.item_id === item.id && p.user_id !== currentUserId);
            return <div className="plan-item" key={item.id}>
              <strong>{item.title}</strong>
              <small>وضعیت من: {mine?.completed ? "انجام شده" : "انجام نشده"} | نفر دوم: {other?.completed ? "انجام شده" : "انجام نشده"}</small>
            </div>;
          }) : <Empty>هنوز موردی به این برنامه اضافه نشده است.</Empty>}
        </div>}
        {selectedDetail.type === "رویداد" && selectedDetail.source?.description && <p>{selectedDetail.source.description}</p>}
        <button className="primary-button" onClick={() => setSelectedDetail(null)}>بستن</button>
      </section>
    </div>}
  </div>;
}
