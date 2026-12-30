import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MessageSquare, Send, ArrowLeft, AlertCircle } from 'lucide-react';
import { messageService } from '../../services/messageService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatRelativeTime, formatDateTime } from '../../utils/formatters';

const nameOf = (u) => u?.fullName || u?.name || u?.jobSeekerProfile?.fullName || u?.recruiterProfile?.fullName || u?.email || 'User';

export default function MessagesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [threads, setThreads] = useState([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [threadsError, setThreadsError] = useState('');
  const [activeId, setActiveId] = useState(searchParams.get('userId') || null);
  const [messages, setMessages] = useState([]);
  const [otherUser, setOtherUser] = useState(null);
  const [convLoading, setConvLoading] = useState(false);
  const [convError, setConvError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const loadThreads = useCallback(async () => {
    setThreadsLoading(true); setThreadsError('');
    try {
      const d = await messageService.getThreads();
      setThreads(d?.threads || (Array.isArray(d) ? d : []));
    } catch (err) { setThreadsError(getErrorMessage(err, 'Could not load conversations.')); }
    finally { setThreadsLoading(false); }
  }, []);
  useEffect(() => { loadThreads(); }, [loadThreads]);

  // Keep active thread in sync with ?userId=
  useEffect(() => {
    const q = searchParams.get('userId');
    if (q && q !== activeId) setActiveId(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const loadConversation = useCallback(async (userId) => {
    if (!userId) return;
    setConvLoading(true); setConvError('');
    try {
      const d = await messageService.getConversation(userId);
      setMessages(d?.messages || []);
      setOtherUser(d?.otherUser || d?.user || null);
    } catch (err) { setConvError(getErrorMessage(err, 'Could not load this conversation.')); setMessages([]); }
    finally { setConvLoading(false); }
  }, []);
  useEffect(() => { if (activeId) loadConversation(activeId); }, [activeId, loadConversation]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const openThread = (userId) => {
    setActiveId(userId);
    setSearchParams({ userId }, { replace: true });
  };

  const send = async (e) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !activeId) return;
    setSending(true);
    try {
      const d = await messageService.sendMessage(activeId, body);
      const msg = d?.message || d;
      setMessages((p) => [...p, msg?.id ? msg : { id: `tmp-${Date.now()}`, body, senderId: user?.id, createdAt: new Date().toISOString() }]);
      setDraft('');
      loadThreads();
    } catch (err) { toast.error(getErrorMessage(err, 'Message could not be sent.')); }
    finally { setSending(false); }
  };

  const activeThreadUser = otherUser || threads.find((t) => (t.user?.id || t.userId) === activeId)?.user;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Messages</h1>
        <p className="text-sm text-ink-500 mt-1">Conversations with {user?.role === 'RECRUITER' ? 'candidates' : 'recruiters'}.</p>
      </div>

      <div className="surface overflow-hidden grid md:grid-cols-[320px_1fr] min-h-[520px]">
        {/* Thread list */}
        <div className={`${activeId ? 'hidden md:block' : 'block'} border-r border-cream-100`}>
          {threadsLoading ? <div className="p-4"><SkeletonList count={3} /></div>
            : threadsError ? (
              <EmptyState icon={AlertCircle} title="Could not load conversations" description={threadsError}
                action={<Button size="sm" onClick={loadThreads}>Try again</Button>} />
            ) : threads.length === 0 && !activeId ? (
              <EmptyState icon={MessageSquare} title="No conversations yet"
                description={user?.role === 'RECRUITER'
                  ? 'Message a candidate from the talent pool and the thread will appear here.'
                  : 'When a recruiter messages you, the conversation will appear here.'} />
            ) : (
              <ul className="divide-y divide-cream-100">
                {threads.map((t) => {
                  const u = t.user || {};
                  const id = u.id || t.userId;
                  const last = t.lastMessage;
                  return (
                    <li key={id}>
                      <button onClick={() => openThread(id)}
                        className={`flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-cream-50 ${id === activeId ? 'bg-forest-50/70' : ''}`}>
                        <Avatar src={u.avatarUrl || u.avatar} name={nameOf(u)} size="md" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-medium text-ink-900 truncate">{nameOf(u)}</span>
                            {last?.createdAt && <span className="text-[11px] text-ink-400 shrink-0">{formatRelativeTime(last.createdAt)}</span>}
                          </span>
                          <span className="block text-sm text-ink-500 truncate mt-0.5">{last?.body || 'Start the conversation'}</span>
                        </span>
                        {t.unreadCount > 0 && (
                          <span className="shrink-0 rounded-full bg-rust-500 px-2 py-0.5 text-[11px] font-semibold text-white">{t.unreadCount}</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
        </div>

        {/* Conversation */}
        <div className={`${activeId ? 'flex' : 'hidden md:flex'} flex-col min-h-[520px]`}>
          {!activeId ? (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState icon={MessageSquare} title="Select a conversation" description="Choose a thread on the left to read and reply." />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-cream-100 px-4 py-3">
                <button className="md:hidden rounded-full p-1.5 text-ink-500 hover:bg-cream-100" aria-label="Back to conversations"
                  onClick={() => { setActiveId(null); setSearchParams({}, { replace: true }); }}>
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <Avatar src={activeThreadUser?.avatarUrl || activeThreadUser?.avatar} name={nameOf(activeThreadUser)} size="sm" />
                <p className="font-semibold text-ink-900">{nameOf(activeThreadUser)}</p>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-cream-50/50 max-h-[60vh]">
                {convLoading ? <SkeletonList count={3} />
                  : convError ? (
                    <EmptyState icon={AlertCircle} title="Could not load messages" description={convError}
                      action={<Button size="sm" onClick={() => loadConversation(activeId)}>Try again</Button>} />
                  ) : messages.length === 0 ? (
                    <EmptyState icon={MessageSquare} title="No messages yet" description="Say hello to start this conversation." />
                  ) : messages.map((m) => {
                    const mine = m.senderId === user?.id || m.sender?.id === user?.id || m.isMine;
                    return (
                      <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-3xl px-4 py-2.5 text-sm ${mine ? 'bg-forest-600 text-white rounded-br-md' : 'bg-[#fffaf0] border border-cream-200 text-ink-800 rounded-bl-md'}`}>
                          <p className="whitespace-pre-wrap break-words">{m.body}</p>
                          {m.createdAt && (
                            <p className={`text-[11px] mt-1 ${mine ? 'text-forest-100' : 'text-ink-400'}`}>{formatDateTime(m.createdAt)}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={send} className="flex items-end gap-2 border-t border-cream-100 p-3">
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2}
                  placeholder="Write a message…"
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(e); } }}
                  className="flex-1 resize-none rounded-2xl border border-ink-200 bg-[#fffaf0] px-4 py-2.5 text-sm focus-ring" />
                <Button type="submit" icon={Send} isLoading={sending} disabled={!draft.trim()}>Send</Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
