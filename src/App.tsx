import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { DashboardLayout } from './components/dashboard/DashboardLayout'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import Landing from './pages/Landing'

const Overview = lazy(() => import('./pages/Overview'))
const Traffic = lazy(() => import('./pages/Traffic'))
const Air = lazy(() => import('./pages/Air'))
const Noise = lazy(() => import('./pages/Noise'))
const Green = lazy(() => import('./pages/Green'))

function RouteFallback() {
  return (
    <div className="space-y-space-md animate-pulse" role="status" aria-label="Loading page">
      <div className="h-8 w-64 rounded bg-surface-container" />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-lg bg-surface-container" />
        ))}
      </div>
      <div className="h-80 rounded-lg bg-surface-container" />
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/dashboard" element={<DashboardLayout />}>
        {[
          { index: true, el: <Overview /> },
          { path: 'traffic', el: <Traffic /> },
          { path: 'air', el: <Air /> },
          { path: 'noise', el: <Noise /> },
          { path: 'green', el: <Green /> },
        ].map((r) => (
          <Route
            key={r.path ?? 'index'}
            index={r.index}
            path={r.path}
            element={
              <ErrorBoundary
                fallback={(e, reset) => (
                  <div role="alert" className="rounded-lg bg-surface-container p-space-xl">
                    <p className="font-label-badge text-label-badge text-error uppercase">Page error</p>
                    <p className="font-body-md text-on-surface-variant mt-2">{e.message}</p>
                    <button onClick={reset} className="mt-4 px-4 py-2 rounded-full bg-surface-container-high text-primary font-label-code text-label-code uppercase">
                      Retry
                    </button>
                  </div>
                )}
              >
                <Suspense fallback={<RouteFallback />}>{r.el}</Suspense>
              </ErrorBoundary>
            }
          />
        ))}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
