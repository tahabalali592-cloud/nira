import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import "./ChatPanel.css";

const DB_NAME="nira-chat-cache-v1";
const STORE_NAME="messages";
const makeClientId=()=>globalThis.crypto?.randomUUID?.()||"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==="x"?r:(r&3|8)).toString(16)});
const cacheKeyFor=message=>`${message.workspace_id}:${message.sender_id}:${message.client_id||message.id}`;
const sortMessages=items=>[...items].sort((a,b)=>new Date(a.created_at||0).getTime()-new Date(b.created_at||0).getTime());
const mergeMessages=(current,incoming)=>{
  const map=new Map();
  [...current,...incoming].forEach(message=>{
    const key=message.client_id?`client:${message.sender_id}:${message.client_id}`:`id:${message.id}`;
    const previous=map.get(key);
    map.set(key,{...previous,...message,delivery_status:message.delivery_status||previous?.delivery_status||(message.id&&!String(message.id).startsWith("local-")?"sent":"pending")});
  });
  return sortMessages([...map.values()]);
};
const formatTime=value=>{
  if(!value)return "";
  const date=new Date(value);
  if(Number.isNaN(date.getTime()))return "";
  return new Intl.DateTimeFormat("fa-IR",{hour:"2-digit",minute:"2-digit"}).format(date);
};
const messageDay=value=>{
  const date=new Date(value);
  const now=new Date();
  if(date.toDateString()===now.toDateString())return "امروز";
  if(date.toDateString()===new Date(now.getTime()-86400000).toDateString())return "دیروز";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian",{day:"numeric",month:"long",year:"numeric"}).format(date);
};

function openChatDB(){
  return new Promise((resolve,reject)=>{
    if(!("indexedDB" in window))return reject(new Error("IndexedDB در این مرورگر در دسترس نیست."));
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains(STORE_NAME))db.createObjectStore(STORE_NAME,{keyPath:"cacheKey"});
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||new Error("بازکردن حافظه محلی ناموفق بود."));
  });
}
async function readLocalMessages(workspaceId){
  try{
    const db=await openChatDB();
    const rows=await new Promise((resolve,reject)=>{
      const request=db.transaction(STORE_NAME,"readonly").objectStore(STORE_NAME).getAll();
      request.onsuccess=()=>resolve(request.result||[]);
      request.onerror=()=>reject(request.error);
    });
    db.close();
    return sortMessages(rows.filter(row=>row.workspace_id===workspaceId));
  }catch{
    try{return sortMessages(JSON.parse(localStorage.getItem(`nira-chat-cache:${workspaceId}`)||"[]"));}catch{return [];}
  }
}
async function writeLocalMessages(workspaceId,messages){
  const rows=messages.map(message=>({...message,cacheKey:cacheKeyFor(message)}));
  try{
    const db=await openChatDB();
    await new Promise((resolve,reject)=>{
      const transaction=db.transaction(STORE_NAME,"readwrite");
      const store=transaction.objectStore(STORE_NAME);
      rows.forEach(row=>store.put(row));
      transaction.oncomplete=resolve;
      transaction.onerror=()=>reject(transaction.error);
      transaction.onabort=()=>reject(transaction.error||new Error("ذخیره تاریخچه ناموفق بود."));
    });
    db.close();
  }catch{
    try{localStorage.setItem(`nira-chat-cache:${workspaceId}`,JSON.stringify(messages));}catch{}
  }
}

function Icon({name,size=21}){
  const common={width:size,height:size,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"};
  const paths={
    back:<><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></>,
    phone:<><path d="M6.5 3.8 9 3l2 4.3-1.8 1.5a15 15 0 0 0 6 6l1.5-1.8 4.3 2-.8 2.5a2 2 0 0 1-2.2 1.4C10.7 18 6 13.3 5.1 6a2 2 0 0 1 1.4-2.2Z"/></>,
    more:<><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    send:<><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></>,
    smile:<><circle cx="12" cy="12" r="9"/><path d="M8 14s1.3 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/></>,
    mic:<><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/></>,
    check:<><path d="m3.5 12.5 3.2 3.2L13 9.5"/><path d="m10.5 12.5 3.2 3.2L20 9.5"/></>,
    message:<><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8 11h8M8 14h5"/></>
  };
  return <svg {...common}>{paths[name]||paths.message}</svg>;
}

export default function ChatPanel({supabase,workspaceId,currentUserId,otherName="مخاطب"}){
  const [messages,setMessages]=useState([]);
  const [draft,setDraft]=useState("");
  const [loading,setLoading]=useState(true);
  const [online,setOnline]=useState(typeof navigator!=="undefined"?navigator.onLine:true);
  const [realtimeConnected,setRealtimeConnected]=useState(false);
  const [syncing,setSyncing]=useState(false);
  const [notice,setNotice]=useState("");
  const [lastError,setLastError]=useState("");
  const [cacheReady,setCacheReady]=useState(false);
  const messagesRef=useRef([]);
  const listRef=useRef(null);
  const textareaRef=useRef(null);
  const syncingIds=useRef(new Set());

  useEffect(()=>{messagesRef.current=messages},[messages]);

  const scrollToBottom=useCallback(()=>{
    requestAnimationFrame(()=>{
      if(listRef.current)listRef.current.scrollTop=listRef.current.scrollHeight;
    });
  },[]);

  const updateMessages=useCallback(updater=>{
    setMessages(current=>{
      const next=typeof updater==="function"?updater(current):updater;
      messagesRef.current=next;
      return next;
    });
  },[]);

  const syncOne=useCallback(async message=>{
    if(!message?.client_id||syncingIds.current.has(message.client_id))return false;
    syncingIds.current.add(message.client_id);
    setSyncing(true);
    try{
      const payload={workspace_id:workspaceId,sender_id:message.sender_id,client_id:message.client_id,body:message.body};
      let {data,error}=await supabase.from("chat_messages").insert(payload).select("*").single();
      if(error?.code==="23505"){
        const existing=await supabase.from("chat_messages").select("*").eq("workspace_id",workspaceId).eq("sender_id",message.sender_id).eq("client_id",message.client_id).maybeSingle();
        data=existing.data;
        error=existing.error;
      }
      if(error||!data){
        setLastError(error?.message||"پیام هنوز همگام‌سازی نشده است.");
        return false;
      }
      updateMessages(current=>mergeMessages(current,[{...data,delivery_status:"sent"}]));
      setLastError("");
      return true;
    }catch(error){
      setLastError(error?.message||"پیام در صف ارسال باقی ماند.");
      return false;
    }finally{
      syncingIds.current.delete(message.client_id);
      setSyncing(syncingIds.current.size>0);
    }
  },[supabase,workspaceId,updateMessages]);

  const flushPending=useCallback(async()=>{
    if(!navigator.onLine)return;
    const pending=messagesRef.current.filter(message=>message.delivery_status==="pending");
    if(!pending.length)return;
    for(const message of pending){
      const ok=await syncOne(message);
      if(!ok)break;
    }
  },[syncOne]);

  useEffect(()=>{
    if(!workspaceId||!currentUserId)return;
    let active=true;
    setLoading(true);
    setCacheReady(false);
    (async()=>{
      const cached=await readLocalMessages(workspaceId);
      if(!active)return;
      updateMessages(cached);
      setCacheReady(true);
      setLoading(false);
      scrollToBottom();
      if(!navigator.onLine)return;
      const result=await supabase.from("chat_messages").select("*").eq("workspace_id",workspaceId).order("created_at",{ascending:true}).limit(1000);
      if(!active)return;
      if(result.error){setLastError(result.error.message);return;}
      updateMessages(current=>mergeMessages(current,(result.data||[]).map(row=>({...row,delivery_status:"sent"}))));
      setLastError("");
    })();
    return()=>{active=false};
  },[workspaceId,currentUserId,supabase,updateMessages,scrollToBottom]);

  useEffect(()=>{
    if(!cacheReady)return;
    writeLocalMessages(workspaceId,messages).catch(()=>{});
    scrollToBottom();
  },[workspaceId,messages,cacheReady,scrollToBottom]);

  useEffect(()=>{
    if(!workspaceId||!currentUserId)return;
    const channel=supabase.channel(`nira-chat-${workspaceId}`)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"chat_messages",filter:`workspace_id=eq.${workspaceId}`},payload=>{
        if(payload.new)updateMessages(current=>mergeMessages(current,[{...payload.new,delivery_status:"sent"}]));
      })
      .subscribe(status=>setRealtimeConnected(status==="SUBSCRIBED"));
    return()=>{setRealtimeConnected(false);supabase.removeChannel(channel)};
  },[supabase,workspaceId,currentUserId,updateMessages]);

  useEffect(()=>{
    const handleOnline=()=>{setOnline(true);setNotice("اتصال برقرار شد؛ پیام‌های در انتظار ارسال می‌شوند.");setTimeout(()=>setNotice(""),3500);flushPending()};
    const handleOffline=()=>{setOnline(false);setRealtimeConnected(false);setNotice("اینترنت قطع است؛ تاریخچه محلی همچنان در دسترس است.");};
    window.addEventListener("online",handleOnline);
    window.addEventListener("offline",handleOffline);
    return()=>{window.removeEventListener("online",handleOnline);window.removeEventListener("offline",handleOffline)};
  },[flushPending]);

  useEffect(()=>{
    if(online)flushPending();
  },[online,cacheReady,flushPending]);

  useEffect(()=>{
    if(!online||!messages.some(message=>message.delivery_status==="pending"))return;
    const retryId=window.setInterval(()=>flushPending(),15000);
    return()=>window.clearInterval(retryId);
  },[online,messages,flushPending]);

  const sendMessage=useCallback(async()=>{
    const body=draft.trim();
    if(!body||!currentUserId||!workspaceId)return;
    const clientId=makeClientId();
    const message={id:`local-${clientId}`,client_id:clientId,workspace_id:workspaceId,sender_id:currentUserId,body,created_at:new Date().toISOString(),delivery_status:"pending"};
    // Keep the optimistic message locally before attempting network delivery.
    updateMessages(current=>mergeMessages(current,[message]));
    setDraft("");
    if(textareaRef.current){textareaRef.current.style.height="46px";textareaRef.current.focus()}
    if(navigator.onLine)await syncOne(message);
  },[draft,currentUserId,workspaceId,updateMessages,syncOne]);

  const handleKeyDown=event=>{
    if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();sendMessage()}
  };
  const handleDraftChange=event=>{
    setDraft(event.target.value);
    event.target.style.height="46px";
    event.target.style.height=`${Math.min(event.target.scrollHeight,120)}px`;
  };

  const groupedMessages=useMemo(()=>{
    const groups=[];
    messages.forEach(message=>{
      const key=new Date(message.created_at||Date.now()).toDateString();
      const previous=groups[groups.length-1];
      if(!previous||previous.key!==key)groups.push({key,label:messageDay(message.created_at||Date.now()),items:[message]});
      else previous.items.push(message);
    });
    return groups;
  },[messages]);

  const connectionText=!online?"آفلاین · تاریخچه ذخیره‌شده":realtimeConnected?"متصل به گفتگو":"در حال اتصال…";
  return <section className="nira-chat" aria-label="گفتگوی خصوصی NIRA">
    <header className="nira-chat-header">
      <div className="nira-chat-person">
        <div className="nira-chat-avatar" aria-hidden="true">{String(otherName||"م").trim().charAt(0)||"م"}</div>
        <div className="nira-chat-person-text">
          <strong>{otherName}</strong>
          <span className={!online?"is-offline":""}>{connectionText}</span>
        </div>
      </div>
      <div className="nira-chat-header-actions">
        <button type="button" className="nira-chat-icon-button" aria-label="اطلاعات گفتگو" title="اطلاعات گفتگو" onClick={()=>setNotice("گفتگوی خصوصی دو نفره NIRA") }><Icon name="message"/></button>
        <button type="button" className="nira-chat-icon-button" aria-label="گزینه‌های گفتگو" title="گزینه‌های گفتگو" onClick={()=>setNotice("تاریخچه گفتگو روی این دستگاه ذخیره می‌شود.")}><Icon name="more"/></button>
      </div>
    </header>

    <div className="nira-chat-messages" ref={listRef} role="log" aria-live="polite" aria-relevant="additions text">
      <div className="nira-chat-day"><span>امروز</span></div>
      {!online&&<div className="nira-chat-offline-note">اتصال اینترنت برقرار نیست؛ پیام‌های قبلی و پیام‌های ذخیره‌شده همچنان در دسترس‌اند.</div>}
      {loading&&<div className="nira-chat-empty">در حال بارگذاری تاریخچه گفتگو…</div>}
      {!loading&&!messages.length&&<div className="nira-chat-empty"><span className="nira-chat-empty-icon"><Icon name="message" size={28}/></span><strong>گفتگوی شما از اینجا شروع می‌شود</strong><span>اولین پیام را برای {otherName} بفرست.</span></div>}
      {groupedMessages.map(group=><div className="nira-chat-group" key={group.key}>
        {group.label!=="امروز"&&<div className="nira-chat-day"><span>{group.label}</span></div>}
        {group.items.map(message=>{
          const mine=message.sender_id===currentUserId;
          const pending=mine&&message.delivery_status==="pending";
          return <div className={`nira-chat-row ${mine?"is-mine":"is-theirs"}`} key={message.client_id||message.id}>
            <article className={`nira-chat-bubble ${mine?"is-mine":"is-theirs"}`}>
              <p>{message.body}</p>
              <div className="nira-chat-meta"><time dateTime={message.created_at}>{formatTime(message.created_at)}</time>{mine&&(pending?<span className="nira-chat-pending" title="در انتظار ارسال">◷</span>:<span className="nira-chat-ticks" title="ارسال‌شده"><Icon name="check" size={17}/></span>)}</div>
              {pending&&<small className="nira-chat-pending-label">{online?"در صف همگام‌سازی":"ذخیره‌شده روی دستگاه"}</small>}
            </article>
          </div>;
        })}
      </div>)}
      {lastError&&online&&<div className="nira-chat-error" role="status">همگام‌سازی پیام با خطا روبه‌رو شد. پیام روی این دستگاه نگه داشته شده و دوباره تلاش می‌شود.</div>}
      <div className="nira-chat-bottom-anchor"/>
    </div>

    {(notice||lastError)&&<div className="nira-chat-notice" role="status">{notice||lastError}</div>}
    <form className="nira-chat-composer" onSubmit={event=>{event.preventDefault();sendMessage()}}>
      <textarea ref={textareaRef} rows={1} value={draft} onChange={handleDraftChange} onKeyDown={handleKeyDown} placeholder="پیام" aria-label="متن پیام" maxLength={4000}/>
      <button type="button" className="nira-chat-smile" aria-label="افزودن شکلک" title="افزودن شکلک" onClick={()=>setDraft(value=>`${value}🙂`)}><Icon name="smile"/></button>
      <button type="submit" className={`nira-chat-send ${draft.trim()?"has-text":""}`} disabled={!draft.trim()} aria-label={draft.trim()?"ارسال پیام":"ضبط پیام صوتی (به‌زودی)"} title={draft.trim()?"ارسال پیام":"ضبط پیام صوتی (به‌زودی)"}>{draft.trim()?<Icon name="send" size={21}/>:<Icon name="mic" size={21}/>}</button>
    </form>
    <div className="nira-chat-footer-state">{syncing?"در حال همگام‌سازی پیام‌ها…":online?"پیام‌ها روی دستگاه و فضای مشترک ذخیره می‌شوند.":"حالت آفلاین · پیام‌ها پس از اتصال ارسال می‌شوند."}</div>
  </section>;
}
