// src/utils/offlineQueue.js
// Sistema para encolar acciones cuando se está offline

import { queuePendingAction } from './offlineStorage';

/**
 * Wrapper para fetch que automáticamente encola si no hay internet
 */
export const offlineFetch = async (endpoint, options = {}) => {
  // Si hay internet, hacer fetch normal
  if (navigator.onLine) {
    try {
      return await fetch(endpoint, options);
    } catch (error) {
      // Si el fetch falla, podría ser pérdida de conexión
      console.error('Error en fetch:', error);
      throw error;
    }
  }

  // Si NO hay internet, encolar la acción
  console.log('📴 Sin conexión - Acción encolada para sincronización posterior');
  
  await queuePendingAction({
    type: options.actionType || 'fetch',
    endpoint,
    method: options.method || 'GET',
    data: options.body ? JSON.parse(options.body) : null,
    headers: options.headers || {}
  });

  // Retornar una respuesta simulada para que la UI no falle
  return {
    ok: true,
    json: async () => ({ 
      queued: true, 
      message: 'Acción guardada. Se sincronizará cuando vuelva la conexión.' 
    })
  };
};

/**
 * Wrapper específico para API calls con autenticación
 */
export const offlineApiCall = async (endpoint, method = 'GET', body = null, actionType = null) => {
  const token = localStorage.getItem('authToken');
  const tenant = localStorage.getItem('selectedTenant');

  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': token ? `Token ${token}` : '',
      'X-Tenant-Schema': tenant || 'public'
    },
    actionType: actionType || `${method.toLowerCase()}_${endpoint.split('/').pop()}`,
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  return offlineFetch(endpoint, options);
};

/**
 * Ejemplo de uso para guardar una entrada de diario offline
 */
export const saveMoodJournalOffline = async (moodData) => {
  return offlineApiCall(
    'https://backend-sp3-5xin.onrender.com/api/mood-journal/',
    'POST',
    moodData,
    'save_mood_journal'
  );
};

/**
 * Ejemplo de uso para enviar un mensaje offline
 */
export const sendMessageOffline = async (messageData) => {
  return offlineApiCall(
    'https://backend-sp3-5xin.onrender.com/api/messages/',
    'POST',
    messageData,
    'send_message'
  );
};

/**
 * Ejemplo de uso para actualizar perfil offline
 */
export const updateProfileOffline = async (profileData) => {
  return offlineApiCall(
    'https://backend-sp3-5xin.onrender.com/api/profile/',
    'PATCH',
    profileData,
    'update_profile'
  );
};
