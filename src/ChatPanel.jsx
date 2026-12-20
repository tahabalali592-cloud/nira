import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./lib/supabase";
import "./ChatPanel.css";

const DB_NAME = "nira-chat";
const STORE_NAME = "messages";

function openChatDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function chatDB(action, value) {
  const db = await openChatDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    let request;
    if (action === "all") request = store.getAll();
    if (action === "put") request = store.put(value);
    if (action === "delete") request = store.delete(value);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => reject(tx.error);
  });
}

function mergeMessages(current, incoming) {
  const map = new Map(current.map(item => [item.id, item]));
  incoming.forEach(item => {
    if (item.client_id) {
      for (const [key, old] of map) {
        if (old.client_id === item.client_id) map.delete(key);
      }
    }
    map.set(item.id, item);
  });
  return [...map.values()].sort((a, b) =>
    new Date(a.created_at) - new Date(b.created_at)
  );
}

export default function ChatPanel({
  user,
  workspaceId,
  otherMemberName = "مخاطب"
}) {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(navigator.onLine);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const syncingRef = useRef(false);

  const updateMessages = useCallback(async incoming => {
    setMessages(current => mergeMessages(current, incoming));
    for (const item of incoming) {
      if (item.client_id) {
        await chatDB("delete", `local:${item.client_id}`).catch(() => {});
      }
      await chatDB("put", item).catch(() => {});
    }
  }, []);

  const loadMessages = useCallback(async () => {
    if (!user?.id || !workspaceId) return;
    try {
      const cached = await chatDB("all");
      const relevant = cached.filter(item => item.workspace_id === workspaceId);
      setMessages(current => mergeMessages(current, relevant));
    } catch (e) {
      console.error("Chat local database:", e);
    }

    if (!navigator.onLine) {
      setLoading(false);
      return;
    }

    const { data, error: fetchError } = await supabase
      .from("chat_messages")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: true });

    if (fetchError) {
      setError("دریافت پیام‌های آنلاین با مشکل روبه‌رو شد.");
      console.error(fetchError);
    } else {
      await updateMessages(data || []);
      setError("");
    }
    setLoading(false);
  }, [user?.id, workspaceId, updateMessages]);

  const syncPending = useCallback(async () => {
    if (!user?.id || !workspaceId || !navigator.onLine || syncingRef.current) return;
    syncingRef.current = true;
    try {
      const cached = await chatDB("all");
      const pending = cached.filter(item =>
        item.workspace_id === workspaceId &&
        item.sender_id === user.id &&
        item.pending
      );

      for (const item of pending) {
        const { data, error: sendError } = await supabase
          .from("chat_messages")
          .upsert({
            workspace_id: workspaceId,
            sender_id: user.id,
            body: item.body,
            client_id: item.client_id
          }, { onConflict: "workspace_id,sender_id,client_id" })
          .select()
          .single();

        if (sendError) {
          console.error("Chat sync:", sendError);
          break;
        }

        await chatDB("delete", item.id);
        await chatDB("put", data);
        setMessages(current => mergeMessages(current, [data]));
      }
    } catch (e) {
      console.error("Chat sync:", e);
    } finally {
      syncingRef.current = false;
    }
  }, [user?.id, workspaceId]);

  useEffect(() => {
    loadMessages();

    const channel = supabase
      .channel(`nira-chat-${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `workspace_id=eq.${workspaceId}`
        },
        payload => updateMessages([payload.new])
      )
      .subscribe();

    const handleOnline = () => {
      setOnline(true);
      setError("");
      syncPending();
    };
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [workspaceId, loadMessages, updateMessages, syncPending]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(event) {
    event.preventDefault();
    const body = message.trim();
    if (!body || !user?.id || !workspaceId) return;

    const clientId = crypto.randomUUID();
    const localMessage = {
      id: `local:${clientId}`,
      client_id: clientId,
      workspace_id: workspaceId,
      sender_id: user.id,
      body,
      created_at: new Date().toISOString(),
      pending: true
    };

    setMessage("");
    setMessages(current => mergeMessages(current, [localMessage]));

    try {
      await chatDB("put", localMessage);
    } catch (e) {
      console.error("Chat local save:", e);
      setError("ذخیره محلی پیام ممکن نشد.");
      return;
    }

    if (navigator.onLine) {
      await syncPending();
    }
  }

  return (
    <section className="chat-page" dir="rtl">
      <header className="chat-header">
        <div className="chat-avatar">N</div>
        <div className="chat-header-info">
          <strong>{otherMemberName}</strong>
          <span>{online ? "آنلاین" : "آفلاین · پیام‌ها ذخیره می‌شوند"}</span>
        </div>
        <span className={`chat-connection ${online ? "is-online" : ""}`} />
      </header>

      {!online && (
        <div className="chat-notice">اتصال اینترنت قطع است؛ تاریخچه در دسترس است و پیام‌های جدید در صف ارسال می‌مانند.</div>
      )}
      {error && <div className="chat-error">{error}</div>}

      <div className="chat-messages">
        {loading && messages.length === 0 && (
          <div className="chat-empty">در حال بارگذاری پیام‌ها...</div>
        )}
        {!loading && messages.length === 0 && (
          <div className="chat-empty">هنوز گفت‌وگویی شروع نشده؛ اولین پیام رو بفرست 💬</div>
        )}

        {messages.map(item => {
          const mine = item.sender_id === user?.id;
          return (
            <div className={`chat-message-row ${mine ? "mine" : "theirs"}`} key={item.id}>
              <article className="chat-bubble">
                <p>{item.body}</p>
                <footer>
                  <time>
                    {new Date(item.created_at).toLocaleTimeString("fa-IR", {
                      hour: "2-digit",
                      minute: "2-digit"
                    })}
                  </time>
                  {mine && item.pending && <span className="chat-pending"> · در انتظار ارسال</span>}
                </footer>
              </article>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form className="chat-compose" onSubmit={sendMessage}>
        <input
          value={message}
          onChange={event => setMessage(event.target.value)}
          placeholder="پیامت رو بنویس..."
          maxLength={4000}
          aria-label="متن پیام"
        />
        <button type="submit" disabled={!message.trim()} aria-label="ارسال پیام">
          <span>➤</span>
        </button>
      </form>
    </section>
  );
}
