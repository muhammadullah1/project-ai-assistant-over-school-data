import React, { useEffect, useState, useRef, useLayoutEffect } from 'react';
import {
  BookOpen,
  ArrowUpRight,
  Users,
  Wallet,
  GraduationCap,
  CalendarCheck,
  MessageSquare,
  Plus,
  PanelLeft,
  Search,
  ArrowLeft,
  ArrowDown,
  RotateCcw,
  Copy,
  Check,
  School,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import { Campus } from './Campus';
import { useConversations } from './useConversations';
import { Composer } from './Composer';
import '@fontsource-variable/geist';

const examples = [
  ['Students', 'Show the profile of Mahnoor Shah', Users],
  ['Finance', 'Who are the fee defaulters in class 10F?', Wallet],
  ['Classes', 'How many students are in class 9S?', GraduationCap],
  ['Attendance', 'Attendance below 75% in class 10F', CalendarCheck],
  ['Results', 'Top performers in class 9S', GraduationCap],
  ['Staff', 'Who teaches class 9S?', Users],
  ['Payments', 'Show fee history of Mahnoor', Wallet],
  ['Handbook', 'How many library books can I borrow?', BookOpen],
  ['Scholarships', 'List scholarships in class 10F', GraduationCap],
  ['Enrollment', 'List struck off students', BookOpen],
];
function Logo() {
  return (
    <span className="logo">
      <BookOpen size={21} strokeWidth={2.3} />
    </span>
  );
}
function Turn({ turn, ask, last, busy }) {
  const [copied, setCopied] = useState(false);
  const [heading, ...lines] = (turn.answer || '').split('\n');
  return (
    <article>
      <div className="question">{turn.question}</div>
      <div className="response">
        <Logo />
        <div className="reply">
          {turn.interpretedAs && (
            <p className="interpretation">
              Understood as “{turn.interpretedAs}”
            </p>
          )}
          {turn.error ? (
            <>
              <p role="status">{turn.error}</p>
              <button
                className="retry"
                disabled={busy}
                onClick={() => ask(turn.question, last)}
              >
                <RotateCcw size={15} />
                Try again
              </button>
            </>
          ) : !turn.answer ? (
            <div className="loading" role="status">
              <span>{turn.status}</span>
              <span className="dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </div>
          ) : (
            <>
              <strong>{heading}</strong>
              {turn.suggestion && (
                <button
                  className="confirm"
                  disabled={busy}
                  onClick={() => ask(turn.suggestion)}
                >
                  Search for “{turn.suggestion}” <ArrowUpRight size={15} />
                </button>
              )}
              {lines.map((line, i) => {
                const cells = line.split(' · ');
                const id = line.match(/\bAZ\d{5}\b/)?.[0];
                if (id)
                  return (
                    <button
                      key={i}
                      className="record"
                      disabled={busy}
                      style={{ '--row': Math.min(i, 16) }}
                      onClick={() =>
                        ask(
                          (/fee|balance|paid/i.test(turn.question)
                            ? 'Fee history of '
                            : 'ADM ') + id,
                        )
                      }
                    >
                      {cells.map((c, j) => (
                        <span key={j}>{c}</span>
                      ))}
                      <ChevronRight size={15} />
                    </button>
                  );
                return (
                  <div
                    key={i}
                    style={{ '--row': Math.min(i, 16) }}
                    className={cells.length >= 3 ? 'line data' : 'line'}
                  >
                    {cells.map((c, j) => (
                      <span key={j}>{c}</span>
                    ))}
                  </div>
                );
              })}
              {last && turn.roster && (
                <nav className="roster-actions" aria-label="Student register">
                  {turn.roster.page > 1 && (
                    <button onClick={() => ask('Previous page')}>
                      Previous page
                    </button>
                  )}
                  {!turn.roster.detailed && (
                    <button onClick={() => ask('Full details')}>
                      Full details
                    </button>
                  )}
                  {turn.roster.page < turn.roster.pages && (
                    <button onClick={() => ask('Next page')}>Next page</button>
                  )}
                </nav>
              )}
              {turn.pending ? (
                <span className="cursor" aria-label="Writing answer" />
              ) : (
                <div className="sources">
                  {turn.engine === 'local model' && <span>Local AI</span>}
                  {turn.engine === 'model offline' && (
                    <span>Model offline · Direct lookup</span>
                  )}
                  {turn.sources?.length > 0 && (
                    <details>
                      <summary>
                        {turn.sources.length === 1
                          ? turn.sources[0].source_type === 'student'
                            ? 'Student record'
                            : turn.sources[0].label
                          : turn.sources.length + ' sources'}
                      </summary>
                      {turn.sources.map((s, i) => (
                        <p key={i}>
                          {s.source_type === 'summary'
                            ? 'Source · ' + s.source_id
                            : s.label}
                        </p>
                      ))}
                    </details>
                  )}
                  <button
                    aria-label="Copy answer"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(turn.answer);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1600);
                      } catch {
                        window.prompt('Copy answer', turn.answer);
                      }
                    }}
                  >
                    {copied ? (
                      <>
                        <Check size={16} />
                        Copied
                      </>
                    ) : (
                      <Copy size={16} />
                    )}
                  </button>
                  {last && (
                    <button
                      aria-label="Regenerate answer"
                      title="Regenerate answer"
                      onClick={() => ask(turn.question, true)}
                    >
                      <RotateCcw size={16} />
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
export default function App() {
  const {
    chats,
    id,
    thread,
    busy,
    draft,
    setDraft,
    selectChat,
    removeChat,
    ask,
    stop,
  } = useConversations();
  const [showJump, setShowJump] = useState(false);
  const following = useRef(true);
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState(() => innerWidth > 800);
  const [more, setMore] = useState(false);
  const [stats, setStats] = useState(null);

  const scroll = useRef(null);
  useEffect(() => {
    fetch('/api/overview')
      .then((r) => (r.ok ? r.json() : null))
      .then(setStats)
      .catch(() => setStats(null));
  }, []);
  const latest = thread?.turns.at(-1);
  function trackPosition() {
    const el = scroll.current;
    if (!el) return;
    const nearEnd = el.scrollHeight - el.clientHeight - el.scrollTop < 40;
    following.current = nearEnd;
    setShowJump(!nearEnd);
  }
  useLayoutEffect(() => {
    following.current = true;
    setShowJump(false);
  }, [id, latest?.key]);
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el || !following.current) return;
    // Keep the beginning of a tall result in view instead of skipping the first rows.
    el.scrollTop = Math.min(
      el.scrollHeight,
      el.lastElementChild.offsetTop - 12,
    );
    trackPosition();
  }, [id, latest]);
  function select(next) {
    selectChat(next);
    setFilter('');
    if (innerWidth <= 800) setOpen(false);
  }
  return (
    <div className={'shell ' + (open ? 'open' : '')}>
      {open && (
        <>
          <button
            className="shade"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          />
          <aside>
            <div className="brand">
              <Logo />
              Classroom<span>AI</span>
            </div>
            <button className="new" onClick={() => select(null)}>
              <Plus size={18} />
              New chat
            </button>
            <label className="search">
              <Search size={16} />
              <input
                placeholder="Search chats"
                aria-label="Search chats"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </label>
            <h3>Recent chats</h3>
            <div className="history">
              {chats
                .filter((c) =>
                  c.turns.some((t) =>
                    t.question.toLowerCase().includes(filter.toLowerCase()),
                  ),
                )
                .map((c) => (
                  <div className={id === c.id ? 'selected' : ''} key={c.id}>
                    <button onClick={() => select(c.id)}>
                      <MessageSquare size={15} />
                      <span>{c.turns[0].question}</span>
                    </button>
                    <button
                      aria-label="Delete chat"
                      onClick={() => {
                        removeChat(c.id);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              {!chats.length && <p>Your chats will appear here.</p>}
            </div>
            <div className="school">
              <School size={20} />
              <div>
                <b>School records</b>
                <small>{stats?.demo ? 'Demo workspace' : 'Workspace'}</small>
              </div>
            </div>
          </aside>
        </>
      )}
      <main>
        <header>
          <button onClick={() => setOpen(!open)} aria-label="Toggle menu">
            <PanelLeft size={19} />
          </button>
          <span>Assistant</span>
          <div className="status">
            {stats?.students != null ? (
              <>
                <i />
                {Number(stats.students).toLocaleString('en-US')} students
              </>
            ) : (
              'School records'
            )}
          </div>
        </header>
        {!thread ? (
          <div className="home">
            <div className="wrap">
              <div className="hero">
                <div>
                  <h1>Ask your school</h1>
                  <p>
                    Find answers across student records,
                    <br />
                    academics and finances.
                  </p>
                </div>
                <Campus />
              </div>
              <Composer key={id} {...{ draft, setDraft, busy, ask, stop }} />
              <div className="suggest">
                <h2>Suggested questions</h2>
                <button onClick={() => setMore(!more)}>
                  {more ? 'Show less' : 'View all'}
                  <ChevronRight size={15} />
                </button>
              </div>
              <div className="grid">
                {examples
                  .slice(0, more ? examples.length : 4)
                  .map(([title, q, Icon], i) => (
                    <button key={title} disabled={busy} onClick={() => ask(q)}>
                      <span className={'symbol c' + (i % 4)}>
                        <Icon size={19} />
                      </span>
                      <div>
                        <b>{title}</b>
                        <p>{q}</p>
                      </div>
                      <ArrowUpRight size={16} />
                    </button>
                  ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="thread" ref={scroll} onScroll={trackPosition}>
              <div className="wrap">
                <button className="back" onClick={() => select(null)}>
                  <ArrowLeft size={15} />
                  All questions
                </button>
              </div>
              {thread.turns.map((turn, i) => (
                <Turn
                  key={turn.key}
                  turn={turn}
                  ask={ask}
                  last={turn === latest}
                  busy={busy}
                />
              ))}
            </div>
            <div className="wrap bottom">
              {showJump && (
                <button
                  className="jump"
                  aria-label="Jump to latest"
                  onClick={() => {
                    const el = scroll.current;
                    el.scrollTop = el.scrollHeight;
                    trackPosition();
                  }}
                >
                  <ArrowDown size={18} />
                </button>
              )}
              <span className="sr-only" role="status">
                {latest?.pending ? '' : latest?.answer ? 'Answer ready' : ''}
              </span>
              <Composer key={id} {...{ draft, setDraft, busy, ask, stop }} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
