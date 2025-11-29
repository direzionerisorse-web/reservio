'use client'

import { useEffect, useState } from 'react'
import { LayoutGrid, BarChart3, Settings, Home } from 'lucide-react'
import TableFloorPlan from '@/components/TableFloorPlan'
import OccupancyDashboard from '@/components/OccupancyDashboard'
import { supabase } from '@/lib/supabaseClient'

interface Area {
  id: string
  name: string
  max_tables: number
}

type ViewMode = 'floor' | 'dashboard' | 'settings'

export default function TablesManagementPage() {
  const [areas, setAreas] = useState<Area[]>([])
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('floor')
  const [loading, setLoading] = useState(true)

  const fetchAreas = async () => {
    try {
      const { data, error } = await supabase
        .from('restaurant_areas')
        .select('*')
        .order('name')

      if (error) throw error
      setAreas(data || [])

      // Seleziona la prima area di default
      if (data && data.length > 0 && !selectedAreaId) {
        setSelectedAreaId(data[0].id)
      }
    } catch (err) {
      console.error('Errore caricamento aree:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAreas()
  }, [])

  if (loading) {
    return (
      <div className="p-6 text-center text-white/60">
        <p>Caricamento... ⏳</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-950 to-neutral-900">
      {/* HEADER */}
      <div className="border-b border-white/10 bg-neutral-950/50 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-primary-400 to-secondary-400 bg-clip-text text-transparent">
                Gestione Tavoli
              </h1>
              <p className="text-sm text-white/60 mt-1">
                Monitora occupazione, check-in/out e permanenza in tempo reale
              </p>
            </div>

            {/* AREA SELECTOR */}
            {areas.length > 1 && (
              <select
                value={selectedAreaId || ''}
                onChange={(e) => setSelectedAreaId(e.target.value)}
                className="px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white text-sm cursor-pointer hover:bg-white/20 transition-all"
              >
                <option value="">Tutte le aree</option>
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* TAB NAVIGATION */}
          <div className="flex gap-2">
            <button
              onClick={() => setViewMode('floor')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
                viewMode === 'floor'
                  ? 'bg-primary-500 text-white'
                  : 'bg-white/10 text-white/60 hover:bg-white/20'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              Piano Tavoli
            </button>

            <button
              onClick={() => setViewMode('dashboard')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
                viewMode === 'dashboard'
                  ? 'bg-primary-500 text-white'
                  : 'bg-white/10 text-white/60 hover:bg-white/20'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Dashboard
            </button>

            <button
              onClick={() => setViewMode('settings')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
                viewMode === 'settings'
                  ? 'bg-primary-500 text-white'
                  : 'bg-white/10 text-white/60 hover:bg-white/20'
              }`}
            >
              <Settings className="w-4 h-4" />
              Impostazioni
            </button>
          </div>
        </div>
      </div>

      {/* CONTENUTO PRINCIPALE */}
      <div className="max-w-7xl mx-auto px-6 py-10">
        {viewMode === 'floor' && (
          <div className="bg-neutral-900/50 border border-white/10 rounded-2xl p-8">
            <TableFloorPlan
              areaId={selectedAreaId || undefined}
              onTableClick={(table) => {
                // Qui puoi aggiungere la logica per click su un tavolo
                console.log('Tavolo cliccato:', table)
              }}
              editable={true}
            />
          </div>
        )}

        {viewMode === 'dashboard' && (
          <div>
            <OccupancyDashboard areaId={selectedAreaId || undefined} />
          </div>
        )}

        {viewMode === 'settings' && (
          <div className="bg-neutral-900/50 border border-white/10 rounded-2xl p-8 text-white/60">
            <p>⚙️ Sezione Impostazioni - Disponibile prossimamente</p>
          </div>
        )}
      </div>
    </div>
  )
}