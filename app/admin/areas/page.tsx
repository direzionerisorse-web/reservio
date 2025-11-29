'use client'

import { useEffect, useState } from 'react'
import { Plus, Edit2, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react'

interface Area {
  id: string
  name: string
  max_tables: number
}

export default function AreasManagementPage() {
  const [areas, setAreas] = useState<Area[]>([])
  const [loading, setLoading] = useState(true)
  const [formData, setFormData] = useState({ name: '', max_tables: 10 })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const fetchAreas = async () => {
    try {
      const res = await fetch('/api/areas')
      const result = await res.json()
      setAreas(result.areas || [])
    } catch (err) {
      console.error('Errore caricamento aree:', err)
      setMessage({ type: 'error', text: 'Errore caricamento aree' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAreas()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name || formData.max_tables < 1) {
      setMessage({ type: 'error', text: 'Compila tutti i campi' })
      return
    }

    try {
      const method = editingId ? 'PUT' : 'POST'
      const body = editingId
        ? { id: editingId, ...formData }
        : formData

      const res = await fetch('/api/areas', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      const result = await res.json()

      if (result.success) {
        setMessage({ type: 'success', text: result.message })
        setFormData({ name: '', max_tables: 10 })
        setEditingId(null)
        fetchAreas()

        // Nascondi messaggio dopo 3 secondi
        setTimeout(() => setMessage(null), 3000)
      } else {
        setMessage({ type: 'error', text: result.error || 'Errore' })
      }
    } catch (err) {
      console.error('Errore:', err)
      setMessage({ type: 'error', text: 'Errore server' })
    }
  }

  const handleEdit = (area: Area) => {
    setEditingId(area.id)
    setFormData({ name: area.name, max_tables: area.max_tables })
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Sei sicuro? Eliminerai l\'area e TUTTI i tavoli collegati!')) return

    try {
      const res = await fetch(`/api/areas?id=${id}`, { method: 'DELETE' })
      const result = await res.json()

      if (result.success) {
        setMessage({ type: 'success', text: result.message })
        fetchAreas()
        setTimeout(() => setMessage(null), 3000)
      }
    } catch (err) {
      console.error('Errore eliminazione:', err)
      setMessage({ type: 'error', text: 'Errore eliminazione' })
    }
  }

  const handleCancel = () => {
    setEditingId(null)
    setFormData({ name: '', max_tables: 10 })
  }

  if (loading) {
    return (
      <div className="p-6 text-center text-white/60">
        <p>Caricamento... ⏳</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-950 to-neutral-900 p-6">
      <div className="max-w-6xl mx-auto">
        {/* HEADER */}
        <div className="mb-10">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-primary-400 to-secondary-400 bg-clip-text text-transparent mb-2">
            Gestione Aree Ristorante
          </h1>
          <p className="text-white/60">
            Crea, modifica e elimina le aree. I tavoli vengono popolati automaticamente.
          </p>
        </div>

        {/* MESSAGE */}
        {message && (
          <div
            className={`mb-6 p-4 rounded-lg flex items-center gap-3 ${
              message.type === 'success'
                ? 'bg-green-500/20 border border-green-500/50 text-green-300'
                : 'bg-red-500/20 border border-red-500/50 text-red-300'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* FORM */}
          <div className="lg:col-span-1">
            <div className="bg-neutral-900/50 border border-white/10 rounded-2xl p-6 sticky top-6">
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary-400" />
                {editingId ? 'Modifica Area' : 'Nuova Area'}
              </h2>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Nome */}
                <div>
                  <label className="block text-sm font-semibold text-white mb-2">
                    Nome Area *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="es. Sala Principale, Terrazza, Lounge..."
                    className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/40 focus:border-primary-400 outline-none transition-all"
                  />
                </div>

                {/* Numero Tavoli */}
                <div>
                  <label className="block text-sm font-semibold text-white mb-2">
                    Numero Tavoli *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={formData.max_tables}
                    onChange={(e) => setFormData({ ...formData, max_tables: parseInt(e.target.value) })}
                    className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white focus:border-primary-400 outline-none transition-all"
                  />
                  <p className="text-xs text-white/40 mt-1">
                    {formData.max_tables} tavoli verranno creati automaticamente
                  </p>
                </div>

                {/* Buttons */}
                <div className="flex gap-2 pt-4">
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white font-semibold rounded-lg transition-all"
                  >
                    {editingId ? 'Aggiorna' : 'Crea'}
                  </button>

                  {editingId && (
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="flex-1 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-lg transition-all"
                    >
                      Annulla
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          {/* LISTA AREE */}
          <div className="lg:col-span-2">
            <div className="space-y-3">
              {areas.length === 0 ? (
                <div className="bg-neutral-900/50 border border-white/10 rounded-2xl p-8 text-center">
                  <p className="text-white/60">Nessuna area creata. Crea la prima area! ➕</p>
                </div>
              ) : (
                areas.map((area) => (
                  <div
                    key={area.id}
                    className="bg-neutral-900/50 border border-white/10 rounded-xl p-6 hover:border-white/20 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-white">{area.name}</h3>
                        <p className="text-sm text-white/60 mt-1">
                          🪑 {area.max_tables} tavoli
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(area)}
                          className="p-2 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 transition-all"
                          title="Modifica"
                        >
                          <Edit2 className="w-5 h-5" />
                        </button>

                        <button
                          onClick={() => handleDelete(area.id)}
                          className="p-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 transition-all"
                          title="Elimina"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}