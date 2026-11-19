import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, type ChatMessage } from '../lib/api';
import { useAuth } from '../lib/auth';

function Conversation({ threadUserId, title }: { threadUserId?: number; title: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  // Poll every 3 seconds; only messages newer than the last one we have are fetched.
  const messages = useQuery({
    queryKey: ['chat', threadUserId ?? 'me'],
    queryFn: async () => {
      const key = ['chat', threadUserId ?? 'me'];
      const old = qc.getQueryData<ChatMessage[]>(key) ?? [];
      const fresh = await api.chat(old.at(-1)?.id ?? 0, threadUserId);
      return fresh.length ? [...old, ...fresh] : old;
    },
    refetchInterval: 3000,
  });
  useEffect(() => bottom.current?.scrollIntoView({ block: 'end' }), [messages.data?.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      await api.sendChat(text, threadUserId);
      setText('');
      setError('');
      await messages.refetch();
      void qc.invalidateQueries({ queryKey: ['threads'] });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="card chat">
      <h2>{title}</h2>
      <div className="chat-log">
        {messages.data?.length === 0 && <p className="muted">No messages yet. Say hello 👋</p>}
        {messages.data?.map((m) => (
          <div key={m.id} className={`bubble ${m.sender_id === user?.id ? 'mine' : ''}`}>
            <small>{m.sender} · {new Date(m.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small>
            {m.body}
          </div>
        ))}
        <div ref={bottom} />
      </div>
      <form className="filters" onSubmit={(e) => void send(e)}>
        <input className="search" value={text} maxLength={1000} placeholder="Type a message…" onChange={(e) => setText(e.target.value)} />
        <button className="primary">Send</button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}

export default function Chat() {
  const { user } = useAuth();
  const [open, setOpen] = useState<number>();
  const threads = useQuery({ queryKey: ['threads'], queryFn: api.chatThreads, enabled: user?.role === 'admin', refetchInterval: 5000 });

  if (user?.role !== 'admin') {
    return (
      <section>
        <h1>Ask the librarian</h1>
        <p className="muted">Questions about a book, a loan or a search? Write here. Replies appear on this page automatically.</p>
        <Conversation title="Chat with the librarian" />
      </section>
    );
  }
  const current = threads.data?.find((t) => t.user_id === open);
  return (
    <section>
      <h1>Member chats</h1>
      <div className="grid2">
        <div className="card">
          <h2>Conversations</h2>
          {threads.data?.length === 0 && <p className="muted">No conversations yet.</p>}
          {threads.data?.map((t) => (
            <button key={t.user_id} className={`thread ${t.user_id === open ? 'active' : ''}`} onClick={() => setOpen(t.user_id)}>
              <b>{t.name}</b> {t.waiting && <span className="pill">waiting for reply</span>}
              <small>{t.last_body}</small>
            </button>
          ))}
        </div>
        {current ? <Conversation key={current.user_id} threadUserId={current.user_id} title={current.name} /> : <p className="muted">Pick a conversation.</p>}
      </div>
    </section>
  );
}
