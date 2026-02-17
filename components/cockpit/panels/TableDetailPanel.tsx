'use client'

import {
  Timer,
  Users,
  Clock,
  MessageCircle,
  CreditCard,
  BadgeCheck,
  BadgeX,
  RefreshCw,
  Receipt,
  BookmarkMinus,
  BookmarkPlus,
} from 'lucide-react'

export function TableDetailPanel(props: {
  glassClass: string
  ctx: {
    selectedTableFresh: any
    actionBusy: string | null
    clockTick: number
    checkinFeedSafe: any
    snapshot: any
    lateAndNoShow: any
    posByTableId: any
    tableNotes: any[]
    noteDraft: string
    setNoteDraft: (v: string) => void
    handleAddNote: () => void
    handleCheckout: (tableId: string) => Promise<void> | void
    handleUnsetFullySeated: (tableId: string) => Promise<void> | void
    handleMarkFullySeated: (tableId: string) => Promise<void> | void
    handleToggleBookmark: (tableId: string) => void
    tableBookmarks: Set<string>
    handleOpenWhatsApp: (tableLike: any) => void
    toWaDigits: (phone: string) => string | null
    loadAiConfig: (opts: { force: boolean }) => Promise<void> | void
    showToast: (msg: string, level?: any) => void

    deriveTableStateSmart: (...args: any[]) => any
    getLocalISODate: () => string
    minutesSince: (v: any) => number
    asNumber: (v: any, fallback?: number) => number
    findReservationForTable: (...args: any[]) => any
    reservationLikeFromTable: (...args: any[]) => any
    reservationNameOf: (r: any) => string
    reservationPaxOf: (r: any) => number
    reservationTimeOf: (r: any) => string
    reservationIdOf: (r: any) => string
    uiTableStateLabel: (s: any) => string
    formatTime: (d: any) => string
  }
}) {
  const { glassClass, ctx } = props
  const {
    selectedTableFresh,
    actionBusy,
    clockTick,
    checkinFeedSafe,
    snapshot,
    lateAndNoShow,
    posByTableId,
    tableNotes,
    noteDraft,
    setNoteDraft,
    handleAddNote,
    handleCheckout,
    handleUnsetFullySeated,
    handleMarkFullySeated,
    handleToggleBookmark,
    tableBookmarks,
    handleOpenWhatsApp,
    toWaDigits,
    loadAiConfig,
    showToast,
    deriveTableStateSmart,
    getLocalISODate,
    minutesSince,
    asNumber,
    findReservationForTable,
    reservationLikeFromTable,
    reservationNameOf,
    reservationPaxOf,
    reservationTimeOf,
    reservationIdOf,
    uiTableStateLabel,
    formatTime,
  } = ctx

  return (
    <div className={`rounded-3xl p-5 ${glassClass}`}>
      <h3 className="text-sm font-semibold text-slate-100">Dettaglio tavolo</h3>

      {!selectedTableFresh ? (
        <p className="mt-3 text-sm text-slate-400">
          Seleziona un tavolo per vedere dettagli.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xl font-bold text-slate-50 tabular-nums">
                {String(
                  selectedTableFresh.table_label ||
                    selectedTableFresh.table_number ||
                    '-',
                )}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {String(
                  selectedTableFresh.area_name ||
                    selectedTableFresh.area ||
                    'Area',
                )}
              </div>
            </div>

            {selectedTableFresh?.id ? (
              <button
                type="button"
                onClick={() => handleToggleBookmark(String(selectedTableFresh.id))}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                title="Bookmark"
              >
                {tableBookmarks.has(String(selectedTableFresh.id)) ? (
                  <span className="inline-flex items-center gap-2">
                    <BookmarkMinus className="w-4 h-4 text-fuchsia-200" />
                    Unbookmark
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <BookmarkPlus className="w-4 h-4 text-slate-300" />
                    Bookmark
                  </span>
                )}
              </button>
            ) : null}
          </div>

          {(() => {
            const tid = String((selectedTableFresh as any)?.id || '')
            const busy = !!tid && actionBusy === tid

            const now = new Date(clockTick)
            const todayISO = getLocalISODate()
            const selSig = deriveTableStateSmart(
              selectedTableFresh,
              checkinFeedSafe,
              now,
              todayISO,
            )
            const st = selSig.state
            const minsOcc = asNumber(
              (selectedTableFresh as any)?.minutesOccupied,
              minutesSince((selectedTableFresh as any)?.check_in_time || null),
            )

            const res =
              selSig.reservation ||
              findReservationForTable(selectedTableFresh, checkinFeedSafe) ||
              reservationLikeFromTable(selectedTableFresh, snapshot)

            const minsToRes = selSig.minutesToRes

            const guestName = String(
              reservationNameOf(res) ||
                (selectedTableFresh as any)?.guest_name ||
                '-',
            ).trim()

            const guestPax =
              asNumber(
                reservationPaxOf(res),
                asNumber((selectedTableFresh as any)?.guest_pax, 0),
              ) || 0

            const guestTime = String(
              reservationTimeOf(res) ||
                (selectedTableFresh as any)?.guest_time ||
                '',
            ).trim()

            const guestPhone = String(
              (res as any)?.phone ||
                (res as any)?.phone_number ||
                (res as any)?.customer_phone ||
                (res as any)?.mobile ||
                (res as any)?.tel ||
                (res as any)?.whatsapp ||
                (res as any)?.whatsapp_phone ||
                (selectedTableFresh as any)?.guest_phone ||
                (selectedTableFresh as any)?.phone ||
                (selectedTableFresh as any)?.customer_phone ||
                '',
            ).trim()

            const waTable = {
              ...(selectedTableFresh as any),
              guest_name: guestName,
              guest_pax: guestPax,
              guest_time: guestTime,
              guest_phone: guestPhone,
              phone: guestPhone,
            } as any

            const resId =
              reservationIdOf(res) ||
              String(
                (selectedTableFresh as any)?.current_reservation_id ||
                  (selectedTableFresh as any)?.guest_reservation_id ||
                  (selectedTableFresh as any)?.reservation_id ||
                  '',
              ).trim()

            const isLate = !!resId && lateAndNoShow.lateIds.has(resId)
            const isNoShow = !!resId && lateAndNoShow.noShowIds.has(resId)

            const fullySeated = !!(selectedTableFresh as any)?.fully_seated

            const pos = tid ? (posByTableId?.[tid] as any) : null
            const hasTicket = !!pos?.has_order || !!pos?.ticket_id
            const isPaid = !!pos?.paid
            const amount = Number.isFinite(pos?.amount) ? Number(pos.amount) : null
            const posAge = minutesSince(pos?.last_order_at || pos?.updated_at || null)

            const notes = (tableNotes || [])
              .filter((n) => String(n.tableId) === tid)
              .slice()
              .sort((a, b) =>
                String(b.createdAt).localeCompare(String(a.createdAt)),
              )

            return (
              <>
                {/* INFO */}
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[10px] uppercase text-slate-400">Stato</div>
                    {tid ? (
                      <div className="text-[10px] text-slate-500 tabular-nums" title={tid}>
                        id {tid.slice(0, 8)}…
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold tracking-wide px-2 py-1 rounded-full border border-white/10 bg-white/[0.02] text-slate-100">
                      {uiTableStateLabel(st)}
                    </span>

                    {st === 'ARRIVING' && minsToRes != null ? (
                      <span className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg border border-amber-300/60 bg-amber-950/20 text-amber-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                        <Timer className="w-3 h-3" />
                        {typeof minsToRes === 'number'
                          ? minsToRes >= 0
                            ? `${minsToRes}m`
                            : `${Math.abs(minsToRes)}m fa`
                          : '-'}
                      </span>
                    ) : null}

                    {st === 'RESERVED' && guestTime ? (
                      <span className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg border border-sky-300/55 bg-sky-950/18 text-sky-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                        <Clock className="w-3 h-3" />
                        {guestTime}
                      </span>
                    ) : null}

                    {fullySeated ? (
                      <span className="text-[10px] px-2 py-1 rounded-full border border-emerald-400/60 bg-emerald-950/20 text-emerald-100">
                        TUTTI SEDUTI
                      </span>
                    ) : null}

                    {isLate ? (
                      <span className="text-[10px] px-2.5 py-1 rounded-lg border border-amber-300/60 bg-[linear-gradient(180deg,rgba(251,191,36,0.12),rgba(0,0,0,0.16))] text-amber-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                        RITARDO
                      </span>
                    ) : null}

                    {isNoShow ? (
                      <span className="text-[10px] px-2.5 py-1 rounded-lg border border-rose-400/60 bg-[linear-gradient(180deg,rgba(244,63,94,0.12),rgba(0,0,0,0.16))] text-rose-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                        NO-SHOW
                      </span>
                    ) : null}

                    {hasTicket ? (
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border ${
                          isPaid
                            ? 'border-emerald-400/50 bg-emerald-950/15 text-emerald-100'
                            : 'border-rose-400/50 bg-rose-950/15 text-rose-100'
                        }`}
                        title={pos?.ticket_id ? `Ticket: ${String(pos.ticket_id)}` : 'Ticket POS'}
                      >
                        POS {isPaid ? 'PAGATO' : 'APERTO'}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
                    <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                      <div className="text-[10px] text-slate-400 uppercase mb-1">Ospite</div>
                      <div className="text-slate-100 font-semibold truncate" title={guestName}>
                        {guestName || '-'}
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-300/80">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3" /> {guestPax || '-'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {guestTime || '-'}
                        </span>
                      </div>
                      {guestPhone ? (
                        <div className="mt-2 text-[11px] text-slate-400 truncate" title={guestPhone}>
                          {guestPhone}
                        </div>
                      ) : null}
                    </div>

                    <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                      <div className="text-[10px] text-slate-400 uppercase mb-1">Permanenza</div>
                      <div className="text-slate-100 font-semibold tabular-nums">
                        {st === 'OCCUPIED' ? `${minsOcc}m` : '-'}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-300/80">
                        Check-in:{' '}
                        {formatTime(
                          (selectedTableFresh as any)?.check_in_time ||
                            (selectedTableFresh as any)?.check_in_at ||
                            null,
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* ACTIONS */}
                <div className="flex flex-wrap gap-2">
                  {(() => {
                    const waDigits = toWaDigits(guestPhone)
                    const name = String(waTable?.guest_name || 'Ospite')
                    const pax = waTable?.guest_pax ?? ''
                    const time = String(waTable?.guest_time || '')
                    const msg = encodeURIComponent(
                      `Ciao ${name}! Confermiamo prenotazione ${time ? `ore ${time}` : ''}${pax ? ` per ${pax} pax` : ''}.`,
                    )
                    const href = waDigits ? `https://wa.me/${waDigits}?text=${msg}` : null

                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/50 bg-emerald-950/15 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/10 transition"
                        title="Apri WhatsApp Web"
                      >
                        <MessageCircle className="w-4 h-4" />
                        WhatsApp
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenWhatsApp(waTable)}
                        disabled
                        className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-300 transition opacity-50 cursor-not-allowed"
                        title="Numero non disponibile"
                      >
                        <MessageCircle className="w-4 h-4" />
                        WhatsApp
                      </button>
                    )
                  })()}

                  <button
                    type="button"
                    onClick={() => tid && void handleCheckout(tid)}
                    disabled={!tid || busy}
                    className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/50 bg-cyan-950/15 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/10 transition disabled:opacity-50"
                    title="Checkout tavolo"
                  >
                    <CreditCard className="w-4 h-4" />
                    Checkout
                  </button>

                  {fullySeated ? (
                    <button
                      type="button"
                      onClick={() => tid && void handleUnsetFullySeated(tid)}
                      disabled={!tid || busy}
                      className="inline-flex items-center gap-2 rounded-2xl border border-amber-300/50 bg-amber-950/15 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/10 transition disabled:opacity-50"
                      title="Annulla tutti seduti"
                    >
                      <BadgeX className="w-4 h-4" />
                      Annulla seduti
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => tid && void handleMarkFullySeated(tid)}
                      disabled={!tid || busy}
                      className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/50 bg-emerald-950/15 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/10 transition disabled:opacity-50"
                      title="Segna tutti seduti"
                    >
                      <BadgeCheck className="w-4 h-4" />
                      Tutti seduti
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      void loadAiConfig({ force: true })
                      showToast('⚙️ Config IA aggiornata', 'ok')
                    }}
                    className="ml-auto inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                    title="Ricarica config IA dal DB"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Config
                  </button>
                </div>

                {/* POS DETAIL (per tavolo) */}
                {hasTicket ? (
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[10px] uppercase text-slate-400">POS</div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border ${
                          isPaid
                            ? 'border-emerald-400/50 bg-emerald-950/15 text-emerald-100'
                            : 'border-rose-400/50 bg-rose-950/15 text-rose-100'
                        }`}
                      >
                        {isPaid ? 'PAGATO' : 'DA PAGARE'}
                      </span>
                    </div>

                    <div className="mt-2 text-sm text-slate-100 font-semibold">
                      Ticket: {String(pos?.ticket_id || '-')}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Receipt className="w-3 h-3" />{' '}
                        {amount != null
                          ? `€${typeof amount === 'number' ? amount.toFixed(2) : '0.00'}`
                          : '€-'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Timer className="w-3 h-3" /> {posAge}m
                      </span>
                    </div>

                    {pos?.note ? (
                      <div className="mt-2 text-[11px] text-slate-400">
                        {String(pos.note)}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {/* NOTES */}
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-100">Note</div>
                    <div className="text-[10px] text-slate-500 tabular-nums">{notes.length}</div>
                  </div>

                  <div className="mt-3 space-y-2 max-h-40 overflow-y-auto pr-1">
                    {notes.length === 0 ? (
                      <div className="text-[11px] text-slate-400">
                        Nessuna nota per questo tavolo.
                      </div>
                    ) : (
                      notes.slice(0, 6).map((n) => (
                        <div
                          key={`${n.tableId}-${n.createdAt}`}
                          className="rounded-xl border border-white/10 bg-black/20 p-3"
                        >
                          <div className="text-[11px] text-slate-200 whitespace-pre-wrap leading-relaxed">
                            {n.text}
                          </div>
                          <div className="mt-1 text-[10px] text-slate-500">
                            {formatTime(n.createdAt)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="mt-3 flex gap-2">
                    <input
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Scrivi una nota rapida…"
                      className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400 outline-none focus:border-cyan-400/70"
                    />
                    <button
                      type="button"
                      onClick={handleAddNote}
                      className="rounded-xl border border-cyan-400/60 bg-cyan-950/20 px-3 py-2 text-sm font-semibold text-cyan-100 hover:bg-cyan-500/10 transition"
                    >
                      Salva
                    </button>
                  </div>
                </div>
              </>
            )
          })()}
        </div>
      )}
    </div>
  )
}
