// src/components/OfflineIndicator.jsx
// Banner que muestra el estado de conexión y sincronización

import { useOfflineSync } from '../hooks/useOfflineSync';

export default function OfflineIndicator() {
  const { isOnline, isSyncing, pendingCount, syncPendingActions } = useOfflineSync();

  // No mostrar nada si está online y no hay acciones pendientes
  if (isOnline && pendingCount === 0 && !isSyncing) {
    return null;
  }

  return (
    <div className="fixed top-0 left-0 right-0 z-50 animate-slideDown">
      {/* Banner offline */}
      {!isOnline && (
        <div className="bg-red-600 text-white py-2 px-4 flex items-center justify-center gap-2 shadow-lg">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636a9 9 0 010 12.728m0 0l-2.829-2.829m2.829 2.829L21 21M15.536 8.464a5 5 0 010 7.072m0 0l-2.829-2.829m-4.243 2.829a4.978 4.978 0 01-1.414-2.83m-1.414 5.658a9 9 0 01-2.167-9.238m7.824 2.167a1 1 0 111.414 1.414m-1.414-1.414L3 3m8.293 8.293l1.414 1.414" />
          </svg>
          <span className="font-medium">
            📴 Sin conexión - Modo offline
          </span>
          {pendingCount > 0 && (
            <span className="ml-2 px-2 py-0.5 bg-red-700 rounded-full text-xs font-bold">
              {pendingCount} {pendingCount === 1 ? 'acción' : 'acciones'} pendiente{pendingCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      )}

      {/* Banner sincronizando */}
      {isOnline && isSyncing && (
        <div className="bg-blue-600 text-white py-2 px-4 flex items-center justify-center gap-2 shadow-lg">
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
          <span className="font-medium">
            🔄 Sincronizando datos...
          </span>
        </div>
      )}

      {/* Banner con acciones pendientes (online pero no sincronizando) */}
      {isOnline && !isSyncing && pendingCount > 0 && (
        <div className="bg-yellow-600 text-white py-2 px-4 flex items-center justify-center gap-3 shadow-lg">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="font-medium">
            ⚠️ {pendingCount} {pendingCount === 1 ? 'acción' : 'acciones'} sin sincronizar
          </span>
          <button
            onClick={syncPendingActions}
            className="ml-2 px-3 py-1 bg-yellow-700 hover:bg-yellow-800 rounded-lg text-sm font-bold transition"
          >
            Sincronizar ahora
          </button>
        </div>
      )}
    </div>
  );
}
