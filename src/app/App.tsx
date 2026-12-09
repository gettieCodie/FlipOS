import { AskingPrice } from '../features/inventory/AskingPrice'
import { Customers } from '../features/customers/Customers'
import { Reminders } from '../features/reminders/Reminders'
import { customerWorkspace } from '../database/customer-workspace'
import { AnimatePresence, motion, useAnimate, useIsPresent, useReducedMotion } from 'motion/react'
import { buttonPress, fadeIn, pageTransition, sharedLayout, spring } from '../lib/motion'
import { useEffect, useLayoutEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Bell, Boxes, ChartNoAxesCombined, ChevronRight, ClipboardCheck, Ellipsis, LayoutDashboard,
  MessageCircle, PanelLeft, Plus, ReceiptText, Search, Settings, Sparkles, Users,
} from 'lucide-react'
import { ledger } from '../database/ledger'
import { acquisitionCost, manilaDate, php } from '../domain/records'
import { Assistant, ConversationHistory } from '../features/assistant/Assistant'
import { Overview } from '../features/dashboard/Overview'
import type { EntryKind } from '../features/records/EntryForm'
import { RecordsPage } from '../features/records/RecordsPage'
import HistoricalImport from '../services/import-export/HistoricalImport'
import { Backup } from '../features/settings/Backup'
import { summarize } from '../services/analytics/summary'
import './workspace-tools.css'

const pages = [
  { route: 'assistant', label: 'AI Assistant', mobile: 'Chat', icon: MessageCircle },
  { route: 'overview', label: 'Overview', mobile: 'Overview', icon: LayoutDashboard },
  { route: 'records', label: 'Business Records', mobile: 'Records', icon: ReceiptText },
  { route: 'inventory', label: 'Inventory', mobile: 'Inventory', icon: Boxes },
  { route: 'analytics', label: 'Analytics', icon: ChartNoAxesCombined },
  { route: 'review', label: 'Review Center', icon: ClipboardCheck },
  { route: 'settings', label: 'Settings', icon: Settings },
  { route: 'customers', label: 'Customers', icon: Users },
  { route: 'reminders', label: 'Reminders', icon: Bell },
] as const
type Page = (typeof pages)[number]['route']

function readPage(): Page {
  const hash = window.location.hash.slice(1).split('/')[0]
  return pages.find((page) => page.route === hash)?.route ?? 'assistant'
}

function linkedId(route: Page) {
  const [page, id] = window.location.hash.slice(1).split('/')
  return page === route && /^[a-f0-9-]{36}$/i.test(id ?? '') ? id : null
}

function Availability({ online }: { online: boolean }) {
  return <span className="connection"><span data-online={online} />{online ? 'Online' : 'Offline'}</span>
}

function MobileMore({ children }: { children: React.ReactNode }) {
  const present = useIsPresent()
  const reduced = useReducedMotion()
  return <motion.section id="mobile-more" className="mobile-more-panel panel glass-panel"
    aria-label="More workspace options" inert={!present} variants={fadeIn}
    initial={reduced ? false : 'hidden'} animate="shown" exit={reduced ? undefined : 'away'}>
    {children}
  </motion.section>
}

function Selection({ id }: { id: string }) {
  const reduced = useReducedMotion()
  return <motion.span aria-hidden className="nav-selection" layoutId={reduced ? undefined : id}
    initial={false} transition={sharedLayout} />
}

export function App() {
  const reduced = useReducedMotion()
  const [section, setSection] = useState(readPage)
  const [pageScope, animatePage] = useAnimate<HTMLElement>()
  useLayoutEffect(() => {
    const content = pageScope.current
    if (!content || reduced) return
    const animation = animatePage(content, pageTransition.keyframes, pageTransition.transition)
    return () => { animation.stop(); content.style.removeProperty('opacity'); content.style.removeProperty('transform') }
  }, [animatePage, pageScope, reduced, section])
  const [online, setOnline] = useState(() => navigator.onLine)
  const [kind, setKind] = useState<EntryKind | null>(null)
  const [conversationId, setConversationId] = useState<string | null>(() => linkedId('assistant'))
  const [customerId, setCustomerId] = useState(() => linkedId('customers'))
  const [recordId, setRecordId] = useState(() => linkedId('records'))
  const [conversationKey, setConversationKey] = useState(0)
  const [search, setSearch] = useState('')
  const searchTerm = search.trim().toLowerCase()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [more, setMore] = useState(false)
  const today = manilaDate()
  const page = pages.find((page) => page.route === section) ?? pages[0]
  const snapshot = useLiveQuery(async () => {
    try {
      return { records: await ledger.read() }
    } catch {
      return { error: 'Local storage could not be opened. Check browser storage settings and reload.' }
    }
  }, [])
  const customerData = useLiveQuery(async () => {
    if (section !== 'customers' && section !== 'reminders') return null
    try { return { data: await customerWorkspace.read() } }
    catch { return { error: true } }
  }, [section])
  const records = snapshot?.records
  const totals = records && summarize(records)

  useEffect(() => {
    function updateLocation() {
      const route = readPage()
      setSection(route)
      if (route !== 'records' || linkedId('records')) setKind(null)
      if (route === 'assistant') setConversationId(linkedId('assistant'))
      setRecordId(linkedId('records'))
      setCustomerId(linkedId('customers'))
      setMore(false)
    }
    function updateConnection() { setOnline(navigator.onLine) }
    window.addEventListener('hashchange', updateLocation)
    window.addEventListener('online', updateConnection)
    window.addEventListener('offline', updateConnection)
    return () => {
      window.removeEventListener('hashchange', updateLocation)
      window.removeEventListener('online', updateConnection)
      window.removeEventListener('offline', updateConnection)
    }
  }, [])

  useEffect(() => {
    const viewport = window.visualViewport
    if (section !== 'assistant' || !viewport) return
    const shell = document.querySelector<HTMLElement>('.shell')
    function updateViewport() {
      if (!shell || !viewport) return
      const keyboard = viewport.scale === 1 && window.innerHeight - viewport.height > 120 &&
        document.activeElement?.id === 'chat-message'
      shell.dataset.keyboard = String(keyboard)
      shell.style.setProperty('--visible-height', keyboard ? viewport.height + 'px' : '100dvh')
    }
    viewport.addEventListener('resize', updateViewport)
    document.addEventListener('focusin', updateViewport)
    document.addEventListener('focusout', updateViewport)
    return () => {
      viewport.removeEventListener('resize', updateViewport)
      document.removeEventListener('focusin', updateViewport)
      document.removeEventListener('focusout', updateViewport)
      shell?.removeAttribute('data-keyboard')
      shell?.style.removeProperty('--visible-height')
    }
  }, [section])

  useEffect(() => {
    if (!more) return
    const toggle = document.getElementById('mobile-more-toggle')
    document.querySelector<HTMLButtonElement>('#mobile-more button')?.focus()
    function closeMore(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMore(false)
        toggle?.focus()
      }
    }
    window.addEventListener('keydown', closeMore)
    return () => window.removeEventListener('keydown', closeMore)
  }, [more])

  function navigate(route: Page, id?: string) {
    setMore(false)
    setKind(null)
    setSection(route)
    setRecordId(route === 'records' ? id ?? null : null)
    setCustomerId(route === 'customers' ? id ?? null : null)
    const target = id ? route + '/' + id : route
    if (window.location.hash !== '#' + target) window.location.hash = target
    window.scrollTo(0, 0)
  }

  function openEntry(entry: EntryKind) {
    navigate('records')
    setKind(entry)
  }

  function openConversation(id: string | null) {
    setConversationId(id)
    if (id === null) setConversationKey((key) => key + 1)
    navigate('assistant', id ?? undefined)
  }

  function navButton({ route, label, icon: Icon }: (typeof pages)[number], scope: string) {
    return (
      <button key={route} type="button" aria-current={section === route ? 'page' : undefined}
        onClick={() => navigate(route, route === 'assistant' ? conversationId ?? undefined : undefined)}>{section === route && <Selection id={scope} />}<Icon size={18} aria-hidden />{label}</button>
    )
  }

  return (
    <div className="shell" data-sidebar-open={sidebarOpen} data-view={section}>
      <aside className="sidebar" id="workspace-sidebar" inert={!sidebarOpen}>
        <div className="sidebar-card">
          <div className="wordmark">
            <span className="brand-icon"><Sparkles size={20} aria-hidden /></span>
            <div><strong>FlipOS</strong><small>Galleria Kamera</small></div>
            {section === 'overview' && <button type="button" className="sidebar-toggle overview-sidebar-toggle"
              aria-label="Workspace sidebar" aria-controls="workspace-sidebar" aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(false)}><PanelLeft size={16} aria-hidden /></button>}
          </div>
          {section === 'assistant' && <label className="workspace-search">
            <Search size={16} aria-hidden />
            <input type="search" aria-label="Search pages and conversations" placeholder="Search workspace"
              value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>}
          <nav className="sidebar-nav" aria-label="Workspace">
            {pages.filter(({ label }) => section !== 'assistant' || label.toLowerCase().includes(searchTerm)).map((item) => navButton(item, 'sidebar-selection'))}

          </nav>
          <section className="sidebar-history" aria-label="Recent conversations">
            <ConversationHistory conversationId={conversationId} onSelect={openConversation} query={section === 'assistant' ? searchTerm : ''} />
          </section>
        </div>
        <footer className="sidebar-footer">
          <span className="workspace-avatar" aria-hidden>GK</span>
          <div><strong>Galleria Kamera</strong><small>Local workspace</small></div>
          <Availability online={online} />
        </footer>
      </aside>

      <div className="workspace" data-page={section}>
        <header className="topbar">
          <div className="breadcrumb">
            <button type="button" className="sidebar-toggle" aria-label="Workspace sidebar"
              aria-controls="workspace-sidebar" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}>
              <PanelLeft size={19} aria-hidden />
            </button>
            <span className="mobile-brand"><Sparkles size={21} aria-hidden /> FlipOS</span>
            <span className="assistant-badge"><Sparkles size={14} aria-hidden /> FlipOS Assistant</span>
            <span className="breadcrumb-workspace">Galleria Kamera</span>
            <ChevronRight size={14} aria-hidden />
            <strong>{page.label}</strong>
          </div>
          <div className="topbar-actions">
            <Availability online={online} />
            {section === 'assistant' && <button type="button" className="primary new-chat" aria-label="New Conversation"
              onClick={() => openConversation(null)}><Plus size={16} aria-hidden /><span>New conversation</span></button>}
          </div>
        </header>

        <main ref={pageScope} className={section === 'assistant' ? 'assistant-main' : 'page-main'}>
          {!snapshot && section !== 'assistant' && section !== 'settings' && <div className="route-skeleton" role="status">
            <span aria-hidden /><span aria-hidden /><p className="sr-only">Opening local records...</p>
          </div>}
          {snapshot?.error && <p role="alert">{snapshot.error}</p>}
          {section === 'assistant' && <Assistant key={conversationKey} conversationId={conversationId}
            onSelect={openConversation} onOpenRecords={(id) => navigate('records', id)} records={records} />}

          {(section === 'overview' || section === 'analytics') && records && <Overview records={records} today={today}
            analytics={section === 'analytics'}
            onOpenAssistant={() => navigate('assistant', conversationId ?? undefined)} onNewPurchase={() => openEntry('purchase')}
            onImport={() => navigate('review')} onReview={() => navigate('review')} />}

          {section === 'inventory' && records && totals && (
            <>
              <header className="page-header">
                <div><h1>Inventory</h1><p>Track each physical item from purchase to sale.</p></div>
                <button type="button" className="primary" onClick={() => openEntry('purchase')}><Plus size={16} aria-hidden /> Log purchase</button>
              </header>
              <dl className="inventory-bento">
                <div className="metric"><dt>Available units</dt><dd>{totals.available.length}</dd></div>
                <div className="metric"><dt>Sold units</dt><dd>{totals.saleByUnit.size}</dd></div>
                <div className="metric"><dt>Known inventory value</dt><dd>{php(totals.inventoryValue)}</dd></div>
              </dl>
              <section className="panel">
                <div className="panel-heading"><h2>Inventory units</h2>
                  <button type="button" className="secondary" disabled={!totals.available.length} onClick={() => openEntry('sale')}>Log sale</button></div>
                {!records.purchases.length ? <p className="muted">Log a purchase to add your first inventory unit.</p> :
                  <ul className="record-list">{records.purchases.map((unit) => {
                    const sale = totals.saleByUnit.get(unit.id)
                    return <li key={unit.id}>
                      <div><strong>{unit.name}</strong><small title={unit.id}>{unit.id.slice(0, 8)} · Acquired {unit.date}</small></div>
                      <div><strong>{php(acquisitionCost(unit))}</strong>
                        {unit.acquisitionCosts === null && <small>Known acquisition cost</small>}
                        <small className="inventory-status" data-available={!unit.voided && !sale && !unit.unverified}>{unit.voided ? 'Voided' : sale ? `Sold · ${php(sale.price)}` : unit.unverified ? 'Unverified historical stock' : 'Available'}</small>
                        {!unit.voided && !sale && !unit.unverified && <AskingPrice unit={unit} />}</div>
                    </li>
                  })}</ul>}
              </section>
            </>
          )}

          {section === 'records' && records && totals && <RecordsPage
            records={records} available={totals.available} revenue={totals.revenue} purchaseSpending={totals.purchaseSpending}
            today={today} entryKind={kind} recordId={recordId} onEntry={setKind}
            onDetail={(id) => {
              setRecordId(id)
              if (id) window.location.hash = 'records/' + id
              else window.history.replaceState(null, '', '#records')
            }}
            onOpenAssistant={() => navigate('assistant', conversationId ?? undefined)}
            onOpenConversation={openConversation}
          />}

          {section === 'review' && <>
            <header className="page-header"><div><h1>Review Center</h1><p>Inspect records staged from imported workbooks.</p></div></header>
            <HistoricalImport records={records} onOpenRecord={(id) => navigate('records', id)} />
          </>}

          {(section === 'customers' || section === 'reminders') && !customerData &&
            <p role="status">Opening local customer workspace...</p>}
          {(section === 'customers' || section === 'reminders') && customerData?.error &&
            <p role="alert">Could not open the local customer workspace.</p>}
          {section === 'customers' && customerData?.data && <Customers workspace={customerData.data}
            available={totals?.available ?? []} units={records?.purchases ?? []} sales={records?.sales ?? []} customerId={customerId} onOpenSale={(id) => navigate('records', id)} />}
          {section === 'reminders' && customerData?.data && <Reminders onRecord={(id) => navigate('records', id)} onBackup={() => navigate('settings')} onReview={() => navigate('review')} workspace={customerData.data} records={records} onAssistant={() => navigate('assistant', conversationId ?? undefined)} available={totals?.available} onInventory={() => navigate('inventory')}
            onCustomer={(id) => navigate('customers', id)} />}
          {section === 'settings' && (
            <>
              <header className="page-header"><div><h1>Settings</h1><p>Manage local workspace data.</p></div></header>
              <Backup />
              <section className="panel workspace-tool workspace-shortcut">
                <header className="workspace-tool-heading">
                  <span className="workspace-tool-icon"><ClipboardCheck size={19} aria-hidden /></span>
                  <div><h2>Historical workbooks</h2><p>Import and review Excel rows separately from your live ledger.</p></div>
                </header>
                <button className="secondary" type="button" onClick={() => navigate('review')}>Open Review Center <ChevronRight size={16} aria-hidden /></button>
              </section>
            </>
          )}

        </main>
        <AnimatePresence>
          {more && <MobileMore key="mobile-more">
            <h2>More</h2>
            <nav className="sidebar-nav" aria-label="Other pages">
              {pages.filter((item) => !('mobile' in item)).map((item) => navButton(item, 'more-selection'))}

            </nav>
            <section className="sidebar-history" aria-label="Recent conversations">
              <ConversationHistory conversationId={conversationId} onSelect={openConversation} />
            </section>
          </MobileMore>}
        </AnimatePresence>
      </div>

      <nav className="mobile-nav" aria-label="Workspace">
        {pages.map((item) => 'mobile' in item && (
          <motion.button className="motion-tab" key={item.route} type="button" whileTap={reduced ? undefined : buttonPress} transition={sharedLayout} aria-current={!more && section === item.route ? 'page' : undefined}
            onClick={() => navigate(item.route, item.route === 'assistant' ? conversationId ?? undefined : undefined)}>
            {!more && section === item.route && <Selection id="dock-selection" />}
            <motion.span aria-hidden animate={{ scale: !reduced && !more && section === item.route ? 1.07 : 1 }} transition={spring}>
              <item.icon size={19} />
            </motion.span>{item.mobile}
          </motion.button>
        ))}
        <button id="mobile-more-toggle" type="button" aria-expanded={more} aria-controls={more ? 'mobile-more' : undefined}
          onClick={() => setMore((open) => !open)}>{more && <Selection id="dock-selection" />}<Ellipsis size={19} aria-hidden /> More</button>
      </nav>
    </div>
  )
}
