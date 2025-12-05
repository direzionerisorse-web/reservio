'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import {
  Download, Upload, Settings, Printer, Copy, Trash2, Move, Zap, RefreshCw,
  Eye, EyeOff, Grid3x3, Maximize2, HelpCircle, Save, X, Plus, Minus, Layers,
  Lock, Unlock, Edit2, MoreVertical, RotateCcw, FileDown, FileUp, AlertCircle
} from 'lucide-react'

interface Table {
  id: string
  table_number: number
  table_label: string
  area_id: string
  status: 'available' | 'occupied' | 'arriving' | 'reserved' | 'unavailable' | 'merged'
  x: number
  y: number
  width: number
  height: number
  capacity: number
  shape: 'square' | 'round'
  guests_count?: number | null
  check_in_time?: string | null
  merged_with?: string[]
  booking_id?: string | null
}

interface Area {
  id: string
  name: string
  description?: string
}

interface LayoutSettings {
  gridSize: number
  tableSize: number
  showGrid: boolean
  theme: 'dark' | 'light'
  zoomLevel: number
  viewAll: boolean
}

type DragMode = 'move-table' | 'pan' | 'resize'

export default function AdvancedFloorPlanPage() {
  const [areas, setAreas] = useState<Area[]>([])
  const [tables, setTables] = useState<Table[]>([])
  const [selectedArea, setSelectedArea] = useState<string>('')
  const [settings, setSettings] = useState<LayoutSettings>({
    gridSize: 20,
    tableSize: 60,
    showGrid: true,
    theme: 'dark',
    zoomLevel: 1,
    viewAll: false,
  })
  const [showSettings, setShowSettings] = useState(false)
  const [showEditLabel, setShowEditLabel] = useState(false)
  const [editingTable, setEditingTable] = useState<Table | null>(null)
  const [dragMode, setDragMode] = useState<DragMode>('move-table')
  const [isPanning, setIsPanning] = useState(false)
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 })
  const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  // FETCH DATI
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [areasRes, tablesRes] = await Promise.all([
          supabase.from('restaurant_areas').select('*'),
          supabase.from('table_occupancy').select('*'),
        ])

        if (areasRes.data) {
          setAreas(areasRes.data)
          if (areasRes.data.length > 0) setSelectedArea(areasRes.data[0].id)
        }

        if (tablesRes.data) {
          const enriched: Table[] = tablesRes.data.map((t: any) => ({
            id: t.id,
            table_number: t.table_number,
            table_label: t.table_label || `T${t.table_number}`,
            area_id: t.area_id,
            status: t.status || 'available',
            x: t.x ?? 100,
            y: t.y ?? 100,
            width: t.width ?? settings.tableSize,
            height: t.height ?? settings.tableSize,
            capacity: t.capacity ?? 2,
            shape: (t.shape as 'square' | 'round') ?? 'square',
            guests_count: t.guests_count ?? null,
            check_in_time: t.check_in_time ?? null,
            merged_with: t.merged_with || [],
            booking_id: t.booking_id ?? null,
          }))
          setTables(enriched)
        }
      } catch (error) {
        console.error('Errore caricamento:', error)
      }
    }
    fetchData()
  }, [])

  // ðŸ”„ REALTIME: ascolta cambi sulla tabella table_occupancy
  useEffect(() => {
    const channel = supabase
      .channel('table_occupancy_realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'table_occupancy',
        },
        (payload) => {
          const newRow: any = payload.new
          const oldRow: any = payload.old

          setTables((prev) => {
            // INSERT o UPDATE â†’ aggiorno/aggiungo il tavolo
            if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
              if (!newRow) return prev

              const exists = prev.find((t) => t.id === newRow.id)

              // Se il tavolo esiste giÃ  â†’ aggiorno solo i dati dinamici
              if (exists) {
                return prev.map((t) =>
                  t.id === newRow.id
                    ? {
                        ...t,
                        status: (newRow as any).status ?? t.status,
                        guests_count: (newRow as any).guests_count ?? t.guests_count,
                        check_in_time: (newRow as any).check_in_time ?? t.check_in_time,
                        booking_id: (newRow as any).booking_id ?? t.booking_id,
                        table_label: (newRow as any).table_label ?? t.table_label,
                        capacity: (newRow as any).capacity ?? t.capacity,
                        area_id: (newRow as any).area_id ?? t.area_id,
                      }
                    : t
                )
              }

              // Se non esiste ancora nel layout â†’ lo aggiungo con posizione di default
              return [
                ...prev,
                {
                  id: newRow.id,
                  table_number: (newRow as any).table_number,
                  table_label: (newRow as any).table_label ?? `T${(newRow as any).table_number}`,
                  area_id: (newRow as any).area_id,
                  status: (newRow as any).status ?? 'available',
                  x: 100,
                  y: 100,
                  width: 60,
                  height: 60,
                  capacity: (newRow as any).capacity ?? 2,
                  shape: ((newRow as any).shape as 'square' | 'round') ?? 'square',
                  guests_count: (newRow as any).guests_count ?? null,
                  check_in_time: (newRow as any).check_in_time ?? null,
                  merged_with: (newRow as any).merged_with ?? [],
                  booking_id: (newRow as any).booking_id ?? null,
                } as Table,
              ]
            }

            // DELETE â†’ rimuovo il tavolo
            if (payload.eventType === 'DELETE') {
              if (!oldRow) return prev
              return prev.filter((t) => t.id !== oldRow.id)
            }

            return prev
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const visibleTables = settings.viewAll
    ? tables
    : selectedArea
    ? tables.filter((t) => t.area_id === selectedArea)
    : []

  const handleBackgroundMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragMode === 'pan') {
      setIsPanning(true)
      setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y })
    }
  }

  const handleBackgroundMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPanning && panStart) {
      setPanOffset({ x: e.clientX - panStart.x, y: e.clientY - panStart.y })
    }
  }

  const handleBackgroundMouseUp = () => {
    setIsPanning(false)
    setPanStart(null)
  }

  const snapToGrid = (value: number) =>
    Math.round(value / settings.gridSize) * settings.gridSize

  const handleTableDrag = (
    tableId: string,
    e: React.MouseEvent<HTMLDivElement>
  ) => {
    if (dragMode !== 'move-table') return
    setIsDragging(true)

    const startX = e.clientX
    const startY = e.clientY

    const table = tables.find((t) => t.id === tableId)
    if (!table) return

    const initialX = table.x
    const initialY = table.y

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = (moveEvent.clientX - startX) / settings.zoomLevel
      const deltaY = (moveEvent.clientY - startY) / settings.zoomLevel

      setTables((prev) =>
        prev.map((t) =>
          t.id === tableId
            ? {
                ...t,
                x: snapToGrid(initialX + deltaX),
                y: snapToGrid(initialY + deltaY),
              }
            : t
        )
      )
    }

    const handleMouseUp = () => {
      setIsDragging(false)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
  }

  const handleZoom = (delta: number) => {
    setSettings((prev) => ({
      ...prev,
      zoomLevel: Math.min(2, Math.max(0.5, prev.zoomLevel + delta)),
    }))
  }

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      const delta = e.deltaY > 0 ? -0.1 : 0.1
      handleZoom(delta)
    }
  }

  const getTableColor = (status: Table['status']) => {
    switch (status) {
      case 'available':
        return 'bg-emerald-500/80 border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.7)]'
      case 'occupied':
        return 'bg-rose-500/80 border-rose-300 shadow-[0_0_14px_rgba(244,63,94,0.8)]'
      case 'arriving':
        return 'bg-amber-500/80 border-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.8)]'
      case 'reserved':
        return 'bg-sky-500/80 border-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.8)]'
      case 'unavailable':
        return 'bg-slate-500/70 border-slate-300 shadow-[0_0_8px_rgba(148,163,184,0.7)]'
      case 'merged':
        return 'bg-fuchsia-500/80 border-fuchsia-300 shadow-[0_0_14px_rgba(217,70,239,0.9)]'
      default:
        return 'bg-slate-500/70 border-slate-300'
    }
  }

  const [hoveredTable, setHoveredTable] = useState<Table | null>(null)

  const [layoutName, setLayoutName] = useState('')
  const [savingLayout, setSavingLayout] = useState(false)
  const [loadingLayouts, setLoadingLayouts] = useState(false)
  const [availableLayouts, setAvailableLayouts] = useState<
    { id: string; name: string; area_id: string; created_at: string }[]
  >([])
  const [selectedLayoutId, setSelectedLayoutId] = useState<string>('')

  const [contextMenu, setContextMenu] = useState<{
    x: number
    y: number
    table: Table
  } | null>(null)

  const handleRightClickTable = (
    e: React.MouseEvent<HTMLDivElement>,
    table: Table
  ) => {
    e.preventDefault()
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      table,
    })
  }

  const updateTableStatus = async (tableId: string, status: Table['status']) => {
    const previous = tables.find((t) => t.id === tableId) || null

    // Aggiornamento ottimistico UI
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status } : t))
    )
    setContextMenu(null)

    try {
      const payload: any = { status }

      // Se diventa "occupied" e non aveva orario, metto ora attuale
      if (status === 'occupied') {
        payload.check_in_time = new Date().toISOString()
      }

      // Se torna "available" svuoto info di occupazione base
      if (status === 'available') {
        payload.check_in_time = null
        payload.guests_count = null
        payload.booking_id = null
      }

      await supabase
        .from('table_occupancy')
        .update(payload)
        .eq('id', tableId)
    } catch (error) {
      console.error('Errore aggiornamento stato tavolo:', error)

      // Se fallisce, rollback
      if (previous) {
        setTables((prev) =>
          prev.map((t) =>
            t.id === tableId ? { ...t, status: previous.status } : t
          )
        )
      }
    }
  }

  const openEditLabel = (table: Table) => {
    setEditingTable(table)
    setShowEditLabel(true)
  }

  const handleSaveLabel = async () => {
    if (!editingTable) return

    try {
      await supabase
        .from('table_occupancy')
        .update({ table_label: editingTable.table_label })
        .eq('id', editingTable.id)

      setTables((prev) =>
        prev.map((t) =>
          t.id === editingTable.id ? { ...t, table_label: editingTable.table_label } : t
        )
      )
      setShowEditLabel(false)
      setEditingTable(null)
    } catch (error) {
      console.error('Errore salvataggio etichetta:', error)
      alert('âŒ Errore nel salvataggio etichetta')
    }
  }

  const [isLocked, setIsLocked] = useState(false)

  const saveLayout = async () => {
    try {
      await supabase.from('table_layouts').upsert(
        {
          area_id: selectedArea,
          layout_data: tables,
          created_at: new Date(),
        },
        { onConflict: 'area_id' }
      )
      alert('âœ… Layout salvato!')
    } catch (error) {
      alert('âŒ Errore salvataggio')
    }
  }

  const handlePrint = () => {
    console.log('Simulazione stampa layout con tavoli e coordinate.')
    alert(
      'ðŸ–¨ï¸ Stampa avanzata da implementare: generazione layout grafico della piantina.\nAl momento Ã¨ solo un placeholder.'
    )
  }

  const freeTable = async (tableId: string) => {
    try {
      await supabase
        .from('table_occupancy')
        .update({
          status: 'available',
          guests_count: null,
          check_in_time: null,
          booking_id: null,
        })
        .eq('id', tableId)

      setTables((prev) =>
        prev.map((t) =>
          t.id === tableId
            ? {
                ...t,
                status: 'available',
                guests_count: null,
                check_in_time: null,
                booking_id: null,
              }
            : t
        )
      )
    } catch (error) {
      console.error('Errore nel liberare il tavolo:', error)
    }
  }

  const duplicateTable = (table: Table) => {
    const newId = `${table.id}-copy-${Date.now()}`
    const offset = 30

    const newTable: Table = {
      ...table,
      id: newId,
      x: table.x + offset,
      y: table.y + offset,
      table_label: `${table.table_label}-copy`,
      status: 'available',
      guests_count: null,
      check_in_time: null,
      merged_with: [],
      booking_id: null,
    }

    setTables((prev) => [...prev, newTable])
  }

  const deleteTable = async (tableId: string) => {
    if (!confirm('Sei sicuro di voler eliminare questo tavolo dal layout?')) return

    try {
      await supabase.from('table_occupancy').delete().eq('id', tableId)
      setTables((prev) => prev.filter((t) => t.id !== tableId))
    } catch (error) {
      console.error('Errore nell\'eliminazione tavolo:', error)
      alert('âŒ Errore nell\'eliminazione del tavolo')
    }
  }

  const handleResetLayout = async () => {
    if (!confirm('Vuoi davvero resettare il layout dell\'area selezionata?')) return

    try {
      const { data } = await supabase
        .from('table_occupancy')
        .select('*')
        .eq('area_id', selectedArea)

      if (!data) return

      const resetTables: Table[] = data.map((t: any, index: number) => ({
        id: t.id,
        table_number: t.table_number,
        table_label: t.table_label || `T${t.table_number}`,
        area_id: t.area_id,
        status: 'available',
        x: 100 + (index % 5) * (settings.tableSize + 20),
        y: 100 + Math.floor(index / 5) * (settings.tableSize + 20),
        width: settings.tableSize,
        height: settings.tableSize,
        capacity: t.capacity ?? 2,
        shape: (t.shape as 'square' | 'round') ?? 'square',
        guests_count: null,
        check_in_time: null,
        merged_with: [],
        booking_id: null,
      }))

      setTables((prev) =>
        prev.map((t) =>
          t.area_id === selectedArea
            ? resetTables.find((rt) => rt.id === t.id) || t
            : t
        )
      )

      await supabase.from('table_layouts').upsert(
        {
          area_id: selectedArea,
          layout_data: resetTables,
          created_at: new Date(),
        },
        { onConflict: 'area_id' }
      )

      alert('âœ… Layout area resettato')
    } catch (error) {
      console.error('Errore reset layout:', error)
      alert('âŒ Errore nel reset del layout')
    }
  }

  const fetchLayouts = async () => {
    setLoadingLayouts(true)
    try {
      const { data, error } = await supabase
        .from('table_layouts')
        .select('id, name, area_id, created_at')
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Errore nel caricamento dei layout:', error)
        return
      }

      if (data) setAvailableLayouts(data as any)
    } finally {
      setLoadingLayouts(false)
    }
  }

  const applyLayout = async (layoutId: string) => {
    if (!layoutId) return

    try {
      const { data, error } = await supabase
        .from('table_layouts')
        .select('layout_data, area_id')
        .eq('id', layoutId)
        .single()

      if (error || !data) {
        console.error('Errore nel recuperare il layout:', error)
        return
      }

      const layoutTables = (data.layout_data || []) as Table[]
      setTables((prev) =>
        prev.map((t) => {
          const fromLayout = layoutTables.find((lt) => lt.id === t.id)
          if (fromLayout) {
            return {
              ...t,
              x: fromLayout.x,
              y: fromLayout.y,
              width: fromLayout.width,
              height: fromLayout.height,
              shape: fromLayout.shape,
              table_label: fromLayout.table_label,
            }
          }
          return t
        })
      )

      alert('âœ… Layout applicato all\'area attuale')
    } catch (error) {
      console.error('Errore nell\'applicazione del layout:', error)
      alert('âŒ Errore nell\'applicazione del layout')
    }
  }

  const exportLayout = () => {
    const layout = {
      area_id: selectedArea,
      tables: visibleTables,
      exported_at: new Date().toISOString(),
    }

    const dataStr = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(layout, null, 2)
    )}`
    const dlAnchor = document.createElement('a')
    dlAnchor.setAttribute('href', dataStr)
    dlAnchor.setAttribute(
      'download',
      `floorplan_${selectedArea || 'all'}_${Date.now()}.json`
    )
    dlAnchor.click()
  }

  const importLayoutFromFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const content = e.target?.result
        if (!content || typeof content !== 'string') return

        const json = JSON.parse(content)
        if (!json.tables) {
          alert('âŒ File non valido (manca "tables")')
          return
        }

        const importedTables = json.tables as Table[]
        setTables((prev) =>
          prev.map((t) => {
            const fromImport = importedTables.find((it) => it.id === t.id)
            return fromImport ? { ...t, ...fromImport } : t
          })
        )

        alert('âœ… Layout importato')
      } catch (error) {
        console.error('Errore import layout:', error)
        alert('âŒ Errore nell\'importazione del layout')
      }
    }

    reader.readAsText(file)
  }

  const [mergeSelection, setMergeSelection] = useState<Table[]>([])

  const toggleMergeSelection = (table: Table) => {
    setMergeSelection((prev) => {
      const exists = prev.find((t) => t.id === table.id)
      if (exists) {
        return prev.filter((t) => t.id !== table.id)
      } else {
        return [...prev, table]
      }
    })
  }

  const performMerge = () => {
    if (mergeSelection.length < 2) {
      alert('Seleziona almeno due tavoli da unire.')
      return
    }

    const sorted = [...mergeSelection].sort((a, b) => a.table_number - b.table_number)
    const main = sorted[0]
    const others = sorted.slice(1)

    const minX = Math.min(...sorted.map((t) => t.x))
    const minY = Math.min(...sorted.map((t) => t.y))
    const maxX = Math.max(...sorted.map((t) => t.x + t.width))
    const maxY = Math.max(...sorted.map((t) => t.y + t.height))

    const newWidth = maxX - minX
    const newHeight = maxY - minY

    const totalCapacity = sorted.reduce((sum, t) => sum + t.capacity, 0)
    const mergedIds = sorted.map((t) => t.id).filter((id) => id !== main.id)

    setTables((prev) =>
      prev.map((t) => {
        if (t.id === main.id) {
          return {
            ...t,
            x: minX,
            y: minY,
            width: newWidth,
            height: newHeight,
            capacity: totalCapacity,
            merged_with: mergedIds,
            status: 'merged',
          }
        }
        if (mergedIds.includes(t.id)) {
          return {
            ...t,
            status: 'merged',
          }
        }
        return t
      })
    )

    setMergeSelection([])
  }

  const performUnmerge = (table: Table) => {
    if (!table.merged_with || table.merged_with.length === 0) {
      alert('Questo tavolo non Ã¨ un tavolo unito.')
      return
    }

    setTables((prev) =>
      prev.map((t) => {
        if (t.id === table.id) {
          return {
            ...t,
            merged_with: [],
            status: 'available',
          }
        }
        if (table.merged_with?.includes(t.id)) {
          return {
            ...t,
            status: 'available',
          }
        }
        return t
      })
    )
  }

  const totalTables = visibleTables.length
  const occupiedTables = visibleTables.filter((t) => t.status === 'occupied').length
  const reservedTables = visibleTables.filter(
    (t) => t.status === 'reserved' || t.status === 'arriving'
  ).length
  const unavailableTables = visibleTables.filter((t) => t.status === 'unavailable').length
  const mergedTables = visibleTables.filter((t) => t.status === 'merged').length

  const totalCapacity = visibleTables.reduce((sum, t) => sum + t.capacity, 0)
  const occupiedCapacity = visibleTables
    .filter((t) => t.status === 'occupied')
    .reduce((sum, t) => sum + (t.guests_count || t.capacity), 0)

  const occupancyPercentage =
    totalCapacity > 0 ? Math.round((occupiedCapacity / totalCapacity) * 100) : 0

  return (
    <div
      className={`min-h-screen ${
        settings.theme === 'dark'
          ? 'bg-slate-950 text-slate-100'
          : 'bg-slate-100 text-slate-900'
      }`}
    >
      <header className="border-b border-slate-800/60 bg-slate-900/80 backdrop-blur flex flex-col gap-4 px-4 py-3 md:px-6 md:py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_18px_rgba(34,211,238,0.7)]">
              <Grid3x3 className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-bold tracking-tight flex items-center gap-2">
                Floor Plan Manager
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/10 border border-cyan-400/40 text-cyan-200 uppercase tracking-widest">
                  Live Beta
                </span>
              </h1>
              <p className="text-xs md:text-sm text-slate-400">
                Gestione avanzata piantina tavoli con stato in tempo reale
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-400">
              <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-800/70 border border-slate-700/70">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Realtime
              </span>
              <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-800/70 border border-slate-700/70">
                <Zap className="w-3 h-3 text-amber-300" />
                Supabase Sync
              </span>
            </div>

            <button
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  theme: prev.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              className="inline-flex items-center justify-center rounded-full border border-slate-700/70 bg-slate-900/80 hover:bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-300 shadow-sm"
            >
              <span className="mr-1.5">{settings.theme === 'dark' ? 'ðŸŒ™' : 'â˜€ï¸'}</span>
              {settings.theme === 'dark' ? 'Dark' : 'Light'}
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 px-2 py-1 rounded-full bg-slate-900/80 border border-slate-800/80">
              <span className="text-[11px] uppercase tracking-widest text-slate-400">
                Area
              </span>
              <select
                className="bg-transparent border-none text-sm text-slate-100 focus:outline-none focus:ring-0"
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
              >
                {areas.map((area) => (
                  <option
                    key={area.id}
                    value={area.id}
                    className="bg-slate-900 text-slate-100"
                  >
                    {area.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    viewAll: !prev.viewAll,
                  }))
                }
                className="ml-1 inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border border-slate-700/80 hover:border-cyan-400/60 hover:text-cyan-200 transition-colors"
              >
                <Eye className="w-3 h-3" />
                {settings.viewAll ? 'Tutte le aree' : 'Solo area'}
              </button>
            </div>

            <div className="inline-flex items-center gap-2 px-2 py-1 rounded-full bg-slate-900/80 border border-slate-800/80">
              <span className="text-[11px] uppercase tracking-widest text-slate-400">
                Drag Mode
              </span>
              <button
                onClick={() => setDragMode('move-table')}
                className={`px-2 py-0.5 rounded-full text-xs inline-flex items-center gap-1 ${
                  dragMode === 'move-table'
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/60'
                    : 'text-slate-400 border border-transparent'
                }`}
              >
                <Move className="w-3 h-3" />
                Tavoli
              </button>
              <button
                onClick={() => setDragMode('pan')}
                className={`px-2 py-0.5 rounded-full text-xs inline-flex items-center gap-1 ${
                  dragMode === 'pan'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/60'
                    : 'text-slate-400 border border-transparent'
                }`}
              >
                <Maximize2 className="w-3 h-3" />
                Mappa
              </button>
            </div>

            <div className="inline-flex items-center gap-2 px-2 py-1 rounded-full bg-slate-900/80 border border-slate-800/80">
              <span className="text-[11px] uppercase tracking-widest text-slate-400">
                Zoom
              </span>
              <button
                onClick={() => handleZoom(-0.1)}
                className="w-7 h-7 rounded-full border border-slate-700/70 flex items-center justify-center text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-xs font-mono text-slate-300 w-10 text-center">
                {Math.round(settings.zoomLevel * 100)}%
              </span>
              <button
                onClick={() => handleZoom(0.1)}
                className="w-7 h-7 rounded-full border border-slate-700/70 flex items-center justify-center text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={saveLayout}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/90 hover:bg-emerald-400/90 text-slate-950 px-3 py-1.5 text-xs font-semibold shadow-[0_0_18px_rgba(16,185,129,0.7)]"
            >
              <Save className="w-3.5 h-3.5" />
              Salva layout
            </button>

            <button
              onClick={handleResetLayout}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/70 bg-amber-500/10 text-amber-200 px-3 py-1.5 text-xs hover:bg-amber-500/20"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset area
            </button>

            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 text-slate-100 px-3 py-1.5 text-xs hover:border-slate-500"
            >
              <Printer className="w-3.5 h-3.5" />
              Stampa
            </button>

            <button
              onClick={() => setShowSettings(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 text-slate-100 px-3 py-1.5 text-xs hover:border-cyan-500/70 hover:text-cyan-100"
            >
              <Settings className="w-3.5 h-3.5" />
              Opzioni
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
          <div className="rounded-lg border border-slate-800/80 bg-slate-900/80 px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase text-slate-400 tracking-widest">
                Tavoli visibili
              </p>
              <p className="text-lg font-semibold text-slate-50">{totalTables}</p>
            </div>
            <Grid3x3 className="w-4 h-4 text-slate-500" />
          </div>
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase text-emerald-300/80 tracking-widest">
                Occupati
              </p>
              <p className="text-lg font-semibold text-emerald-200">
                {occupiedTables} / {totalTables}
              </p>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
              <span className="text-[10px] text-emerald-200/80">
                {occupancyPercentage}%
              </span>
            </div>
          </div>
          <div className="rounded-lg border border-sky-500/40 bg-sky-500/5 px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase text-sky-300/80 tracking-widest">
                Prenotati / Arrivo
              </p>
              <p className="text-lg font-semibold text-sky-200">{reservedTables}</p>
            </div>
            <Zap className="w-4 h-4 text-sky-300" />
          </div>
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase text-amber-300/80 tracking-widest">
                Offline / Bloccati
              </p>
              <p className="text-lg font-semibold text-amber-200">
                {unavailableTables}
              </p>
            </div>
            <AlertCircle className="w-4 h-4 text-amber-300" />
          </div>
          <div className="rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/5 px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase text-fuchsia-300/80 tracking-widest">
                Tavoli uniti
              </p>
              <p className="text-lg font-semibold text-fuchsia-200">{mergedTables}</p>
            </div>
            <Layers className="w-4 h-4 text-fuchsia-300" />
          </div>
        </div>
      </header>

      <main className="flex flex-col lg:flex-row gap-4 px-4 py-4 md:px-6 md:py-5">
        <div className="w-full lg:w-3/4">
          <div
            className={`relative rounded-2xl border ${
              settings.theme === 'dark'
                ? 'border-slate-800 bg-slate-900/90'
                : 'border-slate-300 bg-slate-100'
            } shadow-[0_0_40px_rgba(15,23,42,0.8)] overflow-hidden`}
          >
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_0,rgba(45,212,191,0.22),transparent_60%),radial-gradient(circle_at_90%_100%,rgba(59,130,246,0.25),transparent_55%)]" />
            </div>

            <div className="absolute right-3 top-3 z-20 flex flex-col items-end gap-2">
              <div className="inline-flex items-center gap-1 rounded-full bg-slate-900/80 border border-slate-700/80 px-2 py-1 text-[10px] text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
                Live Floor Plan
              </div>
              <div className="inline-flex items-center gap-1 rounded-full bg-slate-900/80 border border-slate-700/80 px-2 py-1 text-[10px] text-slate-300">
                <HelpCircle className="w-3 h-3" />
                <span className="hidden md:inline">
                  Ctrl+Scroll = Zoom +/- Tasto destro = Menù tavolo
                </span>
                <span className="md:hidden">Zoom: Ctrl+Scroll</span>
              </div>
            </div>

            <div className="relative h-[540px] md:h-[620px] overflow-hidden">
              <div
                className="absolute inset-0"
                style={{
                  transform: `scale(${settings.zoomLevel}) translate(${panOffset.x / settings.zoomLevel}px, ${
                    panOffset.y / settings.zoomLevel
                  }px)`,
                  transformOrigin: 'left top',
                  transition: isDragging ? 'none' : 'transform 0.08s ease-out',
                }}
                onMouseDown={handleBackgroundMouseDown}
                onMouseMove={handleBackgroundMouseMove}
                onMouseUp={handleBackgroundMouseUp}
                onMouseLeave={handleBackgroundMouseUp}
                onWheel={handleWheelZoom}
              >
                {settings.showGrid && (
                  <div className="absolute inset-0 pointer-events-none">
                    <svg className="w-full h-full opacity-30">
                      <defs>
                        <pattern
                          id="smallGrid"
                          width={settings.gridSize}
                          height={settings.gridSize}
                          patternUnits="userSpaceOnUse"
                        >
                          <path
                            d={`M ${settings.gridSize} 0 L 0 0 0 ${settings.gridSize}`}
                            fill="none"
                            stroke={settings.theme === 'dark' ? '#1f2937' : '#cbd5f5'}
                            strokeWidth="0.75"
                          />
                        </pattern>
                        <pattern
                          id="grid"
                          width={settings.gridSize * 5}
                          height={settings.gridSize * 5}
                          patternUnits="userSpaceOnUse"
                        >
                          <rect
                            width={settings.gridSize * 5}
                            height={settings.gridSize * 5}
                            fill="url(#smallGrid)"
                          />
                          <path
                            d={`M ${settings.gridSize * 5} 0 L 0 0 0 ${
                              settings.gridSize * 5
                            }`}
                            fill="none"
                            stroke={settings.theme === 'dark' ? '#111827' : '#9ca3af'}
                            strokeWidth="0.9"
                          />
                        </pattern>
                      </defs>
                      <rect width="100%" height="100%" fill="url(#grid)" />
                    </svg>
                  </div>
                )}

                <div className="relative w-[1800px] h-[1100px] p-10">
                  <div className="absolute inset-4 border border-slate-700/80 rounded-2xl bg-slate-900/50 backdrop-blur-sm shadow-[0_0_40px_rgba(15,23,42,0.9)]" />

                  {visibleTables.map((table) => (
                    <div
                      key={table.id}
                      className={`absolute rounded-xl border shadow-lg cursor-pointer transition-transform ${
                        isLocked ? 'cursor-not-allowed' : 'cursor-move'
                      } ${
                        mergeSelection.find((t) => t.id === table.id)
                          ? 'ring-2 ring-fuchsia-400 ring-offset-2 ring-offset-slate-900'
                          : ''
                      } ${getTableColor(table.status)}`}
                      style={{
                        left: table.x,
                        top: table.y,
                        width: table.width,
                        height: table.height,
                        borderRadius: table.shape === 'round' ? '999px' : '0.75rem',
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation()
                        if (!isLocked && dragMode === 'move-table') {
                          handleTableDrag(table.id, e)
                        }
                      }}
                      onMouseEnter={() => setHoveredTable(table)}
                      onMouseLeave={() => setHoveredTable((prev) => (prev?.id === table.id ? null : prev))}
                      onContextMenu={(e) => handleRightClickTable(e, table)}
                      onDoubleClick={() => openEditLabel(table)}
                    >
                      <div className="flex h-full flex-col items-center justify-center gap-1">
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-900/90">
                          {table.table_label}
                        </span>
                        <span className="text-[10px] text-slate-900/70 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-900/80" />
                          {table.capacity} coperti
                        </span>
                        {table.status === 'occupied' && table.guests_count && (
                          <span className="text-[10px] font-semibold text-slate-900/95">
                            Occupato: {table.guests_count}
                          </span>
                        )}
                        {table.status === 'reserved' && (
                          <span className="text-[10px] text-slate-900/80">Prenotato</span>
                        )}
                      </div>
                    </div>
                  ))}

                  {hoveredTable && (
                    <div
                      className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full border border-slate-700/80 bg-slate-900/90 px-3 py-1 text-[11px] text-slate-200 shadow-lg flex items-center gap-2"
                      style={{
                        transform: `translate(-50%, -120%)`,
                      }}
                    >
                      <span className="font-semibold">{hoveredTable.table_label}</span>
                      <span className="text-slate-400">
                        Capienza: {hoveredTable.capacity} â€¢ Stato: {hoveredTable.status}
                      </span>
                      {hoveredTable.check_in_time && (
                        <span className="text-emerald-300">
                          Check-in: {new Date(hoveredTable.check_in_time).toLocaleTimeString('it-IT', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <aside className="w-full lg:w-1/4 space-y-3">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/90 p-3 shadow-[0_0_30px_rgba(15,23,42,0.8)]">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-semibold text-slate-200 uppercase tracking-widest flex items-center gap-1.5">
                Layout & Preset
              </h2>
              <button
                onClick={() => fetchLayouts()}
                className="inline-flex items-center gap-1 text-[10px] text-slate-300 hover:text-cyan-200"
              >
                <RefreshCw className="w-3 h-3" />
                Aggiorna
              </button>
            </div>

            <div className="space-y-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Nome layout</span>
                <input
                  type="text"
                  className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  placeholder="Es. Servizio interno, Estate, Eventi..."
                  value={layoutName}
                  onChange={(e) => setLayoutName(e.target.value)}
                />
              </label>

              <button
                disabled={!layoutName || savingLayout}
                onClick={async () => {
                  if (!layoutName) return
                  setSavingLayout(true)
                  try {
                    await supabase.from('table_layouts').insert({
                      name: layoutName,
                      area_id: selectedArea,
                      layout_data: visibleTables,
                    })
                    setLayoutName('')
                    fetchLayouts()
                    alert('âœ… Layout salvato come preset')
                  } catch (error) {
                    console.error('Errore salvataggio preset:', error)
                    alert('âŒ Errore nel salvataggio del preset')
                  } finally {
                    setSavingLayout(false)
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500/90 hover:bg-cyan-400/90 text-slate-950 px-3 py-1.5 text-xs font-semibold shadow-[0_0_18px_rgba(34,211,238,0.7)] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Save className="w-3.5 h-3.5" />
                Salva nuovo preset
              </button>

              <div className="h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent my-2" />

              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Applica preset</span>
                <select
                  className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  value={selectedLayoutId}
                  onChange={(e) => setSelectedLayoutId(e.target.value)}
                >
                  <option value="" className="bg-slate-900 text-slate-100">
                    Seleziona un layout salvato
                  </option>
                  {availableLayouts.map((layout) => (
                    <option
                      key={layout.id}
                      value={layout.id}
                      className="bg-slate-900 text-slate-100"
                    >
                      {layout.name} ({areas.find((a) => a.id === layout.area_id)?.name || 'Area'})
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex gap-2 mt-1">
                <button
                  disabled={!selectedLayoutId}
                  onClick={() => applyLayout(selectedLayoutId)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/60 bg-emerald-500/10 text-emerald-200 px-3 py-1.5 text-[11px] hover:bg-emerald-500/20 disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  Applica
                </button>
                <button
                  onClick={exportLayout}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 text-slate-100 px-3 py-1.5 text-[11px] hover:border-cyan-400/70"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Export
                </button>
                <label className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 text-slate-100 px-3 py-1.5 text-[11px] hover:border-cyan-400/70 cursor-pointer">
                  <FileUp className="w-3.5 h-3.5" />
                  Import
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={importLayoutFromFile}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/90 p-3">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-semibold text-slate-200 uppercase tracking-widest">
                Tavoli & Azioni
              </h2>
              <button
                onClick={() => setIsLocked((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] ${
                  isLocked
                    ? 'border-rose-500/70 bg-rose-500/10 text-rose-200'
                    : 'border-emerald-500/70 bg-emerald-500/10 text-emerald-200'
                }`}
              >
                {isLocked ? (
                  <>
                    <Lock className="w-3 h-3" />
                    Bloccato
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3" />
                    Modificabile
                  </>
                )}
              </button>
            </div>

            <div className="max-h-[380px] overflow-y-auto pr-1 space-y-1">
              {visibleTables.map((table) => (
                <div
                  key={table.id}
                  className={`flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-xs ${
                    table.status === 'occupied'
                      ? 'border-rose-500/70 bg-rose-500/10'
                      : table.status === 'reserved'
                      ? 'border-sky-500/70 bg-sky-500/10'
                      : table.status === 'arriving'
                      ? 'border-amber-500/70 bg-amber-500/10'
                      : table.status === 'unavailable'
                      ? 'border-slate-600/70 bg-slate-700/30'
                      : 'border-slate-700/70 bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleMergeSelection(table)}
                      className={`w-4 h-4 rounded-full flex items-center justify-center border ${
                        mergeSelection.find((t) => t.id === table.id)
                          ? 'border-fuchsia-400 bg-fuchsia-500/40'
                          : 'border-slate-600 bg-slate-900/60'
                      }`}
                    >
                      <Layers className="w-3 h-3 text-slate-100" />
                    </button>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-100">
                          {table.table_label}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          #{table.table_number}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <span>{table.capacity} coperti</span>
                        <span className="w-1 h-1 rounded-full bg-slate-500" />
                        <span>Stato: {table.status}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditLabel(table)}
                      className="inline-flex items-center justify-center rounded-full border border-slate-600 bg-slate-900/80 px-1.5 py-1 hover:border-slate-400"
                      title="Modifica etichetta"
                    >
                      <Edit2 className="w-3 h-3 text-slate-200" />
                    </button>
                    <button
                      onClick={() => freeTable(table.id)}
                      className="inline-flex items-center justify-center rounded-full border border-emerald-500/70 bg-emerald-500/10 px-1.5 py-1 hover:bg-emerald-500/20"
                      title="Libera tavolo"
                    >
                      <Trash2 className="w-3 h-3 text-emerald-300" />
                    </button>
                    <button
                      onClick={() => duplicateTable(table)}
                      className="inline-flex items-center justify-center rounded-full border border-slate-600 bg-slate-900/80 px-1.5 py-1 hover:border-slate-400"
                      title="Duplica tavolo"
                    >
                      <Copy className="w-3 h-3 text-slate-200" />
                    </button>
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setContextMenu({
                            x: e.clientX,
                            y: e.clientY,
                            table,
                          })
                        }}
                        className="inline-flex items-center justify-center rounded-full border border-slate-600 bg-slate-900/80 px-1.5 py-1 hover:border-slate-400"
                        title="Altro"
                      >
                        <MoreVertical className="w-3 h-3 text-slate-200" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {visibleTables.length === 0 && (
                <div className="text-xs text-slate-500 py-4 text-center">
                  Nessun tavolo trovato per quest&apos;area.
                </div>
              )}
            </div>

            <div className="mt-3 pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] text-slate-400 uppercase tracking-widest">
                  Unione tavoli
                </span>
                <span className="text-[11px] text-slate-400">
                  Selezionati: {mergeSelection.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={performMerge}
                  disabled={mergeSelection.length < 2}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-fuchsia-500/70 bg-fuchsia-500/10 text-fuchsia-200 px-2 py-1.5 text-[11px] hover:bg-fuchsia-500/20 disabled:opacity-50"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Unisci
                </button>
                <button
                  onClick={() => {
                    if (!mergeSelection[0]) {
                      alert('Seleziona almeno un tavolo unito per separare.')
                      return
                    }
                    performUnmerge(mergeSelection[0])
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900/80 text-slate-100 px-2 py-1.5 text-[11px] hover:border-slate-400"
                >
                  <X className="w-3.5 h-3.5" />
                  Separa
                </button>
              </div>
            </div>
          </div>
        </aside>

        {contextMenu && (
          <div
            className="fixed z-40 rounded-lg border border-slate-700/80 bg-slate-900/95 shadow-2xl text-xs text-slate-100 w-44"
            style={{ top: contextMenu.y, left: contextMenu.x }}
            onMouseLeave={() => setContextMenu(null)}
          >
            <div className="px-3 py-2 border-b border-slate-800/80">
              <p className="font-semibold text-slate-100">
                {contextMenu.table.table_label}
              </p>
              <p className="text-[11px] text-slate-400">
                #{contextMenu.table.table_number} â€¢ {contextMenu.table.capacity} coperti
              </p>
            </div>
            <div className="py-1">
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-800/80 text-[11px]"
                onClick={() => {
                  updateTableStatus(contextMenu.table.id, 'available')
                }}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Segna come libero
              </button>
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-800/80 text-[11px]"
                onClick={() => {
                  updateTableStatus(contextMenu.table.id, 'occupied')
                }}
              >
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                Segna come occupato
              </button>
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-800/80 text-[11px]"
                onClick={() => {
                  updateTableStatus(contextMenu.table.id, 'reserved')
                }}
              >
                <span className="w-2 h-2 rounded-full bg-sky-400" />
                Segna come prenotato
              </button>
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-800/80 text-[11px]"
                onClick={() => {
                  updateTableStatus(contextMenu.table.id, 'unavailable')
                }}
              >
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                Segna come indisponibile
              </button>
              <div className="h-px bg-slate-800 my-1" />
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-800/80 text-[11px]"
                onClick={() => freeTable(contextMenu.table.id)}
              >
                <Trash2 className="w-3 h-3 text-emerald-300" />
                Libera tavolo
              </button>
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-800/80 text-[11px]"
                onClick={() => {
                  duplicateTable(contextMenu.table)
                  setContextMenu(null)
                }}
              >
                <Copy className="w-3 h-3 text-slate-200" />
                Duplica tavolo
              </button>
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-800/80 text-[11px]"
                onClick={() => {
                  openEditLabel(contextMenu.table)
                  setContextMenu(null)
                }}
              >
                <Edit2 className="w-3 h-3 text-slate-200" />
                Modifica etichetta
              </button>
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-rose-600/20 text-[11px] text-rose-200"
                onClick={() => {
                  deleteTable(contextMenu.table.id)
                  setContextMenu(null)
                }}
              >
                <Trash2 className="w-3 h-3" />
                Elimina dal layout
              </button>
            </div>
          </div>
        )}

        {showEditLabel && editingTable && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-100">
                  Modifica etichetta tavolo
                </h3>
                <button
                  onClick={() => setShowEditLabel(false)}
                  className="rounded-full border border-slate-600 bg-slate-800/80 p-1 hover:border-slate-400"
                >
                  <X className="w-3 h-3 text-slate-200" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs text-slate-400 mb-1">
                  <p>
                    Tavolo{' '}
                    <span className="font-semibold text-slate-100">
                      #{editingTable.table_number}
                    </span>
                  </p>
                  <p className="text-[11px]">
                    Etichetta attuale:{' '}
                    <span className="font-mono text-slate-200">
                      {editingTable.table_label}
                    </span>
                  </p>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">
                    Nuova etichetta
                  </span>
                  <input
                    type="text"
                    className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    value={editingTable.table_label}
                    onChange={(e) =>
                      setEditingTable((prev) =>
                        prev ? { ...prev, table_label: e.target.value } : prev
                      )
                    }
                  />
                </label>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  onClick={() => setShowEditLabel(false)}
                  className="inline-flex items-center justify-center rounded-full border border-slate-600 bg-slate-800/80 px-3 py-1.5 text-[11px] text-slate-200 hover:border-slate-400"
                >
                  Annulla
                </button>
                <button
                  onClick={handleSaveLabel}
                  className="inline-flex items-center justify-center rounded-full border border-emerald-500 bg-emerald-500 px-3 py-1.5 text-[11px] text-slate-950 font-semibold hover:bg-emerald-400"
                >
                  Salva
                </button>
              </div>
            </div>
          </div>
        )}

        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-cyan-400" />
                  Impostazioni layout
                </h3>
                <button
                  onClick={() => setShowSettings(false)}
                  className="rounded-full border border-slate-600 bg-slate-800/80 p-1 hover:border-slate-400"
                >
                  <X className="w-3 h-3 text-slate-200" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="flex items-center justify-between mb-1">
                    <span className="text-slate-300">Dimensione griglia</span>
                    <span className="text-slate-400">{settings.gridSize}px</span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={80}
                    value={settings.gridSize}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        gridSize: Number(e.target.value),
                      }))
                    }
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between mb-1">
                    <span className="text-slate-300">Dimensione tavolo base</span>
                    <span className="text-slate-400">{settings.tableSize}px</span>
                  </label>
                  <input
                    type="range"
                    min={40}
                    max={120}
                    value={settings.tableSize}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        tableSize: Number(e.target.value),
                      }))
                    }
                    className="w-full"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Mostra griglia</span>
                  <button
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        showGrid: !prev.showGrid,
                      }))
                    }
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] ${
                      settings.showGrid
                        ? 'border-cyan-500/70 bg-cyan-500/10 text-cyan-200'
                        : 'border-slate-600 bg-slate-800/80 text-slate-300'
                    }`}
                  >
                    {settings.showGrid ? (
                      <>
                        <Eye className="w-3 h-3" />
                        Attiva
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3 h-3" />
                        Nascondi
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => setShowSettings(false)}
                  className="w-full px-4 py-3 bg-gradient-to-r from-cyan-600 to-sky-500 hover:from-cyan-500 hover:to-blue-500 rounded-lg font-bold text-white"
                >
                  âœ“ Salva
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}