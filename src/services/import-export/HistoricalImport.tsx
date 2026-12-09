import { motion, useReducedMotion } from 'motion/react'
import { toastTransition } from '../../lib/motion'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ledger, type Snapshot } from '../../database/ledger'
import { completedSale, php } from '../../domain/records'
import { summarize } from '../analytics/summary'
import { RecordDrawer } from '../../features/records/RecordDrawer'
import { ReviewApproval } from './ReviewApproval'
import { VerifyStock } from './VerifyStock'
import { ReconcileMatch } from './ReconcileMatch'
import { historyRepository } from './history'
import { readyForBatch, reviewedPosting, withReview } from './post-reviewed'
import { readWorkbook, type HistoricalRow, type ImportPreview } from './workbook'

const isTransaction = (row: HistoricalRow) => ['purchase', 'sale', 'expense'].includes(row.kind)
type Preview = { batch: ImportPreview; rows: Awaited<ReturnType<typeof historyRepository.inspect>> }

export default function HistoricalImport({ records, onOpenRecord }: { records?: Snapshot; onOpenRecord: (id: string) => void }) {
  const reducedMotion = useReducedMotion()
  const saved = useLiveQuery(async () => {
    try {
      const [rows, decisions, batches] = await Promise.all([historyRepository.read(), ledger.db.historicalReviews.toArray(), historyRepository.db.batches.orderBy('stagedAt').reverse().toArray()])
      return { rows, decisions, batches }
    } catch { return { error: true } }
  }, [])
  const [preview, setPreview] = useState<Preview>()
  const [upload, setUpload] = useState(false)
  const [tab, setTab] = useState<'import' | 'reconcile'>('import')
  const [filter, setFilter] = useState('all')
  const [stateFilter, setStateFilter] = useState('')
  const [batch, setBatch] = useState('')
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [through, setThrough] = useState('')
  const [limit, setLimit] = useState(10)
  const [selected, setSelected] = useState<string[]>([])
  const [confirmation, setConfirmation] = useState<string[]>()
  const [drawer, setDrawer] = useState<{ kind: 'source' | 'review' | 'match' | 'stock'; id: string }>()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  const originals = saved?.rows ?? []
  const decisions = new Map(saved?.decisions?.map((decision) => [decision.id, decision]))
  const rows = originals.map((row) => withReview(row, decisions.get(row.id)))
  const posted = new Map([...(records?.purchases ?? []), ...(records?.sales ?? []), ...(records?.expenses ?? [])]
    .flatMap((record) => record.historical ? [[record.historical.key, record] as const] : []))
  const prior = (row: HistoricalRow) => posted.get(row.identity ?? row.id)
  const identities = new Map<string, number>()
  for (const row of rows) {
    if (row.identity && decisions.get(row.id)?.disposition !== 'discarded') identities.set(row.identity, (identities.get(row.identity) ?? 0) + 1)
  }

  const purchaseNames = new Map(records?.purchases.map(({ id, name }) => [id, name]))
  const signature = (kind: string, name: string | undefined, date: string, amount: number | null) =>
    JSON.stringify([kind, name?.trim().toLowerCase(), date, amount])
  const manualSignatures = new Set([
    ...(records?.purchases ?? []).filter((row) => !row.historical).map((row) => signature('purchase', row.name, row.date, row.price)),
    ...(records?.sales ?? []).filter((row) => !row.historical).map((row) => signature('sale', purchaseNames.get(row.unitId ?? ''), row.date, row.price)),
    ...(records?.expenses ?? []).filter((row) => !row.historical).map((row) => signature('expense', row.name, row.date, row.amount)),
  ])
  const resemblesExisting = (row: HistoricalRow) => Boolean(row.item && row.date &&
    manualSignatures.has(signature(row.kind, row.item, row.date, row.amount)))

  function state(row: HistoricalRow) {
    if (prior(row)?.historical?.rowId === row.id) return 'Imported'
    if (decisions.get(row.id)?.disposition === 'discarded') return 'Discarded'
    if (decisions.get(row.id)?.disposition === 'skipped') return 'Skipped'
    if (resemblesExisting(row) || prior(row) || (row.identity && (identities.get(row.identity) ?? 0) > 1)) return 'Potential duplicate'
    if (decisions.get(row.id)?.disposition === 'failed') return 'Failed'
    return readyForBatch(row) ? 'Ready to import' : 'Requires review'
  }

  const inBatch = rows.filter((row) => !batch || row.sourceFile === batch)
  const eligible = inBatch.filter((row) => state(row) === 'Ready to import' || (state(row) === 'Failed' && readyForBatch(row)))
  const unresolvedSales = new Set(records?.sales.filter((sale) => completedSale(sale) && !sale.unitId).map((sale) => sale.id))
  const unverifiedUnits = new Set(records?.purchases.filter((purchase) => purchase.unverified).map((purchase) => purchase.id))
  const needsReconciliation = (row: HistoricalRow) => !isTransaction(row) ||
    (row.kind === 'purchase' && state(row) === 'Imported' && (unverifiedUnits.has(prior(row)?.id ?? '') || decisions.get(row.id)?.match === 'resolved')) ||
    (row.kind === 'sale' && state(row) === 'Imported' && (unresolvedSales.has(prior(row)?.id ?? '') || decisions.get(row.id)?.match === 'resolved'))
  const displayedState = (row: HistoricalRow) => tab === 'import' ? state(row) : decisions.get(row.id)?.match ?? 'unresolved'
  const filtered = inBatch.filter((row) => (tab === 'import' ? isTransaction(row) : needsReconciliation(row)) &&
    (filter === 'all' || row.kind === filter) && (!stateFilter || displayedState(row) === stateFilter) &&
    (!from || (row.date && row.date >= from)) && (!through || (row.date && row.date <= through)) &&
    (!search.trim() || [row.item, row.sourceFile, row.sourceSheet, row.externalId, row.candidateSaleId, row.candidatePurchaseId]
      .some((value) => value?.toLowerCase().includes(search.trim().toLowerCase()))))
  const approved = eligible.filter(({ id }) => confirmation?.includes(id))
  const active = rows.find(({ id }) => id === drawer?.id)
  const original = originals.find(({ id }) => id === drawer?.id)
  const worksheets = new Map<string, number>()
  for (const row of inBatch) worksheets.set(row.sourceSheet, (worksheets.get(row.sourceSheet) ?? 0) + 1)
  const latestBatch = saved?.batches?.find((entry) => !batch || entry.name === batch)
  const importedCount = inBatch.filter((row) => state(row) === 'Imported').length
  const stagedIds = new Set(inBatch.map(({ id }) => id))
  const inPostedBatch = (record: { historical?: { rowId: string } }) =>
    Boolean(record.historical && stagedIds.has(record.historical.rowId))
  const batchPurchases = records?.purchases.filter(inPostedBatch) ?? []
  const batchSales = records?.sales.filter(inPostedBatch) ?? []
  const batchSaleIds = new Set(batchSales.map(({ id }) => id))
  const batchMetrics = records && summarize({
    purchases: records.purchases,
    sales: batchSales,
    expenses: records.expenses.filter((expense) => inPostedBatch(expense) ||
      (expense.directSaleId && batchSaleIds.has(expense.directSaleId))),
  })
  const attentionCount = inBatch.filter((row) =>
    (isTransaction(row) && ['Requires review', 'Potential duplicate', 'Failed'].includes(state(row))) ||
    (needsReconciliation(row) && !decisions.get(row.id)?.match)).length

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    setStatus('')
    try { await action() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not complete the review action.') }
    finally { setBusy(false) }
  }

  function changeRows(ids: string[], disposition?: 'skipped' | 'discarded') {
    void run(async () => {
      await reviewedPosting.updateRows(ids, { disposition })
      setSelected([])
    })
  }

  function switchTab(next: 'import' | 'reconcile') {
    setTab(next); setStateFilter(''); setFilter('all'); setLimit(10)
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2">
      <button className={tab === 'import' ? 'primary' : 'secondary'} type="button" onClick={() => switchTab('import')}>Import Center</button>
      <button className={tab === 'reconcile' ? 'primary' : 'secondary'} type="button" onClick={() => switchTab('reconcile')}>Reconciliation Center</button>
      <button className="secondary" type="button" onClick={() => { setUpload(true); setError('') }}>Import workbook</button>
    </div>
    <dl className="metrics">
      {[['Staged rows', inBatch.length], ['Ready to import', eligible.length], ['Needs attention', attentionCount], ['Imported records', importedCount]]
        .map(([label, count]) => <div className="metric" key={label}><dt>{label}</dt><dd>{count}</dd></div>)}
    </dl>
    <div className="workspace-tools review-tools">
      <section className="panel workspace-tool space-y-2">
        <h2>Workbook batches</h2>
        <label>Workbook batch<select value={batch} onChange={(event) => { setBatch(event.target.value); setSelected([]); setLimit(10) }}>
          <option value="">All workbooks</option>
          {[...new Set(originals.map((row) => row.sourceFile))].sort().map((file) => <option key={file}>{file}</option>)}
        </select></label>
        <p>{latestBatch ? 'Last staged ' + latestBatch.stagedAt.slice(0, 10) : 'Staging date not recorded for older rows.'}</p>
        {latestBatch && <p>Last upload: {latestBatch.added} staged, {latestBatch.duplicates} exact duplicates excluded.</p>}
        <p>{importedCount} of {inBatch.length} staged rows posted to the ledger.</p>
        {batchMetrics && importedCount > 0 && <details className="workbook-format">
          <summary>Posted historical totals</summary>
          <dl className="record-facts">
            <div><dt>Posted purchases</dt><dd>{batchPurchases.length}</dd></div>
            <div><dt>Posted sales (all outcomes)</dt><dd>{batchSales.length}</dd></div>
            <div><dt>Completed sales</dt><dd>{batchMetrics.soldCount}</dd></div>
            <div><dt>Recorded ordinary revenue</dt><dd>{php(batchMetrics.revenue)}</dd></div>
            <div><dt>Recorded purchase prices</dt><dd>{php(batchPurchases.reduce((total, row) => total + BigInt(row.price), 0n))}</dd></div>
            <div><dt>Completed sales with full direct costs</dt><dd>{batchMetrics.completeDirectCosts}</dd></div>
            <div><dt>Completed sales with incomplete direct costs</dt><dd>{batchMetrics.soldCount - batchMetrics.completeDirectCosts}</dd></div>
            <div><dt>Profit after known costs (partial, not net profit)</dt><dd>{php(batchMetrics.afterKnownCosts)}</dd></div>
          </dl>
        </details>}
        <ul>{[...worksheets].map(([sheet, count]) => <li key={sheet}>{sheet}: {count}</li>)}</ul>
        <div className="flex flex-wrap gap-2">
          <button className="secondary" type="button" disabled={!inBatch.length} onClick={() => {
            switchTab('import'); setStatus(eligible.length + ' rows validated and eligible for bulk import.')
          }}>Validate and preview batch</button>
          <button className="primary" type="button" disabled={!eligible.length || busy || !records} onClick={() => setConfirmation(eligible.map(({ id }) => id))}>Approve eligible records</button>
        </div>
      </section>
      <section className="panel workspace-tool review-queue space-y-2">
        <h2>{tab === 'import' ? 'Import queue' : 'Reconciliation queue'}</h2>
        {!saved && <p role="status">Opening the review queue...</p>}
        {saved?.error && <p role="alert">Could not open historical review storage.</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          <label>Search review rows<input value={search} onChange={(event) => { setSearch(event.target.value); setLimit(10) }} /></label>
          <label>Filter review rows<select value={filter} onChange={(event) => {
            const value = event.target.value
            if (['candidate link', 'inventory', 'review issue'].includes(value)) switchTab('reconcile')
            if (value === 'expense' || (value === 'purchase' && filter === 'candidate link')) switchTab('import')
            setFilter(value); setStateFilter(''); setLimit(10)
          }}>
            <option value="all">All rows</option><option value="purchase">Purchases</option><option value="sale">Sales</option>
            <option value="expense">Expenses</option><option value="candidate link">Candidate links</option>
            <option value="inventory">Inventory references</option><option value="review issue">Review issues</option>
          </select></label>
          <label>Review status<select value={stateFilter} onChange={(event) => { setStateFilter(event.target.value); setLimit(10) }}>
            <option value="">Any status</option>
            {(tab === 'import' ? ['Ready to import', 'Requires review', 'Potential duplicate', 'Imported', 'Skipped', 'Discarded', 'Failed']
              : ['unresolved', 'resolved', 'rejected']).map((label) => <option key={label}>{label}</option>)}
          </select></label>
          <label>From date<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>Through date<input type="date" value={through} onChange={(event) => setThrough(event.target.value)} /></label>
        </div>
        {tab === 'import' && <div className="flex flex-wrap gap-2">
          <button className="secondary" type="button" disabled={!filtered.some((row) => eligible.includes(row))} onClick={() =>
            setSelected(filtered.filter((row) => eligible.includes(row)).map(({ id }) => id))}>Select eligible filtered rows</button>
          <button className="secondary" type="button" disabled={!eligible.length} onClick={() => setSelected(eligible.map(({ id }) => id))}>Select all eligible in batch</button>
          <button className="primary" type="button" disabled={busy || !records || !eligible.some(({ id }) => selected.includes(id))} onClick={() => setConfirmation(selected)}>Approve selected</button>
          <button className="secondary" type="button" disabled={!selected.length || busy} onClick={() => changeRows(selected, 'skipped')}>Skip selected</button>
          {!!selected.length && <button className="secondary" type="button" onClick={() => setSelected([])}>Clear {selected.length} selected</button>}
        </div>}
        {!filtered.length && saved?.rows && <p>No rows match this view.</p>}
        <ul className="record-list">{filtered.slice(0, limit).map((row) => {
          const record = prior(row)
          const status = state(row)
          const imported = status === 'Imported'
          const excluded = status === 'Skipped' || status === 'Discarded'
          const decision = decisions.get(row.id)
          return <li key={row.id} className="flex-wrap">
            <div>
              <strong>{row.item ?? row.kind}</strong><small>{row.sourceFile} / {row.sourceSheet} / Row {row.sourceRow}</small>
              <small>{displayedState(row)}{row.externalId ? ' / Source ID: ' + row.externalId : ''}</small>
              {isTransaction(row) && <small>{row.date ?? 'Date unknown'} / {row.amount === null ? 'Amount unknown' : php(row.amount)}</small>}
              {row.candidateSaleId && <small>Sale reference: {row.candidateSaleId}</small>}
              {row.candidatePurchaseId && <small>Purchase reference: {row.candidatePurchaseId}</small>}
              {row.inventoryRef && <small>Inventory reference: {row.inventoryRef}</small>}
              {imported && <small>Posted to ledger</small>}
              {!imported && status === 'Potential duplicate' && <small>{resemblesExisting(row) ? 'An existing ledger entry has the same item, date and amount. Review individually.' : 'Compare source revisions before posting.'}</small>}
            </div>
            <div className="flex flex-wrap gap-2">
              {tab === 'import' && !imported && !excluded && <label><input type="checkbox" className="!min-h-0 !w-auto"
                checked={selected.includes(row.id)} onChange={(event) => setSelected(event.target.checked ? [...selected, row.id] : selected.filter((id) => id !== row.id))} /> Select row</label>}
              <button type="button" className="secondary" onClick={() => setDrawer({ kind: 'source', id: row.id })}>View original source</button>
              {record && imported && <button type="button" className="secondary" onClick={() => onOpenRecord(record.id)}>View record</button>}
              {tab === 'import' && !imported && !excluded && <>
                {!!records && !record && <button type="button" className="secondary" onClick={() => setDrawer({ kind: 'review', id: row.id })}>Review {row.kind}</button>}
                <button type="button" className="secondary" disabled={busy} onClick={() => changeRows([row.id], 'skipped')}>Skip</button>
                <button type="button" className="secondary" disabled={busy} onClick={() => changeRows([row.id], 'discarded')}>Discard from import</button>
              </>}
              {tab === 'import' && excluded && <button type="button" className="secondary" disabled={busy} onClick={() => changeRows([row.id])}>Return to staging</button>}
              {tab === 'reconcile' && records && (row.kind === 'sale' || row.kind === 'candidate link') && decision?.match !== 'resolved' &&
                <button type="button" className="primary" onClick={() => setDrawer({ kind: 'match', id: row.id })}>Verify Match</button>}
              {tab === 'reconcile' && records && (row.kind === 'inventory' || row.kind === 'purchase') && !decision?.match &&
                <button type="button" className="primary" onClick={() => setDrawer({ kind: 'stock', id: row.id })}>Verify current stock</button>}
              {tab === 'reconcile' && (row.kind === 'inventory' || row.kind === 'review issue') && !decision?.match &&
                <button type="button" className="secondary" disabled={busy} onClick={() => void run(async () => {
                  await reviewedPosting.updateRows([row.id], { match: 'rejected' })
                })}>Dismiss reference</button>}
            </div>
          </li>
        })}</ul>
        {filtered.length > limit && <button type="button" className="secondary" onClick={() => setLimit(limit + 10)}>Show more review rows</button>}
      </section>
    </div>
    {!upload && !confirmation && error && <p role="alert">{error}</p>}
    {status && <motion.p key={status} role="status" variants={toastTransition} initial={reducedMotion ? false : "hidden"} animate="shown">{status}</motion.p>}
    {upload && <RecordDrawer title="Import workbook" description="Preview and stage Excel rows locally; staging does not post to the ledger." onClose={() => { if (!busy) { setUpload(false); setPreview(undefined) } }}>
      <label>Choose Excel workbook<input type="file" accept=".xlsx" disabled={busy} onChange={(event) => {
        const file = event.target.files?.[0]
        if (file) void run(async () => {
          setPreview(undefined)
          const batch = await readWorkbook(file)
          setPreview({ batch, rows: await historyRepository.inspect(batch) })
        })
      }} /></label>
      <p>.xlsx only, under 5 MB. Use a header in row 1. Supported tabs: Purchases, Sales, Expenses, Inventory, Candidate Links and Review Queue.</p>
      {preview && <>
        <h3>{preview.batch.name}</h3>
        <p>{preview.rows.filter((row) => !row.duplicate).length} new or revised rows / {preview.rows.filter((row) => row.duplicate).length} exact duplicates.</p>
        {!!preview.batch.ignored.length && <p>Unmapped sheets: {preview.batch.ignored.join(', ')}.</p>}
        <ul className="record-list max-h-72 overflow-auto">{preview.rows.map((row, index) => <li key={index}>
          <span>{row.item ?? row.kind} / {row.sourceSheet} row {row.sourceRow}<small>{row.issues.join('; ')}</small></span>
          {row.duplicate ? <small>Duplicate</small> : isTransaction(row) && <small>{row.amount === null ? 'Amount unknown' : php(row.amount)}</small>}
        </li>)}</ul>
        <button className="primary" type="button" disabled={busy || !preview.rows.some((row) => !row.duplicate)} onClick={() => void run(async () => {
          const result = await historyRepository.confirm(preview.batch)
          setStatus('Saved ' + result.added + ' rows for review. Skipped ' + result.duplicates + ' duplicates.')
          setUpload(false); setPreview(undefined); setBatch(preview.batch.name)
        })}>Save to historical review</button>
      </>}
      {busy && <p role="status">Processing workbook locally...</p>}
      {error && <p role="alert">{error}</p>}
    </RecordDrawer>}
    {drawer?.kind === 'review' && active && records && <ReviewApproval key={active.id} row={active} records={records}
      onClose={() => setDrawer(undefined)} onPosted={() => { setDrawer(undefined); setStatus('Reviewed transaction posted to the ledger.') }} />}
    {drawer?.kind === 'stock' && active && records && <VerifyStock key={active.id} row={active} records={records} onClose={() => setDrawer(undefined)} />}
    {drawer?.kind === 'match' && active && records && <ReconcileMatch key={active.id} row={active} rows={rows} records={records} onClose={() => setDrawer(undefined)} />}
    {drawer?.kind === 'source' && original && <RecordDrawer title="Original staged source" description={original.sourceFile + ' / ' + original.sourceSheet + ' / Row ' + original.sourceRow} onClose={() => setDrawer(undefined)}>
      {!original.original && <p>Older imports retained normalized fields and source coordinates, not original Excel cells.</p>}
      <dl className="record-facts">{Object.entries(original.original ?? {
        item: original.item, date: original.date, amount: original.amount === null ? null : php(original.amount),
        'purchase reference': original.candidatePurchaseId, 'sale reference': original.candidateSaleId,
      }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? 'Not recorded'}</dd></div>)}</dl>
      {rows.filter((row) => row.externalId && ((row.kind === 'sale' && row.externalId.toLowerCase() === original.candidateSaleId?.toLowerCase()) ||
        (row.kind === 'purchase' && row.externalId.toLowerCase() === original.candidatePurchaseId?.toLowerCase()))).map((row) => {
        const related = prior(row)
        return <div key={row.id} className="panel">
          <p>{row.item ?? row.kind} / {row.sourceSheet} row {row.sourceRow}</p>
          {related?.historical?.rowId === row.id && <button className="secondary" type="button" onClick={() => onOpenRecord(related.id)}>View related {row.kind}</button>}
          {!related && records && !['Skipped', 'Discarded'].includes(state(row)) &&
            <button className="secondary" type="button" onClick={() => setDrawer({ kind: 'review', id: row.id })}>Review related {row.kind}</button>}
        </div>
      })}
    </RecordDrawer>}
    {confirmation && <RecordDrawer title="Confirm historical import" description="Review the totals. No cash payments are inferred." onClose={() => { if (!busy) setConfirmation(undefined) }}>
      <p>{approved.filter((row) => row.kind === 'purchase').length} purchases / {approved.filter((row) => row.kind === 'sale').length} sales / 0 standalone inventory entries</p>
      <p>{latestBatch?.duplicates ?? 0} exact duplicates excluded on last upload / {inBatch.filter((row) => state(row) === 'Potential duplicate').length} conflicting rows excluded / {attentionCount} rows needing review</p>
      <p>Recorded sales revenue: {php(approved.filter((row) => row.kind === 'sale' && row.outcome === 'completed').reduce((total, row) => total + BigInt(row.amount!), 0n))}</p>
      <p>Recorded purchase prices: {php(approved.filter((row) => row.kind === 'purchase').reduce((total, row) => total + BigInt(row.amount!), 0n))}</p>
      <p>Known additional acquisition costs: {php(approved.filter((row) => row.kind === 'purchase' && row.additionalCost !== null).reduce((total, row) => total + BigInt(row.additionalCost!), 0n))}. Blank costs remain unknown.</p>
      <p>Purchases create unverified units. Completed sales without a linked unit add revenue, but not profit. Candidate links, unknown sale outcomes and unclassified expenses stay in review.</p>
      <form onSubmit={(event) => {
        event.preventDefault()
        void run(async () => {
          try {
            const result = await reviewedPosting.postBatch(approved.map(({ id }) => ({ rowId: id, confirmed: true })))
            setStatus('Posted ' + result.filter((entry) => entry.status === 'posted').length + ' transactions.')
            setConfirmation(undefined); setSelected([])
          } catch (cause) {
            await reviewedPosting.updateRows(approved.map(({ id }) => id), { disposition: 'failed' }).catch(() => undefined)
            throw cause
          }
        })
      }}>
        <label className="flex gap-2"><input type="checkbox" className="!min-h-0 !w-auto" required /> I verified these records are not already in the ledger.</label>
        <button className="primary" type="submit" disabled={busy || !approved.length}>{busy ? 'Importing...' : 'Confirm bulk import'}</button>
      </form>
      {error && <p role="alert">{error} No new records from this attempt were committed.</p>}
    </RecordDrawer>}
  </div>
}
