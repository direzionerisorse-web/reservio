'use client'

import { useEffect, useState, useRef } from 'react'
import { supabase } from '@/lib/supabaseClient'
import {
  QrCode, CheckCircle, Plus, Minus, Trash2, Settings, Save, Eye, EyeOff, Grid3x3, Layers,
  Lock, Unlock, Edit2, Copy, Download, Zap, Activity, Wifi, WifiOff, Flame, TrendingUp,
  Link2, Scissors, Tag, Move3, AlertCircle
} from 'lucide-react'

interface Table {
  id: string
  table_number: number
  table_label: string
  area_id: string
  status: 'available' | 'occupied' | 'arriving' | 'reserved' | 'unavailable' | 'merged' | 'delayed'
  x: number
  y: number
  width: number
  height: number
  capacity: number
  shape: 'square' | 'round'
  guests_count?: number
  check_in_time?: string
  merged_with?: string[]
  booking_id?: string
  delay_notified?: boolean
}

interface Notification {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  message: string
}

interface ContextMenu {
  x: number
  y: number
  tableId: string
  visible: boolean
}

const STATUS_CONFIG = {
  available: { color: 'from-green-400 to-green-600', shadow: 'shadow-green-500/50', icon: '✅', label: 'Disponibile' },
  occupied: { color: 'from-blue-400 to-blue-600', shadow: 'shadow-blue-500/50', icon: '👥', label: 'Occupato' },
  arriving: { color: 'from-yellow-400 to-yellow-600', shadow: 'shadow-yellow-500/50', icon: '⏳', label: 'In arrivo' },
  reserved: { color: 'from-purple-400 to-purple-600', shadow: 'shadow-purple-500/50', icon: '🔒', label: 'Prenotato' },
  unavailable: { color: 'from-slate-500 to-slate-700', shadow: 'shadow-slate-500/30', icon: '⛔', label: 'Indisponibile' },
  merged: { color: 'from-pink-400 to-pink-600', shadow: 'shadow-pink-500/50', icon: '🔗', label: 'Unito' },
  delayed: { color: 'from-red-400 to-red-600', shadow: 'shadow-red-500/50', icon: '⏰', label: 'Ritardo' }
}

const DEMO_TABLES: Table[] = [
  { id: 't1', table_number: 1, table_label: 'T1', area_id: 'main', status: 'available', x: 80, y: 80, width: 60, height: 60, capacity: 2, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't2', table_number: 2, table_label: 'T2', area_id: 'main', status: 'occupied', x: 220, y: 80, width: 60, height: 60, capacity: 3, shape: 'square', guests_count: 2, merged_with: [] },
  { id: 't3', table_number: 3, table_label: 'T3', area_id: 'main', status: 'available', x: 360, y: 80, width: 60, height: 60, capacity: 4, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't4', table_number: 4, table_label: 'T4', area_id: 'main', status: 'reserved', x: 500, y: 80, width: 60, height: 60, capacity: 2, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't5', table_number: 5, table_label: 'T5', area_id: 'main', status: 'available', x: 640, y: 80, width: 60, height: 60, capacity: 6, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't6', table_number: 6, table_label: 'T6', area_id: 'main', status: 'unavailable', x: 80, y: 220, width: 60, height: 60, capacity: 2, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't7', table_number: 7, table_label: 'T7', area_id: 'main', status: 'available', x: 220, y: 220, width: 60, height: 60, capacity: 4, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't8', table_number: 8, table_label: 'T8', area_id: 'main', status: 'available', x: 360, y: 220, width: 60, height: 60, capacity: 2, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't9', table_number: 9, table_label: 'T9', area_id: 'main', status: 'occupied', x: 500, y: 220, width: 60, height: 60, capacity: 5, shape: 'square', guests_count: 3, merged_with: [] },
  { id: 't10', table_number: 10, table_label: 'T10', area_id: 'main', status: 'available', x: 640, y: 220, width: 60, height: 60, capacity: 3, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't11', table_number: 11, table_label: 'T11', area_id: 'main', status: 'available', x: 80, y: 360, width: 60, height: 60, capacity: 2, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't12', table_number: 12, table_label: 'T12', area_id: 'main', status: 'available', x: 220, y: 360, width: 60, height: 60, capacity: 4, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't13', table_number: 13, table_label: 'T13', area_id: 'main', status: 'reserved', x: 360, y: 360, width: 60, height: 60, capacity: 6, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't14', table_number: 14, table_label: 'T14', area_id: 'main', status: 'available', x: 500, y: 360, width: 60, height: 60, capacity: 2, shape: 'square', guests_count: 0, merged_with: [] },
  { id: 't15', table_number: 15, table_label: 'T15', area_id: 'main', status: 'available', x: 640, y: 360, width: 60, height: 60, capacity: 5, shape: 'square', guests_count: 0, merged_with: [] },
]

export default function FloorPlanUltra() {
  const [tables, setTables] = useState<Table[]>(DEMO_TABLES)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [contextMenu, setContextMenu] = useState<ContextMenu>({ x: 0, y: 0, tableId: '', visible: false })
  const [draggedTable, setDraggedTable] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [editingLabel, setEditingLabel] = useState<{ tableId: string; value: string } | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [gridSize, setGridSize] = useState(20)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [showGrid, setShowGrid] = useState(true)
  const [selectedForMerge, setSelectedForMerge] = useState<string[]>([])

  const addNotification = (message: string, type: Notification['type'] = 'info') => {
    const id = Math.random().toString(36)
    setNotifications((prev) => [...prev, { id, type, message }])
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id))
    }, 4000)
  }

  // ✅ OPERAZIONE 1: AGGIUNGI TAVOLO
  const addTable = () => {
    const newNumber = Math.max(...tables.map(t => t.table_number), 0) + 1
    const newTable: Table = {
      id: `table_${Date.now()}`,
      table_number: newNumber,
      table_label: `T${newNumber}`,
      area_id: 'main',
      status: 'available',
      x: 100,
      y: 100,
      width: 60,
      height: 60,
      capacity: 2,
      shape: 'square',
      guests_count: 0,
      merged_with: [],
    }
    setTables([...tables, newTable])
    addNotification(`✅ Tavolo T${newNumber} aggiunto!`, 'success')
  }

  // ✅ OPERAZIONE 2: ELIMINA TAVOLO
  const deleteTable = (tableId: string) => {
    const table = tables.find(t => t.id === tableId)
    if (!table) return
    if (!confirm(`Eliminare tavolo ${table.table_label}? Non è reversibile.`)) return
    
    setTables(tables.filter(t => t.id !== tableId))
    setContextMenu({ x: 0, y: 0, tableId: '', visible: false })
    addNotification(`🗑️ Tavolo ${table.table_label} eliminato!`, 'success')
  }

  // ✅ OPERAZIONE 3: MODIFICA ETICHETTA
  const saveLabel = (tableId: string, newLabel: string) => {
    if (!newLabel.trim()) return
    setTables(tables.map(t => t.id === tableId ? { ...t, table_label: newLabel } : t))
    addNotification(`✏️ Etichetta aggiornata!`, 'success')
    setEditingLabel(null)
  }

  // ✅ OPERAZIONE 4: SALVA LAYOUT
  const saveLayout = () => {
    const layout = JSON.stringify(tables)
    localStorage.setItem('floorplan_layout', layout)
    addNotification(`💾 Layout salvato in memoria!`, 'success')
  }

  // ✅ OPERAZIONE 5: CARICA LAYOUT
  const loadLayout = () => {
    const saved = localStorage.getItem('floorplan_layout')
    if (saved) {
      setTables(JSON.parse(saved))
      addNotification(`📂 Layout caricato!`, 'success')
    } else {
      addNotification(`❌ Nessun layout salvato`, 'error')
    }
  }

  // ✅ OPERAZIONE 6: UNISCI TAVOLI
  const mergeTables = (table1Id: string, table2Id: string) => {
    const table1 = tables.find(t => t.id === table1Id)
    const table2 = tables.find(t => t.id === table2Id)
    if (!table1 || !table2) return

    const mergedCapacity = table1.capacity + table2.capacity
    setTables(tables.map(t => {
      if (t.id === table1Id) {
        return {
          ...t,
          status: 'merged',
          capacity: mergedCapacity,
          width: 100,
          merged_with: [...(t.merged_with || []), table2Id]
        }
      }
      if (t.id === table2Id) {
        return { ...t, status: 'merged', merged_with: [table1Id] }
      }
      return t
    }))
    addNotification(`🔗 ${table1.table_label} + ${table2.table_label} uniti! (Cap. ${mergedCapacity})`, 'success')
    setSelectedForMerge([])
    setContextMenu({ x: 0, y: 0, tableId: '', visible: false })
  }

  // ✅ OPERAZIONE 7: SEPARA TAVOLI
  const splitTable = (tableId: string) => {
    const table = tables.find(t => t.id === tableId)
    if (!table?.merged_with?.length) return

    const originalCapacity = Math.floor(table.capacity / 2)
    setTables(tables.map(t => {
      if (t.id === tableId || table.merged_with.includes(t.id)) {
        return {
          ...t,
          status: 'available',
          capacity: originalCapacity,
          width: 60,
          merged_with: []
        }
      }
      return t
    }))
    addNotification(`✂️ Tavolo separato!`, 'success')
    setContextMenu({ x: 0, y: 0, tableId: '', visible: false })
  }

  // ✅ OPERAZIONE 8: CAMBIA STATUS
  const changeStatus = (tableId: string, newStatus: Table['status']) => {
    const table = tables.find(t => t.id === tableId)
    if (!table) return
    setTables(tables.map(t => t.id === tableId ? { ...t, status: newStatus } : t))
    addNotification(`${STATUS_CONFIG[newStatus].icon} ${table.table_label} → ${STATUS_CONFIG[newStatus].label}`, 'success')
    setContextMenu({ x: 0, y: 0, tableId: '', visible: false })
  }

  // ✅ OPERAZIONE 9: DRAG & DROP
  const handleMouseDown = (e: React.MouseEvent, tableId: string) => {
    if (e.button === 2) {
      e.preventDefault()
      setContextMenu({ x: e.clientX, y: e.clientY, tableId, visible: true })
    } else {
      setIsDragging(true)
      setDraggedTable(tableId)
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !draggedTable) return
    const canvas = document.querySelector('#floor-canvas') as HTMLElement
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX - rect.left) / zoomLevel
    const y = (e.clientY - rect.top) / zoomLevel

    setTables(prev =>
      prev.map(t =>
        t.id === draggedTable
          ? {
              ...t,
              x: Math.max(0, Math.round(x / gridSize) * gridSize),
              y: Math.max(0, Math.round(y / gridSize) * gridSize),
            }
          : t
      )
    )
  }

  const handleMouseUp = () => {
    setIsDragging(false)
    setDraggedTable(null)
  }

  const stats = {
    total: tables.length,
    available: tables.filter(t => t.status === 'available').length,
    occupied: tables.filter(t => t.status === 'occupied').length,
    merged: tables.filter(t => t.status === 'merged').length,
    unavailable: tables.filter(t => t.status === 'unavailable').length,
    occupancyRate: ((tables.filter(t => t.status === 'occupied' || t.status === 'merged').length / tables.length) * 100).toFixed(1),
  }

  return (
    <div
      className="flex h-screen bg-gradient-to-br from-slate-950 via-[#0f172a] to-black text-white overflow-hidden relative"
      style={{
        background: 'radial-gradient(circle at 20% 50%, rgba(34,211,238,0.1) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(168,85,247,0.1) 0%, transparent 50%), linear-gradient(to br, #0f172a, #000000)',
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* SIDEBAR ULTRA PREMIUM */}
      <div className="w-96 bg-gradient-to-b from-slate-900/90 to-slate-950/90 backdrop-blur-3xl border-r border-cyan-500/20 flex flex-col overflow-hidden shadow-2xl">
        
        {/* HEADER NEON */}
        <div className="p-6 border-b border-cyan-500/20 bg-gradient-to-r from-cyan-600/15 via-purple-600/15 to-magenta-600/15 backdrop-blur-xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-4xl font-black bg-gradient-to-r from-cyan-300 via-purple-300 to-magenta-300 bg-clip-text text-transparent drop-shadow-lg">
                🏛️ FLOOR PRO
              </h1>
              <p className="text-xs text-cyan-300/80 font-semibold tracking-widest mt-1">ULTRA PREMIUM 2025</p>
            </div>
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-full blur opacity-50 animate-pulse"></div>
              <div className="relative bg-slate-950 rounded-full p-3 border border-cyan-500/40">
                <Activity size={20} className="text-cyan-400 animate-pulse" />
              </div>
            </div>
          </div>
        </div>

        {/* ACTION BUTTONS ULTRA */}
        <div className="p-4 space-y-2 border-b border-cyan-500/10">
          <button
            onClick={addTable}
            className="w-full px-4 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-green-500/40 transition-all hover:shadow-green-500/60 hover:scale-105 border border-green-400/30"
          >
            <Plus size={18} />
            ➕ Aggiungi Tavolo
          </button>
          
          <button
            onClick={saveLayout}
            className="w-full px-4 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/40 transition-all hover:shadow-cyan-500/60 hover:scale-105 border border-cyan-400/30"
          >
            <Save size={18} />
            💾 Salva Layout
          </button>

          <button
            onClick={loadLayout}
            className="w-full px-4 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-pink-500/40 transition-all hover:shadow-pink-500/60 hover:scale-105 border border-pink-400/30"
          >
            <Download size={18} />
            📂 Carica Layout
          </button>
        </div>

        {/* KPI DASHBOARD PREMIUM */}
        <div className="p-4 space-y-3 border-b border-cyan-500/10 bg-gradient-to-b from-slate-800/30 to-transparent">
          <p className="text-xs font-black text-cyan-300 uppercase tracking-widest">📊 ANALYTICS LIVE</p>
          
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-gradient-to-br from-green-900/50 to-green-800/20 border border-green-400/40 rounded-lg backdrop-blur-xl hover:border-green-400/60 transition-all cursor-pointer">
              <p className="text-xs text-green-300 font-black">DISPONIBILI</p>
              <p className="text-3xl font-black text-green-400 drop-shadow-lg">{stats.available}</p>
            </div>
            <div className="p-3 bg-gradient-to-br from-blue-900/50 to-blue-800/20 border border-blue-400/40 rounded-lg backdrop-blur-xl hover:border-blue-400/60 transition-all cursor-pointer">
              <p className="text-xs text-blue-300 font-black">OCCUPATI</p>
              <p className="text-3xl font-black text-blue-400 drop-shadow-lg">{stats.occupied}</p>
            </div>
            <div className="p-3 bg-gradient-to-br from-pink-900/50 to-pink-800/20 border border-pink-400/40 rounded-lg backdrop-blur-xl hover:border-pink-400/60 transition-all cursor-pointer">
              <p className="text-xs text-pink-300 font-black">UNITI</p>
              <p className="text-3xl font-black text-pink-400 drop-shadow-lg">{stats.merged}</p>
            </div>
            <div className="p-3 bg-gradient-to-br from-red-900/50 to-red-800/20 border border-red-400/40 rounded-lg backdrop-blur-xl hover:border-red-400/60 transition-all cursor-pointer">
              <p className="text-xs text-red-300 font-black">INDISPON.</p>
              <p className="text-3xl font-black text-red-400 drop-shadow-lg">{stats.unavailable}</p>
            </div>
          </div>

          <div className="p-3 bg-gradient-to-r from-slate-800/80 to-slate-700/80 border border-cyan-500/40 rounded-xl backdrop-blur-xl">
            <div className="flex justify-between items-center mb-2">
              <p className="text-xs font-black text-cyan-300">OCCUPANCY RATE</p>
              <Flame className="text-orange-400 animate-bounce" size={16} />
            </div>
            <div className="w-full h-3 bg-slate-700/80 rounded-full overflow-hidden border border-orange-400/30">
              <div
                className="h-full bg-gradient-to-r from-orange-400 via-red-500 to-pink-600 rounded-full transition-all duration-500 shadow-lg shadow-orange-500/50"
                style={{ width: `${stats.occupancyRate}%` }}
              />
            </div>
            <p className="text-xs text-orange-400 font-black mt-2">{stats.occupancyRate}% • {stats.total} tavoli</p>
          </div>
        </div>

        {/* SETTINGS */}
        <div className="p-4 border-b border-cyan-500/10 space-y-3">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="w-full px-4 py-2 bg-slate-800/80 hover:bg-slate-700/80 border border-cyan-500/30 rounded-lg text-sm font-semibold text-slate-300 flex items-center justify-center gap-2 transition-all hover:border-cyan-400/60 hover:text-cyan-300"
          >
            <Settings size={16} />
            ⚙️ Impostazioni
          </button>

          {showSettings && (
            <div className="space-y-2 p-3 bg-slate-800/50 rounded-lg border border-cyan-500/20">
              <div>
                <label className="text-xs text-cyan-300 font-bold block mb-2">📏 Grid Size</label>
                <input
                  type="range"
                  min="10"
                  max="50"
                  value={gridSize}
                  onChange={(e) => setGridSize(parseInt(e.target.value))}
                  className="w-full accent-cyan-400"
                />
                <span className="text-xs text-slate-400">{gridSize}px</span>
              </div>
              <div>
                <label className="text-xs text-cyan-300 font-bold block mb-2">🔍 Zoom</label>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={zoomLevel}
                  onChange={(e) => setZoomLevel(parseFloat(e.target.value))}
                  className="w-full accent-purple-400"
                />
                <span className="text-xs text-slate-400">{Math.round(zoomLevel * 100)}%</span>
              </div>
              <button
                onClick={() => setShowGrid(!showGrid)}
                className={`w-full px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                  showGrid
                    ? 'bg-cyan-600/80 text-white border border-cyan-400/50'
                    : 'bg-slate-700/80 text-slate-300 border border-slate-600/50'
                }`}
              >
                {showGrid ? '✅ Grid Visibile' : '❌ Grid Nascosto'}
              </button>
            </div>
          )}
        </div>

        {/* LEGEND NEON */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <p className="text-xs font-black text-cyan-300 uppercase tracking-widest">📋 STATUS LEGEND</p>
          <div className="space-y-2">
            {Object.entries(STATUS_CONFIG).map(([status, config]) => (
              <div key={status} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800/50 transition-all cursor-pointer group">
                <div className={`w-5 h-5 rounded-lg bg-gradient-to-br ${config.color} shadow-lg ${config.shadow} group-hover:scale-110 transition-transform`} />
                <span className="text-xs text-slate-300 font-semibold">{config.icon} {config.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* MAIN CANVAS ULTRA */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* TOP BAR NEON */}
        <div className="h-20 bg-gradient-to-r from-slate-900/80 via-cyan-900/30 to-slate-900/80 backdrop-blur-xl border-b border-cyan-500/20 flex items-center justify-between px-8 shadow-2xl relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/5 via-purple-500/5 to-magenta-500/5 animate-pulse"></div>
          <div className="flex items-center gap-6 relative z-10">
            <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-slate-800/80 border border-cyan-400/40 backdrop-blur-xl hover:border-cyan-400/60 transition-all hover:shadow-lg hover:shadow-cyan-500/50">
              <div className="relative">
                <div className="absolute inset-0 bg-cyan-500 rounded-full blur opacity-50"></div>
                <Activity size={18} className="text-cyan-400 relative" />
              </div>
              <span className="text-sm font-black text-cyan-300">LIVE SYNC</span>
            </div>

            <div className="flex items-center gap-3 relative z-10">
              <span className="text-sm text-slate-300 font-semibold">Zoom:</span>
              <button
                onClick={() => {
                  setZoomLevel(Math.max(0.5, zoomLevel - 0.1))
                  createParticles(window.innerWidth - 100, 40, 'rgba(168,85,247,0.8)')
                }}
                className="p-2 rounded-lg hover:bg-slate-700/80 transition-all hover:shadow-lg hover:shadow-purple-500/50 active:scale-90"
              >
                <Minus size={16} className="text-cyan-400" />
              </button>
              <span className="w-16 text-center text-sm font-black text-cyan-400 animate-pulse">{Math.round(zoomLevel * 100)}%</span>
              <button
                onClick={() => {
                  setZoomLevel(Math.min(2, zoomLevel + 0.1))
                  createParticles(window.innerWidth - 100, 40, 'rgba(34,211,238,0.8)')
                }}
                className="p-2 rounded-lg hover:bg-slate-700/80 transition-all hover:shadow-lg hover:shadow-cyan-500/50 active:scale-90"
              >
                <Plus size={16} className="text-purple-400" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 relative z-10">
            <button
              onClick={() => {
                setShowGrid(!showGrid)
                createParticles(window.innerWidth - 50, 40, 'rgba(236,72,153,0.8)')
              }}
              className="p-3 rounded-lg hover:bg-slate-700/80 transition-all hover:shadow-lg hover:shadow-pink-500/50 active:scale-90"
            >
              <Grid3x3 size={18} className={showGrid ? 'text-cyan-400 animate-spin' : 'text-slate-500'} />
            </button>
          </div>
        </div>

        {/* FLOOR CANVAS */}
        <div
          id="floor-canvas"
          className="flex-1 overflow-auto bg-gradient-to-br from-slate-950 via-slate-900/50 to-black relative"
          style={{
            backgroundImage: showGrid
              ? `linear-gradient(0deg, rgba(34,211,238,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.05) 1px, transparent 1px)`
              : 'none',
            backgroundSize: `${gridSize}px ${gridSize}px`,
            backgroundAttachment: 'local',
          }}
        >
          <div
            className="relative w-full h-full"
            style={{
              transform: `scale(${zoomLevel})`,
              transformOrigin: 'top left',
            }}
          >
            {tables.map((table) => (
              <div
                key={table.id}
                className={`absolute group cursor-grab active:cursor-grabbing flex flex-col items-center justify-center font-bold text-white rounded-2xl transition-all duration-300 backdrop-blur-sm
                  bg-gradient-to-br ${STATUS_CONFIG[table.status]?.color}
                  shadow-2xl ${STATUS_CONFIG[table.status]?.shadow}
                  border-2 border-white/30 hover:border-white/60
                  ${isDragging && draggedTable === table.id ? 'ring-4 ring-cyan-400/70 scale-110' : 'hover:scale-110'}
                  ${selectedForMerge.includes(table.id) ? 'ring-4 ring-magenta-400' : ''}
                `}
                style={{
                  left: `${table.x}px`,
                  top: `${table.y}px`,
                  width: `${table.width + (table.capacity - 2) * 8}px`,
                  height: `${table.height + (table.capacity - 2) * 8}px`,
                  zIndex: isDragging && draggedTable === table.id ? 100 : 10,
                  boxShadow: isDragging && draggedTable === table.id 
                    ? `0 0 40px ${STATUS_CONFIG[table.status]?.shadow.match(/shadow-\w+-(\d+)/)?.[1] || '500'}/80, inset 0 0 20px rgba(255,255,255,0.3)`
                    : `0 0 20px ${STATUS_CONFIG[table.status]?.shadow.match(/shadow-\w+-(\d+)/)?.[1] || '500'}/40`,
                }}
                onMouseDown={(e) => {
                  handleMouseDown(e, table.id)
                  if (e.button === 0) createParticles(e.clientX, e.clientY, STATUS_CONFIG[table.status]?.color?.includes('green') ? 'rgba(34,197,94,0.8)' : 'rgba(34,211,238,0.8)')
                }}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setContextMenu({ x: e.clientX, y: e.clientY, tableId: table.id, visible: true })
                }}
              >
                <div className="text-2xl font-black drop-shadow-lg animate-pulse">{table.table_label}</div>
                <div className="text-xs font-bold opacity-90">
                  👥 {table.guests_count}/{table.capacity}
                </div>
                {table.check_in_time && (
                  <div className="text-xs opacity-75 mt-1">⏱️ Active</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CONTEXT MENU PREMIUM */}
      {contextMenu.visible && (
        <div
          className="fixed bg-gradient-to-br from-slate-900/95 to-slate-950/95 backdrop-blur-2xl border-2 border-cyan-400/40 rounded-2xl shadow-2xl shadow-black/80 z-[200] overflow-hidden min-w-56 animate-in fade-in slide-in-from-top-2"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
        >
          {(() => {
            const table = tables.find((t) => t.id === contextMenu.tableId)
            if (!table) return null

            return (
              <div className="py-2">
                {/* HEADER */}
                <div className="px-4 py-3 border-b border-cyan-500/20 bg-gradient-to-r from-cyan-600/10 to-purple-600/10">
                  <p className="font-bold text-cyan-300">{table.table_label}</p>
                  <p className="text-xs text-slate-400">Capienza: {table.capacity}</p>
                </div>

                {/* OPERAZIONI PRINCIPALE */}
                {table.status === 'available' && !table.merged_with?.length && (
                  <>
                    <button
                      onClick={() => changeStatus(table.id, 'unavailable')}
                      className="block w-full text-left px-4 py-3 text-sm text-red-300 hover:bg-red-900/40 font-bold transition-all border-b border-cyan-500/10 flex items-center gap-2"
                    >
                      <Lock size={16} /> ⛔ Rendere Indisponibile
                    </button>
                    <button
                      onClick={() => setSelectedForMerge([...selectedForMerge, table.id])}
                      className="block w-full text-left px-4 py-3 text-sm text-pink-300 hover:bg-pink-900/40 font-bold transition-all border-b border-cyan-500/10 flex items-center gap-2"
                    >
                      <Link2 size={16} /> 🔗 Unisci Tavolo
                    </button>
                  </>
                )}

                {table.status === 'unavailable' && (
                  <button
                    onClick={() => changeStatus(table.id, 'available')}
                    className="block w-full text-left px-4 py-3 text-sm text-green-300 hover:bg-green-900/40 font-bold transition-all border-b border-cyan-500/10 flex items-center gap-2"
                  >
                    <Unlock size={16} /> ✅ Rendere Disponibile
                  </button>
                )}

                {table.merged_with && table.merged_with.length > 0 && (
                  <button
                    onClick={() => splitTable(table.id)}
                    className="block w-full text-left px-4 py-3 text-sm text-yellow-300 hover:bg-yellow-900/40 font-bold transition-all border-b border-cyan-500/10 flex items-center gap-2"
                  >
                    <Scissors size={16} /> ✂️ Separa Tavoli
                  </button>
                )}

                {selectedForMerge.length > 0 && selectedForMerge[0] !== table.id && (
                  <button
                    onClick={() => mergeTables(selectedForMerge[0], table.id)}
                    className="block w-full text-left px-4 py-3 text-sm text-purple-300 hover:bg-purple-900/40 font-bold transition-all border-b border-cyan-500/10 flex items-center gap-2 bg-purple-900/20"
                  >
                    <Link2 size={16} /> 🔗 Conferma Unione
                  </button>
                )}

                {/* OPERAZIONI SECONDARY */}
                <button
                  onClick={() => {
                    setEditingLabel({ tableId: table.id, value: table.table_label })
                    setContextMenu({ x: 0, y: 0, tableId: '', visible: false })
                  }}
                  className="block w-full text-left px-4 py-3 text-sm text-cyan-300 hover:bg-cyan-900/40 font-bold transition-all border-b border-cyan-500/10 flex items-center gap-2"
                >
                  <Edit2 size={16} /> ✏️ Modifica Etichetta
                </button>

                <button
                  onClick={() => changeStatus(table.id, 'occupied')}
                  className="block w-full text-left px-4 py-3 text-sm text-blue-300 hover:bg-blue-900/40 font-bold transition-all border-b border-cyan-500/10 flex items-center gap-2"
                >
                  <CheckCircle size={16} /> 👥 Occupato
                </button>

                <button
                  onClick={() => deleteTable(table.id)}
                  className="block w-full text-left px-4 py-3 text-sm text-orange-300 hover:bg-orange-900/40 font-bold transition-all flex items-center gap-2"
                >
                  <Trash2 size={16} /> 🗑️ Elimina Tavolo
                </button>

                <button
                  onClick={() => setContextMenu({ x: 0, y: 0, tableId: '', visible: false })}
                  className="block w-full text-left px-4 py-2 text-xs text-slate-400 hover:bg-slate-700/50 transition-all border-t border-cyan-500/10"
                >
                  ✕ Chiudi Menu
                </button>
              </div>
            )
          })()}
        </div>
      )}

      {/* EDIT LABEL MODAL */}
      {editingLabel && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-md flex items-center justify-center z-50">
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 border-2 border-cyan-400/40 rounded-2xl p-8 w-96 shadow-2xl shadow-black/80 animate-in zoom-in">
            <h2 className="text-2xl font-black mb-4 bg-gradient-to-r from-cyan-300 to-purple-300 bg-clip-text text-transparent">
              ✏️ Modifica Etichetta
            </h2>
            <input
              type="text"
              value={editingLabel.value}
              onChange={(e) => setEditingLabel({ ...editingLabel, value: e.target.value })}
              className="w-full px-4 py-3 bg-slate-800 border border-cyan-500/50 rounded-xl text-white font-bold outline-none focus:border-cyan-400 focus:shadow-lg focus:shadow-cyan-500/30 transition-all"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveLabel(editingLabel.tableId, editingLabel.value)
                if (e.key === 'Escape') setEditingLabel(null)
              }}
            />
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => saveLabel(editingLabel.tableId, editingLabel.value)}
                className="flex-1 px-4 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 rounded-xl font-bold text-white transition-all hover:shadow-lg hover:shadow-cyan-500/50"
              >
                ✓ Salva
              </button>
              <button
                onClick={() => setEditingLabel(null)}
                className="flex-1 px-4 py-3 bg-slate-700/80 hover:bg-slate-700 rounded-xl font-bold text-slate-300 transition-all"
              >
                ✕ Annulla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS */}
      <div className="fixed bottom-6 right-6 space-y-3 z-40 pointer-events-none">
        {notifications.map((notif) => (
          <div
            key={notif.id}
            className={`px-6 py-4 rounded-2xl backdrop-blur-3xl border-2 shadow-2xl pointer-events-auto animate-in slide-in-from-bottom-8 fade-in relative overflow-hidden ${
              notif.type === 'success'
                ? 'bg-green-900/80 border-green-400/60 text-green-100 shadow-green-500/50'
                : notif.type === 'error'
                ? 'bg-red-900/80 border-red-400/60 text-red-100 shadow-red-500/50'
                : 'bg-blue-900/80 border-blue-400/60 text-blue-100 shadow-blue-500/50'
            }`}
            style={{
              animation: 'slideInPulse 0.5s ease-out',
              boxShadow: notif.type === 'success' 
                ? '0 0 30px rgba(34,197,94,0.6), inset 0 0 20px rgba(34,197,94,0.2)'
                : notif.type === 'error'
                ? '0 0 30px rgba(239,68,68,0.6), inset 0 0 20px rgba(239,68,68,0.2)'
                : '0 0 30px rgba(59,130,246,0.6), inset 0 0 20px rgba(59,130,246,0.2)'
            }}
          >
            <div className={`absolute inset-0 bg-gradient-to-r ${
              notif.type === 'success'
                ? 'from-green-500/10 to-transparent'
                : notif.type === 'error'
                ? 'from-red-500/10 to-transparent'
                : 'from-blue-500/10 to-transparent'
            } animate-pulse`}></div>
            <p className="text-sm font-bold relative z-10">{notif.message}</p>
          </div>
        ))}
      </div>

      {/* GLOBAL STYLES */}
      <style>{`
        @keyframes slideInPulse {
          0% {
            transform: translateX(400px) scale(0.8);
            opacity: 0;
          }
          50% {
            transform: translateX(0) scale(1.05);
          }
          100% {
            transform: translateX(0) scale(1);
            opacity: 1;
          }
        }

        @keyframes glow {
          0%, 100% { text-shadow: 0 0 10px rgba(34,211,238,0.5); }
          50% { text-shadow: 0 0 20px rgba(168,85,247,0.8); }
        }

        @keyframes neonFlicker {
          0%, 19%, 21%, 23%, 25%, 54%, 56%, 100% { opacity: 1; }
          20%, 24%, 55% { opacity: 0.8; }
        }

        @keyframes liquidSwirl {
          0% { transform: rotate(0deg) scale(1); }
          50% { transform: rotate(180deg) scale(1.05); }
          100% { transform: rotate(360deg) scale(1); }
        }

        @keyframes floatUp {
          0% { 
            transform: translateY(0) translateX(0);
            opacity: 0;
          }
          50% {
            opacity: 1;
          }
          100% { 
            transform: translateY(-100px) translateX(20px);
            opacity: 0;
          }
        }

        .animate-glow { animation: glow 2s ease-in-out infinite; }
        .animate-neon-flicker { animation: neonFlicker 3s infinite; }
        .animate-liquid { animation: liquidSwirl 6s ease-in-out infinite; }

        button:active {
          animation: floatUp 0.6s ease-out;
        }
      `}</style>
    </div>
  )
}