import { motion, useReducedMotion } from 'motion/react'
import { fadeUp, scaleIn, sharedLayout } from '../../lib/motion'
import { useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowUp, BarChart3, Check, LoaderCircle, MessageSquare, PencilLine, ReceiptText, ShoppingBag, Sparkles, Tag } from 'lucide-react'
import { ZodError } from 'zod'
import { ledger, type Snapshot } from '../../database/ledger'
import { acquisitionCost, manilaDate, php } from '../../domain/records'
import { summarize } from '../../services/analytics/summary'
import { localProvider, matchingUnits, onlineProvider } from '../../services/ai/providers'
import type { ConfirmDraft, Draft } from '../../services/ai/contracts'
import './assistant.css'

type Selection = { conversationId: string | null; onSelect: (id: string | null) => void }
type Props = Selection & { records: Snapshot | undefined; onOpenRecords: (id?: string) => void }

export function ConversationHistory({ conversationId, onSelect, query = '' }: Selection & { query?: string }) {
  const history = useLiveQuery(() => ledger.db.conversations.orderBy('updatedAt').reverse()
    .filter((thread) => !query || thread.title.toLowerCase().includes(query)).limit(12).toArray(), [query])
  return <div className="conversation-history">
    <h2>Recent conversations</h2>
    {history?.length ? history.map((thread) => <button type="button" key={thread.id}
      aria-current={thread.id === conversationId ? 'true' : undefined} onClick={() => onSelect(thread.id)}>
      <MessageSquare size={15} aria-hidden /> <span>{thread.title}</span>
    </button>) : <p>{query ? 'No matching conversations.' : 'No conversations yet.'}</p>}
  </div>
}

function readDraft(form: HTMLFormElement): ConfirmDraft {
  const fields = new FormData(form)
  const value = (key: string) => String(fields.get(key) ?? '')
  const directSaleId = value('directSaleId')
  return {
    name: value('name'), date: value('date'), amount: value('amount'), extraCost: value('cost'),
    unitId: value('unitId'), payment: value('payment') === 'paid' ? 'paid' : 'unknown',
    directSaleId: directSaleId === 'operating' ? '' : directSaleId, platform: value('platform') || undefined,
  }
}

function DraftGroup({ drafts, records, onOpenRecords }: { drafts: Draft[]; records?: Snapshot; onOpenRecords: (id?: string) => void }) {
  const group = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function confirm() {
    const forms = Array.from(group.current?.querySelectorAll<HTMLFormElement>('form[data-draft-id]') ?? [])
    if (busy || forms.some((form) => !form.reportValidity())) return
    setBusy(true)
    setError('')
    try {
      const saved = await ledger.confirmBatch(forms.map((form) => ({ id: form.dataset.draftId!, entry: readDraft(form) })))
      if (!saved) setError('A draft changed before confirmation. Review the remaining drafts.')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not confirm these drafts.')
    } finally { setBusy(false) }
  }

  return <div ref={group}>
    {drafts.map((draft) => <DraftCard key={draft.id} draft={draft} records={records} onOpenRecords={onOpenRecords} batchBusy={busy} />)}
    {drafts.filter((draft) => draft.state === 'proposed').length > 1 &&
      <div className="draft-actions"><button className="primary" type="button" disabled={busy} onClick={() => void confirm()}>{busy ? 'Saving drafts...' : 'Confirm all remaining drafts'}</button></div>}
    {error && <p role="alert">{error}</p>}
  </div>
}

function DraftCard({ draft, records, onOpenRecords, batchBusy }: { draft: Draft; records?: Snapshot; onOpenRecords: (id?: string) => void; batchBusy: boolean }) {
  const reduced = useReducedMotion()
  const { proposal, state } = draft
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const working = useRef(false)
  const totals = records && summarize(records)
  const candidates = matchingUnits(proposal.name, totals?.available ?? [])
  const isSale = proposal.kind === 'sale'
  const isExpense = proposal.kind === 'expense'
  const label = proposal.kind === 'purchase' ? 'Purchase' : isSale ? 'Sale' : 'Expense'

  async function decide(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (working.current || batchBusy) return
    working.current = true
    setBusy(true)
    setError('')
    try {
      await ledger.decideDraft(draft.id, event ? readDraft(event.currentTarget) : undefined)
    } catch (failure) {
      setError(failure instanceof ZodError ? failure.issues[0]?.message ?? 'Check the draft values.' :
        failure instanceof Error ? failure.message : 'Could not save the draft.')
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  if (state !== 'proposed') return <motion.div className="draft-card draft-finished"
    variants={scaleIn} initial={reduced ? false : 'hidden'} animate="shown">
    <strong className="draft-check">{state === 'confirmed' && <Check size={17} aria-hidden />}{label} {state === 'confirmed' ? 'saved' : 'rejected'}{proposal.name ? ` · ${proposal.name}` : ''}</strong>
    {state === 'confirmed' && <button className="secondary" type="button" onClick={() => onOpenRecords(draft.id)}>View record</button>}
  </motion.div>

  return <motion.form variants={fadeUp} initial={reduced ? false : 'hidden'} animate="shown" className="draft-card" data-draft-id={draft.id} onSubmit={decide}>
    <h3>{label} draft{isSale && proposal.name ? ` · ${proposal.name}` : ''}</h3>
    {isSale && <p>{candidates.length > 1 ? 'Which matching unit did you sell?' :
      candidates.length === 1 ? 'Review the matched inventory unit.' : 'No exact available match. Choose the unit you sold.'}</p>}
    
    {(proposal.amount === null || proposal.date === null || (!isSale && !proposal.name)) &&
      <p>What were the missing details? Complete the fields below before confirming.</p>}
    <fieldset disabled={busy || batchBusy}>
      {isSale ? <label>Inventory unit<select name="unitId" required defaultValue={candidates.length === 1 ? candidates[0].id : ''}>
        <option value="" disabled>Choose a unit</option>
        {totals?.available.map((unit) => <option value={unit.id} key={unit.id}>
          {unit.name} · {unit.id.slice(0, 8)} · {php(acquisitionCost(unit))}
        </option>)}
      </select></label> : <label>{isExpense ? 'Expense description' : 'Item name'}
        <input name="name" required maxLength={100} defaultValue={proposal.name ?? ''} />
      </label>}
      <div className="form-row">
        <label>Amount (PHP)<input name="amount" inputMode="decimal" required defaultValue={proposal.amount ?? ''} /></label>
        <label>Date<input type="date" name="date" required max={manilaDate()} defaultValue={proposal.date ?? ''} /></label>
      </div>
      {isSale && <label>Sales platform (optional)<input name="platform" maxLength={60} /></label>}
      {isSale && <label>Payment status<select name="payment" defaultValue={proposal.payment}>
        <option value="unknown">Not recorded</option><option value="paid">Fully paid</option>
      </select><small>This does not create a separate payment entry.</small></label>}
      {isExpense ? <label>Expense classification<select name="directSaleId" required defaultValue="">
        <option value="" disabled>Choose how to record this expense</option>
        <option value="operating">Operating expense</option>
        {records?.sales.map((sale) => <option key={sale.id} value={sale.id}>
          Direct selling cost · {records.purchases.find((unit) => unit.id === sale.unitId)?.name ?? 'Sale'} · {sale.date} · {sale.id.slice(0, 8)}
        </option>)}
      </select><small>Do not log a fee already included in the direct costs on the sale.</small></label> : <label>{isSale ? 'Direct selling costs (PHP)' : 'Additional acquisition costs (PHP)'}
        <input name="cost" inputMode="decimal" placeholder="Unknown" /><small>Leave blank if unknown; enter 0 for none.</small>
      </label>}
      <div className="draft-actions">
        <button className="primary" type="submit" disabled={busy || batchBusy}>{busy ? 'Saving...' : `Confirm ${label.toLowerCase()}`}</button>
        <button className="secondary" type="button" disabled={busy || batchBusy} onClick={() => void decide()}>Reject</button>
      </div>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </motion.form>
}

const starters = [
  ['Purchase', ShoppingBag, 'I bought '],
  ['Sale', Tag, 'I sold '],
  ['Expense', ReceiptText, 'I spent '],
  ['Analyze', BarChart3, null],
] as const

export function Assistant({ conversationId, onSelect, onOpenRecords, records }: Props) {
  const reduced = useReducedMotion()
  const [input, setInput] = useState('')
  const [online, setOnline] = useState(false)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const [error, setError] = useState('')
  const composer = useRef<HTMLTextAreaElement>(null)
  const messageList = useRef<HTMLDivElement>(null)
  const messageContent = useRef<HTMLDivElement>(null)
  const followLatest = useRef(true)
  const lastSubmitted = useRef<string | null>(null)
  const firstVisibleThread = useRef<string | null>(null)
  const thread = useLiveQuery(async () => {
    if (!conversationId) return null
    return ledger.db.transaction('r', ledger.db.messages, ledger.db.drafts, async () => {
      const [messages, drafts] = await Promise.all([
        ledger.db.messages.where('conversationId').equals(conversationId).sortBy('createdAt'),
        ledger.db.drafts.where('conversationId').equals(conversationId).toArray(),
      ])
      return { messages, drafts }
    })
  }, [conversationId])

  const draftsByMessage = useMemo(() => {
    const grouped = new Map<string, Draft[]>()
    for (const draft of thread?.drafts ?? []) {
      const group = grouped.get(draft.messageId)
      if (group) group.push(draft)
      else grouped.set(draft.messageId, [draft])
    }
    return grouped
  }, [thread])
  const lastMessageId = thread?.messages.at(-1)?.id
  useLayoutEffect(() => {
    const list = messageList.current
    if (!list || !lastMessageId) return
    if (firstVisibleThread.current !== conversationId || lastSubmitted.current === lastMessageId) {
      firstVisibleThread.current = conversationId
      followLatest.current = true
    }
    if (followLatest.current) list.scrollTop = list.scrollHeight
  }, [conversationId, lastMessageId])

  useLayoutEffect(() => {
    const list = messageList.current
    const content = messageContent.current
    if (!list || !content) return
    const observer = new ResizeObserver(() => {
      if (followLatest.current) list.scrollTop = list.scrollHeight
    })
    observer.observe(content)
    observer.observe(list)
    return () => observer.disconnect()
  }, [conversationId])

  useLayoutEffect(() => {
    if (CSS.supports('field-sizing', 'content')) return
    const textarea = composer.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = textarea.scrollHeight + 'px'
  }, [input])

  async function process(id: string, local = !online) {
    const run = await ledger.startAttempt(id)
    if (!run) return
    const { message, attempt } = run
    const finish = (reply: string, status: typeof message.status, proposals: Draft['proposal'][] = []) =>
      ledger.finishAttempt(message, attempt, proposals, reply, status)
    if (!local && !navigator.onLine) {
      await finish('Saved locally. Retry online when connected, or use local extraction.', 'pending')
      return
    }
    const totals = records && summarize(records)
    if (message.text === 'Analyze my business') {
      await finish(totals ? `All time: recorded revenue ${php(totals.revenue)}, profit after known costs ${php(totals.afterKnownCosts)} across ${totals.soldCount} completed sales. This is not net profit.` :
        'Records are unavailable. Open Overview after local storage finishes loading.', 'ready')
      return
    }
    if (message.text === 'Check my inventory') {
      const names = totals?.available.slice(0, 8).map((unit) => unit.name).join(', ')
      await finish(totals ? `${totals.available.length} available units${names ? `: ${names}${totals.available.length > 8 ? ', …' : ''}` : '.'}` :
        'Records are unavailable. Open Inventory after local storage finishes loading.', 'ready')
      return
    }
    try {
      const proposals = await (local ? localProvider : onlineProvider)(message.text, message.date)
      await finish(proposals.length ? 'Review the details below. Nothing is posted until you confirm.' :
        'No supported transaction was found. Try “Bumili ako ng Sony A6000 for 18k”, or enter it manually.', 'ready', proposals)
    } catch (failure) {
      await finish(!local && !navigator.onLine ? 'Saved locally. Retry when connected.' :
        failure instanceof Error && failure.message.startsWith('Online AI') ? failure.message :
          'Could not validate the extraction. Try again or use manual entry.', !local && !navigator.onLine ? 'pending' : 'error')
    }
  }

  async function run(task: () => Promise<void>) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    try { await task() } catch { setError('Local storage could not save this change. Try again.') }
    finally { running.current = false; setBusy(false) }
  }

  function send(text: string) {
    if (!text.trim()) return
    void run(async () => {
      const message = await ledger.addMessage(conversationId, text, manilaDate())
      lastSubmitted.current = message.id
      onSelect(message.conversationId)
      setInput('')
      await process(message.id)
    })
  }

  return <section className="assistant-surface" data-active={Boolean(conversationId)} aria-label="Business conversation">
    {!conversationId && <motion.div className="assistant-intro" variants={fadeUp} initial={reduced ? false : "hidden"} animate="shown">
      <span className="assistant-mark" aria-hidden="true" />
      <h1>How was business today?</h1>
      <p>Tell me what happened. I'll help you keep track.</p>
    </motion.div>}
    {conversationId && thread === undefined && <p role="status">Loading conversation…</p>}
    {conversationId && <div ref={messageList} className="message-list" role="region" aria-label="Messages" onScroll={(event) => {
      const list = event.currentTarget
      followLatest.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80
    }}>
      <div className="message-content" ref={messageContent}>
      {thread?.messages.map((message) => <motion.article className="chat-turn" key={message.id} variants={fadeUp}
        initial={!reduced && lastSubmitted.current === message.id ? 'hidden' : false} animate="shown">
        <p className="user-message">{message.text}</p>
        <div className="assistant-reply"><Sparkles size={17} aria-hidden />
          <div>
            <p role={message.status === 'error' ? 'alert' : undefined}>{message.reply ?? (busy ? 'Preparing your records…' : 'This message is waiting to be processed.')}</p>
            {message.status !== 'ready' && !busy && <div className="draft-actions">
              <button className="secondary" type="button" onClick={() => void run(() => process(message.id))}>Retry</button>
              {online && <button className="secondary" type="button" onClick={() => void run(() => process(message.id, true))}>Use local extraction</button>}
            </div>}
            <DraftGroup drafts={draftsByMessage.get(message.id) ?? []} records={records} onOpenRecords={onOpenRecords} />
          </div>
        </div>
      </motion.article>)}
      </div>
    </div>}
    <motion.form className="assistant-composer" layout={!reduced && window.matchMedia('(min-width: 801px)').matches ? 'position' : false}
      layoutDependency={Boolean(conversationId)} transition={sharedLayout} onSubmit={(event) => { event.preventDefault(); send(input) }}>
      <label className="sr-only" htmlFor="chat-message">Message FlipOS</label>
      <div className="composer-box glass-composer">
        <textarea id="chat-message" ref={composer} value={input} maxLength={2000} rows={2}
          placeholder="What did you buy, sell, or spend today?" onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              if (!busy) event.currentTarget.form?.requestSubmit()
            }
          }} />
        <div className="composer-toolbar">
          {!conversationId && <div className="starter-grid">{starters.map(([label, Icon, prefix]) =>
            <button key={label} className="secondary" type="button" disabled={busy}
              onClick={() => {
                if (prefix === null) send('Analyze my business')
                else {
                  if (!input.trim()) setInput(prefix)
                  composer.current?.focus()
                }
              }}>
              <Icon size={16} aria-hidden />{label}
            </button>)}</div>}
          <button className="primary glass-send-button" type="submit" aria-label="Send message" disabled={busy || !input.trim()}>
            {busy ? <LoaderCircle className="send-spinner" size={19} aria-hidden /> : <ArrowUp size={20} aria-hidden />}
          </button>
        </div>
      </div>
      <div className="composer-options">
        <label className="online-ai-toggle">
          <input type="checkbox" checked={online} disabled={busy}
            aria-describedby="composer-privacy" onChange={(event) => setOnline(event.target.checked)} />
          Use online AI
        </label>
        <small id="composer-privacy" aria-live="polite" className="composer-privacy" data-online={online}>
          {online ? 'Sent to the configured AI provider. Do not include private details.' : 'Local only. No messages sent.'}
        </small>
        <button type="button" className="manual-link" onClick={() => onOpenRecords()}>
          <PencilLine size={14} aria-hidden /> Manual entry
        </button>
      </div>
      {busy && <p role="status"><span className="processing-dots" aria-hidden>...</span> Processing message…</p>}
      {error && <p role="alert">{error}</p>}
    </motion.form>
  </section>
}
