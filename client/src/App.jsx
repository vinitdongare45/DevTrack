import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { ProtectedRoute } from './features/auth/ProtectedRoute'
import { useAuth } from './features/auth/useAuth'
import { LoginPage } from './features/auth/LoginPage'
import { RegisterPage } from './features/auth/RegisterPage'
import { IssueCreatePage } from './features/issues/IssueCreatePage'
import { IssueDetailPage } from './features/issues/IssueDetailPage'
import { IssueEditPage } from './features/issues/IssueEditPage'
import { IssueListPage } from './features/issues/IssueListPage'
import { LoadingState } from './components/States'
import { DashboardPage } from './features/analytics/DashboardPage'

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
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/issues" element={<IssueListPage />} />
          <Route path="/issues/new" element={<IssueCreatePage />} />
          <Route path="/issues/:id" element={<IssueDetailPage />} />
          <Route path="/issues/:id/edit" element={<IssueEditPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/issues" replace />} />
    </Routes>
  )
}

export default App
