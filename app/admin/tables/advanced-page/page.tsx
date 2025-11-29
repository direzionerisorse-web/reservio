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
  guests_count?: number
  check_in_time?: string
  merged_with?: string[]
  booking_id?: string
}

interface Area {
  id: string
  name: string
  max_tables: number
}

interface LayoutSettings {
  gridSize: number
  tableSize: number
  showGrid: boolean
  theme: 'dark' | 'light'
  zoomLevel: number
  viewAll: boolean
}

interface ContextMenu {
  x: number
  y: number
  tableId: string
}

const TABLE_STATUS_COLORS = {
  available: 'bg-green-500 shadow-lg shadow-green-500/50',
  occupied: 'bg-blue-500 shadow-lg shadow-blue-500/50',
  arriving: 'bg-yellow-500 shadow-lg shadow-yellow-500/50',
  reserved: 'bg-purple-500 shadow-lg shadow-purple-500/50',
  unavailable: 'bg-gray-600 shadow-lg shadow-gray-500/30',
  merged: 'bg-pink-500 shadow-lg shadow-pink-500/50',
}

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
  const [editLabel, setEditLabel] = useState('')
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null)
  const [draggedTable, setDraggedTable] = useState<string | null>(null)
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
          const enriched = (tablesRes.data as any[]).map((t, idx) => ({
            ...t,
            x: (idx % 5) * 100 + 50,
            y: Math.floor(idx / 5) * 100 + 50,
            width: 60,
            height: 60,
            capacity: t.capacity || 2,
            shape: t.shape || 'square',
            table_label: t.table_label || `T${t.table_number}`,
            merged_with: t.merged_with || [],
          }))
          setTables(enriched)
        }
      } catch (error) {
        console.error('Errore caricamento:', error)
      }
    }
    fetchData()
  }, [])

  const visibleTables = settings.viewAll
    ? tables
    : selectedArea
    ? tables.filter((t) => t.area_id === selectedArea)
    : tables

  // SAVE LAYOUT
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
      alert('✅ Layout salvato!')
    } catch (error) {
      alert('❌ Errore salvataggio')
    }
  }

  // STAMPA
  const handlePrint = () => {
    const printWindow = window.open('', '', 'width=800,height=600')
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <body style="font-family:Arial; padding:20px;">
            <h1>Piano Tavoli - ${areas.find(a => a.id === selectedArea)?.name}</h1>
            <p>Tavoli: ${visibleTables.length}</p>
            <table border="1" style="width:100%; border-collapse:collapse;">
              <tr style="background:#f0f0f0;">
                <th>Tavolo</th><th>Etichetta</th><th>Capienza</th><th>Status</th><th>Pos X</th><th>Pos Y</th>
              </tr>
              ${visibleTables.map(t => `
                <tr>
                  <td>T${t.table_number}</td>
                  <td>${t.table_label}</td>
                  <td>${t.capacity}</td>
                  <td>${t.status}</td>
                  <td>${t.x}</td>
                  <td>${t.y}</td>
                </tr>
              `).join('')}
            </table>
          </body>
        </html>
      `)
      printWindow.document.close()
      printWindow.print()
    }
  }

  // MOUSE HANDLERS
  const handleTableMouseDown = (e: React.MouseEvent, tableId: string) => {
    if (e.button === 2) {
      e.preventDefault()
      setContextMenu({ x: e.clientX, y: e.clientY, tableId })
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

  // CONTEXT MENU ACTIONS
  const updateTableStatus = (tableId: string, status: Table['status']) => {
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status } : t))
    )
    setContextMenu(null)
  }

  const openEditLabel = (table: Table) => {
    setEditingTable(table)
    setEditLabel(table.table_label)
    setShowEditLabel(true)
    setContextMenu(null)
  }

  const saveLabel = () => {
    if (editingTable && editLabel.trim()) {
      setTables((prev) =>
        prev.map((t) =>
          t.id === editingTable.id
            ? { ...t, table_label: editLabel.trim() }
            : t
        )
      )
      setShowEditLabel(false)
      setEditingTable(null)
      setEditLabel('')
    }
  }

  const unmergeTable = (tableId: string) => {
    setTables((prev) => {
      const table = prev.find((t) => t.id === tableId)
      if (!table?.merged_with?.length) return prev

      return prev.map((t) => {
        if (t.id === tableId) {
          return {
            ...t,
            status: 'available',
            merged_with: [],
            width: settings.tableSize,
          }
        }
        if (table && table.merged_with && table.merged_with.includes(t.id)) {
          return {
            ...t,
            status: 'available',
            merged_with: [],
            width: settings.tableSize,
          }
        }
        return t
      })
    })
    setContextMenu(null)
  }

  const deleteTable = (tableId: string) => {
    if (confirm('Eliminare questo tavolo? Non sarà recoverable.')) {
      setTables((prev) => prev.filter((t) => t.id !== tableId))
      setContextMenu(null)
    }
  }

  const addTable = () => {
    const newTable: Table = {
      id: `table_${Date.now()}`,
      table_number: Math.max(...tables.map(t => t.table_number), 0) + 1,
      table_label: `T${Math.max(...tables.map(t => t.table_number), 0) + 1}`,
      area_id: selectedArea,
      status: 'available',
      x: 100,
      y: 100,
      width: 60,
      height: 60,
      capacity: 2,
      shape: 'square',
      merged_with: [],
    }
    setTables([...tables, newTable])
  }

  // KPI STATS
  const stats = {
    total: visibleTables.length,
    available: visibleTables.filter(t => t.status === 'available').length,
    occupied: visibleTables.filter(t => t.status === 'occupied').length,
    reserved: visibleTables.filter(t => t.status === 'reserved').length,
  }

  return (
    <div
      className="flex h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* SIDEBAR */}
      <div className="w-80 bg-gradient-to-b from-slate-900/80 to-slate-950/80 backdrop-blur-xl border-r border-slate-700/50 flex flex-col overflow-hidden">
        {/* HEADER */}
        <div className="p-6 border-b border-slate-700/50">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
            🏛️ Floor Plan Pro
          </h1>
          <p className="text-sm text-slate-400 mt-1">Advanced Sala Management 2030</p>
        </div>

        {/* AREA SELECTOR */}
        <div className="p-4 space-y-3 border-b border-slate-700/50">
          <label className="text-sm font-semibold text-slate-300 flex items-center gap-2">
            <Layers size={16} />
            Area
          </label>
          <select
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            className="w-full px-4 py-3 bg-gradient-to-r from-slate-800/50 to-slate-700/50 border border-cyan-500/30 rounded-lg text-white outline-none"
          >
            <option value="">-- Tutte le Aree --</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => setSettings(prev => ({ ...prev, viewAll: !prev.viewAll }))}
            className="w-full px-3 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium transition"
          >
            {settings.viewAll ? '🔍 Vista Singola' : '🗺️ Visualizza Tutte'}
          </button>
        </div>

        {/* KPI STATS */}
        <div className="p-4 space-y-2 border-b border-slate-700/50">
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2 bg-green-900/30 border border-green-500/30 rounded">
              <p className="text-xs text-slate-400">Disponibili</p>
              <p className="text-xl font-bold text-green-400">{stats.available}</p>
            </div>
            <div className="p-2 bg-blue-900/30 border border-blue-500/30 rounded">
              <p className="text-xs text-slate-400">Occupati</p>
              <p className="text-xl font-bold text-blue-400">{stats.occupied}</p>
            </div>
            <div className="p-2 bg-purple-900/30 border border-purple-500/30 rounded">
              <p className="text-xs text-slate-400">Riservati</p>
              <p className="text-xl font-bold text-purple-400">{stats.reserved}</p>
            </div>
            <div className="p-2 bg-slate-800/50 border border-slate-600/50 rounded">
              <p className="text-xs text-slate-400">Totali</p>
              <p className="text-xl font-bold text-slate-300">{stats.total}</p>
            </div>
          </div>
        </div>

        {/* ACTIONS */}
        <div className="p-4 space-y-2 border-b border-slate-700/50">
          <button
            onClick={addTable}
            className="w-full px-4 py-2 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 rounded-lg font-medium text-sm flex items-center justify-center gap-2"
          >
            <Plus size={16} />
            Aggiungi Tavolo
          </button>

          <button
            onClick={saveLayout}
            className="w-full px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 rounded-lg font-medium text-sm flex items-center justify-center gap-2"
          >
            <Save size={16} />
            Salva Layout
          </button>

          <button
            onClick={handlePrint}
            className="w-full px-4 py-2 bg-gradient-to-r from-orange-600 to-yellow-600 hover:from-orange-500 hover:to-yellow-500 rounded-lg font-medium text-sm flex items-center justify-center gap-2"
          >
            <Printer size={16} />
            Stampa
          </button>

          <button
            onClick={() => setShowSettings(true)}
            className="w-full px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 rounded-lg font-medium text-sm flex items-center justify-center gap-2"
          >
            <Settings size={16} />
            Impostazioni
          </button>
        </div>

        {/* LEGENDA */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <p className="text-sm font-semibold text-slate-300">📊 Status Legenda</p>
          <div className="space-y-2 text-xs">
            {Object.entries(TABLE_STATUS_COLORS).map(([status, color]) => (
              <div key={status} className="flex items-center gap-2">
                <div className={`w-4 h-4 rounded ${color}`} />
                <span className="capitalize text-slate-300">{status}</span>
              </div>
            ))}
          </div>

          <p className="text-sm font-semibold text-slate-300 mt-4">⌨️ Comandi</p>
          <div className="space-y-1 text-xs text-slate-400">
            <p>🖱️ <strong>Click destro:</strong> Menu azioni</p>
            <p>🖱️ <strong>Drag:</strong> Sposta tavolo</p>
            <p>✏️ <strong>Modifica:</strong> Rinomina etichetta</p>
          </div>
        </div>
      </div>

      {/* CANVAS */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* TOP BAR */}
        <div className="h-14 bg-slate-900/50 border-b border-slate-700/50 flex items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-400">Zoom:</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSettings(prev => ({ ...prev, zoomLevel: Math.max(0.5, prev.zoomLevel - 0.1) }))}
                className="p-1 rounded hover:bg-slate-700/50"
              >
                <Minus size={16} />
              </button>
              <span className="w-12 text-center text-sm font-mono">{Math.round(settings.zoomLevel * 100)}%</span>
              <button
                onClick={() => setSettings(prev => ({ ...prev, zoomLevel: Math.min(2, prev.zoomLevel + 0.1) }))}
                className="p-1 rounded hover:bg-slate-700/50"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* FLOOR CANVAS */}
        <div
          id="floor-canvas"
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
            {visibleTables.map((table) => (
              <div
                key={table.id}
                className={`absolute cursor-grab active:cursor-grabbing flex items-center justify-center font-bold text-white shadow-2xl transition-all ${
                  TABLE_STATUS_COLORS[table.status] || TABLE_STATUS_COLORS.available
                } ${table.shape === 'round' ? 'rounded-full' : 'rounded-lg'}`}
                style={{
                  left: `${table.x}px`,
                  top: `${table.y}px`,
                  width: `${table.width + table.capacity * 5}px`,
                  height: `${table.height + table.capacity * 5}px`,
                  zIndex: isDragging && draggedTable === table.id ? 100 : 10,
                }}
                onMouseDown={(e) => handleTableMouseDown(e, table.id)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setContextMenu({ x: e.clientX, y: e.clientY, tableId: table.id })
                }}
              >
                <div className="text-center">
                  <div className="text-lg font-bold">{table.table_label}</div>
                  <div className="text-xs">👥 {table.capacity}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CONTEXT MENU */}
      {contextMenu && (
        <div
          className="fixed bg-slate-800 border border-slate-700 rounded-lg shadow-2xl z-[200]"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
        >
          {(() => {
            const table = tables.find(t => t.id === contextMenu.tableId)
            return (
              <div className="py-1">
                <button
                  onClick={() => openEditLabel(table!)}
                  className="block w-full text-left px-4 py-2 text-sm text-cyan-400 hover:bg-slate-700"
                >
                  ✏️ Modifica Etichetta
                </button>
                <hr className="border-slate-700 my-1" />
                <button
                  onClick={() => updateTableStatus(contextMenu.tableId, 'available')}
                  className="block w-full text-left px-4 py-2 text-sm text-green-400 hover:bg-slate-700"
                >
                  ✓ Disponibile
                </button>
                <button
                  onClick={() => updateTableStatus(contextMenu.tableId, 'occupied')}
                  className="block w-full text-left px-4 py-2 text-sm text-blue-400 hover:bg-slate-700"
                >
                  👥 Occupato
                </button>
                <button
                  onClick={() => updateTableStatus(contextMenu.tableId, 'reserved')}
                  className="block w-full text-left px-4 py-2 text-sm text-purple-400 hover:bg-slate-700"
                >
                  🔒 Riservato
                </button>
                <button
                  onClick={() => updateTableStatus(contextMenu.tableId, 'unavailable')}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-400 hover:bg-slate-700"
                >
                  ⛔ Indisponibile
                </button>
                <hr className="border-slate-700 my-1" />
                {table?.merged_with && table.merged_with.length > 0 && (
                  <button
                    onClick={() => unmergeTable(contextMenu.tableId)}
                    className="block w-full text-left px-4 py-2 text-sm text-yellow-400 hover:bg-slate-700"
                  >
                    ↔️ Separa
                  </button>
                )}
                <button
                  onClick={() => deleteTable(contextMenu.tableId)}
                  className="block w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-slate-700"
                >
                  🗑️ Elimina
                </button>
                <button
                  onClick={() => setContextMenu(null)}
                  className="block w-full text-left px-4 py-2 text-sm text-slate-400 hover:bg-slate-700"
                >
                  ✕ Chiudi
                </button>
              </div>
            )
          })()}
        </div>
      )}

      {/* EDIT LABEL MODAL */}
      {showEditLabel && editingTable && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-700/50 rounded-2xl p-8 w-96 shadow-2xl">
            <h2 className="text-2xl font-bold mb-6">✏️ Modifica Etichetta Tavolo</h2>
            
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-slate-300 mb-2 block">
                  Etichetta Tavolo
                </label>
                <p className="text-xs text-slate-400 mb-3">
                  Puoi usare: T1, T100, TVIP, VIP, VISTA, ESTERNO, oppure qualsiasi testo desideri
                </p>
                <input
                  type="text"
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                  placeholder="Es: T1, VIP, VISTA, 100..."
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white outline-none focus:border-cyan-500 transition"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveLabel()
                    if (e.key === 'Escape') setShowEditLabel(false)
                  }}
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={saveLabel}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 rounded-lg font-bold text-white transition"
                >
                  ✓ Salva
                </button>
                <button
                  onClick={() => setShowEditLabel(false)}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 rounded-lg font-bold text-slate-300 transition"
                >
                  ✕ Annulla
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-700/50 rounded-2xl p-8 w-96 shadow-2xl">
            <h2 className="text-2xl font-bold mb-6">Impostazioni</h2>
            <div className="space-y-6">
              <div>
                <label className="text-sm font-semibold text-slate-300 mb-2 block">📏 Griglia</label>
                <input
                  type="range"
                  min="10"
                  max="50"
                  value={settings.gridSize}
                  onChange={(e) => setSettings(prev => ({ ...prev, gridSize: parseInt(e.target.value) }))}
                  className="w-full"
                />
                <span className="text-xs text-slate-400">{settings.gridSize}px</span>
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className="w-full px-4 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 rounded-lg font-bold text-white"
              >
                ✓ Salva
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}