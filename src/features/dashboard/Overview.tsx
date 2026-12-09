import { motion, useReducedMotion } from 'motion/react'
import { duration, enterEase, fadeIn, staggerContainer, staggerItem } from '../../lib/motion'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDownToLine, ArrowUpRight, BadgeDollarSign, CircleDollarSign, PackageCheck, ShoppingBag, Sparkles } from 'lucide-react'
import type { Snapshot } from '../../database/ledger'
import { php } from '../../domain/records'
import { summarize } from '../../services/analytics/summary'
import { buildDashboard } from '../../services/analytics/dashboard'
import { readHistoricalRows } from '../../services/import-export/history'

type Props = {
  records: Snapshot
  today: string
  onOpenAssistant: () => void
  onNewPurchase: () => void
  analytics?: boolean
  onReview: () => void
  onImport: () => void
}

type Bar = { label: string; value: bigint | number }
function profitTone(value: bigint) {
  return value < 0n ? 'loss' : value > 0n ? 'gain' : undefined
}

type Period = 'all' | 'today' | 'week' | 'month' | 'year' | 'custom'

function mondayOf(date: string) {
  const day = new Date(date)
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7))
  return day.toISOString().slice(0, 10)
}

function BreakdownChart({ title, entries, currency = false, columns = false, ranked = false, empty }: {
  title: string
  entries: Bar[]
  columns?: boolean
  ranked?: boolean
  currency?: boolean
  empty: string
}) {
  const reduced = useReducedMotion()
  const maximum = entries.reduce((current, entry) => {
    const value = BigInt(entry.value)
    return value > current ? value : current
  }, 0n)

  return (
    <section className={columns ? "panel chart-panel revenue-tile" : ranked ? "panel chart-panel models-tile" : "panel chart-panel"}>
      <h2>{title}</h2>
      {entries.length === 0 ? <p className="chart-empty">{empty}</p> :
        <ul className={columns ? "bar-list bar-columns" : "bar-list"}>
          {entries.map(({ label, value }, index) => (
            <li key={label}>
              <span title={label}>{label}</span>
              <span className="bar-track" aria-hidden>
                <motion.span className="bar-fill" style={columns ? { height: '100%' } : { width: '100%' }}
                  initial={reduced || index >= 12 ? false : { [columns ? 'scaleY' : 'scaleX']: 0 }}
                  animate={{ [columns ? 'scaleY' : 'scaleX']: maximum > 0n ? Number(BigInt(value) * 1000n / maximum) / 1000 : 0 }}
                  transition={{ duration: reduced || index >= 12 ? 0 : duration.chart, ease: enterEase }} />
              </span>
              <strong>{currency ? php(value) : String(value)}</strong>
            </li>
          ))}
        </ul>}
    </section>
  )
}

export function Overview({ records, today, onOpenAssistant, onNewPurchase, onImport, onReview, analytics = false }: Props) {
  const reduced = useReducedMotion()
  const [period, setPeriod] = useState<Period>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const historicalCount = useLiveQuery(async () => {
    try { return (await readHistoricalRows()).length }
    catch { return null }
  })
  const dates: Record<Period, [string, string]> = {
    all: ['', ''],
    today: [today, today],
    week: [mondayOf(today), today],
    month: [`${today.slice(0, 7)}-01`, today],
    year: [`${today.slice(0, 4)}-01-01`, today],
    custom: [from, to],
  }
  const [start, end] = dates[period]
  const invalidRange = Boolean(start && end && start > end)
  const totals = summarize(records, start, end)
  const dashboard = buildDashboard(records, today, start, end)
  const knownSellingCosts = totals.gross - totals.contribution
  const metrics = [
    { label: 'Recorded revenue', value: php(totals.revenue), detail: 'Completed sales', icon: CircleDollarSign },
    { label: 'Profit after known costs', value: php(totals.afterKnownCosts), detail: 'Not net profit', icon: BadgeDollarSign, primary: true, tone: profitTone(totals.afterKnownCosts) },
    { label: 'Successful sales', value: String(totals.soldCount), detail: 'Completed transactions', icon: PackageCheck },
    { label: 'Purchases', value: String(totals.purchaseCount), detail: `${php(totals.purchaseSpending)} known costs`, icon: ShoppingBag },
  ]
  const coveragePercent = totals.soldCount ? Math.round(totals.completeDirectCosts * 1000 / totals.soldCount) / 10 : 0
  const coverage = totals.soldCount ? `${totals.completeDirectCosts} / ${totals.soldCount}` : '—'

  return (
    <div className="overview" data-analytics={analytics}>
      <header className="page-header">
        <div className="report-title"><h1>{analytics ? 'Analytics' : 'Business overview'}</h1><p>See how Galleria Kamera is performing, from stock to sales.</p></div>
        <div className="report-controls">
            <label>Reporting period<select value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
              <option value="all">All time</option><option value="today">Today</option>
              <option value="week">This week</option><option value="month">This month</option>
              <option value="year">This year</option><option value="custom">Custom dates</option>
            </select></label>
          <div className="page-actions report-actions">
            <button type="button" className="secondary" onClick={onImport}><ArrowDownToLine size={16} aria-hidden /> Import records</button>
            <button type="button" className="primary" onClick={onNewPurchase}>+ Log purchase</button>
          </div>
        </div>
          {period === 'custom' && <div className="report-dates form-row">
            <label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
            <label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
          </div>}
      </header>
      {invalidRange ? <p role="alert">The end date must be on or after the start date.</p> : <>
        <motion.dl className="metrics" aria-label="Key financial metrics" variants={staggerContainer} initial={reduced ? false : 'hidden'} animate="shown">{metrics.map(({ label, value, detail, icon: Icon, primary, tone }) => (
          <motion.div key={label} variants={staggerItem} className={primary ? 'metric featured' : 'metric'}>
            <dt>{label}<span className="metric-icon"><Icon size={17} aria-hidden /></span></dt>
            <motion.dd key={value} variants={fadeIn} initial={reduced ? false : 'hidden'} animate="shown" className={tone}>{value}</motion.dd><dd className="metric-detail">{detail}</dd>
          </motion.div>
        ))}</motion.dl>
        <div className="dashboard-grid">
          <BreakdownChart title="Monthly recorded revenue" currency columns empty="Record a completed sale to see revenue here."
            entries={dashboard.monthlyRevenue.map((point) => ({ label: point.label, value: point.amount }))} />
          <section className="panel assistant-insights assistant-tile">
            <span className="feature-label"><Sparkles size={13} aria-hidden /> AI Assistant</span>
            <h2>Let's talk<br />business.</h2>
            {dashboard.insights.length === 0 ? <p className="chart-empty">Record a purchase, sale, or expense with FlipOS.</p> :
              <ul>{dashboard.insights.map((insight) => <li key={insight}>{insight}</li>)}</ul>}
            <button type="button" className="text-action" onClick={onOpenAssistant}>Open AI Assistant <ArrowUpRight size={16} aria-hidden /></button>
          </section>
          <BreakdownChart title="Top-selling camera models" ranked empty="No completed sales in this period."
            entries={dashboard.topModels.map((point) => ({ label: point.label, value: point.count }))} />
          <section className="panel quality-tile">
            <h2>Record quality</h2>
            <div className="coverage-tile">
              <span className="coverage-ring" style={{
                background: `conic-gradient(var(--color-primary) ${coveragePercent}%, var(--color-secondary-surface) 0)`,
              }}><strong>{totals.soldCount ? `${coveragePercent}%` : '—'}</strong></span>
              <small>Profit coverage</small>
            </div>
            {analytics && (totals.soldCount === 0 ? <p className="chart-empty">Sale-to-purchase matching and cost coverage will appear here.</p> :
              <dl className="breakdown">
                <div><dt>Sales linked to a purchase</dt><dd>{dashboard.completeness.matchedSales} / {dashboard.completeness.totalSales}</dd></div>
                <div><dt>All direct costs recorded</dt><dd>{dashboard.completeness.completeDirectCosts} / {dashboard.completeness.totalSales}</dd></div>
              </dl>)}
            {!!historicalCount && <button type="button" className="text-action" onClick={onReview}>
              Review {historicalCount} staged historical {historicalCount === 1 ? 'row' : 'rows'} <ArrowUpRight size={16} aria-hidden />
            </button>}
          </section>
          <section className="panel attention-tile">
            <h2>Needs attention</h2>
            <dl className="attention-list">
              {[
                ['Unlinked sales', totals.soldCount - totals.matchedSales],
                ['Missing sales channels', dashboard.salesByPlatform.find((entry) => entry.label === 'Not recorded')?.count ?? 0],
                ['Staged historical rows', historicalCount],
              ].map(([label, value]) => <div key={label}>
                <dt><span aria-hidden>!</span>{label}</dt><dd>{value ?? 'Not available'}</dd>
              </div>)}
            </dl>
          </section>
          <section className="panel profit-tile">
            <h2>Profit breakdown</h2>
            <dl className="breakdown">
              <div><dt>Known cost of goods sold</dt><dd>{php(totals.cogs)}</dd></div>
              <div><dt>Gross profit on matched sales</dt><dd className={profitTone(totals.gross)}>{php(totals.gross)}</dd></div>
              <div><dt>Known direct selling costs</dt><dd>{php(knownSellingCosts)}</dd></div>
              <div><dt>Contribution after known selling costs</dt><dd className={profitTone(totals.contribution)}>{php(totals.contribution)}</dd></div>
              <div><dt>Recorded operating expenses</dt><dd>{php(totals.operating)}</dd></div>
            </dl>
            <p className="muted">Unknown costs are not treated as confirmed zero costs.</p>
          </section>
          <BreakdownChart title="Sales by brand" empty="No completed sales in this period."
            entries={dashboard.salesByBrand.map((point) => ({ label: point.label, value: point.count }))} />
          <BreakdownChart title="Sales by platform" empty="No completed sales in this period."
            entries={dashboard.salesByPlatform.map((point) => ({ label: point.label, value: point.count }))} />
          <BreakdownChart title="Inventory aging" empty="No units are currently in stock."
            entries={dashboard.inventoryAging.filter((point) => point.count > 0).map((point) => ({ label: point.label, value: point.count }))} />
        <dl className="overview-secondary panel">
          <div><dt>Available inventory</dt><dd>{totals.available.length}</dd><dd className="metric-detail">As of {today}</dd></div>
          <div><dt>Inventory acquisition value</dt><dd>{php(totals.inventoryValue)}</dd><dd className="metric-detail">Known costs · as of {today}</dd></div>
          <div><dt>Recorded expenses</dt><dd>{php(totals.operating + knownSellingCosts)}</dd><dd className="metric-detail">Known selling + operating costs</dd></div>
          <div><dt>Average selling price</dt><dd>{dashboard.averageSellingPrice === null ? '—' : php(dashboard.averageSellingPrice)}</dd><dd className="metric-detail">Completed sales</dd></div>
          <div><dt>Profit calculation coverage</dt><dd>{coverage}</dd><dd className="metric-detail">Sales with all direct costs</dd></div>
        </dl>
          <section className="panel recent-activity">
            <h2>Recent business activity</h2>
            {dashboard.recentActivities.length === 0 ? <p className="chart-empty">No activity in this period.</p> :
              <ul className="record-list">{dashboard.recentActivities.map((activity) => (
                <li key={`${activity.type}-${activity.id}`}>
                  <div><strong>{activity.label}</strong><small>{activity.type} · {activity.date}</small></div>
                  <strong>{php(activity.amount)}</strong>
                </li>
              ))}</ul>}
          </section>
        </div>
      </>}
    </div>
  )
}
