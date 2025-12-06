'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Navigation from '@/components/Navigation'
import { useRestaurantStore } from '@/lib/store'
import { setDemoSession } from '@/lib/authProvider'

export default function LoginInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { setUser, language } = useRestaurantStore()
  
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isLogin, setIsLogin] = useState(true)

  const redirect = searchParams.get('redirect') || '/'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (!email || !password) {
        setError(language === 'it' ? 'Compila tutti i campi' : 'Fill all fields')
        setLoading(false)
        return
      }

      if (password.length < 6) {
        setError(language === 'it' ? 'Password almeno 6 caratteri' : 'Password at least 6 characters')
        setLoading(false)
        return
      }

      if (!email.includes('@')) {
        setError(language === 'it' ? 'Email non valida' : 'Invalid email')
        setLoading(false)
        return
      }

      const mockUser = {
        id: `user_${Date.now()}`,
        email: email,
        name: email.split('@')[0],
        restaurant_id: undefined,
      }

      setUser(mockUser)
      document.cookie = `auth-token=${mockUser.id}; path=/; max-age=${7 * 24 * 60 * 60}`

      router.push(redirect)
    } catch (err) {
      setError(language === 'it' ? 'Errore durante l\'accesso' : 'Error during login')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleDemo = (e: React.MouseEvent<HTMLButtonElement>) => {
  e.preventDefault();

  // 🔥 Set cookie DEMO MODE
  document.cookie = `demo-mode=true; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;

  // 🔥 Crea mock user
  const mockUser = {
    id: `user_demo_${Date.now()}`,
    email: 'demo@reservio.local',
    name: 'Demo User',
    restaurant_id: "demo_restaurant"
  };

  // 🔥 Set cookie auth-token
  document.cookie = `auth-token=${mockUser.id}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;

  // 🔥 Aggiorna stato globale
  setUser(mockUser);

  // 🔥 Vai alla dashboard admin
  router.push('/admin-dashboard');
};


  return (
    <>
      <Navigation />

      <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-12 flex items-center justify-center">
        <div className="max-w-md w-full mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-lg shadow-xl p-8">
            <div className="text-center mb-8">
              <div className="text-4xl mb-4">🍽️</div>
              <h1 className="text-3xl font-bold text-slate-900 mb-2">
                {isLogin 
                  ? (language === 'it' ? 'Accedi' : 'Login')
                  : (language === 'it' ? 'Registrati' : 'Sign Up')}
              </h1>
              <p className="text-slate-600">
                {isLogin
                  ? (language === 'it' ? 'Accedi al tuo account' : 'Sign in to your account')
                  : (language === 'it' ? 'Crea un nuovo account' : 'Create a new account')}
              </p>
            </div>

            {error && (
              <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-800 text-sm font-medium">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* EMAIL */}
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-900 mb-2">
                  {language === 'it' ? 'Email' : 'Email'}
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={language === 'it' ? 'tuo@email.com' : 'your@email.com'}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent"
                  disabled={loading}
                />
              </div>

              {/* PASSWORD */}
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-slate-900 mb-2">
                  {language === 'it' ? 'Password' : 'Password'}
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={language === 'it' ? 'Almeno 6 caratteri' : 'At least 6 characters'}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent"
                  disabled={loading}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-teal-600 hover:bg-teal-700 disabled:bg-slate-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
              >
                {loading
                  ? (language === 'it' ? 'Caricamento...' : 'Loading...')
                  : (isLogin
                    ? (language === 'it' ? 'Accedi' : 'Sign In')
                    : (language === 'it' ? 'Registrati' : 'Sign Up'))}
              </button>
            </form>

            {/* SWITCH LOGIN / SIGNUP */}
            <div className="mt-6 text-center">
              <p className="text-slate-600 text-sm">
                {isLogin
                  ? (language === 'it' ? 'Non hai un account?' : "Don't have an account?")
                  : (language === 'it' ? 'Hai già un account?' : 'Already have an account?')}
                {' '}
                <button
                  onClick={() => setIsLogin(!isLogin)}
                  className="text-teal-600 hover:text-teal-700 font-semibold"
                >
                  {isLogin
                    ? (language === 'it' ? 'Registrati' : 'Sign Up')
                    : (language === 'it' ? 'Accedi' : 'Sign In')}
                </button>
              </p>
            </div>

            {/* DEMO MODE */}
            <div className="mt-6 text-center">
              <button
                onClick={handleDemo}
                className="py-2 px-4 rounded-lg bg-blue-500 hover:bg-blue-600 text-white font-bold transition-colors"
                type="button"
              >
                {language === 'it' ? 'Accedi in DEMO MODE' : 'Access DEMO MODE'}
              </button>
            </div>

            {/* INFO BOX */}
            <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-xs text-blue-800 font-semibold mb-2">
                {language === 'it' ? '📌 Accesso Demo' : '📌 Demo Access'}
              </p>
              <p className="text-xs text-blue-700">
                {language === 'it'
                  ? 'Usa qualsiasi email e password (min 6 caratteri)'
                  : 'Use any email and password (min 6 characters)'}
              </p>
            </div>
          </div>

          <div className="text-center mt-6">
            <a
              href="/"
              className="text-slate-600 hover:text-slate-900 font-medium"
            >
              ← {language === 'it' ? 'Torna a casa' : 'Back to home'}
            </a>
          </div>
        </div>
      </main>
    </>
  )
}
