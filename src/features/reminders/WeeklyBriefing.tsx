import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ledger, type Snapshot } from '../../database/ledger'
import { php } from '../../domain/records'
import { reportingWeek } from '../../services/analytics/reporting-week'
import { summarize } from '../../services/analytics/summary'
import { historyRepository } from '../../services/import-export/history'
import { buildReviewState } from '../../services/import-export/review-state'

export function WeeklyBriefing({ today, records, onReview }: { today: string; records?: Snapshot; onReview: () => void }) {
  const [previous, setPrevious] = useState(false)
  const review = useLiveQuery(async () => {
    try {
      const [rows, decisions] = await Promise.all([historyRepository.read(), ledger.db.historicalReviews.toArray()])
      return { rows, decisions }
    } catch { return { error: true } }
  }, [])
  const { start, end } = reportingWeek(today, previous)
  const totals = records && summarize(records, start, end)
  const reviewState = records && review?.rows && buildReviewState(review.rows, review.decisions, records)
  const outstanding = reviewState ? reviewState.rows.filter(reviewState.needsAttention).length : undefined

  return <section className="panel space-y-3" aria-labelledby="weekly-briefing-title">
    <div className="panel-heading flex-wrap">
      <div><h2 id="weekly-briefing-title">Weekly business briefing</h2><p>{start} through {end} / Manila business dates</p></div>
      <label>Briefing period<select value={previous ? 'previous' : 'current'} onChange={(event) => setPrevious(event.target.value === 'previous')}>
        <option value="current">This week to date</option><option value="previous">Last week</option>
      </select></label>
    </div>
    {totals ? <>
      <dl className="breakdown">
        <div><dt>Weekly recorded revenue</dt><dd>{php(totals.revenue)}</dd></div>
        <div><dt>Completed sales</dt><dd>{totals.soldCount}</dd></div>
        <div><dt>Recorded purchase spending</dt><dd>{php(totals.purchaseSpending)}</dd></div>
        <div><dt>Known cost of goods sold</dt><dd>{php(totals.cogs)}</dd></div>
        <div><dt>Known direct selling costs on matched sales</dt><dd>{php(totals.gross - totals.contribution)}</dd></div>
        <div><dt>Recorded operating expenses</dt><dd>{php(totals.operating)}</dd></div>
        <div><dt>Profit after known costs (not net profit)</dt><dd>{php(totals.afterKnownCosts)}</dd></div>
        <div><dt>Completed sales with full direct costs</dt><dd>{totals.completeDirectCosts} of {totals.soldCount}</dd></div>
      </dl>
      <p>As of {today}: {totals.available.length} verified available units, {php(totals.inventoryValue)} in known acquisition costs.</p>
    </> : <p>Weekly ledger activity is unavailable.</p>}
    <p>Outstanding Review Center issues (all dates): {outstanding ?? (review?.error || !records ? 'Unavailable' : 'Loading...')}</p>
    <button type="button" className="secondary" onClick={onReview}>Open Review Center</button>
  </section>
}
