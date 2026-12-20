import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { ProtectedRoute } from './features/auth/ProtectedRoute'
import { useAuth } from './features/auth/useAuth'
import { LoginPage } from './features/auth/LoginPage'
import { RegisterPage } from './features/auth/RegisterPage'
import { LoadingState } from './components/States'

const DashboardPage = lazy(() =>
  import('./features/analytics/DashboardPage').then((module) => ({
    default: module.DashboardPage,
  })),
)
const IssueCreatePage = lazy(() =>
  import('./features/issues/IssueCreatePage').then((module) => ({
    default: module.IssueCreatePage,
  })),
)
const IssueDetailPage = lazy(() =>
  import('./features/issues/IssueDetailPage').then((module) => ({
    default: module.IssueDetailPage,
  })),
)
const IssueEditPage = lazy(() =>
  import('./features/issues/IssueEditPage').then((module) => ({
    default: module.IssueEditPage,
  })),
)
const IssueListPage = lazy(() =>
  import('./features/issues/IssueListPage').then((module) => ({
    default: module.IssueListPage,
  })),
)

function App() {
  const { loading } = useAuth()

  if (loading) {
    return <LoadingState label="Restoring your session…" />
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/issues" replace />} />
          <Route path="/dashboard" element={<Suspense fallback={<LoadingState label="Loading page…" />}><DashboardPage /></Suspense>} />
          <Route path="/issues" element={<Suspense fallback={<LoadingState label="Loading page…" />}><IssueListPage /></Suspense>} />
          <Route path="/issues/new" element={<Suspense fallback={<LoadingState label="Loading page…" />}><IssueCreatePage /></Suspense>} />
          <Route path="/issues/:id" element={<Suspense fallback={<LoadingState label="Loading page…" />}><IssueDetailPage /></Suspense>} />
          <Route path="/issues/:id/edit" element={<Suspense fallback={<LoadingState label="Loading page…" />}><IssueEditPage /></Suspense>} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/issues" replace />} />
    </Routes>
  )
}

export default App
