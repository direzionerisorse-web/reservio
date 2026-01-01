// app/admin/settings/page.tsx
'use client'

import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { supabaseBrowser } from '@/lib/supabase/browser'
import AreasWizardStep from '@/app/admin/settings/AreasWizardStep'
import {
  ChevronRight,
  Check,
  AlertCircle,
  Save,
  Trash2,
  Zap,
  Upload,
  ExternalLink,
  Image as ImageIcon,
  Settings as SettingsIcon,
  Clock3,
  Palette,
  BadgeCheck,
  MapPin,
  Globe,
  Users,
  Mail,
  Phone,
  Building2,
  Link2,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  LayoutGrid,
  Plus,
  Edit2,
  X,
} from 'lucide-react'

type WizardStep = 'general' | 'areas' | 'hours' | 'branding' | 'confirm'



type OperatingWindow = { start: string; end: string; cap?: number | null }
type OperatingHours = Partial<Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', OperatingWindow[]>>

type RestaurantRow = {
  id: string
  name: string
  slug: string
  owner_email: string
  default_language: string
  timezone: string
  public_enabled: boolean

  // SLOT DEFAULT (restaurants)
  capacity_per_slot: number | null
  slot_step_minutes: number | null

  // GLOBAL (restaurant_settings) - solo in stato UI
  global_capacity?: number | null

  phone: string | null
  email: string | null
  address: string | null
  city: string | null
  country: string | null
  logo_url: string | null
  cover_url: string | null
  operating_hours: any | null
  closed_weekdays: any | null

  public_place_type?: string | null
  public_tagline?: string | null
  public_display_name?: string | null
}

type RestaurantMini = { id: string; name: string; slug: string; owner_email: string }

type AreaTable = { table_label: string; capacity: number }
type AreaItem = { id: string; name: string; tables?: AreaTable[] }

const STORAGE_BUCKET = 'restaurant-assets'

const DAY_DEFS: Array<{ key: keyof OperatingHours; label: string; idx: number; short: string }> = [
  { key: 'mon', label: 'Lunedì', idx: 1, short: 'Lun' },
  { key: 'tue', label: 'Martedì', idx: 2, short: 'Mar' },
  { key: 'wed', label: 'Mercoledì', idx: 3, short: 'Mer' },
  { key: 'thu', label: 'Giovedì', idx: 4, short: 'Gio' },
  { key: 'fri', label: 'Venerdì', idx: 5, short: 'Ven' },
  { key: 'sat', label: 'Sabato', idx: 6, short: 'Sab' },
  { key: 'sun', label: 'Domenica', idx: 0, short: 'Dom' },
]

const PLACE_TYPES: Array<{ value: string; label: string }> = [
  { value: 'Ristorante', label: 'Ristorante' },
  { value: 'Ristorante&Pizzeria', label: 'Ristorante & Pizzeria' },
  { value: 'Pizzeria', label: 'Pizzeria' },
  { value: 'Wine & Cocktail Bar', label: 'Wine & Cocktail Bar' },
  { value: 'Disco Club', label: 'Disco Club' },
  { value: 'Bistrot', label: 'Bistrot' },
  { value: 'Aperitivi', label: 'Aperitivi' },
]

function cn(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(' ')
}

function slugify(input: string) {
  return (input || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

function safeInt(n: any, fallback: number) {
  const x = Number(n)
  return Number.isFinite(x) ? Math.trunc(x) : fallback
}

function isValidHHMM(v: string) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test((v || '').trim())
}

function normalizeWindow(x: any): OperatingWindow | null {
  const start = String(x?.start || '').trim()
  const end = String(x?.end || '').trim()
  if (!isValidHHMM(start) || !isValidHHMM(end) || end <= start) return null
  const capRaw = x?.cap
  const cap = Number.isFinite(Number(capRaw)) ? Math.trunc(Number(capRaw)) : null
  return { start, end, cap: cap && cap > 0 ? cap : null }
}

function windowsCount(op: OperatingHours) {
  let c = 0
  for (const d of DAY_DEFS) c += op[d.key]?.length || 0
  return c
}

function buildMapsUrl(query: string) {
  const q = (query || '').trim()
  if (!q) return ''
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

function formatClosedDays(closed: number[]) {
  const map = new Map<number, string>([
    [1, 'Lun'],
    [2, 'Mar'],
    [3, 'Mer'],
    [4, 'Gio'],
    [5, 'Ven'],
    [6, 'Sab'],
    [0, 'Dom'],
  ])
  return closed.map((x) => map.get(x) || String(x)).join(', ')
}

function Card({
  title,
  subtitle,
  icon,
  right,
  children,
  tone = 'default',
}: {
  title: string
  subtitle?: string
  icon?: ReactNode
  right?: ReactNode
  children: ReactNode
  tone?: 'default' | 'primary' | 'success' | 'warn'
}) {
  const toneCls =
    tone === 'success'
      ? 'border-emerald-500/20 bg-emerald-500/5'
      : tone === 'warn'
      ? 'border-amber-500/20 bg-amber-500/5'
      : tone === 'primary'
      ? 'border-primary-500/20 bg-primary-500/5'
      : 'border-white/10 bg-white/5'

  return (
    <section className={cn('rounded-[24px] border shadow-2xl', toneCls)}>
      <div className="px-5 py-4 md:px-6 md:py-5 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          {icon ? (
            <div className="mt-0.5 p-2 rounded-2xl bg-neutral-950/35 border border-white/10 text-neutral-200">
              {icon}
            </div>
          ) : null}
          <div className="min-w-0">
            <h3 className="text-white font-extrabold text-lg leading-tight">{title}</h3>
            {subtitle ? <p className="text-sm text-neutral-400 mt-1 leading-relaxed">{subtitle}</p> : null}
          </div>
        </div>
        {right ? <div className="flex-shrink-0">{right}</div> : null}
      </div>
      <div className="px-5 pb-5 md:px-6 md:pb-6">{children}</div>
    </section>
  )
}

type FieldState = 'default' | 'ok' | 'error'

function fieldInputClass(state: FieldState) {
  const base =
    'w-full rounded-2xl bg-neutral-950/35 border px-4 py-3 text-white placeholder-neutral-500 outline-none transition-all focus:ring-2'
  const st =
    state === 'error'
      ? 'border-red-500/35 focus:border-red-400 focus:ring-red-500/15'
      : state === 'ok'
      ? 'border-emerald-500/30 focus:border-emerald-400 focus:ring-emerald-500/15'
      : 'border-white/10 focus:border-primary-500 focus:ring-primary-500/18'
  return cn(base, st)
}

function FieldShell({
  label,
  hint,
  state = 'default',
  leftIcon,
  rightSlot,
  children,
}: {
  label: string
  hint?: string
  state?: FieldState
  leftIcon?: ReactNode
  rightSlot?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-neutral-200">{label}</p>
        {rightSlot ? <div className="flex items-center gap-2">{rightSlot}</div> : null}
      </div>
      <div className="relative">
        {leftIcon ? (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">{leftIcon}</div>
        ) : null}
        <div className={cn(leftIcon ? '[&_*:is(input,select)]:pl-11' : '')}>{children}</div>
      </div>
      {hint ? <p className="text-xs text-neutral-500 leading-relaxed">{hint}</p> : null}
    </div>
  )
}

function StatusChip({ ok, textOk, textBad }: { ok: boolean; textOk: string; textBad: string }) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border',
        ok ? 'bg-emerald-500/12 border-emerald-500/22 text-emerald-200' : 'bg-amber-500/12 border-amber-500/22 text-amber-200'
      )}
    >
      {ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
      <span>{ok ? textOk : textBad}</span>
    </div>
  )
}

function StatTile({
  icon,
  label,
  value,
  sub,
}: {
  icon: ReactNode
  label: string
  value: string
  sub?: string
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-neutral-950/25 p-4 hover:bg-neutral-950/35 transition-colors">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-white/5 border border-white/10 text-neutral-200">{icon}</div>
        <div className="min-w-0">
          <p className="text-xs text-neutral-500">{label}</p>
          <p className="text-base font-extrabold text-white truncate">{value}</p>
          {sub ? <p className="text-xs text-neutral-500 mt-1 truncate">{sub}</p> : null}
        </div>
      </div>
    </div>
  )
}

export default function SettingsPage() {
  const supabase = useMemo(() => supabaseBrowser(), [])

  const [currentStep, setCurrentStep] = useState<WizardStep>('general')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState<'success' | 'error'>('success')

  const [restaurants, setRestaurants] = useState<RestaurantMini[]>([])
  const [activeRestaurantId, setActiveRestaurantId] = useState<string | null>(null)
  const [restaurant, setRestaurant] = useState<RestaurantRow | null>(null)

  const [activeDay, setActiveDay] = useState<keyof OperatingHours>('mon')

  const [newWindow, setNewWindow] = useState<OperatingWindow>({
    start: '19:00',
    end: '23:00',
    cap: 200,
  })

  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)

  const [authUserId, setAuthUserId] = useState<string | null>(null)
  const [authUserEmail, setAuthUserEmail] = useState<string>('')

  const [advancedFieldsUnavailable, setAdvancedFieldsUnavailable] = useState(false)

  // ---------------------------
  // AREE & TAVOLI (Wizard step)
  // ---------------------------
  const [areas, setAreas] = useState<AreaItem[]>([])
  const [areasLoading, setAreasLoading] = useState(false)
  const [areaFormData, setAreaFormData] = useState({ name: '' })
  const [areaTables, setAreaTables] = useState<AreaTable[]>([])
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null)
  const [areaMsg, setAreaMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const showMessage = (msg: string, type: 'success' | 'error' = 'success') => {
    setMessage(msg)
    setMessageType(type)
    window.setTimeout(() => setMessage(''), 3500)
  }

  const getGlobalCap = () => safeInt((restaurant as any)?.global_capacity, 240)
  const getSlotDefaultCap = () => Math.min(safeInt(restaurant?.capacity_per_slot, 200), getGlobalCap())

  async function getAccessToken(): Promise<string | null> {
    try {
      const { data } = await supabase.auth.getSession()
      return data?.session?.access_token || null
    } catch {
      return null
    }
  }

  useEffect(() => {
    void bootstrap()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const bootstrap = async () => {
    setLoading(true)
    try {
      const savedId = typeof window !== 'undefined' ? window.localStorage.getItem('active_restaurant_id') : null

      const { data: sessRes } = await supabase.auth.getSession()
      let user = sessRes?.session?.user ?? null
      if (!user) {
        const { data: userRes, error: userErr } = await supabase.auth.getUser()
        if (userErr) throw userErr
        user = userRes?.user ?? null
      }

      const userEmail = user?.email || null
      const userId = user?.id || null
      setAuthUserId(userId)
      setAuthUserEmail(userEmail || '')

      let minis: RestaurantMini[] = []
      if (userId) {
        const { data: mems, error: memErr } = await supabase
          .from('restaurant_members')
          .select('role, restaurant:restaurant_id(id,name,slug,owner_email)')
          .eq('auth_user_id', userId)

        if (memErr) throw memErr

        minis =
          (mems || [])
            .map((m: any) => m?.restaurant)
            .filter(Boolean)
            .map((r: any) => ({
              id: r.id,
              name: r.name,
              slug: r.slug,
              owner_email: r.owner_email,
            })) || []
      }

      if (!minis.length && userEmail) {
        const { data: list, error: listErr } = await supabase
          .from('restaurants')
          .select('id,name,slug,owner_email')
          .order('created_at', { ascending: true })
          .eq('owner_email', userEmail)

        if (listErr) throw listErr
        minis = (list as RestaurantMini[]) || []
      }

      minis.sort((a, b) => a.name.localeCompare(b.name))
      setRestaurants(minis)

      let idToUse: string | null = null
      if (savedId && minis.some((r) => r.id === savedId)) idToUse = savedId
      else if (minis.length) idToUse = minis[0].id

      setActiveRestaurantId(idToUse)

      if (idToUse) await loadRestaurantById(idToUse)
      else {
        setRestaurant(null)
        showMessage('Nessun locale disponibile per il tuo utente.', 'error')
      }
    } catch (err: any) {
      console.error(err)
      showMessage(`Errore nel caricamento: ${err?.message || JSON.stringify(err) || 'unknown'}`, 'error')
    } finally {
      setLoading(false)
    }
  }

  const baseSelectCols = [
    'id',
    'name',
    'slug',
    'owner_email',
    'default_language',
    'timezone',
    'public_enabled',
    'capacity_per_slot',
    'slot_step_minutes',
    'phone',
    'email',
    'address',
    'city',
    'country',
    'logo_url',
    'cover_url',
    'operating_hours',
    'closed_weekdays',
  ]

  const extraPublicCols = ['public_place_type', 'public_tagline', 'public_display_name']

  const fetchGlobalCapacity = async (restaurantId: string): Promise<number> => {
    try {
      const { data, error } = await supabase
        .from('restaurant_settings')
        .select('global_capacity')
        .eq('restaurant_id', restaurantId)
        .maybeSingle()

      if (error) throw error
      const v = safeInt((data as any)?.global_capacity, 240)
      return v > 0 ? v : 240
    } catch {
      return 240
    }
  }

  const loadRestaurantById = async (id: string) => {
    let data: any = null
    let error: any = null

    ;({ data, error } = await supabase
      .from('restaurants')
      .select([...baseSelectCols, ...extraPublicCols].join(','))
      .eq('id', id)
      .maybeSingle())

    if (error?.code === '42703') {
      setAdvancedFieldsUnavailable(true)
      ;({ data, error } = await supabase.from('restaurants').select(baseSelectCols.join(',')).eq('id', id).maybeSingle())
    }

    if (error) throw error

    const r = (data as RestaurantRow | null) ?? null
    if (!r) throw new Error('Locale non trovato')

    const op = (r.operating_hours as OperatingHours) || {}
    const normalizedOp: OperatingHours = {
      mon: (Array.isArray(op.mon) ? op.mon : []).map(normalizeWindow).filter(Boolean) as OperatingWindow[],
      tue: (Array.isArray(op.tue) ? op.tue : []).map(normalizeWindow).filter(Boolean) as OperatingWindow[],
      wed: (Array.isArray(op.wed) ? op.wed : []).map(normalizeWindow).filter(Boolean) as OperatingWindow[],
      thu: (Array.isArray(op.thu) ? op.thu : []).map(normalizeWindow).filter(Boolean) as OperatingWindow[],
      fri: (Array.isArray(op.fri) ? op.fri : []).map(normalizeWindow).filter(Boolean) as OperatingWindow[],
      sat: (Array.isArray(op.sat) ? op.sat : []).map(normalizeWindow).filter(Boolean) as OperatingWindow[],
      sun: (Array.isArray(op.sun) ? op.sun : []).map(normalizeWindow).filter(Boolean) as OperatingWindow[],
    }

    const cw = Array.isArray(r.closed_weekdays)
      ? (r.closed_weekdays as any[])
          .map((x) => safeInt(x, -1))
          .filter((x) => x >= 0 && x <= 6)
      : []

    const globalCap = await fetchGlobalCapacity(r.id)
    const slotDefaultRaw = Number.isFinite(r.capacity_per_slot as any) ? (r.capacity_per_slot as number) : 200
    const slotDefault = Math.min(safeInt(slotDefaultRaw, 200), Math.max(1, safeInt(globalCap, 240)))

    setRestaurant({
      ...r,
      global_capacity: globalCap,
      capacity_per_slot: slotDefault,
      slot_step_minutes: Number.isFinite(r.slot_step_minutes as any) ? r.slot_step_minutes : 15,
      operating_hours: normalizedOp,
      closed_weekdays: cw,
      public_place_type: r.public_place_type ?? 'Ristorante',
      public_tagline: r.public_tagline ?? null,
      public_display_name: r.public_display_name ?? null,
    })

    setNewWindow((p) => ({ ...p, cap: safeInt(slotDefault, 200) }))

    // reset aree UI quando cambi ristorante
    setAreas([])
    setAreaFormData({ name: '' })
    setAreaTables([])
    setEditingAreaId(null)
    setAreaMsg(null)
  }

  const handleSelectRestaurant = async (id: string) => {
    setActiveRestaurantId(id)
    if (typeof window !== 'undefined') window.localStorage.setItem('active_restaurant_id', id)
    setLoading(true)
    try {
      await loadRestaurantById(id)
      showMessage('Locale caricato')
    } catch (err: any) {
      console.error(err)
      showMessage(`Errore: ${err?.message || JSON.stringify(err) || 'unknown'}`, 'error')
    } finally {
      setLoading(false)
    }
  }

  const opHours: OperatingHours = useMemo(() => {
    const r = restaurant
    if (!r) return { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] }
    return (r.operating_hours as OperatingHours) || { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] }
  }, [restaurant])

  const closedWeekdays: number[] = useMemo(() => {
    const r = restaurant
    if (!r) return []
    return Array.isArray(r.closed_weekdays)
      ? (r.closed_weekdays as any[])
          .map((x) => safeInt(x, -1))
          .filter((x) => x >= 0 && x <= 6)
      : []
  }, [restaurant])

  const totalWindows = useMemo(() => windowsCount(opHours), [opHours])

  const customCapsCount = useMemo(() => {
    const slotDefaultCap = Math.min(
      safeInt(restaurant?.capacity_per_slot, 200),
      safeInt((restaurant as any)?.global_capacity, 240)
    )
    let c = 0
    for (const d of DAY_DEFS) {
      const list = opHours[d.key] || []
      for (const w of list) {
        const cap = safeInt(w.cap ?? 0, 0)
        if (cap > 0 && cap !== slotDefaultCap) c++
      }
    }
    return c
  }, [opHours, restaurant?.capacity_per_slot, (restaurant as any)?.global_capacity])

  const isConfigured = useMemo(() => {
    if (!restaurant) return false
    const nameOk = restaurant.name.trim().length >= 2
    const slugOk = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(restaurant.slug || '')
    const ownerOk = (restaurant.owner_email || '').includes('@')

    const globalCap = safeInt((restaurant as any)?.global_capacity, 0)
    const slotCap = safeInt(restaurant.capacity_per_slot, 0)
    const step = safeInt(restaurant.slot_step_minutes, 0)

    const globalOk = globalCap > 0 && globalCap <= 2000
    const slotOk = slotCap > 0 && slotCap <= 2000 && slotCap <= globalCap
    const stepOk = step >= 5 && step <= 120
    const hoursOk = totalWindows > 0
    return nameOk && slugOk && ownerOk && globalOk && slotOk && stepOk && hoursOk
  }, [restaurant, totalWindows])

  const validations = useMemo(() => {
    const nameOk = !!restaurant?.name && restaurant.name.trim().length >= 2
    const slugOk = !!restaurant?.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(restaurant.slug || '')
    const ownerOk = !!restaurant?.owner_email && (restaurant.owner_email || '').includes('@')

    const globalCap = safeInt((restaurant as any)?.global_capacity, 240)
    const globalOk = globalCap > 0 && globalCap <= 2000

    const slotCap = safeInt(restaurant?.capacity_per_slot, 200)
    const slotOk = slotCap > 0 && slotCap <= 2000 && slotCap <= globalCap

    const step = safeInt(restaurant?.slot_step_minutes, 15)
    const stepOk = step >= 5 && step <= 120

    const hoursOk = totalWindows > 0
    return { nameOk, slugOk, ownerOk, globalOk, slotOk, stepOk, hoursOk }
  }, [restaurant, totalWindows])

  const previewUrl = useMemo(() => {
    const slug = restaurant?.slug?.trim()
    return slug ? `/r/${slug}` : ''
  }, [restaurant?.slug])

  const fullAddress = useMemo(() => {
    const parts: string[] = []
    if (restaurant?.address) parts.push(restaurant.address)
    if (restaurant?.city) parts.push(restaurant.city)
    if (restaurant?.country) parts.push(restaurant.country)
    return parts.filter(Boolean).join(', ')
  }, [restaurant?.address, restaurant?.city, restaurant?.country])

  const mapOpenUrl = useMemo(() => buildMapsUrl(fullAddress), [fullAddress])

  const setField = <K extends keyof RestaurantRow>(key: K, value: RestaurantRow[K]) => {
    setRestaurant((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  const toggleClosedWeekday = (idx: number) => {
    setRestaurant((prev) => {
      if (!prev) return prev
      const cur = Array.isArray(prev.closed_weekdays)
        ? (prev.closed_weekdays as any[])
            .map((x) => safeInt(x, -1))
            .filter((x) => x >= 0 && x <= 6)
        : []
      const next = cur.includes(idx) ? cur.filter((x) => x !== idx) : [...cur, idx]
      return { ...prev, closed_weekdays: next.sort((a, b) => a - b) }
    })
  }

  const addWindow = () => {
    if (!restaurant) return
    const wStart = (newWindow.start || '').trim()
    const wEnd = (newWindow.end || '').trim()

    if (!isValidHHMM(wStart) || !isValidHHMM(wEnd)) {
      showMessage('Orario non valido. Usa il formato HH:MM.', 'error')
      return
    }
    if (wEnd <= wStart) {
      showMessage('La fine deve essere dopo l’inizio.', 'error')
      return
    }

    const globalCap = safeInt((restaurant as any)?.global_capacity, 240)
    const slotDefaultCap = Math.min(safeInt(restaurant.capacity_per_slot, 200), globalCap)

    const capRaw = safeInt(newWindow.cap, slotDefaultCap)
    const cap = Math.min(Math.max(1, capRaw), globalCap)

    const w: OperatingWindow = { start: wStart, end: wEnd, cap }

    setRestaurant((prev) => {
      if (!prev) return prev
      const op = ((prev.operating_hours as OperatingHours) || {}) as OperatingHours
      const list = Array.isArray(op[activeDay]) ? ([...(op[activeDay] as OperatingWindow[])] as OperatingWindow[]) : []
      list.push(w)
      list.sort((a, b) => a.start.localeCompare(b.start))
      return { ...prev, operating_hours: { ...(op as any), [activeDay]: list } }
    })

    showMessage('Fascia aggiunta')
  }

  const updateWindow = (day: keyof OperatingHours, idx: number, patch: Partial<OperatingWindow>) => {
    setRestaurant((prev) => {
      if (!prev) return prev
      const op = ((prev.operating_hours as OperatingHours) || {}) as OperatingHours
      const list = Array.isArray(op[day]) ? ([...(op[day] as OperatingWindow[])] as OperatingWindow[]) : []
      const cur = list[idx]
      if (!cur) return prev
      list[idx] = { ...cur, ...patch }
      list.sort((a, b) => a.start.localeCompare(b.start))
      return { ...prev, operating_hours: { ...(op as any), [day]: list } }
    })
  }

  const deleteWindow = (day: keyof OperatingHours, idx: number) => {
    setRestaurant((prev) => {
      if (!prev) return prev
      const op = ((prev.operating_hours as OperatingHours) || {}) as OperatingHours
      const list = Array.isArray(op[day]) ? ([...(op[day] as OperatingWindow[])] as OperatingWindow[]) : []
      list.splice(idx, 1)
      return { ...prev, operating_hours: { ...(op as any), [day]: list } }
    })
    showMessage('Fascia rimossa')
  }

  // ---------------------------
  // AREE: fetch + CRUD
  // ---------------------------
  const fetchAreas = async () => {
    if (!restaurant?.id) return
    try {
      setAreasLoading(true)
      const token = await getAccessToken()
      const qs = `?restaurant_id=${encodeURIComponent(restaurant.id)}`
      const res = await fetch(`/api/areas${qs}`, {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: 'include',
      })
      const result = await res.json().catch(() => ({} as any))
      setAreas(result.areas || [])
    } catch (err) {
      console.error('Errore caricamento aree:', err)
      setAreaMsg({ type: 'error', text: 'Errore caricamento aree' })
    } finally {
      setAreasLoading(false)
    }
  }

  useEffect(() => {
    if (currentStep === 'areas') void fetchAreas()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, restaurant?.id])

  const addAreaTableRow = () => {
    setAreaTables((p) => [...p, { table_label: '', capacity: 4 }])
  }

  const removeAreaTableRow = (index: number) => {
    setAreaTables((p) => p.filter((_, i) => i !== index))
  }

  const updateAreaTableRow = (index: number, field: keyof AreaTable, value: any) => {
    setAreaTables((p) => {
      const next = [...p]
      next[index] = { ...next[index], [field]: value }
      return next
    })
  }

  const handleSubmitArea = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!restaurant?.id) {
      setAreaMsg({ type: 'error', text: 'Nessun ristorante attivo.' })
      return
    }
    if (!areaFormData.name.trim()) {
      setAreaMsg({ type: 'error', text: "Inserisci il nome dell'area" })
      return
    }
    if (areaTables.length === 0) {
      setAreaMsg({ type: 'error', text: 'Aggiungi almeno un tavolo' })
      return
    }
    for (const t of areaTables) {
      const lbl = String(t.table_label).trim()
      if (!lbl) {
        setAreaMsg({ type: 'error', text: 'Tutti i tavoli devono avere un nome' })
        return
      }
      if (Number(t.capacity) < 1) {
        setAreaMsg({ type: 'error', text: 'Capienza deve essere almeno 1' })
        return
      }
    }

    try {
      const token = await getAccessToken()
      const method = editingAreaId ? 'PUT' : 'POST'
      const cleanTables = areaTables.map((t) => ({
        table_label: String(t.table_label).trim(),
        capacity: Number(t.capacity) || 1,
      }))

      const body = editingAreaId
        ? { id: editingAreaId, ...areaFormData, tables: cleanTables, restaurant_id: restaurant.id }
        : { ...areaFormData, tables: cleanTables, restaurant_id: restaurant.id }

      const res = await fetch('/api/areas', {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify(body),
      })

      const result = await res.json().catch(() => ({} as any))
      if (result.ok || result.success) {
        setAreaMsg({ type: 'success', text: result.message || 'Operazione completata' })
        setAreaFormData({ name: '' })
        setAreaTables([])
        setEditingAreaId(null)
        await fetchAreas()
        window.setTimeout(() => setAreaMsg(null), 2500)
      } else {
        setAreaMsg({ type: 'error', text: result.error || 'Errore' })
      }
    } catch (err) {
      console.error('Errore:', err)
      setAreaMsg({ type: 'error', text: 'Errore server' })
    }
  }

  const handleEditArea = (area: AreaItem) => {
    setEditingAreaId(area.id)
    setAreaFormData({ name: area.name })
    setAreaTables(area.tables || [])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDeleteArea = async (id: string) => {
    if (!restaurant?.id) {
      setAreaMsg({ type: 'error', text: 'Nessun ristorante attivo.' })
      return
    }
    if (!confirm("Sei sicuro? Eliminerai l'area e TUTTI i tavoli collegati!")) return

    try {
      const token = await getAccessToken()
      const res = await fetch(`/api/areas?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: 'include',
      })
      const result = await res.json().catch(() => ({} as any))
      if (result.ok || result.success) {
        setAreaMsg({ type: 'success', text: result.message || 'Eliminata' })
        await fetchAreas()
        window.setTimeout(() => setAreaMsg(null), 2500)
      } else {
        setAreaMsg({ type: 'error', text: result.error || 'Errore eliminazione' })
      }
    } catch (err) {
      console.error('Errore eliminazione:', err)
      setAreaMsg({ type: 'error', text: 'Errore eliminazione' })
    }
  }

  const handleCancelAreaEdit = () => {
    setEditingAreaId(null)
    setAreaFormData({ name: '' })
    setAreaTables([])
  }

  // ---------------------------
  // SAVE
  // ---------------------------
  const saveRestaurant = async () => {
    if (!restaurant?.id) {
      showMessage('Seleziona un locale prima di salvare.', 'error')
      return
    }

    setSaving(true)
    try {
      const globalCap = safeInt((restaurant as any)?.global_capacity, 240)
      const slotDefaultCap = Math.min(safeInt(restaurant.capacity_per_slot, 200), globalCap)

      const payloadWithAdvanced = {
        name: restaurant.name.trim(),
        slug: (restaurant.slug || '').trim(),
        owner_email: (restaurant.owner_email || '').trim(),
        default_language: restaurant.default_language || 'it',
        timezone: restaurant.timezone || 'Europe/Rome',
        public_enabled: !!restaurant.public_enabled,

        // restaurants = SLOT DEFAULT
        capacity_per_slot: slotDefaultCap,
        slot_step_minutes: safeInt(restaurant.slot_step_minutes, 15),

        phone: restaurant.phone || null,
        email: restaurant.email || null,
        address: restaurant.address || null,
        city: restaurant.city || null,
        country: restaurant.country || null,
        logo_url: restaurant.logo_url || null,
        cover_url: restaurant.cover_url || null,
        operating_hours: (restaurant.operating_hours as OperatingHours) || {},
        closed_weekdays: Array.isArray(restaurant.closed_weekdays) ? restaurant.closed_weekdays : [],

        public_place_type: (restaurant.public_place_type || 'Ristorante') as any,
        public_tagline: restaurant.public_tagline?.trim() || null,
        public_display_name: restaurant.public_display_name?.trim() || null,
      }

      if (!payloadWithAdvanced.name || payloadWithAdvanced.name.length < 2) {
        showMessage('Inserisci un nome valido.', 'error')
        return
      }
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(payloadWithAdvanced.slug)) {
        showMessage('Slug non valido.', 'error')
        return
      }
      if (!payloadWithAdvanced.owner_email.includes('@')) {
        showMessage('Inserisci una email proprietario valida.', 'error')
        return
      }

      if (globalCap <= 0 || globalCap > 2000) {
        showMessage('Capienza globale non valida.', 'error')
        return
      }
      if (slotDefaultCap <= 0 || slotDefaultCap > 2000 || slotDefaultCap > globalCap) {
        showMessage('Capienza per slot non valida (deve essere <= capienza globale).', 'error')
        return
      }

      let { data, error } = await supabase
        .from('restaurants')
        .update(payloadWithAdvanced as any)
        .eq('id', restaurant.id)
        .select('*')
        .maybeSingle()

      if (error?.code === '42703') {
        setAdvancedFieldsUnavailable(true)
        const payloadBase: any = { ...payloadWithAdvanced }
        delete payloadBase.public_place_type
        delete payloadBase.public_tagline
        delete payloadBase.public_display_name
        ;({ data, error } = await supabase.from('restaurants').update(payloadBase).eq('id', restaurant.id).select('*').maybeSingle())
      }

      if (error) throw error

      // Upsert/insert restaurant_settings.global_capacity
      const { data: existing, error: sSelErr } = await supabase
        .from('restaurant_settings')
        .select('id')
        .eq('restaurant_id', restaurant.id)
        .maybeSingle()

      if (sSelErr) throw sSelErr

      if (existing?.id) {
        const { error: sUpdErr } = await supabase
          .from('restaurant_settings')
          .update({
            global_capacity: globalCap,
            updated_at: new Date().toISOString(),
          } as any)
          .eq('restaurant_id', restaurant.id)

        if (sUpdErr) throw sUpdErr
      } else {
        const { error: sInsErr } = await supabase
          .from('restaurant_settings')
          .insert({
            restaurant_id: restaurant.id,
            global_capacity: globalCap,
            updated_at: new Date().toISOString(),
          } as any)

        if (sInsErr) throw sInsErr
      }

      await loadRestaurantById(restaurant.id)
      showMessage('Impostazioni salvate!', 'success')
    } catch (err: any) {
      console.error(err)
      showMessage(`Errore nel salvataggio: ${err?.message || JSON.stringify(err) || 'unknown'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  const uploadAsset = async (kind: 'logo' | 'cover') => {
    if (!restaurant?.id) {
      showMessage('Seleziona un locale prima di caricare un’immagine.', 'error')
      return
    }

    const file = kind === 'logo' ? logoFile : coverFile
    if (!file) {
      showMessage('Seleziona un file prima di caricare.', 'error')
      return
    }

    const maxBytes = kind === 'logo' ? 2 * 1024 * 1024 : 4 * 1024 * 1024
    if (file.size > maxBytes) {
      showMessage(`File troppo grande. Max ${kind === 'logo' ? '2MB' : '4MB'}.`, 'error')
      return
    }
    if (!/^image\/(png|jpeg|jpg|webp)$/.test(file.type)) {
      showMessage('Formato non supportato. Usa PNG, JPG o WEBP.', 'error')
      return
    }

    const ext = file.type.includes('png') ? 'png' : file.type.includes('webp') ? 'webp' : 'jpg'
    const path = `restaurants/${restaurant.id}/${kind}.${ext}`

    setSaving(true)
    try {
      const { error: upErr } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
        upsert: true,
        contentType: file.type,
      })
      if (upErr) throw upErr

      const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path)
      const publicUrl = pub?.publicUrl || null
      if (!publicUrl) throw new Error('URL immagine non disponibile')

      const patch: Partial<RestaurantRow> = kind === 'logo' ? { logo_url: publicUrl } : { cover_url: publicUrl }
      const { error: uErr } = await supabase.from('restaurants').update(patch).eq('id', restaurant.id)
      if (uErr) throw uErr

      setRestaurant((prev) => (prev ? { ...prev, ...patch } : prev))
      showMessage(kind === 'logo' ? 'Logo aggiornato' : 'Cover aggiornata', 'success')
    } catch (err: any) {
      console.error(err)
      showMessage(`Upload fallito: ${err?.message || JSON.stringify(err) || 'unknown'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  const clearAsset = async (kind: 'logo' | 'cover') => {
    if (!restaurant?.id) return
    setSaving(true)
    try {
      const patch: Partial<RestaurantRow> = kind === 'logo' ? { logo_url: null } : { cover_url: null }
      const { error } = await supabase.from('restaurants').update(patch).eq('id', restaurant.id)
      if (error) throw error
      setRestaurant((p) => (p ? { ...p, ...patch } : p))
      showMessage(kind === 'logo' ? 'Logo rimosso' : 'Cover rimossa', 'success')
    } catch (e: any) {
      console.error(e)
      showMessage(`Errore: ${e?.message || JSON.stringify(e) || 'unknown'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  const steps: Array<{ key: WizardStep; label: string; icon: ReactNode }> = [
    { key: 'general', label: 'Profilo', icon: <SettingsIcon className="w-4 h-4" /> },
    { key: 'hours', label: 'Orari', icon: <Clock3 className="w-4 h-4" /> },
    { key: 'areas', label: 'Aree & Tavoli', icon: <LayoutGrid className="w-4 h-4" /> },
    { key: 'branding', label: 'Brand', icon: <Palette className="w-4 h-4" /> },
    { key: 'confirm', label: 'Conferma', icon: <BadgeCheck className="w-4 h-4" /> },
  ]

  const keys = steps.map((s) => s.key)
  const stepIndex = keys.indexOf(currentStep)
  const progressPct = Math.max(0, Math.min(100, ((stepIndex + 1) / steps.length) * 100))

  const canGoBack = currentStep !== 'general'
  const canGoNext = currentStep !== 'confirm'
  const goBack = () => {
    const idx = keys.indexOf(currentStep)
    if (idx > 0) setCurrentStep(keys[idx - 1] as WizardStep)
  }
  const goNext = () => {
    const idx = keys.indexOf(currentStep)
    if (idx < keys.length - 1) setCurrentStep(keys[idx + 1] as WizardStep)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-neutral-950 via-slate-950 to-neutral-950 flex items-center justify-center p-8 text-white">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-3xl border border-white/10 bg-white/5">
            <Loader2 className="w-7 h-7 animate-spin text-primary-200" />
          </div>
          <p className="text-neutral-400 mt-4">Caricamento impostazioni...</p>
        </div>
      </div>
    )
  }

  const bannerTone =
    messageType === 'success'
      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200'
      : 'bg-red-500/10 border-red-500/20 text-red-200'

  return (
    <div className="min-h-screen text-white bg-gradient-to-br from-neutral-950 via-slate-950 to-neutral-950">
      {/* Ambient */}
      <div className="pointer-events-none fixed inset-0 opacity-70">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.08),transparent_60%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_top,black_18%,transparent_62%)]" />
        <div className="absolute -top-40 -left-40 w-[560px] h-[560px] rounded-full bg-primary-500/10 blur-3xl" />
        <div className="absolute -bottom-48 -right-40 w-[560px] h-[560px] rounded-full bg-secondary-500/10 blur-3xl" />
      </div>

      <div className="relative max-w-6xl mx-auto px-6 py-8">
        {/* HEADER */}
        <div className="rounded-[28px] border border-white/10 bg-white/5 shadow-2xl overflow-hidden">
          <div className="p-6 md:p-8">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-gradient-to-br from-primary-600/35 to-secondary-600/25 border border-white/10 shadow-lg">
                    <Zap className="w-6 h-6 text-primary-200" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-3xl md:text-4xl font-extrabold bg-gradient-to-r from-primary-200 via-secondary-200 to-primary-200 bg-clip-text text-transparent">
                      Settings
                    </h1>
                    <p className="text-neutral-400 mt-1">Wizard pulito: poche cose per pagina, zero confusione.</p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <StatusChip ok={!!restaurant && isConfigured} textOk="READY" textBad="SETUP" />

                  {previewUrl ? (
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl border border-white/15 bg-white/7 hover:bg-white/12 transition-all text-sm font-semibold"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Apri pagina pubblica
                    </a>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl border border-white/10 bg-white/5 text-sm text-neutral-500">
                      <EyeOff className="w-4 h-4" />
                      Pagina pubblica non pronta
                    </div>
                  )}

                  {advancedFieldsUnavailable ? (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/10 bg-white/5 text-xs text-neutral-300">
                      <Globe className="w-4 h-4 text-neutral-400" />
                      Alcune opzioni pubbliche non disponibili (schema)
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="w-full lg:w-[420px]">
                <div className="rounded-[24px] border border-white/10 bg-neutral-950/35 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-neutral-300" />
                      <p className="text-sm font-semibold text-neutral-200">Locale attivo</p>
                    </div>
                    <div
                      className={cn(
                        'px-3 py-1 rounded-full text-xs font-semibold border',
                        isConfigured
                          ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-200'
                          : 'bg-amber-500/15 border-amber-500/25 text-amber-200'
                      )}
                    >
                      {isConfigured ? 'READY' : 'SETUP'}
                    </div>
                  </div>

                  <div className="mt-3 space-y-3">
                    <select
                      value={activeRestaurantId || ''}
                      onChange={(e) => handleSelectRestaurant(e.target.value)}
                      className={cn(fieldInputClass('default'), 'py-3')}
                      style={{ colorScheme: 'dark' }}
                    >
                      {!restaurants.length && <option value="">Nessun locale</option>}
                      {restaurants.map((r) => (
                        <option key={r.id} value={r.id} className="bg-neutral-950 text-white">
                          {r.name} ({r.slug})
                        </option>
                      ))}
                    </select>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                        <p className="text-[11px] text-neutral-500">Cap globale</p>
                        <p className="text-sm font-extrabold text-white">{safeInt((restaurant as any)?.global_capacity, 240)} pax</p>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                        <p className="text-[11px] text-neutral-500">Cap slot</p>
                        <p className="text-sm font-extrabold text-white">{safeInt(restaurant?.capacity_per_slot, 200)} pax</p>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                        <p className="text-[11px] text-neutral-500">Fasce</p>
                        <p className="text-sm font-extrabold text-white">{totalWindows}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Progress */}
            <div className="mt-6">
              <div className="h-2 rounded-full bg-white/5 border border-white/10 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-primary-500 to-secondary-500" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            {/* Stepper ORIZZONTALE */}
            <div className="mt-5 grid grid-cols-2 md:grid-cols-5 gap-2">
              {steps.map((s, idx) => {
                const isActive = currentStep === s.key
                const isDone = idx < stepIndex
                return (
                  <button
                    key={s.key}
                    onClick={() => setCurrentStep(s.key)}
                    className={cn(
                      'rounded-2xl border px-4 py-3 text-left transition-all',
                      isActive
                        ? 'bg-gradient-to-br from-primary-600/20 to-secondary-600/15 border-white/15 shadow-lg shadow-primary-500/10'
                        : 'bg-white/5 border-white/10 hover:border-primary-500/25 hover:bg-white/7'
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            'inline-flex items-center justify-center w-7 h-7 rounded-xl border',
                            isDone
                              ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-200'
                              : isActive
                              ? 'bg-primary-500/15 border-primary-500/25 text-primary-200'
                              : 'bg-white/5 border-white/10 text-neutral-300'
                          )}
                        >
                          {isDone ? <Check className="w-4 h-4" /> : s.icon}
                        </span>
                        <span className={cn('text-sm font-semibold truncate', isActive ? 'text-white' : 'text-neutral-200')}>
                          {s.label}
                        </span>
                      </div>
                      <ChevronRight className={cn('w-4 h-4', isActive ? 'text-primary-200' : 'text-neutral-500')} />
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Message banner */}
            {message ? (
              <div className="mt-5">
                <div className={cn('p-4 rounded-2xl border', bannerTone)}>
                  <p className="font-semibold">{message}</p>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* CONTENT */}
        <div className="mt-8 space-y-6">
          {!restaurant ? (
            <Card title="Nessun locale selezionato" subtitle="Seleziona un locale per iniziare." icon={<AlertCircle className="w-5 h-5" />}>
              <div className="text-neutral-300">Apri il selettore in alto e scegli il locale da configurare.</div>
            </Card>
          ) : (
            <>
              {/* GENERAL */}
              {currentStep === 'general' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    <Card
                      title="Identità"
                      subtitle="Nome, slug e pubblicazione."
                      icon={<Building2 className="w-5 h-5" />}
                      right={
                        <button
                          onClick={() => setField('public_enabled', (!restaurant.public_enabled) as any)}
                          className={cn(
                            'px-4 py-2 rounded-2xl font-semibold transition-all border',
                            restaurant.public_enabled
                              ? 'bg-emerald-600/25 border-emerald-500/25 text-emerald-200'
                              : 'bg-white/7 border-white/15 text-neutral-200 hover:bg-white/12'
                          )}
                        >
                          {restaurant.public_enabled ? (
                            <span className="inline-flex items-center gap-2">
                              <Eye className="w-4 h-4" /> Pubblica ON
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-2">
                              <EyeOff className="w-4 h-4" /> Pubblica OFF
                            </span>
                          )}
                        </button>
                      }
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <FieldShell label="Nome" state={validations.nameOk ? 'ok' : 'error'} leftIcon={<Building2 className="w-4 h-4" />}>
                          <input
                            type="text"
                            value={restaurant.name}
                            onChange={(e) => setField('name', e.target.value)}
                            placeholder="Es. Solstitium"
                            className={fieldInputClass(validations.nameOk ? 'ok' : 'error')}
                          />
                        </FieldShell>

                        <FieldShell label="Slug (URL)" hint={`URL: /r/${restaurant.slug || '[slug]'}`} state={validations.slugOk ? 'ok' : 'error'} leftIcon={<Link2 className="w-4 h-4" />}>
                          <input
                            type="text"
                            value={restaurant.slug}
                            onChange={(e) => setField('slug', slugify(e.target.value) as any)}
                            placeholder="es. solstitium"
                            className={fieldInputClass(validations.slugOk ? 'ok' : 'error')}
                          />
                        </FieldShell>

                        <FieldShell label="Tipo locale" state="default" leftIcon={<Globe className="w-4 h-4" />}>
                          <select
                            value={restaurant.public_place_type || 'Ristorante'}
                            onChange={(e) => setField('public_place_type', e.target.value as any)}
                            className={fieldInputClass('default')}
                            style={{ colorScheme: 'dark' }}
                          >
                            {PLACE_TYPES.map((p) => (
                              <option key={p.value} value={p.value} className="bg-neutral-950 text-white">
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </FieldShell>

                        <FieldShell label="Email proprietario" state={validations.ownerOk ? 'ok' : 'error'} leftIcon={<Mail className="w-4 h-4" />}>
                          <input
                            type="email"
                            value={restaurant.owner_email}
                            onChange={(e) => setField('owner_email', e.target.value)}
                            placeholder="owner@ristorante.it"
                            className={fieldInputClass(validations.ownerOk ? 'ok' : 'error')}
                          />
                        </FieldShell>

                        <div className="md:col-span-2">
                          <FieldShell label="Tagline (opzionale)" state="default" leftIcon={<BadgeCheck className="w-4 h-4" />}>
                            <input
                              type="text"
                              value={restaurant.public_tagline || ''}
                              onChange={(e) => setField('public_tagline', e.target.value as any)}
                              placeholder='Es. "Wine & Cocktail Bar • Pizzeria Ristorante"'
                              className={fieldInputClass('default')}
                            />
                          </FieldShell>
                        </div>
                      </div>
                    </Card>

                    <Card title="Capienze & slot" subtitle="Globale, slot default e step orari." icon={<Users className="w-5 h-5" />}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <FieldShell label="Capienza globale (pax)" state={validations.globalOk ? 'ok' : 'error'} leftIcon={<Users className="w-4 h-4" />}>
                          <input
                            type="number"
                            value={safeInt((restaurant as any)?.global_capacity, 240)}
                            onChange={(e) => {
                              const v = Math.max(1, safeInt(e.target.value, 240))
                              setField('global_capacity', v as any)
                              // clamp slot se supera
                              const slot = safeInt(restaurant.capacity_per_slot, 200)
                              if (slot > v) setField('capacity_per_slot', v as any)
                            }}
                            className={fieldInputClass(validations.globalOk ? 'ok' : 'error')}
                          />
                        </FieldShell>

                        <FieldShell label="Capienza per slot (default)" state={validations.slotOk ? 'ok' : 'error'} leftIcon={<Users className="w-4 h-4" />}>
                          <input
                            type="number"
                            value={safeInt(restaurant.capacity_per_slot, 200)}
                            onChange={(e) => {
                              const global = getGlobalCap()
                              const v = Math.min(Math.max(1, safeInt(e.target.value, 200)), global)
                              setField('capacity_per_slot', v as any)
                            }}
                            className={fieldInputClass(validations.slotOk ? 'ok' : 'error')}
                          />
                        </FieldShell>

                        <FieldShell label="Step orari (min)" state={validations.stepOk ? 'ok' : 'error'} leftIcon={<Clock3 className="w-4 h-4" />}>
                          <input
                            type="number"
                            value={safeInt(restaurant.slot_step_minutes, 15)}
                            onChange={(e) => setField('slot_step_minutes', safeInt(e.target.value, 15) as any)}
                            className={fieldInputClass(validations.stepOk ? 'ok' : 'error')}
                          />
                        </FieldShell>

                        <div className="rounded-2xl border border-white/10 bg-neutral-950/25 p-4">
                          <p className="text-white font-semibold">Nota pratica</p>
                          <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                            La capienza per slot non può superare la capienza globale.
                          </p>
                        </div>
                      </div>
                    </Card>
                  </div>

                  <Card
                    title="Contatti & posizione"
                    subtitle="Telefono, email e indirizzo (utile per Maps)."
                    icon={<MapPin className="w-5 h-5" />}
                    right={
                      <a
                        href={mapOpenUrl || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className={cn(
                          'inline-flex items-center gap-2 px-4 py-2 rounded-2xl border font-semibold transition-all text-sm',
                          mapOpenUrl ? 'bg-white/7 hover:bg-white/12 border-white/15' : 'bg-white/5 border-white/10 text-neutral-500 pointer-events-none'
                        )}
                      >
                        <ExternalLink className="w-4 h-4" />
                        Apri mappa
                      </a>
                    }
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <FieldShell label="Telefono" state="default" leftIcon={<Phone className="w-4 h-4" />}>
                        <input
                          type="text"
                          value={restaurant.phone || ''}
                          onChange={(e) => setField('phone', e.target.value as any)}
                          placeholder="+39..."
                          className={fieldInputClass('default')}
                        />
                      </FieldShell>

                      <FieldShell label="Email contatto" state="default" leftIcon={<Mail className="w-4 h-4" />}>
                        <input
                          type="email"
                          value={restaurant.email || ''}
                          onChange={(e) => setField('email', e.target.value as any)}
                          placeholder="info@..."
                          className={fieldInputClass('default')}
                        />
                      </FieldShell>

                      <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-5">
                        <div className="md:col-span-2">
                          <FieldShell label="Indirizzo" state="default" leftIcon={<MapPin className="w-4 h-4" />}>
                            <input
                              type="text"
                              value={restaurant.address || ''}
                              onChange={(e) => setField('address', e.target.value as any)}
                              placeholder="Via..."
                              className={fieldInputClass('default')}
                            />
                          </FieldShell>
                        </div>
                        <FieldShell label="Città" state="default" leftIcon={<MapPin className="w-4 h-4" />}>
                          <input
                            type="text"
                            value={restaurant.city || ''}
                            onChange={(e) => setField('city', e.target.value as any)}
                            placeholder="Cagliari"
                            className={fieldInputClass('default')}
                          />
                        </FieldShell>
                      </div>

                      <FieldShell label="Paese" state="default" leftIcon={<Globe className="w-4 h-4" />}>
                        <input
                          type="text"
                          value={restaurant.country || ''}
                          onChange={(e) => setField('country', e.target.value as any)}
                          placeholder="Italia"
                          className={fieldInputClass('default')}
                        />
                      </FieldShell>
                    </div>
                  </Card>
                </div>
              )}

              {/* HOURS */}
              {currentStep === 'hours' && (
                <Card
                  title="Orari & chiusure"
                  subtitle="Fasce multiple per giorno con cap dedicata (picchi)."
                  icon={<Clock3 className="w-5 h-5" />}
                  right={
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/10 bg-white/5 text-xs text-neutral-300">
                      <span className="text-neutral-500">Fasce</span>
                      <span className="font-extrabold text-white">{totalWindows}</span>
                    </div>
                  }
                >
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-1 space-y-6">
                      <div className="rounded-2xl border border-white/10 bg-neutral-950/25 p-5">
                        <p className="text-white font-semibold">Chiusura settimanale</p>
                        <p className="text-xs text-neutral-500 mt-1">I giorni selezionati risultano chiusi.</p>
                        <div className="grid grid-cols-4 md:grid-cols-7 gap-2 mt-4">
                          {DAY_DEFS.map((d) => {
                            const on = closedWeekdays.includes(d.idx)
                            return (
                              <button
  key={d.key}
  onClick={() => toggleClosedWeekday(d.idx)}
  className={`h-11 w-full rounded-xl inline-flex items-center justify-center text-[13px] font-semibold leading-none transition-all ${
    on
      ? 'bg-red-600/80 text-white shadow-lg shadow-red-500/20'
      : 'bg-white/5 border border-white/10 text-neutral-300 hover:border-primary-500/30 hover:bg-white/7'
  }`}
  title={d.label}
>
  <span className="relative top-[0.5px]">{d.short}</span>
</button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-neutral-950/25 p-5">
                        <p className="text-white font-semibold">Giorno attivo</p>
                        <div className="grid grid-cols-2 gap-2 mt-4">
                          {DAY_DEFS.map((d) => (
                            <button
                              key={d.key}
                              onClick={() => setActiveDay(d.key)}
                              className={cn(
                                'px-3 py-2 rounded-xl text-sm font-semibold transition-all border',
                                activeDay === d.key
                                  ? 'bg-gradient-to-r from-primary-600/60 to-secondary-600/60 text-white border-white/10'
                                  : 'bg-white/5 border-white/10 text-neutral-300 hover:border-primary-500/30 hover:bg-white/7'
                              )}
                            >
                              {d.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-neutral-950/25 p-5">
                        <p className="text-white font-semibold">Aggiungi fascia</p>
                        <p className="text-xs text-neutral-500 mt-1">Tip: per includere 21:00, metti fine 21:15.</p>

                        <div className="grid grid-cols-2 gap-3 mt-5">
                          <div>
                            <label className="block text-xs text-neutral-300 mb-1">Inizio</label>
                            <input
                              type="time"
                              value={newWindow.start}
                              onChange={(e) => setNewWindow((p) => ({ ...p, start: e.target.value }))}
                              className={cn(fieldInputClass('default'), 'px-3 py-2 rounded-xl')}
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-neutral-300 mb-1">Fine</label>
                            <input
                              type="time"
                              value={newWindow.end}
                              onChange={(e) => setNewWindow((p) => ({ ...p, end: e.target.value }))}
                              className={cn(fieldInputClass('default'), 'px-3 py-2 rounded-xl')}
                            />
                          </div>
                        </div>

                        <div className="mt-4">
                          <label className="block text-xs text-neutral-300 mb-1">Capienza fascia (pax)</label>
                          <input
                            type="number"
                            min={1}
                            max={2000}
                            value={safeInt(newWindow.cap, getSlotDefaultCap())}
                            onChange={(e) => {
                              const globalCap = getGlobalCap()
                              const slotDefault = getSlotDefaultCap()
                              const v = Math.min(safeInt(e.target.value, slotDefault), globalCap)
                              setNewWindow((p) => ({ ...p, cap: v }))
                            }}
                            className={cn(fieldInputClass('default'), 'px-3 py-2 rounded-xl')}
                          />
                        </div>

                        <button
                          onClick={addWindow}
                          className="mt-5 w-full px-4 py-3 rounded-2xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-semibold transition-all"
                        >
                          + Aggiungi fascia
                        </button>
                      </div>
                    </div>

                    <div className="lg:col-span-2">
                      <div className="rounded-2xl border border-white/10 bg-neutral-950/25 p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-white font-semibold">Fasce del giorno</p>
                            <p className="text-xs text-neutral-500 mt-1">Override cap: {customCapsCount}</p>
                          </div>
                          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-neutral-300">
                            {DAY_DEFS.find((d) => d.key === activeDay)?.label}
                          </span>
                        </div>

                        <div className="mt-5 space-y-4">
                          {(opHours[activeDay] || []).map((w, idx) => {
                            const globalCap = safeInt((restaurant as any)?.global_capacity, 240)
                            const slotDefault = Math.min(safeInt(restaurant.capacity_per_slot, 200), globalCap)
                            const effectiveCapRaw = safeInt(w.cap ?? slotDefault, slotDefault)
                            const effectiveCap = Math.min(effectiveCapRaw, globalCap)

                            return (
                              <div
                                key={`${activeDay}-${idx}`}
                                className="rounded-2xl border border-white/10 bg-white/5 p-5 hover:border-primary-500/25 transition-all"
                              >
                                <div className="flex items-start justify-between gap-4">
                                  <div className="min-w-0">
                                    <span className="px-3 py-1 rounded-full bg-neutral-950/35 border border-white/10 text-white text-sm font-semibold font-mono">
                                      {w.start} → {w.end}
                                    </span>
                                  </div>

                                  <button
                                    onClick={() => deleteWindow(activeDay, idx)}
                                    className="p-2 hover:bg-red-500/20 rounded-xl transition-colors border border-transparent hover:border-red-500/20"
                                    title="Elimina fascia"
                                  >
                                    <Trash2 className="w-5 h-5 text-red-300" />
                                  </button>
                                </div>

                                <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                                  <div>
                                    <label className="block text-xs text-neutral-300 mb-1">Inizio</label>
                                    <input
                                      type="time"
                                      value={w.start}
                                      onChange={(e) => updateWindow(activeDay, idx, { start: e.target.value })}
                                      className={cn(fieldInputClass('default'), 'px-3 py-2 rounded-xl')}
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs text-neutral-300 mb-1">Fine</label>
                                    <input
                                      type="time"
                                      value={w.end}
                                      onChange={(e) => updateWindow(activeDay, idx, { end: e.target.value })}
                                      className={cn(fieldInputClass('default'), 'px-3 py-2 rounded-xl')}
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs text-neutral-300 mb-1">Cap (pax)</label>
                                    <input
                                      type="number"
                                      min={1}
                                      max={2000}
                                      value={effectiveCap}
                                      onChange={(e) => {
                                        const global = safeInt((restaurant as any)?.global_capacity, 240)
                                        const slotDef = Math.min(safeInt(restaurant.capacity_per_slot, 200), global)
                                        const v = Math.min(safeInt(e.target.value, slotDef), global)
                                        updateWindow(activeDay, idx, { cap: v })
                                      }}
                                      className={cn(fieldInputClass('default'), 'px-3 py-2 rounded-xl')}
                                    />
                                  </div>
                                </div>
                              </div>
                            )
                          })}

                          {(opHours[activeDay] || []).length === 0 && (
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center text-neutral-400">
                              Nessuna fascia impostata. Aggiungi una fascia dal pannello a sinistra.
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {/* AREAS */}
              {currentStep === 'areas' && (
                <Card
                  title="Aree & Tavoli"
                  subtitle="Crea aree e tavoli (nome + capienza)."
                  icon={<LayoutGrid className="w-5 h-5" />}
                  right={
                    <button
                      onClick={() => fetchAreas()}
                      className="px-4 py-2 rounded-2xl border border-white/15 bg-white/7 hover:bg-white/12 transition-all text-sm font-semibold"
                      disabled={areasLoading}
                    >
                      {areasLoading ? 'Aggiorno...' : 'Ricarica'}
                    </button>
                  }
                >
                  {areaMsg ? (
                    <div
                      className={cn(
                        'mb-5 p-4 rounded-2xl border flex items-center gap-3',
                        areaMsg.type === 'success'
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200'
                          : 'bg-red-500/10 border-red-500/20 text-red-200'
                      )}
                    >
                      {areaMsg.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                      <span className="font-semibold">{areaMsg.text}</span>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* FORM */}
                    <div className="lg:col-span-1">
                      <div className="rounded-2xl border border-white/10 bg-neutral-950/25 p-5">
                        <div className="flex items-center justify-between gap-3">
                          <h3 className="text-white font-semibold flex items-center gap-2">
                            <Plus className="w-5 h-5 text-primary-200" />
                            {editingAreaId ? 'Modifica Area' : 'Nuova Area'}
                          </h3>
                          {editingAreaId ? (
                            <button
                              onClick={handleCancelAreaEdit}
                              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10"
                              title="Annulla modifica"
                              type="button"
                            >
                              <X className="w-4 h-4 text-neutral-300" />
                            </button>
                          ) : null}
                        </div>

                        <form onSubmit={handleSubmitArea} className="mt-4 space-y-4">
                          <div>
                            <label className="block text-sm font-semibold text-neutral-200 mb-2">Nome Area *</label>
                            <input
                              type="text"
                              value={areaFormData.name}
                              onChange={(e) => setAreaFormData({ name: e.target.value })}
                              placeholder="Es. Sala, Terrazza..."
                              className={fieldInputClass('default')}
                            />
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-3">
                              <label className="text-sm font-semibold text-neutral-200">Tavoli ({areaTables.length})</label>
                              <button
                                type="button"
                                onClick={addAreaTableRow}
                                className="text-xs px-3 py-1.5 bg-primary-500/20 hover:bg-primary-500/30 text-primary-200 rounded-xl border border-primary-500/20 transition-all"
                              >
                                + Tavolo
                              </button>
                            </div>

                            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                              {areaTables.map((table, idx) => (
                                <div key={idx} className="flex gap-2 items-end">
                                  <div className="flex-1">
                                    <input
                                      type="text"
                                      placeholder="Nome tavolo"
                                      value={table.table_label}
                                      onChange={(e) => updateAreaTableRow(idx, 'table_label', e.target.value)}
                                      className={cn(fieldInputClass('default'), 'rounded-xl px-3 py-2 text-sm')}
                                    />
                                  </div>
                                  <div className="w-20">
                                    <input
                                      type="number"
                                      min="1"
                                      max="40"
                                      placeholder="Cap"
                                      value={table.capacity}
                                      onChange={(e) => updateAreaTableRow(idx, 'capacity', parseInt(e.target.value) || 1)}
                                      className={cn(fieldInputClass('default'), 'rounded-xl px-2 py-2 text-sm')}
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => removeAreaTableRow(idx)}
                                    className="p-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-200 transition-all border border-red-500/20"
                                    title="Rimuovi tavolo"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              ))}

                              {areaTables.length === 0 ? (
                                <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-neutral-400">
                                  Nessun tavolo. Aggiungi almeno 1 tavolo per creare l’area.
                                </div>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex gap-2 pt-2">
                            <button
                              type="submit"
                              className="flex-1 px-4 py-3 rounded-2xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-semibold transition-all"
                            >
                              {editingAreaId ? 'Aggiorna' : 'Crea'}
                            </button>

                            {editingAreaId ? (
                              <button
                                type="button"
                                onClick={handleCancelAreaEdit}
                                className="flex-1 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all"
                              >
                                Annulla
                              </button>
                            ) : null}
                          </div>
                        </form>
                      </div>
                    </div>

                    {/* LIST */}
                    <div className="lg:col-span-2">
                      <div className="space-y-3">
                        {areasLoading ? (
                          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-neutral-300">
                            Caricamento aree...
                          </div>
                        ) : areas.length === 0 ? (
                          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-neutral-400">
                            Nessuna area creata. Crea la prima area! ➕
                          </div>
                        ) : (
                          areas.map((area) => (
                            <div
                              key={area.id}
                              className="rounded-2xl border border-white/10 bg-neutral-950/25 p-5 hover:border-white/20 transition-all"
                            >
                              <div className="flex items-center justify-between gap-4 mb-4">
                                <div className="min-w-0">
                                  <h3 className="text-lg font-semibold text-white truncate">{area.name}</h3>
                                  <p className="text-sm text-white/60">🪑 {area.tables?.length || 0} tavoli</p>
                                </div>

                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleEditArea(area)}
                                    className="p-2 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-200 transition-all border border-blue-500/20"
                                    title="Modifica"
                                    type="button"
                                  >
                                    <Edit2 className="w-5 h-5" />
                                  </button>

                                  <button
                                    onClick={() => handleDeleteArea(area.id)}
                                    className="p-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-200 transition-all border border-red-500/20"
                                    title="Elimina"
                                    type="button"
                                  >
                                    <Trash2 className="w-5 h-5" />
                                  </button>
                                </div>
                              </div>

                              {area.tables && area.tables.length > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                  {area.tables.map((t, idx) => (
                                    <div key={idx} className="bg-white/5 border border-white/10 rounded-xl p-3 text-center">
                                      <p className="text-sm font-semibold text-white">{t.table_label}</p>
                                      <p className="text-xs text-white/50">{t.capacity} coperti</p>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-xs text-neutral-400">Nessun tavolo associato.</div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {/* BRANDING */}
              {currentStep === 'branding' && (
                <Card title="Brand" subtitle="Logo e cover (facoltativi)." icon={<Palette className="w-5 h-5" />}>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-2xl border border-white/10 bg-neutral-950/25 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-white font-semibold">Logo</p>
                          <p className="text-xs text-neutral-500 mt-1">PNG/WEBP consigliato.</p>
                        </div>
                        <div className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-neutral-300">Max 2MB</div>
                      </div>

                      <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-4">
                        <div className="h-20 w-full flex items-center justify-center">
                          {restaurant.logo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={restaurant.logo_url} alt="Logo" className="h-full w-full object-contain" />
                          ) : (
                            <div className="inline-flex items-center gap-2 text-white/70">
                              <ImageIcon className="w-4 h-4" />
                              <span className="text-sm">Nessun logo</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-4">
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/webp"
                          onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                          className="w-full text-sm text-neutral-300 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-white/10 file:text-white hover:file:bg-white/20"
                        />
                      </div>

                      <button
                        onClick={() => uploadAsset('logo')}
                        disabled={saving}
                        className="mt-4 w-full px-4 py-3 rounded-2xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                      >
                        <Upload className="w-4 h-4" />
                        Carica logo
                      </button>

                      {restaurant.logo_url ? (
                        <button
                          onClick={() => clearAsset('logo')}
                          disabled={saving}
                          className="mt-3 w-full px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all disabled:opacity-50"
                        >
                          Rimuovi logo
                        </button>
                      ) : null}
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-neutral-950/25 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-white font-semibold">Cover</p>
                          <p className="text-xs text-neutral-500 mt-1">Immagine orizzontale consigliata.</p>
                        </div>
                        <div className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-neutral-300">Max 4MB</div>
                      </div>

                      <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 overflow-hidden">
                        <div className="h-28 w-full">
                          {restaurant.cover_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={restaurant.cover_url} alt="Cover" className="h-full w-full object-cover" />
                          ) : (
                            <div className="h-full w-full grid place-items-center text-white/70">
                              <span className="text-sm">Nessuna cover</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-4">
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/webp"
                          onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                          className="w-full text-sm text-neutral-300 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-white/10 file:text-white hover:file:bg-white/20"
                        />
                      </div>

                      <button
                        onClick={() => uploadAsset('cover')}
                        disabled={saving}
                        className="mt-4 w-full px-4 py-3 rounded-2xl bg-gradient-to-r from-secondary-600 to-secondary-700 hover:from-secondary-500 hover:to-secondary-600 text-white font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                      >
                        <Upload className="w-4 h-4" />
                        Carica cover
                      </button>

                      {restaurant.cover_url ? (
                        <button
                          onClick={() => clearAsset('cover')}
                          disabled={saving}
                          className="mt-3 w-full px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all disabled:opacity-50"
                        >
                          Rimuovi cover
                        </button>
                      ) : null}
                    </div>
                  </div>
                </Card>
              )}

              {/* CONFIRM (QUI SOLO: riepilogo + checklist) */}
              {currentStep === 'confirm' && (
                <div className="space-y-6">
                  <Card
                    title="Conferma & Salva"
                    subtitle="Riepilogo finale. Qui sì: checklist e overview."
                    icon={<BadgeCheck className="w-5 h-5" />}
                    right={<StatusChip ok={isConfigured} textOk="PRONTO" textBad="INCOMPLETO" />}
                  >
                    {!isConfigured ? (
                      <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex gap-3">
                        <AlertCircle className="w-5 h-5 text-red-300 flex-shrink-0 mt-0.5" />
                        <div className="text-red-200 text-sm">
                          <p className="font-semibold mb-1">Completa i passaggi essenziali</p>
                          <ul className="list-disc ml-5 space-y-1 text-red-200/90">
                            <li>Nome e slug validi</li>
                            <li>Email proprietario valida</li>
                            <li>Almeno una fascia oraria</li>
                            <li>Capienza e step coerenti</li>
                          </ul>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex gap-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-300 flex-shrink-0 mt-0.5" />
                        <div className="text-emerald-200 text-sm">
                          <p className="font-semibold mb-1">Tutto pronto</p>
                          <p>Puoi salvare e pubblicare.</p>
                        </div>
                      </div>
                    )}

                    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <StatTile
                        icon={<Building2 className="w-4 h-4" />}
                        label="Locale"
                        value={restaurant.name || '-'}
                        sub={restaurant.slug ? `/r/${restaurant.slug}` : 'Slug mancante'}
                      />
                      <StatTile
                        icon={<Users className="w-4 h-4" />}
                        label="Capienze"
                        value={`${safeInt((restaurant as any)?.global_capacity, 240)} / ${safeInt(restaurant.capacity_per_slot, 200)} pax`}
                        sub="Globale / Slot"
                      />
                      <StatTile
                        icon={<Clock3 className="w-4 h-4" />}
                        label="Orari"
                        value={`${totalWindows} fasce`}
                        sub={`Override: ${customCapsCount} • Step: ${safeInt(restaurant.slot_step_minutes, 15)} min`}
                      />
                      <StatTile
                        icon={<LayoutGrid className="w-4 h-4" />}
                        label="Aree"
                        value={`${areas.length} aree`}
                        sub="Gestite nello step Aree & Tavoli"
                      />
                      <StatTile
                        icon={<MapPin className="w-4 h-4" />}
                        label="Chiusure"
                        value={closedWeekdays.length ? formatClosedDays(closedWeekdays) : 'Nessuna'}
                        sub="Giorni non disponibili"
                      />
                      <StatTile
                        icon={<Globe className="w-4 h-4" />}
                        label="Pubblico"
                        value={restaurant.public_enabled ? 'ON' : 'OFF'}
                        sub={previewUrl || '/r/[slug]'}
                      />
                    </div>

                    <div className="mt-6 rounded-2xl border border-white/10 bg-neutral-950/25 p-5">
                      <p className="text-white font-semibold">Checklist qualità (solo qui)</p>
                      <div className="mt-4 space-y-2">
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                          <div className="flex items-center gap-2 text-sm text-neutral-300">
                            <CheckCircle2 className={cn('w-4 h-4', validations.nameOk ? 'text-emerald-300' : 'text-neutral-600')} />
                            Nome valido
                          </div>
                          <span className={cn('text-xs font-semibold', validations.nameOk ? 'text-emerald-200' : 'text-neutral-500')}>
                            {validations.nameOk ? 'OK' : 'TODO'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                          <div className="flex items-center gap-2 text-sm text-neutral-300">
                            <CheckCircle2 className={cn('w-4 h-4', validations.slugOk ? 'text-emerald-300' : 'text-neutral-600')} />
                            Slug corretto
                          </div>
                          <span className={cn('text-xs font-semibold', validations.slugOk ? 'text-emerald-200' : 'text-neutral-500')}>
                            {validations.slugOk ? 'OK' : 'TODO'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                          <div className="flex items-center gap-2 text-sm text-neutral-300">
                            <CheckCircle2 className={cn('w-4 h-4', validations.ownerOk ? 'text-emerald-300' : 'text-neutral-600')} />
                            Email proprietario
                          </div>
                          <span className={cn('text-xs font-semibold', validations.ownerOk ? 'text-emerald-200' : 'text-neutral-500')}>
                            {validations.ownerOk ? 'OK' : 'TODO'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                          <div className="flex items-center gap-2 text-sm text-neutral-300">
                            <CheckCircle2 className={cn('w-4 h-4', validations.hoursOk ? 'text-emerald-300' : 'text-neutral-600')} />
                            Almeno 1 fascia
                          </div>
                          <span className={cn('text-xs font-semibold', validations.hoursOk ? 'text-emerald-200' : 'text-neutral-500')}>
                            {validations.hoursOk ? 'OK' : 'TODO'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                          <div className="flex items-center gap-2 text-sm text-neutral-300">
                            <CheckCircle2 className={cn('w-4 h-4', validations.globalOk ? 'text-emerald-300' : 'text-neutral-600')} />
                            Capienza globale
                          </div>
                          <span className={cn('text-xs font-semibold', validations.globalOk ? 'text-emerald-200' : 'text-neutral-500')}>
                            {validations.globalOk ? 'OK' : 'TODO'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Action Bar */}
        <div className="sticky bottom-4 mt-8">
          <div className="rounded-[26px] border border-white/10 bg-neutral-950/60 backdrop-blur-xl shadow-2xl px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-2xl bg-white/5 border border-white/10">
                <Zap className="w-5 h-5 text-primary-200" />
              </div>
              <div className="min-w-0">
                <p className="text-white font-semibold leading-tight">{restaurant?.name ? restaurant.name : 'Seleziona un locale'}</p>
                <p className="text-xs text-neutral-400 mt-1">
                  {currentStep === 'confirm' ? 'Ultimo step: salva per applicare.' : 'Completa lo step corrente e vai avanti.'}
                </p>
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <button
                onClick={goBack}
                className={cn(
                  'px-6 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold transition-all',
                  !canGoBack ? 'opacity-50 cursor-not-allowed' : ''
                )}
                disabled={!canGoBack}
              >
                Indietro
              </button>

              {canGoNext ? (
                <button
                  onClick={goNext}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-semibold shadow-lg shadow-primary-500/20 transition-all flex items-center gap-2"
                >
                  Prossimo <ChevronRight className="w-5 h-5" />
                </button>
              ) : (
                <button
                  onClick={saveRestaurant}
                  disabled={saving || !restaurant}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-semibold shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Salvataggio...' : 'Salva'}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 text-xs text-neutral-600">
          Utente: <span className="text-neutral-400">{authUserEmail || authUserId || '-'}</span>
        </div>
      </div>
    </div>
  )
}
