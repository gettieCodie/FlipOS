import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { fadeIn, sharedLayout, toastTransition } from '../../lib/motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Download, Info, Plus, ReceiptText, Search, ShoppingBag, Sparkles, X } from 'lucide-react'
import { ledger, type Snapshot } from '../../database/ledger'
import { customerWorkspace } from '../../database/customer-workspace'
import { completedSale, php, type Expense, type Purchase, type Sale } from '../../domain/records'
import { EntryForm, type EntryKind } from './EntryForm'
import { VoidRecord } from './VoidRecord'
import { RecordCorrections } from './RecordCorrections'
import { RecordDrawer } from './RecordDrawer'
import './records.css'

const types = {
  purchase: { label: 'Purchase', plural: 'Purchases', icon: ShoppingBag },
  sale: { label: 'Sale', plural: 'Sales', icon: ArrowDownLeft },
  expense: { label: 'Expense', plural: 'Expenses', icon: ReceiptText },
} as const
const kinds = ['purchase', 'sale', 'expense'] as const
const dateLabel = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'UTC' })

function formatDate(date: string) { return dateLabel.format(new Date(date)) }

function ledgerRows({ purchases, sales, expenses }: Snapshot) {
  const units = new Map(purchases.map((unit) => [unit.id, unit]))
  const saleById = new Map(sales.map((sale) => [sale.id, sale]))
  const directExpenses = new Map<string, Expense[]>()
  for (const expense of expenses) {
    if (!expense.directSaleId) continue
    const group = directExpenses.get(expense.directSaleId)
    if (group) group.push(expense)
    else directExpenses.set(expense.directSaleId, [expense])
  }
  return [
    ...purchases.map((record) => ({ kind: 'purchase' as const, record, name: record.name, amount: record.price, unit: record })),
    ...sales.map((record) => {
      const unit = units.get(record.unitId ?? "")
      return { kind: 'sale' as const, record, name: unit?.name ?? record.name ?? 'Unmatched unit', amount: record.price, unit, directExpenses: directExpenses.get(record.id) ?? [] }
    }),
    ...expenses.map((record) => {
      const sale = record.directSaleId ? saleById.get(record.directSaleId) : undefined
      return { kind: 'expense' as const, record, name: record.name, amount: record.amount, unit: sale && units.get(sale.unitId ?? "") }
    }),
  ].sort((a, b) => b.record.date.localeCompare(a.record.date) || b.record.createdAt.localeCompare(a.record.createdAt))
}

type LedgerRow = ReturnType<typeof ledgerRows>[number]
function sourceLabel(row: LedgerRow) {
  if (row.record.historical) return 'Historical import'
  return row.record.source === 'conversation' ? 'Conversation-linked' : 'Manual entry'
}

function exportRows(rows: LedgerRow[]) {
  const cells = [
    ['Transaction', 'Type', 'Date', 'Amount (PHP)', 'Source', 'Record ID', 'Sale outcome', 'Record status'],
    ...rows.map((row) => [
      row.name, types[row.kind].label, row.record.date,
      row.amount === null ? '' : (BigInt(row.amount) / 100n).toString() + '.' + String(row.amount % 100).padStart(2, '0'),
      sourceLabel(row), row.record.id, row.kind === 'sale' ? row.record.outcome ?? 'completed' : '', row.record.voided ? 'Voided' : 'Posted',
    ]),
  ]
  const csv = cells.map((line) => line.map((value) => {
    const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value
    return '"' + safe.replaceAll('"', '""') + '"'
  }).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'flipos-records.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function SaleCustomer({ sale }: { sale: Sale }) {
  const customers = useLiveQuery(async () => {
    try { return { rows: await ledger.db.customers.orderBy('name').toArray() } }
    catch { return { error: true } }
  }, [])
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>()
  if (!customers) return <p role="status">Loading customer links...</p>
  if (customers.error) return <p role="alert">Could not load local customers.</p>
  if (!customers.rows?.length) return <p>Add a customer in Customers before linking this sale.</p>
  return <section className="record-audit">
    <h3>Customer</h3>
    <form key={sale.customerId ?? ''} onSubmit={async (event) => {
      event.preventDefault()
      if (busy) return
      const value = new FormData(event.currentTarget).get('customer')
      setBusy(true)
      setFeedback(undefined)
      try {
        await customerWorkspace.assignSale(sale.id, typeof value === 'string' && value ? value : undefined, sale.customerId)
        setFeedback({ message: value ? 'Customer link saved.' : 'Customer link removed.' })
      } catch (cause) {
        setFeedback({ message: cause instanceof Error ? cause.message : 'Could not save the customer link.', error: true })
      } finally { setBusy(false) }
    }}>
      <fieldset disabled={busy}>
        <label>Sale customer<select name="customer" defaultValue={sale.customerId ?? ''}>
          <option value="">No customer linked</option>
          {customers.rows.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}{customer.platform ? ' / ' + customer.platform : ''}</option>)}
        </select></label>
        <button className="secondary" type="submit">Save customer link</button>
      </fieldset>
    </form>
    {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
  </section>
}

function RecordDetails({ row, onClose, onOpenConversation }: {
  row: LedgerRow; onClose: () => void; onOpenConversation: (id: string) => void
}) {
  const { record, name, unit } = row
  const { conversationId } = record
  const draft = useLiveQuery(() => conversationId ? ledger.db.drafts.get(record.id) : undefined, [conversationId, record.id])
  const optionalCost = (cost: number | null) => cost === null ? 'Unknown' : php(cost)
  return <RecordDrawer title={name} description="Transaction details" onClose={onClose}>
    <dl className="record-facts">
      <div><dt>Type</dt><dd>{types[row.kind].label}</dd></div>
      <div><dt>Date</dt><dd>{formatDate(record.date)}</dd></div>
      <div><dt>Amount</dt><dd>{row.amount === null ? 'Amount unknown' : php(row.amount)}</dd></div>
      <div><dt>Linked inventory unit</dt><dd>{unit ? <>{unit.name}<small>{unit.id}</small></> : row.kind === 'expense' && !row.record.directSaleId ? 'Not applicable' : 'Not available'}</dd></div>
      {row.kind === 'purchase' && <div><dt>Additional acquisition costs</dt><dd>{optionalCost(row.record.acquisitionCosts)}</dd></div>}
      {row.kind === 'sale' && <>
        <div><dt>Outcome</dt><dd>{row.record.outcome ?? "completed"}</dd></div>
        <div><dt>Payment status</dt><dd>{row.record.payment === 'paid' ? 'Fully paid' : 'Unknown'}</dd></div>
        <div><dt>Sales platform</dt><dd>{row.record.platform || 'Not recorded'}</dd></div>
        <div><dt>Direct selling costs</dt><dd>{optionalCost(row.record.sellingCosts)}</dd></div>
        {row.directExpenses.length > 0 && <div><dt>Linked selling expenses</dt><dd>{row.directExpenses.map((expense) =>
          <small key={expense.id}>{expense.name}: {php(expense.amount)}</small>)}</dd></div>}
      </>}
      {row.kind === 'expense' && <div><dt>Expense classification</dt><dd>{row.record.directSaleId ? 'Direct selling expense' : 'Operating expense'}</dd></div>}
      <div><dt>Source</dt><dd>{sourceLabel(row)}</dd></div>
      {row.record.historical && <div><dt>Workbook reference</dt><dd>
        {row.record.historical.file} / {row.record.historical.sheet} / Row {row.record.historical.row}
      </dd></div>}
      <div><dt>Recorded</dt><dd><time dateTime={record.createdAt}>{new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' }).format(new Date(record.createdAt))}</time></dd></div>
    </dl>
    {row.kind === 'sale' && completedSale(row.record) && <SaleCustomer sale={row.record} />}
    {row.kind === 'purchase' && !row.record.voided && <RecordCorrections kind="purchase" record={row.record} />}
    {row.kind === 'sale' && completedSale(row.record) && <RecordCorrections kind="sale" record={row.record} />}
    <VoidRecord kind={row.kind} record={record} />
    {draft?.state === 'confirmed' && <section className="record-audit">
      <h3>Audit history</h3><p>Conversation draft confirmed and posted.</p>
    </section>}
    {conversationId && <button type="button" className="secondary" onClick={() => onOpenConversation(conversationId)}>
      Open source conversation <ArrowUpRight size={15} aria-hidden />
    </button>}
  </RecordDrawer>
}

type Props = {
  records: Snapshot
  available: Purchase[]
  revenue: bigint
  purchaseSpending: bigint
  today: string
  entryKind: EntryKind | null
  recordId: string | null
  onEntry: (kind: EntryKind | null) => void
  onDetail: (id: string | null) => void
  onOpenAssistant: () => void
  onOpenConversation: (id: string) => void
}

function Segment({ active, onClick, children }: {
  active: boolean; onClick: () => void; children: React.ReactNode
}) {
  const reduced = useReducedMotion()
  return <button type="button" aria-pressed={active} onClick={onClick}>
    {active && <motion.span aria-hidden className="nav-selection" layoutId={reduced ? undefined : 'segment'}
      initial={false} transition={sharedLayout} />}
    {children}
  </button>
}

function RecordEntryDrawer({ kind, available, today, onEntry, onSaved }: {
  kind: EntryKind; available: Purchase[]; today: string
  onEntry: (next: EntryKind | null) => void; onSaved: (message: string) => void
}) {
  const [dirty, setDirty] = useState(false)
  const [discard, setDiscard] = useState<{ next: EntryKind | null }>()
  const discardHeading = useRef<HTMLHeadingElement>(null)
  const trigger = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (discard) discardHeading.current?.focus()
    else if (trigger.current) {
      trigger.current.focus()
      trigger.current = null
    }
  }, [discard])

  function request(next: EntryKind | null) {
    if (next === kind) return
    if (discard) {
      setDiscard(undefined)
      return
    }
    if (!dirty) {
      onEntry(next)
      return
    }
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setDiscard({ next })
  }

  return <RecordDrawer title="New record" description="Add a business transaction" onClose={() => request(null)}>
    {discard && <section className="discard-prompt" aria-labelledby="discard-record">
      <h3 id="discard-record" tabIndex={-1} ref={discardHeading}>Discard this entry?</h3>
      <p>Your changes have not been saved.</p>
      <div className="record-confirm-actions">
        <button type="button" className="secondary" onClick={() => setDiscard(undefined)}>Keep editing</button>
        <button type="button" className="primary" onClick={() => {
          setDirty(false)
          setDiscard(undefined)
          trigger.current = null
          onEntry(discard.next)
        }}>Discard changes</button>
      </div>
    </section>}
    <div hidden={Boolean(discard)} onChange={() => setDirty(true)}>
      <LayoutGroup id="entry-kind">
        <div className="record-segments record-entry-segments" role="group" aria-label="Record type">
          {kinds.map((value) => <Segment key={value} active={kind === value} onClick={() => request(value)}>{types[value].label}</Segment>)}
        </div>
      </LayoutGroup>
      <EntryForm key={kind} kind={kind} available={available} today={today} onCancel={() => request(null)} onSaved={onSaved} />
    </div>
  </RecordDrawer>
}

export function RecordsPage({ records, available, revenue, purchaseSpending, today, entryKind, recordId,
  onEntry, onDetail, onOpenAssistant, onOpenConversation }: Props) {
  const reduced = useReducedMotion()
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<EntryKind | 'all'>('all')
  const [period, setPeriod] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [feedback, setFeedback] = useState('')
  const rows = useMemo(() => ledgerRows(records), [records])
  const current = rows.find((row) => row.record.id === recordId)
  const start = period === 'today' ? today : period === 'month' ? today.slice(0, 7) + '-01' : period === 'custom' ? from : ''
  const end = period === 'custom' ? to : period === 'all' ? '' : today
  const invalidRange = Boolean(start && end && start > end)
  const query = search.trim().toLowerCase()
  const visible = invalidRange ? [] : rows.filter((row) => {
    const { date } = row.record
    return (kind === 'all' || kind === row.kind) && (!start || date >= start) && (!end || date <= end)
      && (!query || [row.name, date, formatDate(date), types[row.kind].label, sourceLabel(row)].some((value) => value.toLowerCase().includes(query)))
  })

  return <div className="records-page">
    <header className="page-header">
      <div><h1>Business records</h1><p>Every purchase, sale, and expense in one place.</p></div>
      <div className="page-actions">
        <button type="button" className="secondary" disabled={!visible.length} onClick={() => exportRows(visible)}><Download size={16} aria-hidden /> Export</button>
        <button type="button" className="primary" onClick={() => { setFeedback(''); onEntry('purchase') }}><Plus size={17} aria-hidden /> New record</button>
      </div>
    </header>
    <dl className="records-summary">
      {[
        { label: 'Recorded sales', value: php(revenue), detail: records.sales.length + (records.sales.length === 1 ? ' recorded sale' : ' recorded sales'), Icon: ArrowDownLeft, tone: 'sale' },
        { label: 'Purchase spending', value: php(purchaseSpending), detail: 'Including known acquisition costs', Icon: ArrowUpRight, tone: 'purchase' },
        { label: 'Total records', value: rows.length, detail: rows.filter(({ record }) => record.source === 'conversation').length + ' conversation-linked', Icon: ReceiptText, tone: 'expense' },
      ].map(({ label, value, detail, Icon, tone }) => <div className="panel records-kpi" key={label}>
        <span className="record-icon" data-kind={tone}><Icon size={18} aria-hidden /></span>
        <div><dt>{label}</dt><dd>{value}</dd><dd className="records-note">{detail}</dd></div>
      </div>)}
    </dl>
    <AnimatePresence initial={false}>
      {feedback && <motion.div key="record-posted" className="records-feedback success" variants={toastTransition}
        initial={reduced ? false : 'hidden'} animate="shown" exit={reduced ? undefined : 'away'}>
        <p role="status">{feedback}</p>
        <button type="button" aria-label="Dismiss notification" onClick={() => setFeedback('')}><X size={16} aria-hidden /></button>
      </motion.div>}
    </AnimatePresence>
    <section className="panel records-history" aria-labelledby="records-history">
      <header className="records-toolbar">
        <div><h2 id="records-history">Transaction history</h2><p className="records-note">Browse and review your business activity.</p></div>
        <label><span className="sr-only">Date range</span><select value={period} onChange={(event) => setPeriod(event.target.value)}>
          <option value="all">All time</option><option value="today">Today</option><option value="month">This month</option><option value="custom">Custom range</option>
        </select></label>
      </header>
      {period === 'custom' && <div className="form-row records-dates">
        <label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      </div>}
      <div className="records-toolbar records-filters">
        <LayoutGroup id="transaction-filter">
          <div className="record-segments" role="group" aria-label="Filter transaction types">
            <Segment active={kind === 'all'} onClick={() => setKind('all')}>All records</Segment>
            {kinds.map((value) => <Segment key={value} active={kind === value} onClick={() => setKind(value)}>{types[value].plural}</Segment>)}
          </div>
        </LayoutGroup>
        <label className="records-search"><Search size={16} aria-hidden /><input type="search" aria-label="Search records" placeholder="Search records..." value={search}
          onChange={(event) => setSearch(event.target.value)} /></label>
      </div>
      {invalidRange ? <p role="alert">The end date must be on or after the start date.</p> : !visible.length
        ? <p className="records-empty">{rows.length ? 'No transactions match these filters.' : 'No transactions recorded yet.'}</p>
        : <table className="ledger-table" aria-label="Transactions">
          <thead><tr><th scope="col">Transaction</th><th scope="col">Type</th><th scope="col">Date</th><th scope="col">Amount</th><th scope="col">Details</th></tr></thead>
          <tbody>{visible.map((row, index) => {
            const { record } = row
            const { label, icon: Icon } = types[row.kind]
            const animated = !reduced && index < 8
            const Row = animated ? motion.tr : 'tr'
            return <Row key={record.id} {...(animated ? {
              layout: 'position' as const, layoutDependency: index, transition: sharedLayout,
              variants: fadeIn, initial: 'hidden', animate: 'shown',
            } : {})}>
              <td className="ledger-name"><div><span className="record-icon" data-kind={row.kind}><Icon size={17} aria-hidden /></span>
                <span><strong>{row.name}</strong><small>{sourceLabel(row)}{row.record.voided ? ' / Voided' : ''}{row.kind === 'sale' && row.record.outcome ? ' / ' + row.record.outcome : ''}</small></span></div></td>
              <td className="ledger-type"><span data-kind={row.kind}>{label}</span></td>
              <td className="ledger-date"><time dateTime={record.date}>{formatDate(record.date)}</time></td>
              <td className="ledger-amount">{row.amount === null ? 'Amount unknown' : php(row.amount)}</td>
              <td className="ledger-action"><button type="button" onClick={() => { setFeedback(''); onDetail(record.id) }}
                aria-label={'View ' + label.toLowerCase() + ' details for ' + row.name}><ChevronRight size={17} aria-hidden /></button></td>
            </Row>
          })}</tbody>
        </table>}
      <footer className="records-note records-table-footer"><span>Showing {visible.length} of {rows.length} records</span><span>Amounts in PHP</span></footer>
    </section>
    <div className="records-guidance">
      <section className="panel records-assistant">
        <span className="record-icon" data-kind="expense"><Sparkles size={19} aria-hidden /></span>
        <div><h2>Log it in a conversation</h2><p className="records-note">Tell your assistant what you bought, sold, or spent.</p></div>
        <button type="button" className="secondary" onClick={onOpenAssistant}>Open assistant <ArrowUpRight size={15} aria-hidden /></button>
      </section>
      <section className="panel records-accuracy">
        <span className="record-icon"><Info size={18} aria-hidden /></span>
        <div><h2>Record accuracy</h2><p className="records-note">Verify linked costs before calculating profit.</p></div>
      </section>
    </div>
    <AnimatePresence>
      {entryKind && <RecordEntryDrawer key="entry" kind={entryKind} available={available} today={today}
        onEntry={onEntry} onSaved={(message) => { setFeedback(message); onEntry(null) }} />}
      {!entryKind && current && <RecordDetails key={current.record.id} row={current} onClose={() => onDetail(null)} onOpenConversation={onOpenConversation} />}
      {!entryKind && recordId && !current && <RecordDrawer key="missing" title="Record not found" description="This record is not in the local ledger." onClose={() => onDetail(null)}><p>Check the link or open a transaction from history.</p></RecordDrawer>}
    </AnimatePresence>
  </div>
}
