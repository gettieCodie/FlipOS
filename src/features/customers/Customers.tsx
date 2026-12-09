import { useState, type FormEvent } from 'react'
import { Search, UserRoundPlus } from 'lucide-react'
import { ZodError } from 'zod'
import { customerWorkspace, type CustomerWorkspace } from '../../database/customer-workspace'
import type { Customer, Request } from '../../domain/customers'
import { php, manilaDate, completedSale, type Sale, type Purchase } from '../../domain/records'
import { RecordDrawer } from '../records/RecordDrawer'
import { compatibleStock } from './demand'

function parseBudget(value: string) {
  if (!value.trim()) return null
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(value.trim())) throw new Error('Enter a PHP budget with up to two decimal places.')
  const [pesos, cents = ''] = value.trim().split('.')
  return Number(pesos) * 100 + Number(cents.padEnd(2, '0'))
}

const pesos = (amount?: number | null) => amount == null ? '' : (amount / 100).toFixed(2)
type Editor = { kind: 'customer'; customer?: Customer } | { kind: 'request'; customer: Customer; request?: Request }

export function Customers({ workspace, available, units, sales, customerId, onOpenSale }: {
  workspace: CustomerWorkspace; available: Purchase[]; units: Purchase[]; sales: Sale[]; customerId: string | null; onOpenSale: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [editor, setEditor] = useState<Editor>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Request>()
  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]))
  const completed = sales.filter(completedSale)
  const visible = workspace.customers.filter((customer) => (!customerId || customer.id === customerId) &&
    [customer.name, customer.platform].some((value) => value.toLowerCase().includes(query.trim().toLowerCase())))

  function open(next: Editor) {
    setError('')
    setEditor(next)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor || busy) return
    const data = new FormData(event.currentTarget)
    const value = (key: string) => String(data.get(key) ?? '')
    setError('')
    setBusy(true)
    try {
      if (editor.kind === 'customer') {
        await customerWorkspace.saveCustomer({
          id: editor.customer?.id ?? crypto.randomUUID(), name: value('name'), contact: value('contact'),
          platform: value('platform'), preferences: value('preferences'), notes: value('notes'),
        })
      } else {
        await customerWorkspace.saveRequest({
          id: editor.request?.id ?? crypto.randomUUID(), customerId: editor.customer.id,
          product: value('product'), brand: value('brand'), model: value('model'), condition: value('condition'),
          min: parseBudget(value('minimum')), max: parseBudget(value('maximum')),
          inquiry: value('inquiry'), followUp: value('followUp') || null, status: value('status'),
        })
      }
      setEditor(undefined)
    } catch (cause) {
      setError(cause instanceof ZodError ? cause.issues[0]?.message ?? 'Check your entries.'
        : cause instanceof Error ? cause.message : 'Could not save changes.')
    } finally { setBusy(false) }
  }

  return <>
    <header className="page-header"><div><h1>Customers</h1><p>Track customer requests and follow-ups.</p></div>
      <button type="button" className="primary" onClick={() => open({ kind: 'customer' })}><UserRoundPlus size={16} aria-hidden /> Add customer</button>
    </header>
    {!customerId && <label className="panel"><Search size={16} aria-hidden /> Find a customer
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
    </label>}
    <div className="grid gap-4 mt-4">
      {visible.length === 0 && <p>{workspace.customers.length ? 'No customers match this view.' : 'Add a customer to track their requests.'}</p>}
      {visible.map((customer) => <section key={customer.id} className="panel space-y-3">
        <div className="panel-heading flex-wrap"><div><h2>{customer.name}</h2>
          {customer.platform && <p>{customer.platform}</p>}</div>
          <div className="flex flex-wrap gap-2">
            <button className="secondary" type="button" onClick={() => open({ kind: 'customer', customer })}>Edit customer</button>
            <button className="secondary" type="button" onClick={() => open({ kind: 'request', customer })}>Add request</button>
          </div>
        </div>
        {customer.contact && <p>Contact: {customer.contact}</p>}
        {customer.preferences && <p>Preferences: {customer.preferences}</p>}
        {customer.notes && <p className="whitespace-pre-wrap break-words">{customer.notes}</p>}
        <details>
          <summary>Purchase history ({completed.filter((sale) => sale.customerId === customer.id).length})</summary>
          <ul className="record-list">{completed.filter((sale) => sale.customerId === customer.id).map((sale) => <li key={sale.id}>
            <span>{sale.name ?? unitNames.get(sale.unitId ?? '') ?? 'Completed sale'} / {sale.date} / {php(sale.price)}</span>
            <button className="secondary" type="button" onClick={() => onOpenSale(sale.id)}>View sale</button>
          </li>)}</ul>
        </details>
        <ul className="record-list">{workspace.requests.filter((request) => request.customerId === customer.id).map((request) => {
          const stock = compatibleStock(request, available)
          return <li key={request.id} className="flex-wrap"><div className="min-w-0">
            <strong>{request.product}</strong><small>{request.status === 'active' ? 'Active' : 'Closed'} · Asked {request.inquiry}</small>
            {request.followUp && request.status === 'active' && <small>Follow-up {request.followUp}</small>}
            {(request.min !== null || request.max !== null) && <small>Budget: {request.min === null ? 'No minimum' : php(request.min)} – {request.max === null ? 'No maximum' : php(request.max)}</small>}
            {request.condition && <small>Preferred condition: {request.condition}</small>}
            {!!stock.length && <details><summary>{stock.length} possible stock matches</summary>
              <p>Matches use product or model, preferred brand, and any recorded asking price. Verify condition separately.</p>
              <ul>{stock.map((unit) => <li key={unit.id}>{unit.name} · Unit {unit.id.slice(0, 8)}
                <small>{unit.askingPrice === undefined ? 'Asking price unknown; budget not verified' :
                  php(unit.askingPrice) + (request.min !== null || request.max !== null ? ' / Within recorded budget' : ' / Asking price')}</small></li>)}</ul>
            </details>}
          </div><div className="flex flex-wrap gap-2">
            <button className="secondary" type="button" onClick={() => open({ kind: 'request', customer, request })}>Edit request</button>
            {request.status === 'active' && <button className="secondary" type="button" onClick={() => setDraft(request)}>Follow-up draft</button>}
          </div></li>
        })}</ul>
      </section>)}
    </div>
    {editor && <RecordDrawer title={editor.kind === 'customer' ? editor.customer ? 'Edit customer' : 'Add customer' : editor.request ? 'Edit request' : 'Add request'}
      description={editor.kind === 'customer' ? 'Stored in this browser.' : editor.customer.name} onClose={() => { if (!busy) setEditor(undefined) }}>
      <form onSubmit={submit}><fieldset disabled={busy}>
        {editor.kind === 'customer' ? <>
          <label>Name or nickname<input name="name" required maxLength={100} defaultValue={editor.customer?.name} /></label>
          <label>Contact details<input name="contact" maxLength={100} defaultValue={editor.customer?.contact} /></label>
          <label>Platform<input name="platform" maxLength={100} defaultValue={editor.customer?.platform} /></label>
          <label>Communication preferences<input name="preferences" maxLength={100} defaultValue={editor.customer?.preferences} /></label>
          <label>Notes<textarea name="notes" rows={3} maxLength={1000} defaultValue={editor.customer?.notes} /></label>
        </> : <>
          <label>Requested product<input name="product" required maxLength={100} defaultValue={editor.request?.product} /></label>
          <div className="form-row">
            <label>Preferred brand<input name="brand" maxLength={100} defaultValue={editor.request?.brand} /></label>
            <label>Preferred model<input name="model" maxLength={100} defaultValue={editor.request?.model} /></label>
          </div>
          <label>Preferred condition<input name="condition" maxLength={100} defaultValue={editor.request?.condition} /></label>
          <div className="form-row">
            <label>Minimum budget (PHP)<input name="minimum" inputMode="decimal" defaultValue={pesos(editor.request?.min)} /></label>
            <label>Maximum budget (PHP)<input name="maximum" inputMode="decimal" defaultValue={pesos(editor.request?.max)} /></label>
          </div>
          <div className="form-row">
            <label>Inquiry date<input name="inquiry" type="date" required defaultValue={editor.request?.inquiry ?? manilaDate()} /></label>
            <label>Follow-up date<input name="followUp" type="date" defaultValue={editor.request?.followUp ?? ''} /></label>
          </div>
          <label>Request status<select name="status" defaultValue={editor.request?.status ?? 'active'}><option value="active">Active</option><option value="closed">Closed</option></select></label>
        </>}
        <button className="primary" type="submit">{editor.kind === 'customer' ? 'Save customer' : 'Save request'}</button>
      </fieldset></form>
      {error && <p role="alert">{error}</p>}
    </RecordDrawer>}
    {draft && <RecordDrawer title="Follow-up draft" description="Review and copy this message. FlipOS does not send it." onClose={() => setDraft(undefined)}>
      <label>Message<textarea rows={4} defaultValue={`Hi ${workspace.customers.find(({ id }) => id === draft.customerId)?.name ?? 'there'}, are you still looking for ${draft.product}? Let me know if your budget or preferences have changed.`} /></label>
    </RecordDrawer>}
  </>
}
