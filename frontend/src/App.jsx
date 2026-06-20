import { useMemo, useRef, useState } from 'react';
import { Bot, Database, Loader2, Search, Send, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import { Badge } from './components/ui/badge.jsx';
import { Button } from './components/ui/button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card.jsx';
import { Separator } from './components/ui/separator.jsx';
import { Skeleton } from './components/ui/skeleton.jsx';
import { Textarea } from './components/ui/textarea.jsx';
import { cn } from './lib/utils.js';

const suggestedPrompts = [
  'Who are the fee defaulters?',
  'Show fee history of Mahnoor.',
  'How many students are in class 9S?',
  'List struck off students.',
  'Which students have balance remaining?'
];

const initialMessages = [
  {
    role: 'assistant',
    content: 'Ask a question about imported school records. I will answer only from retrieved data and include sources.',
    sources: []
  }
];

async function askQuestion(question) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ question })
  });

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.error || 'Unable to reach the school assistant.');
  }

  return payload;
}

function SourceList({ sources }) {
  if (!sources?.length) return null;

  return (
    <div className="flex flex-wrap gap-2 pt-3">
      {sources.map((source) => (
        <Badge key={`${source.source_type}-${source.source_id}-${source.label}`} variant="secondary" className="max-w-full gap-1">
          <Database data-icon="inline-start" />
          <span className="truncate">
            {source.label || (source.adm_no ? `${source.adm_no} · ${source.name}` : source.name || 'Record')}
          </span>
        </Badge>
      ))}
    </div>
  );
}

function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  const Icon = isUser ? UserRound : Bot;

  return (
    <div className={cn('flex gap-3', isUser && 'justify-end')}>
      {!isUser && (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Icon />
        </div>
      )}
      <div
        className={cn(
          'max-w-[min(760px,85%)] rounded-lg border px-4 py-3 text-sm leading-6 shadow-sm',
          isUser ? 'bg-primary text-primary-foreground' : 'bg-card text-card-foreground'
        )}
      >
        <p className="whitespace-pre-wrap">{message.content}</p>
        <SourceList sources={message.sources} />
      </div>
      {isUser && (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
          <Icon />
        </div>
      )}
    </div>
  );
}

function LoadingMessage() {
  return (
    <div className="flex gap-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Bot />
      </div>
      <div className="w-full max-w-[min(760px,85%)] rounded-lg border bg-card px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="animate-spin" data-icon="inline-start" />
          Searching school records
        </div>
        <div className="mt-3 flex flex-col gap-2">
          <Skeleton className="h-3 w-11/12" />
          <Skeleton className="h-3 w-8/12" />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [messages, setMessages] = useState(initialMessages);
  const [question, setQuestion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const canSend = useMemo(() => question.trim().length > 0 && !isLoading, [question, isLoading]);

  async function submitQuestion(value = question) {
    const trimmed = value.trim();
    if (!trimmed || isLoading) return;

    setError('');
    setQuestion('');
    setIsLoading(true);
    setMessages((current) => [...current, { role: 'user', content: trimmed, sources: [] }]);

    try {
      const result = await askQuestion(trimmed);
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: result.answer,
          sources: result.sources || []
        }
      ]);
    } catch (requestError) {
      setError(requestError.message);
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: 'I could not find this information in the school records.',
          sources: []
        }
      ]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitQuestion();
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="record-grid" />
      <section className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-4 md:px-6">
        <header className="flex flex-col gap-4 border-b border-border pb-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm">
              <ShieldCheck />
            </div>
            <div>
              <h1 className="font-display text-2xl tracking-normal md:text-3xl">School Records Assistant</h1>
              <p className="text-sm text-muted-foreground">RAG over PostgreSQL, pgvector, and imported school records</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">No fine tuning</Badge>
            <Badge variant="outline">Source-bound answers</Badge>
          </div>
        </header>

        <div className="grid flex-1 gap-4 py-4 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles data-icon="inline-start" />
                  Suggested prompts
                </CardTitle>
                <CardDescription>Start with common school-office questions.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {suggestedPrompts.map((prompt) => (
                  <Button
                    key={prompt}
                    variant="outline"
                    className="h-auto justify-start whitespace-normal text-left"
                    onClick={() => submitQuestion(prompt)}
                    disabled={isLoading}
                  >
                    <Search data-icon="inline-start" />
                    {prompt}
                  </Button>
                ))}
              </CardContent>
            </Card>

            <div className="rounded-lg border bg-muted/45 p-4 text-sm leading-6 text-muted-foreground">
              Answers are generated from the retrieved embedding context. When records are missing, the assistant must say it cannot find the information.
            </div>
          </aside>

          <section className="flex min-h-[620px] flex-col overflow-hidden rounded-lg border bg-card shadow-sm">
            <div className="flex items-center justify-between px-5 py-4">
              <div>
                <h2 className="text-base font-semibold">Chat</h2>
                <p className="text-sm text-muted-foreground">Ask about students, balances, receipts, classes, and statuses.</p>
              </div>
              <Badge variant={isLoading ? 'secondary' : 'muted'}>{isLoading ? 'Retrieving' : 'Ready'}</Badge>
            </div>
            <Separator />

            <div className="flex-1 overflow-y-auto px-5 py-5">
              <div className="flex flex-col gap-4">
                {messages.map((message, index) => (
                  <MessageBubble key={`${message.role}-${index}`} message={message} />
                ))}
                {isLoading && <LoadingMessage />}
              </div>
            </div>

            <Separator />
            <form
              className="flex flex-col gap-3 p-4"
              onSubmit={(event) => {
                event.preventDefault();
                submitQuestion();
              }}
            >
              {error && <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
                <Textarea
                  ref={inputRef}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Who are the fee defaulters in class 10F?"
                  aria-label="Question"
                />
                <Button type="submit" className="h-full min-h-12 self-stretch" disabled={!canSend}>
                  {isLoading ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Send data-icon="inline-start" />}
                  Send
                </Button>
              </div>
            </form>
          </section>
        </div>
      </section>
    </main>
  );
}
