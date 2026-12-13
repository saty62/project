import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { api, localTime, type Show, type Session, type Booking } from './client';
import { X } from 'lucide-react';

export type Action =
  | { kind: 'Book' | 'Edit' | 'Add seats' | 'Delete'; show: Show }
  | { kind: 'New event' }
  | { kind: 'Cancel booking'; booking: Booking };
const buttons = {
  Book: 'Confirm booking',
  Edit: 'Save event',
  'New event': 'Save event',
  'Add seats': 'Update inventory',
  Delete: 'Delete event',
  'Cancel booking': 'Yes, cancel',
};
type Props = { action: Action; session: Session; close: () => void; refresh: (message: string) => void };
export function ActionDialog({ action, session, close, refresh }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [count, setCount] = useState(1);
  const [error, report] = useState('');
  const [busy, setBusy] = useState(false);
  const show = 'show' in action ? action.show : undefined;
  const kind = action.kind;
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const v = Object.fromEntries(new FormData(e.currentTarget));
    const path = 'events/' + show?.id;
    setBusy(true);
    try {
      switch (action.kind) {
        case 'Delete':
          await api(path, session, 'DELETE');
          break;
        case 'Book':
          await api(path + '/book', session, 'POST', { tickets: count });
          break;
        case 'Add seats':
          await api(path + '/add-seats', session, 'POST', { seats: Number(v.seats) });
          break;
        case 'Cancel booking':
          await api('bookings/' + action.booking.id + '/cancel', session, 'POST');
          break;
        default:
          await api(show ? path : 'events', session, show ? 'PUT' : 'POST', {
            ...v,
            startsAt: new Date(String(v.startsAt)).toISOString(),
            ...(!show ? { seatsAvailable: Number(v.seatsAvailable) } : {}),
          });
      }
      ref.current?.close();
      refresh(
        kind === 'Book'
          ? 'Booked! Find your tickets in My bookings.'
          : kind === 'Cancel booking'
            ? 'Booking cancelled.'
            : 'Event updated.',
      );
    } catch (e) {
      report((e as Error).message);
      setBusy(false);
      refresh('');
    }
  }
  return (
    <dialog
      className="box"
      ref={ref}
      aria-labelledby="modal-title"
      onClose={close}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
    >
      <form onSubmit={submit}>
        <header>
          <h2 id="modal-title">{kind}</h2>
          <button type="button" disabled={busy} aria-label="Close" onClick={() => ref.current?.close()}>
            <X />
          </button>
        </header>
        {show && (
          <p>
            {show.name} · {show.venue}
          </p>
        )}
        {kind === 'Delete' && (
          <p>
            Remove this event from sale? Existing tickets stay in booking history. Owners can cancel
            before the start.
          </p>
        )}
        {action.kind === 'Cancel booking' && (
          <p>
            Return {action.booking.tickets} ticket(s) for {action.booking.event.name}? This cannot be
            undone.
          </p>
        )}
        {(kind === 'Edit' || kind === 'New event') && (
          <div className="inputs">
            <label>
              Event name
              <input name="name" required defaultValue={show?.name} />
            </label>
            <label>
              Event code
              <input name="eventCode" required defaultValue={show?.eventCode} />
            </label>
            <label>
              Venue
              <input name="venue" required defaultValue={show?.venue} />
            </label>
            <label>
              Category
              <input name="category" required defaultValue={show?.category} />
            </label>
            <label>
              Starts at
              <input
                type="datetime-local"
                name="startsAt"
                required
                defaultValue={show ? localTime(show.startsAt) : ''}
              />
            </label>
            <label>
              Ticket price
              <input
                name="ticketPrice"
                type="number"
                step=".01"
                min="0"
                required
                defaultValue={show?.ticketPrice}
              />
            </label>
            {!show && (
              <label>
                Available seats
                <input name="seatsAvailable" type="number" min="0" required />
              </label>
            )}
          </div>
        )}
        {kind === 'Add seats' && (
          <label>
            Seats to add
            <input name="seats" type="number" min="1" required />
          </label>
        )}
        {kind === 'Book' && show && (
          <>
            <label>
              Tickets
              <input
                type="number"
                defaultValue={1}
                min="1"
                max={show.seatsAvailable}
                required
                onChange={(e) => setCount(Number(e.target.value))}
              />
            </label>
            <strong>Total ₹{(Number(show.ticketPrice) * count).toFixed(2)}</strong>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Saving…' : buttons[kind]}
        </button>
      </form>
    </dialog>
  );
}
