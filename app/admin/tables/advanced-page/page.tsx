'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import {
  Download,
  Upload,
  Settings,
  Printer,
  Copy,
  Trash2,
  Move,
  Zap,
  RefreshCw,
  Eye,
  EyeOff,
  Grid3x3,
  Maximize2,
  HelpCircle,
  Save,
  X,
  Plus,
  Minus,
  Layers,
} from 'lucide-react'

interface Table {
  id: string
  table_number: number
  area_id: string
  status: 'available' | 'occupied' | 'arriving' | 'extended_stay' | 'reserved' | 'unavailable' | 'merged'
  x: number
  y: number
  width: number
  height: number
  guests_count?: number
  check_in_time?: string
  merged_with?: string[]
  custom_color?: string
}

interface Area {
  id: string
  name: string
  bg_color: string
  text_color: string
  max_tables: number
}

interface LayoutSettings {
  gridSize: number
  tableSize: number
  spacing: number
  showGrid: boolean
  theme: 'dark' | 'light'
  zoomLevel: number
}

// ============================================
// COLORI AREE FUTURISTICI 2030
// ============================================
const FUTURISTIC_AREA_COLORS = {
  default: {
    bg: 'bg-gradient-to-br from-purple-900/30 via-indigo-900/20 to-blue-900/10',
    border: 'border-purple-500/50',
    label: 'text-purple-300',
    accent: 'from-purple-600 to-indigo-600',
  },
  sala_principale: {
    bg: 'bg-gradient-to-br from-cyan-900/30 via-blue-900/20 to-indigo-900/10',
    border: 'border-cyan-500/50',
    label: 'text-cyan-300',
    accent: 'from-cyan-600 to-blue-600',
  },
  terrazza: {
    bg: 'bg-gradient-to-br from-amber-900/30 via-orange-900/20 to-yellow-900/10',
    border: 'border-amber-500/50',
    label: 'text-amber-300',
    accent: 'from-amber-600 to-orange-600',
  },
  lounge: {
    bg: 'bg-gradient-to-br from-pink-900/30 via-rose-900/20 to-red-900/10',
    border: 'border-pink-500/50',
    label: 'text-pink-300',
    accent: 'from-pink-600 to-rose-600',
  },
  bar: {
    bg: 'bg-gradient-to-br from-green-900/30 via-emerald-900/20 to-teal-900/10',
    border: 'border-green-500/50',
    label: 'text-green-300',
    accent: 'from-green-600 to-emerald-600',
  },
  privato: {
    bg: 'bg-gradient-to-br from-violet-900/30 via-purple-900/20 to-magenta-900/10',
    border: 'border-violet-500/50',
    label: 'text-violet-300',
    accent: 'from-violet-600 to-purple-600',
  },
}

// STATUS COLORS - FUTURISTIC HOLOGRAM STYLE
const TABLE_STATUS_COLORS = {
  available: 'bg-gradient-to-br from-green-500 to-emerald-600 shadow-lg shadow-green-500/50',
  occupied: 'bg-gradient-to-br from-blue-500 to-cyan-600 shadow-lg shadow-blue-500/50',
  arriving: 'bg-gradient-to-br from-yellow-500 to-amber-600 shadow-lg shadow-yellow-500/50',
  extended_stay: 'bg-gradient-to-br from-red-500 to-orange-600 shadow-lg shadow-red-500/50',
  reserved: 'bg-gradient-to-br from-purple-500 to-indigo-600 shadow-lg shadow-purple-500/50',
  unavailable: 'bg-gradient-to-br from-gray-600 to-slate-700 shadow-lg shadow-gray-500/30',
  merged: 'bg-gradient-to-br from-pink-500 to-rose-600 shadow-lg shadow-pink-500/50',
}

export default function AdvancedFloorPlanPage() {
  const [areas, setAreas] = useState<Area[]>([])
  const [tables, setTables] = useState<Table[]>([])
  const [selectedArea, setSelectedArea] = useState<string>('')
  const [selectedTables, setSelectedTables] = useState<Set<string>>(new Set())
  const [settings, setSettings] = useState<LayoutSettings>({
    gridSize: 20,
    tableSize: 60,
    spacing: 10,
    showGrid: true,
    theme: 'dark',
    zoomLevel: 1,
  })
  const [showSettings, setShowSettings] = useState(false)
  const [showLegend, setShowLegend] = useState(true)
  const [isDragging, setIsDragging] = useState(false)
  const [draggedTable, setDraggedTable] = useState<string | null>(null)

  // FETCH AREE E TAVOLI
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [areasRes, tablesRes] = await Promise.all([
          supabase.from('restaurant_areas').select('*'),
          supabase.from('table_occupancy').select('*'),
        ])

        if (areasRes.data) {
          const enrichedAreas = (areasRes.data as any[]).map((area) => ({
            ...area,
            bg_color: FUTURISTIC_AREA_COLORS.default.bg,
            text_color: FUTURISTIC_AREA_COLORS.default.label,
          }))
          setAreas(enrichedAreas)
          if (!selectedArea && enrichedAreas.length > 0) {
            setSelectedArea(enrichedAreas[0].id)
          }
        }

        if (tablesRes.data) {
          const enrichedTables = (tablesRes.data as any[]).map((t, idx) => ({
            ...t,
            x: (idx % 5) * 100 + 50,
            y: Math.floor(idx / 5) * 100 + 50,
            width: settings.tableSize,
            height: settings.tableSize,
          }))
          setTables(enrichedTables)
        }
      } catch (error) {
        console.error('Errore caricamento dati:', error)
      }
    }

    fetchData()
  }, [])

  // FILTRA TAVOLI PER AREA
  const visibleTables = selectedArea
    ? tables.filter((t) => t.area_id === selectedArea)
    : tables

  // ==========================================
  // DRAG & DROP HANDLERS
  // ==========================================
  const handleTableMouseDown = (e: React.MouseEvent, tableId: string) => {
    if (e.ctrlKey) {
      // Ctrl+Click = Multi-select (per merge)
      setSelectedTables((prev) => {
        const newSet = new Set(prev)
        if (newSet.has(tableId)) {
          newSet.delete(tableId)
        } else {
          newSet.add(tableId)
        }
        return newSet
      })
    } else {
      // Drag
      setIsDragging(true)
      setDraggedTable(tableId)
      setSelectedTables(new Set([tableId]))
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !draggedTable) return

    const canvas = document.querySelector('#floor-plan-canvas') as HTMLElement
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX - rect.left) / settings.zoomLevel
    const y = (e.clientY - rect.top) / settings.zoomLevel

    setTables((prev) =>
      prev.map((t) =>
        t.id === draggedTable
          ? {
              ...t,
              x: Math.max(0, Math.round(x / settings.gridSize) * settings.gridSize),
              y: Math.max(0, Math.round(y / settings.gridSize) * settings.gridSize),
            }
          : t
      )
    )
  }

  const handleMouseUp = () => {
    setIsDragging(false)
    setDraggedTable(null)
  }

  // ==========================================
  // MERGE TAVOLI
  // ==========================================
  const mergeTables = () => {
    if (selectedTables.size < 2) {
      alert('Seleziona almeno 2 tavoli (Ctrl+Click)')
      return
    }

    const tableIds = Array.from(selectedTables)
    const mainTable = tableIds[0]
    const othersToMerge = tableIds.slice(1)

    setTables((prev) =>
      prev.map((t) => {
        if (t.id === mainTable) {
          return {
            ...t,
            status: 'merged',
            merged_with: othersToMerge,
            width: t.width + othersToMerge.length * (settings.tableSize / 2),
          }
        }
        if (othersToMerge.includes(t.id)) {
          return { ...t, status: 'merged', merged_with: [mainTable] }
        }
        return t
      })
    )

    setSelectedTables(new Set())
  }

  // ==========================================
  // UNMERGE TAVOLI
  // ==========================================
  const unmergeTables = (tableId: string) => {
    setTables((prev) =>
      prev.map((t) => {
        if (t.id === tableId && t.merged_with) {
          return {
            ...t,
            status: 'available',
            merged_with: undefined,
            width: settings.tableSize,
          }
        }
        if (t.merged_with?.includes(tableId)) {
          return {
            ...t,
            status: 'available',
            merged_with: t.merged_with.filter((id) => id !== tableId),
          }
        }
        return t
      })
    )
  }

  return (
    <div
      className="flex h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* ===== SIDEBAR CONTROLS ===== */}
      <div className="w-80 bg-gradient-to-b from-slate-900/80 to-slate-950/80 backdrop-blur-xl border-r border-slate-700/50 flex flex-col overflow-hidden">
        {/* HEADER */}
        <div className="p-6 border-b border-slate-700/50">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
            🏛️ Floor Plan Pro
          </h1>
          <p className="text-sm text-slate-400 mt-1">Advanced Sala Management 2030</p>
        </div>

        {/* AREA SELECTOR - ADVANCED DROPDOWN */}
        <div className="p-4 space-y-3 border-b border-slate-700/50">
          <label className="text-sm font-semibold text-slate-300 flex items-center gap-2">
            <Layers size={16} />
            Seleziona Area
          </label>
          <select
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            className="w-full px-4 py-3 bg-gradient-to-r from-slate-800/50 to-slate-700/50 border border-cyan-500/30 rounded-lg text-white font-medium hover:border-cyan-400/50 focus:border-cyan-400 outline-none transition-all backdrop-blur-sm"
          >
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name} ({area.max_tables} tavoli)
              </option>
            ))}
          </select>

          {/* AREA STATS */}
          {selectedArea && (
            <div className="mt-4 p-3 rounded-lg bg-gradient-to-br from-purple-900/20 to-indigo-900/20 border border-purple-500/20">
              <p className="text-xs text-slate-300">
                📊 Tavoli visibili: <span className="text-cyan-400 font-bold">{visibleTables.length}</span>
              </p>
              <p className="text-xs text-slate-300 mt-1">
                ✓ Disponibili:{' '}
                <span className="text-green-400 font-bold">
                  {visibleTables.filter((t) => t.status === 'available').length}
                </span>
              </p>
            </div>
          )}
        </div>

        {/* TOOLBAR BUTTONS */}
        <div className="p-4 space-y-2 border-b border-slate-700/50">
          <button
            onClick={mergeTables}
            disabled={selectedTables.size < 2}
            className="w-full px-4 py-2 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium text-sm transition-all flex items-center justify-center gap-2"
          >
            <Zap size={16} />
            Unisci {selectedTables.size > 0 ? `(${selectedTables.size})` : 'Tavoli'}
          </button>

          <button
            onClick={() => setShowSettings(true)}
            className="w-full px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 rounded-lg font-medium text-sm transition-all flex items-center justify-center gap-2"
          >
            <Settings size={16} />
            Impostazioni
          </button>

          <div className="flex gap-2">
            <button className="flex-1 px-3 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 rounded-lg font-medium text-sm transition-all flex items-center justify-center gap-2">
              <Download size={16} />
              Export
            </button>
            <button className="flex-1 px-3 py-2 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 rounded-lg font-medium text-sm transition-all flex items-center justify-center gap-2">
              <Printer size={16} />
              Stampa
            </button>
          </div>
        </div>

        {/* LEGENDA - MOBILE FRIENDLY */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <button
            onClick={() => setShowLegend(!showLegend)}
            className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 transition-all flex items-center justify-between"
          >
            <span className="text-sm font-semibold text-slate-300 flex items-center gap-2">
              <HelpCircle size={16} />
              Come usare
            </span>
            {showLegend ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>

          {showLegend && (
            <div className="space-y-2 p-3 rounded-lg bg-gradient-to-br from-slate-800/30 to-slate-900/30 border border-slate-700/50 text-xs text-slate-400">
              <div className="space-y-2">
                <div className="flex items-start gap-2">
                  <span className="text-lg">🖱️</span>
                  <div>
                    <p className="font-semibold text-slate-300">Drag & Drop</p>
                    <p>Trascina i tavoli per spostarli</p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <span className="text-lg">⌨️</span>
                  <div>
                    <p className="font-semibold text-slate-300">Ctrl + Click</p>
                    <p>Seleziona multipli (evidenziati)</p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <span className="text-lg">👆</span>
                  <div>
                    <p className="font-semibold text-slate-300">Mobile: Long-Press</p>
                    <p>Tieni premuto per options menu</p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <span className="text-lg">⚡</span>
                  <div>
                    <p className="font-semibold text-slate-300">Merge</p>
                    <p>Seleziona 2+ tavoli, premi "Unisci"</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STATUS LEGEND */}
          <div className="mt-4 p-3 rounded-lg bg-gradient-to-br from-slate-800/30 to-slate-900/30 border border-slate-700/50">
            <p className="text-sm font-semibold text-slate-300 mb-2">📊 Status Tavoli</p>
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-gradient-to-br from-green-500 to-emerald-600" />
                <span>Disponibile</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-gradient-to-br from-blue-500 to-cyan-600" />
                <span>Occupato</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-gradient-to-br from-yellow-500 to-amber-600" />
                <span>In Arrivo</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-gradient-to-br from-red-500 to-orange-600" />
                <span>Permanenza Lunga</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===== CANVAS AREA ===== */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* TOP BAR */}
        <div className="h-14 bg-slate-900/50 border-b border-slate-700/50 flex items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-400">Zoom:</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    zoomLevel: Math.max(0.5, prev.zoomLevel - 0.1),
                  }))
                }
                className="p-1 rounded hover:bg-slate-700/50 transition-all"
              >
                <Minus size={16} />
              </button>
              <span className="w-12 text-center text-sm font-mono">
                {Math.round(settings.zoomLevel * 100)}%
              </span>
              <button
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    zoomLevel: Math.min(2, prev.zoomLevel + 0.1),
                  }))
                }
                className="p-1 rounded hover:bg-slate-700/50 transition-all"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          <div className="text-sm text-slate-400">
            Selezionati: <span className="text-cyan-400 font-bold">{selectedTables.size}</span>
          </div>
        </div>

        {/* FLOOR PLAN CANVAS */}
        <div
          id="floor-plan-canvas"
          className="flex-1 overflow-auto bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 relative"
          style={{
            backgroundImage: settings.showGrid
              ? `linear-gradient(0deg, rgba(51,65,85,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(51,65,85,0.1) 1px, transparent 1px)`
              : 'none',
            backgroundSize: `${settings.gridSize}px ${settings.gridSize}px`,
          }}
        >
          <div
            className="relative w-full h-full"
            style={{
              transform: `scale(${settings.zoomLevel})`,
              transformOrigin: 'top left',
            }}
          >
            {/* RENDER TAVOLI */}
            {visibleTables.map((table) => (
              <div
                key={table.id}
                className={`absolute cursor-grab active:cursor-grabbing transition-all ${
                  selectedTables.has(table.id) ? 'ring-2 ring-yellow-400' : ''
                } ${TABLE_STATUS_COLORS[table.status]} rounded-lg p-2 flex items-center justify-center font-bold text-white shadow-2xl hover:scale-110`}
                style={{
                  left: `${table.x}px`,
                  top: `${table.y}px`,
                  width: `${table.width}px`,
                  height: `${table.height}px`,
                  zIndex: selectedTables.has(table.id) ? 100 : 10,
                }}
                onMouseDown={(e) => handleTableMouseDown(e, table.id)}
              >
                <div className="text-center">
                  <div className="text-lg">T{table.table_number}</div>
                  {table.guests_count && <div className="text-xs">👥 {table.guests_count}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ===== SETTINGS MODAL ===== */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-700/50 rounded-2xl p-8 w-96 max-h-96 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold">Impostazioni</h2>
              <button
                onClick={() => setShowSettings(false)}
                className="p-2 hover:bg-slate-800 rounded-lg transition-all"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-6">
              {/* Grid Size */}
              <div>
                <label className="text-sm font-semibold text-slate-300 mb-2 block">
                  📏 Dimensione Griglia
                </label>
                <input
                  type="range"
                  min="10"
                  max="50"
                  value={settings.gridSize}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      gridSize: parseInt(e.target.value),
                    }))
                  }
                  className="w-full"
                />
                <span className="text-xs text-slate-400">{settings.gridSize}px</span>
              </div>

              {/* Table Size */}
              <div>
                <label className="text-sm font-semibold text-slate-300 mb-2 block">
                  🪑 Dimensione Tavoli
                </label>
                <input
                  type="range"
                  min="40"
                  max="120"
                  value={settings.tableSize}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      tableSize: parseInt(e.target.value),
                    }))
                  }
                  className="w-full"
                />
                <span className="text-xs text-slate-400">{settings.tableSize}px</span>
              </div>

              {/* Show Grid */}
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-300">
                  <Grid3x3 size={16} className="inline mr-2" />
                  Mostra Griglia
                </label>
                <input
                  type="checkbox"
                  checked={settings.showGrid}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      showGrid: e.target.checked,
                    }))
                  }
                  className="w-4 h-4"
                />
              </div>

              {/* Theme */}
              <div>
                <label className="text-sm font-semibold text-slate-300 mb-2 block">
                  🎨 Tema
                </label>
                <select
                  value={settings.theme}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      theme: e.target.value as 'dark' | 'light',
                    }))
                  }
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                >
                  <option value="dark">🌙 Scuro</option>
                  <option value="light">☀️ Chiaro</option>
                </select>
              </div>

              <button
                onClick={() => setShowSettings(false)}
                className="w-full px-4 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 rounded-lg font-bold text-white transition-all mt-6"
              >
                ✓ Salva Impostazioni
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}