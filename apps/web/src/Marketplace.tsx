import { useEffect, useState } from 'react';
import {
  AudioLines,
  LogOut,
  MapPin,
  CalendarDays,
  Search,
  SlidersHorizontal,
  Ticket,
} from 'lucide-react';
import { api, date, query, type Session, type Booking, type Show } from './client';
import { ActionDialog, type Action } from './Action';

function Filters({ apply }: { apply: (s: string) => void }) {
  return (
    <form
      className="filters"
      onSubmit={(e) => {
        e.preventDefault();
        apply(query(e.currentTarget));
      }}
      onReset={() => apply('')}
    >
      <div className="bar">
        <Search size={20} />
        <input aria-label="Search events" placeholder="Search events by name" name="name" />
        <button className="primary">Search</button>
      </div>
      <details>
        <summary>
          <SlidersHorizontal size={17} />
          Filters
        </summary>
        <div className="inputs">
          {[
            ['venue', 'Venue'],
            ['category', 'Category'],
            ['from', 'From', 'date'],
            ['to', 'To', 'date'],
            ['minPrice', 'Min price', 'number'],
            ['maxPrice', 'Max price', 'number'],
          ].map(([name, label, type]) => (
            <label key={name}>
              {label}
              <input
                name={name}
                type={type || 'text'}
                min={type === 'number' ? 0 : undefined}
                step={type === 'number' ? '.01' : undefined}
              />
            </label>
          ))}
        </div>
        <button type="reset">Clear filters</button>
        <button className="primary">Apply filters</button>
      </details>
    </form>
  );
}
export function Marketplace({ session, logout }: { session: Session; logout: () => void }) {
  const admin = session.user.role === 'ADMIN';
  const [shows, list] = useState<Show[]>([]);
  const [tickets, history] = useState<Booking[]>([]);
  const [mine, view] = useState(false);
  const [action, open] = useState<Action>();
  const [search, filter] = useState('');
  const [refresh, update] = useState(0);
  const [msg, notice] = useState('');
  const [error, report] = useState('');
  const [loading, load] = useState(true);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const sync = () => tick(Date.now());
    const timer = setInterval(sync, 1000);
    window.addEventListener('focus', sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', sync);
    };
  }, []);
  useEffect(() => {
    let live = true;
    report('');
    load(true);
    Promise.all([
      api<Show[]>('events/search?' + search, session),
      api<Booking[]>('bookings/me', session),
    ])
      .then(([events, bookings]) => {
        if (live) {
          list(events);
          history(bookings);
        }
      })
      .catch((e) => {
        if (live) report(e.message);
      })
      .finally(() => {
        if (live) load(false);
      });
    return () => {
      live = false;
    };
  }, [session, search, refresh]);
  const reload = (message = '') => {
    notice(message);
    update((n) => n + 1);
  };
  function change(v: boolean) {
    view(v);
    filter('');
    reload();
  }
  return (
    <main className="market">
      <header className="top">
        <strong>
          <AudioLines size={30} color="#ff582e" />
          EventVerse
        </strong>
        <nav>
          {['Discover', 'My bookings'].map((name, i) => (
            <button key={name} aria-pressed={mine === !!i} onClick={() => change(!!i)}>
              {name}
            </button>
          ))}
        </nav>
        <button onClick={logout}>
          <LogOut size={16} />
          Sign out
        </button>
      </header>
      <section className="layout">
        <header className="heading">
          <div>
            <small>{mine ? 'YOUR TICKETS' : 'EVENT CALENDAR'}</small>
            <h1>
              {mine ? 'My bookings' : 'Upcoming events'}
              <span>.</span>
            </h1>
          </div>
          {admin && !mine && (
            <button className="primary" onClick={() => open({ kind: 'New event' })}>
              New event
            </button>
          )}
        </header>
        {!mine && (
          <Filters
            apply={(s) => {
              filter(s);
              reload();
            }}
          />
        )}
        <div role="status">{loading ? 'Loading…' : msg}</div>
        {error ? (
          <div role="alert">
            {error} <button onClick={() => reload()}>Retry</button>
          </div>
        ) : mine ? (
          <div className="history">
            {tickets.map((b) => {
              const cancelled = b.status === 'cancelled';
              const started = Date.parse(b.event.startsAt) <= now;
              return (
                <article key={b.id}>
                  <Ticket size={36} />
                  <div>
                    <small>{cancelled ? 'Cancelled' : 'Confirmed'}</small>
                    <h2>{b.event.name}</h2>
                    <p>
                      {date(b.event.startsAt)} · {b.event.venue}
                    </p>
                    <p>
                      Booked {date(b.bookedAt)}
                      {b.event.deleted ? ' · Off sale' : ''}
                    </p>
                  </div>
                  <strong>
                    {b.tickets} × ticket · ₹{b.totalPrice}
                  </strong>
                  {!cancelled && !started && (
                    <button onClick={() => open({ kind: 'Cancel booking', booking: b })}>
                      Cancel booking
                    </button>
                  )}
                </article>
              );
            })}
            {!loading && !tickets.length && <p>No tickets yet. Discover an event to get started.</p>}
          </div>
        ) : (
          <div className="cards">
            {shows.map((show, i) => {
              const started = Date.parse(show.startsAt) <= now;
              const sold = !show.seatsAvailable;
              return (
                <article key={show.id}>
                  <div className={'poster p' + (i % 4)}>
                    <small>{show.category}</small>
                    <b>
                      {new Date(show.startsAt).toLocaleDateString('en-GB', {
                        month: 'short',
                        day: '2-digit',
                      })}
                    </b>
                  </div>
                  <div className="info">
                    <h2>{show.name}</h2>
                    <p>
                      <CalendarDays size={16} />
                      {date(show.startsAt)}
                    </p>
                    <p>
                      <MapPin size={16} />
                      {show.venue}
                    </p>
                    <footer>
                      <div>
                        <strong>₹{show.ticketPrice}</strong>
                        <p>{show.seatsAvailable} left</p>
                      </div>
                      <button
                        className="primary"
                        disabled={sold || started}
                        onClick={() => open({ kind: 'Book', show })}
                      >
                        {started ? 'Started' : sold ? 'Sold out' : 'Book'}
                      </button>
                    </footer>
                    {admin && (
                      <div className="manage">
                        {(['Edit', 'Add seats', 'Delete'] as const).map((kind) => (
                          <button key={kind} onClick={() => open({ kind, show })}>
                            {kind}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
            {!loading && !shows.length && <h2>No events found</h2>}
          </div>
        )}
      </section>
      {action && (
        <ActionDialog session={session} action={action} close={() => open(undefined)} refresh={reload} />
      )}
    </main>
  );
}
