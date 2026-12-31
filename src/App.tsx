import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { AuthProvider } from './contexts/AuthContext'
import { DataProvider, WorkspaceGate } from './contexts/DataContext'
import Landing, { Header } from './Landing'
import AuthPage from './Auth'
import { Loading } from './ui'
import { handleGoogleRedirect } from './lib/googleAuth'

const Dashboard = lazy(() => import('./Dashboard'))
const LiveMap = lazy(() => import('./Map'))
void handleGoogleRedirect()

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <DataProvider>
          <Suspense fallback={<Loading full />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/signup" element={<AuthPage signup />} />
              <Route
                path="/map"
                element={
                  <div className="public-map">
                    <Header />
                    <WorkspaceGate>
                      <LiveMap publicView />
                    </WorkspaceGate>
                  </div>
                }
              />
              <Route
                path="/app/*"
                element={
                  <WorkspaceGate>
                    <Dashboard />
                  </WorkspaceGate>
                }
              />
              <Route path="*" element={<Landing />} />
            </Routes>
          </Suspense>
        </DataProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
