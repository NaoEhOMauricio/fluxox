import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from '../context/AuthContext'
import { CaixaProvider } from '../context/CaixaContext'
import Layout from '../components/Layout'
import LoginPage from '../pages/LoginPage'
import DashboardPage from '../pages/DashboardPage'
import SalesPage from '../pages/SalesPage'
import ClientsPage from '../pages/ClientsPage'
import ReportsPage from '../pages/ReportsPage'
import BackupPage from '../pages/BackupPage'
import ProfilePage from '../pages/ProfilePage'
import ExpensesPage from '../pages/ExpensesPage'
import StockPage from '../pages/StockPage'
import SettingsPage from '../pages/SettingsPage'
import MesasPage from '../pages/MesasPage'
import DeliveryPage from '../pages/DeliveryPage'

// ─── Tela de trial expirado ───────────────────────────────────────────────────

function TrialExpiredGate({ children }: { children: React.ReactNode }) {
  const { appLocked, signOut } = useAuth()

  if (!appLocked) return <>{children}</>

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 px-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-md p-8 text-center space-y-6 shadow-2xl">
        <div className="text-5xl">⏰</div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-slate-100">Período de teste encerrado</h1>
          <p className="text-slate-400 text-sm">
            Seus 14 dias gratuitos terminaram. Para continuar usando o FluxoX, entre em contato para adquirir o acesso.
          </p>
        </div>
        <div className="bg-slate-900/60 rounded-xl p-4 space-y-2 text-sm text-left">
          <p className="text-slate-300 font-medium">O que você mantém:</p>
          <ul className="text-slate-400 space-y-1 text-xs list-disc list-inside">
            <li>Todos os seus dados ficam salvos</li>
            <li>Acesso liberado imediatamente após ativar</li>
          </ul>
        </div>
        <a
          href="https://wa.me/5500000000000?text=Olá! Quero ativar o FluxoX."
          target="_blank"
          rel="noreferrer"
          className="block w-full bg-green-600 hover:bg-green-500 text-white rounded-lg px-4 py-3 text-sm font-semibold transition-colors"
        >
          💬 Falar no WhatsApp
        </a>
        <button
          onClick={signOut}
          className="w-full text-slate-500 hover:text-slate-300 text-sm transition-colors"
        >
          Sair da conta
        </button>
      </div>
    </div>
  )
}

// ─── Rotas ────────────────────────────────────────────────────────────────────

function AppRoutes() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <span className="text-slate-400 text-sm">Carregando...</span>
      </div>
    )
  }

  if (!user) {
    return <LoginPage />
  }

  return (
    <TrialExpiredGate>
      <CaixaProvider>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="sales"     element={<SalesPage />} />
            <Route path="clients"   element={<ClientsPage />} />
            <Route path="reports"   element={<ReportsPage />} />
            <Route path="backup"    element={<BackupPage />} />
            <Route path="expenses"  element={<ExpensesPage />} />
            <Route path="stock"     element={<StockPage />} />
            <Route path="profile"   element={<ProfilePage />} />
            <Route path="settings"  element={<SettingsPage />} />
            <Route path="mesas"     element={<MesasPage />} />
            <Route path="delivery"  element={<DeliveryPage />} />
          </Route>
        </Routes>
      </CaixaProvider>
    </TrialExpiredGate>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
