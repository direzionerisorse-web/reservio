'use client'

import { useState, useEffect } from 'react'
import { Plus, Trash2, Edit2, Save, X, Info } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'

interface Area {
  id: string
  name: string
  maxtables: number
  copertitotali: number
  createdat: string
  updatedat: string
}

export default function AreasPage() {
  const [areas, setAreas] = useState<Area[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    maxtables: '',
    copertitotali: '',
    createdat: '',
    updatedat: '',
  })
  const [showForm, setShowForm] = useState(false)
  const [message, setMessage] = useState('')
  const [type, setType] = useState<'success' | 'error'>('success')

  useEffect(() => {
    loadAreas()
  }, [])

  const loadAreas = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('restaurantareas')
        .select('id, name, maxtables, copertitotali, createdat, updatedat')
        .order('createdat', { ascending: true })
      if (error) throw error
      setAreas(data)
    } catch (err) {
      setMessage('Errore caricamento aree')
      setType('error')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!formData.name.trim() || !formData.maxtables || !formData.copertitotali) {
      setMessage('Compila tutti i campi correttamente')
      setType('error')
      return
    }
    if (parseInt(formData.maxtables) <= 0 || parseInt(formData.copertitotali) <= 0) {
      setMessage('Tavoli e coperti devono essere maggiori di 0')
      setType('error')
      return
    }
    try {
      if (editingId) {
        // UPDATE
        const { error } = await supabase
          .from('restaurantareas')
          .update({
            name: formData.name,
            maxtables: parseInt(formData.maxtables),
            copertitotali: parseInt(formData.copertitotali),
          })
          .eq('id', editingId)
        if (error) throw error
      } else {
        // CREATE
        const { error } = await supabase
          .from('restaurantareas')
          .insert({
            name: formData.name,
            maxtables: parseInt(formData.maxtables),
            copertitotali: parseInt(formData.copertitotali),
          })
        if (error) throw error
      }
      setMessage('Salvato!')
      setType('success')
      loadAreas()
      setFormData({ name: '', maxtables: '', copertitotali: '', createdat: '', updatedat: '' })
      setEditingId(null)
      setShowForm(false)
    } catch (err) {
      setMessage('Errore nel salvataggio')
      setType('error')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Sei sicuro di voler eliminare questa area?')) return
    try {
      const { error } = await supabase.from('restaurantareas').delete().eq('id', id)
      if (error) throw error
      setMessage('Area eliminata')
      setType('success')
      loadAreas()
    } catch (err) {
      setMessage('Errore nell\'eliminazione')
      setType('error')
    }
  }

  const handleEdit = (area: Area) => {
    setFormData({
      name: area.name,
      maxtables: area.maxtables.toString(),
      copertitotali: area.copertitotali.toString(),
      createdat: area.createdat,
      updatedat: area.updatedat,
    })
    setEditingId(area.id)
    setShowForm(true)
  }

  const handleCancel = () => {
    setFormData({ name: '', maxtables: '', copertitotali: '', createdat: '', updatedat: '' })
    setEditingId(null)
    setShowForm(false)
    setMessage('')
  }

  return (
    <div className="w-full max-w-4xl mx-auto p-4">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">Gestione Aree</h1>
        <p className="text-slate-600 dark:text-slate-400">Configura le aree del tuo locale, tavoli e coperti totali.</p>
      </div>

      {/* Messaggi */}
      {message && (
        <div className={`mb-4 p-3 rounded-lg  flex items-center gap-2 ${type === 'success' ? 'bg-green-100 dark:bg-green-900/50 text-green-900 dark:text-green-200 border-green-300 dark:border-green-700 border' : 'bg-red-100 dark:bg-red-900/50 text-red-900 dark:text-red-200 border-red-300 dark:border-red-700 border'}`}>
          <Info className="w-4 h-4" />
          <span>{message}</span>
        </div>
      )}

      {/* FORM AGGIUNGI/MODIFICA */}
      {showForm && (
        <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/30 border-2 border-blue-400 dark:border-blue-600 rounded-lg animate-fade-in">
          <h2 className="text-lg font-bold text-blue-900 dark:text-blue-200 mb-4">{editingId ? 'Modifica Area' : 'Aggiungi Nuova Area'}</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-1">Nome Area</label>
              <input
                type="text"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                placeholder="Es: Sala Principale, Terrazza, VIP"
                className="w-full px-3 py-2 border border-slate-400 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-1">Numero Massimo Tavoli</label>
              <input
                type="number"
                min={1}
                value={formData.maxtables}
                onChange={e => setFormData({ ...formData, maxtables: e.target.value })}
                placeholder="10"
                className="w-full px-3 py-2 border border-slate-400 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-1">Coperti Totali Area</label>
              <input
                type="number"
                min={1}
                value={formData.copertitotali}
                onChange={e => setFormData({ ...formData, copertitotali: e.target.value })}
                placeholder="40 (10 tavoli x 4 coperti)"
                className="w-full px-3 py-2 border border-slate-400 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-slate-500 mt-1">Somma dei posti a sedere in questa area</p>
            </div>
          </div>
          <div className="flex gap-2 mt-4 flex-wrap">
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-colors"
            >
              <Save size={18} /> Salva
            </button>
            <button
              onClick={handleCancel}
              className="flex items-center gap-2 px-4 py-2 bg-slate-400 hover:bg-slate-500 text-white rounded-lg font-semibold transition-colors"
            >
              <X size={18} /> Annulla
            </button>
          </div>
        </div>
      )}

      {/* BUTTON AGGIUNGI */}
      {!showForm && (
        <button
          onClick={() => { setShowForm(true); setEditingId(null); setFormData({ name: '', maxtables: '', copertitotali: '', createdat: '', updatedat: '' }); setMessage('') }}
          className="mb-6 flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-semibold transition-colors"
        >
          <Plus size={20} /> Aggiungi Area
        </button>
      )}

      {/* LISTA AREE */}
      <div className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center h-32"><p>Caricamento...</p></div>
        ) : areas.length === 0 ? (
          <div className="p-6 bg-slate-100 dark:bg-slate-800 rounded-lg text-center">
            <p className="text-slate-600 dark:text-slate-400 text-lg">Nessuna area configurata. Inizia aggiungendone una!</p>
          </div>
        ) : areas.map(area => (
          <div key={area.id} className="p-4 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-2 md:gap-4 transition-shadow hover:shadow-lg">
            <div className="flex-1">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">{area.name}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Massimo Tavoli: <span className="font-bold text-teal-600 dark:text-teal-400">{area.maxtables}</span>
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Coperti Totali: <span className="font-bold text-amber-600 dark:text-amber-400">{area.copertitotali}</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-500 mt-2">
                Creato: {new Date(area.createdat).toLocaleDateString('it-IT')}
              </p>
            </div>
            <div className="flex gap-2 ml-0 md:ml-4">
              <button
                onClick={() => handleEdit(area)}
                className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                title="Modifica"
              >
                <Edit2 size={18} />
              </button>
              <button
                onClick={() => handleDelete(area.id)}
                className="p-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                title="Elimina"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* INFO USO */}
      <div className="mt-8 p-4 bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-400 dark:border-yellow-600 rounded-lg">
        <h3 className="font-bold text-yellow-900 dark:text-yellow-200 mb-2">Come Usare</h3>
        <ul className="text-sm text-yellow-800 dark:text-yellow-200 space-y-1 pl-4 list-disc">
          <li>Aggiungi le aree del tuo locale: sala, terrazza, VIP...</li>
          <li>Specifica il numero massimo di tavoli per ogni area</li>
          <li>Imposta il totale posti area (anche media tavoli x capienza)</li>
          <li>Usa questi dati nei moduli di prenotazione</li>
          <li>Monitora le prenotazioni per area nel dashboard</li>
        </ul>
      </div>
    </div>
  )
}
