import { useState } from 'react'
import type { Snapshot } from '../../database/ledger'
import { recordCompleteness } from '../../services/analytics/record-completeness'

const pageSize = 10

export function RecordCompleteness({ records, onRecord }: { records?: Snapshot; onRecord: (id: string) => void }) {
  const [limit, setLimit] = useState(pageSize)
  const issues = records && recordCompleteness(records)
  return <section className="panel space-y-3" aria-labelledby="posted-record-completeness">
    <h2 id="posted-record-completeness">Posted records to review</h2>
    {issues ? <>
      <p>{issues.length === 1 ? '1 record needs review.' : issues.length ? issues.length + ' records need review.' : 'No missing details flagged.'}</p>
      {!!issues.length && <>
        <p>These prompts do not change the ledger. Only confirm costs or payment details you can verify.</p>
        <ul className="record-list">{issues.slice(0, limit).map((issue) => <li className="flex-wrap" key={issue.id}>
          <div><strong>{issue.name}</strong><small>{issue.kind} / {issue.date}</small><small>{issue.missing.join('; ')}</small></div>
          <button type="button" className="secondary" onClick={() => onRecord(issue.id)}>View record</button>
        </li>)}</ul>
        {issues.length > limit && <button type="button" className="secondary" onClick={() => setLimit(limit + pageSize)}>Show more records</button>}
      </>}
    </> : <p>Posted records are unavailable.</p>}
  </section>
}
