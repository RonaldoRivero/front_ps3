// src/hooks/useOfflineSync.js
// Hook para detectar conexión y sincronizar datos automáticamente

import { useState, useEffect } from 'react';
import { getPendingActions, completePendingAction } from '../utils/offlineStorage';

export const useOfflineSync = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  // Detectar cambios de conexión
  useEffect(() => {
    const handleOnline = () => {
      console.log('🟢 Conexión restaurada');
      setIsOnline(true);
      // Sincronizar automáticamente cuando vuelva internet
      syncPendingActions();
    };

    const handleOffline = () => {
      console.log('🔴 Conexión perdida - Modo offline activado');
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Verificar acciones pendientes al iniciar
    checkPendingActions();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  /**
   * Verificar cuántas acciones pendientes hay
   */
  const checkPendingActions = async () => {
    try {
      const actions = await getPendingActions();
      setPendingCount(actions.length);
    } catch (error) {
      console.error('Error verificando acciones pendientes:', error);
    }
  };

  /**
   * Sincronizar todas las acciones pendientes
   */
  const syncPendingActions = async () => {
    if (!navigator.onLine) {
      console.log('⚠️ Sin conexión, no se puede sincronizar');
      return;
    }

    setIsSyncing(true);

    try {
      const actions = await getPendingActions();
      console.log(`🔄 Sincronizando ${actions.length} acciones pendientes...`);

      for (const action of actions) {
        try {
          await executeAction(action);
          await completePendingAction(action.id);
          console.log(`✅ Acción sincronizada: ${action.type}`);
        } catch (error) {
          console.error(`❌ Error sincronizando acción ${action.type}:`, error);
          // Continuar con las demás acciones aunque una falle
        }
      }

      // Actualizar contador
      await checkPendingActions();
      console.log('✅ Sincronización completada');

    } catch (error) {
      console.error('❌ Error en sincronización:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  /**
   * Ejecutar una acción pendiente
   */
  const executeAction = async (action) => {
    const { type, endpoint, method, data, headers } = action;

    const response = await fetch(endpoint, {
      method: method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers
      },
      body: data ? JSON.stringify(data) : undefined
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  };

  return {
    isOnline,
    isSyncing,
    pendingCount,
    syncPendingActions,
    checkPendingActions
  };
};
