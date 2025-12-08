'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRestaurantStore } from '@/lib/store'
import { useState } from 'react'
import {
  LayoutDashboard,
  Settings,
  UtensilsCrossed,
  Calendar,
  UserCheck,
  Map,
  CheckCircle2,
  Clock,
  Users,
  Gift,
  TrendingUp,
  Mail,
  Users2,
  LogOut,
  ChevronLeft,
  ChevronRight,
  LucideIcon,
  Sparkles,
  Layers,
  LayoutGrid,
  Zap,
} from 'lucide-react'

interface MenuItem {
  label: string
  href: string
  icon: LucideIcon
  category: 'dashboard' | 'reservations' | 'management' | 'analytics' | 'settings'
  badge?: string
}

const menuItems: MenuItem[] = [
  // DASHBOARD SECTION (Viola Primary)
  { label: 'Dashboard', href: '/admin', icon: LayoutDashboard, category: 'dashboard' },

  // RESERVATIONS SECTION (Teal Secondary)
  { label: 'Calendario', href: '/admin/calendar', icon: Calendar, category: 'reservations' },
  { label: 'Nuova prenotazione', href: '/admin/reservations/manage', icon: Calendar, category: 'reservations' },
  { label: 'Prenotazioni Generale', href: '/admin/reservations', icon: Clock, category: 'reservations' },
  { label: 'Prenotazioni & Lista d\'attesa', href: '/admin/prenotazioni', icon: Users, category: 'reservations' },
  { label: 'Check-in & Reception', href: '/admin/checkin', icon: CheckCircle2, category: 'reservations' },
  
  // TAVOLI PLAN PRO ⭐
  { label: '🏛️ GESTIONE TAVOLI', href: '/admin/tables/advanced-page', icon: Zap, category: 'reservations',  },
  { label: 'Aree Ristorante', href: '/admin/areas', icon: Layers, category: 'reservations' },

  // MANAGEMENT SECTION (Oro Accent)
  { label: 'Menu', href: '/admin/menu', icon: UtensilsCrossed, category: 'management' },
  { label: 'Clienti', href: '/admin/customers', icon: Users, category: 'management' },
  { label: 'Loyalty', href: '/admin/loyalty', icon: Gift, category: 'management' },
  { label: 'Staff', href: '/admin/staff', icon: Users2, category: 'management' },

  // ANALYTICS SECTION (Verde Success)
  { label: 'Analytics', href: '/admin/analytics', icon: TrendingUp, category: 'analytics' },
  { label: 'Marketing', href: '/admin/marketing', icon: Mail, category: 'analytics' },
  { label: 'AI Analytics', href: '/admin/ai-analytics', icon: Sparkles, category: 'analytics' }, 

  // SETTINGS SECTION (Grigio Neutral)
  { label: 'Impostazioni', href: '/admin/settings', icon: Settings, category: 'settings' },
]

interface CategoryConfig {
  label: string
  color: string
  bgColor: string
  borderColor: string
  textColor: string
  hoverBg: string
}

const categoryConfig: Record<string, CategoryConfig> = {
  dashboard: {
    label: 'Dashboard',
    color: 'from-primary-600 to-primary-700',
    bgColor: 'bg-primary-900/20',
    borderColor: 'border-primary-700/50',
    textColor: 'text-primary-300',
    hoverBg: 'hover:bg-primary-800/30',
  },
  reservations: {
    label: 'Prenotazioni',
    color: 'from-secondary-600 to-secondary-700',
    bgColor: 'bg-secondary-900/20',
    borderColor: 'border-secondary-700/50',
    textColor: 'text-secondary-300',
    hoverBg: 'hover:bg-secondary-800/30',
  },
  management: {
    label: 'Gestione',
    color: 'from-accent-600 to-accent-700',
    bgColor: 'bg-accent-900/20',
    borderColor: 'border-accent-700/50',
    textColor: 'text-accent-300',
    hoverBg: 'hover:bg-accent-800/30',
  },
  analytics: {
    label: 'Analytics',
    color: 'from-emerald-600 to-emerald-700',
    bgColor: 'bg-emerald-900/20',
    borderColor: 'border-emerald-700/50',
    textColor: 'text-emerald-300',
    hoverBg: 'hover:bg-emerald-800/30',
  },
  settings: {
    label: 'Impostazioni',
    color: 'from-neutral-600 to-neutral-700',
    bgColor: 'bg-neutral-700/20',
    borderColor: 'border-neutral-600/50',
    textColor: 'text-neutral-300',
    hoverBg: 'hover:bg-neutral-700/30',
  },
}

export default function AdminSidebar() {
  const pathname = usePathname()
  const { user, setUser } = useRestaurantStore()
  const [isOpen, setIsOpen] = useState(true)

  const handleLogout = () => {
    document.cookie = 'auth-token=; path=/; max-age=0'
    document.cookie = 'user-role=; path=/; max-age=0'
    setUser(null)
    window.location.href = '/login'
  }

  // Raggruppa item per categoria
  const groupedItems = menuItems.reduce(
    (acc, item) => {
      const cat = item.category
      if (!acc[cat]) acc[cat] = []
      acc[cat].push(item)
      return acc
    },
    {} as Record<string, MenuItem[]>
  )

  return (
    <aside
      className={`fixed left-0 top-0 h-screen bg-gradient-to-b from-neutral-900 via-neutral-950 to-neutral-950 border-r border-neutral-800 transition-all duration-300 z-50 flex flex-col ${
        isOpen ? 'w-64' : 'w-[72px]'
      }`}
    >
      {/* Header */}
      <div className="h-16 px-4 border-b border-neutral-800 flex items-center justify-between gap-3">
        {isOpen ? (
          <>
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-600 to-secondary-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-primary-500/20">
                <span className="text-white font-bold text-base">S</span>
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-semibold text-white">Reservio</h1>
                <p className="text-xs text-neutral-400">Admin</p>
              </div>
            </div>
          </>
        ) : (
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-600 to-secondary-600 flex items-center justify-center mx-auto shadow-lg shadow-primary-500/20">
            <span className="text-white font-bold text-base">S</span>
          </div>
        )}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-1.5 hover:bg-neutral-800 rounded-md transition-colors flex-shrink-0"
        >
          {isOpen ? (
            <ChevronLeft size={18} className="text-neutral-400" />
          ) : (
            <ChevronRight size={18} className="text-neutral-400" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-6">
        {Object.entries(groupedItems).map(([category, items]) => {
          const config = categoryConfig[category as keyof typeof categoryConfig]
          return (
            <div key={category}>
              {isOpen && (
                <div className={`px-3 py-2 mb-2 rounded-lg ${config.bgColor} border ${config.borderColor}`}>
                  <p className={`text-xs font-bold uppercase tracking-wide ${config.textColor}`}>
                    {config.label}
                  </p>
                </div>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href
                  const Icon = item.icon
                  const itemConfig = categoryConfig[item.category as keyof typeof categoryConfig]
                  const isFloorPlanPro = item.label.includes('Floor Plan Pro')

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={!isOpen ? item.label : undefined}
                      className={`flex items-center gap-3 h-10 px-3 rounded-lg transition-all duration-150 group relative ${
                        active || isFloorPlanPro
                          ? `bg-gradient-to-r ${isFloorPlanPro ? 'from-cyan-600 to-purple-600' : itemConfig.color} text-white shadow-lg ${isFloorPlanPro ? 'shadow-cyan-500/50' : ''}`
                          : `text-neutral-400 ${itemConfig.hoverBg} hover:text-neutral-200`
                      }`}
                    >
                      <Icon size={20} className="flex-shrink-0" strokeWidth={1.5} />
                      {isOpen && (
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="text-sm font-medium truncate">{item.label}</span>
                          {item.badge && (
                            <span className="ml-auto text-xs px-2 py-0.5 bg-white/20 rounded-full font-bold whitespace-nowrap">
                              {item.badge}
                            </span>
                          )}
                        </div>
                      )}
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      {/* User + Logout */}
      <div className="border-t border-neutral-800 p-3 space-y-2">
        {user && isOpen && (
          <div className="px-3 py-2.5 rounded-lg bg-neutral-800/30 border border-neutral-700 hover:bg-neutral-800/50 transition-colors">
            <p className="text-xs font-semibold text-white truncate">{user.name}</p>
            <p className="text-xs text-neutral-400 truncate mt-0.5">{user.email}</p>
          </div>
        )}
        <button
          onClick={handleLogout}
          title="Esci"
          className="w-full h-10 flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-neutral-700 to-neutral-800 hover:from-neutral-600 hover:to-neutral-700 text-neutral-100 font-medium text-sm transition-all"
        >
          <LogOut size={18} />
          {isOpen && <span>Esci</span>}
        </button>
      </div>
    </aside>
  )
}