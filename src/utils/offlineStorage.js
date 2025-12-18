// src/utils/offlineStorage.js
// Sistema de almacenamiento offline con IndexedDB

const DB_NAME = 'PsicoAdminOfflineDB';
const DB_VERSION = 1;

// Nombres de las "tablas" (object stores)
const STORES = {
  APPOINTMENTS: 'appointments',
  PROFILE: 'profile',
  MESSAGES: 'messages',
  MOOD_JOURNAL: 'moodJournal',
  PENDING_ACTIONS: 'pendingActions'
};

/**
 * Inicializar la base de datos IndexedDB
 */
const initDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // Crear stores si no existen
      if (!db.objectStoreNames.contains(STORES.APPOINTMENTS)) {
        const appointmentStore = db.createObjectStore(STORES.APPOINTMENTS, { keyPath: 'id' });
        appointmentStore.createIndex('date', 'date', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.PROFILE)) {
        db.createObjectStore(STORES.PROFILE, { keyPath: 'userId' });
      }

      if (!db.objectStoreNames.contains(STORES.MESSAGES)) {
        const messageStore = db.createObjectStore(STORES.MESSAGES, { keyPath: 'id' });
        messageStore.createIndex('timestamp', 'timestamp', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.MOOD_JOURNAL)) {
        const moodStore = db.createObjectStore(STORES.MOOD_JOURNAL, { keyPath: 'id' });
        moodStore.createIndex('date', 'date', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.PENDING_ACTIONS)) {
        const pendingStore = db.createObjectStore(STORES.PENDING_ACTIONS, { 
          keyPath: 'id',
          autoIncrement: true 
        });
        pendingStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
  });
};

/**
 * Operación genérica de escritura
 */
const writeData = async (storeName, data) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.put(data);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

/**
 * Operación genérica de lectura
 */
const readData = async (storeName, key) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.get(key);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

/**
 * Leer todos los datos de un store
 */
const readAllData = async (storeName) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

/**
 * Eliminar datos
 */
const deleteData = async (storeName, key) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.delete(key);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

/**
 * Limpiar todos los datos de un store
 */
const clearStore = async (storeName) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.clear();

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

// ==================== FUNCIONES ESPECÍFICAS ====================

/**
 * Guardar citas en caché
 */
export const cacheAppointments = async (appointments) => {
  try {
    const promises = appointments.map(appointment => 
      writeData(STORES.APPOINTMENTS, {
        ...appointment,
        cachedAt: Date.now()
      })
    );
    await Promise.all(promises);
    console.log('✅ Citas guardadas en caché offline');
  } catch (error) {
    console.error('❌ Error guardando citas offline:', error);
  }
};

/**
 * Obtener citas desde caché
 */
export const getCachedAppointments = async () => {
  try {
    const appointments = await readAllData(STORES.APPOINTMENTS);
    console.log('📦 Citas cargadas desde caché:', appointments.length);
    return appointments;
  } catch (error) {
    console.error('❌ Error leyendo citas offline:', error);
    return [];
  }
};

/**
 * Guardar perfil de usuario
 */
export const cacheUserProfile = async (userId, profile) => {
  try {
    await writeData(STORES.PROFILE, {
      userId,
      ...profile,
      cachedAt: Date.now()
    });
    console.log('✅ Perfil guardado en caché offline');
  } catch (error) {
    console.error('❌ Error guardando perfil offline:', error);
  }
};

/**
 * Obtener perfil desde caché
 */
export const getCachedUserProfile = async (userId) => {
  try {
    const profile = await readData(STORES.PROFILE, userId);
    if (profile) {
      console.log('📦 Perfil cargado desde caché');
    }
    return profile;
  } catch (error) {
    console.error('❌ Error leyendo perfil offline:', error);
    return null;
  }
};

/**
 * Guardar mensajes en caché
 */
export const cacheMessages = async (messages) => {
  try {
    const promises = messages.map(message => 
      writeData(STORES.MESSAGES, {
        ...message,
        cachedAt: Date.now()
      })
    );
    await Promise.all(promises);
    console.log('✅ Mensajes guardados en caché offline');
  } catch (error) {
    console.error('❌ Error guardando mensajes offline:', error);
  }
};

/**
 * Obtener mensajes desde caché
 */
export const getCachedMessages = async () => {
  try {
    const messages = await readAllData(STORES.MESSAGES);
    console.log('📦 Mensajes cargados desde caché:', messages.length);
    return messages;
  } catch (error) {
    console.error('❌ Error leyendo mensajes offline:', error);
    return [];
  }
};

/**
 * Guardar entradas del diario de ánimo
 */
export const cacheMoodJournal = async (entries) => {
  try {
    const promises = entries.map(entry => 
      writeData(STORES.MOOD_JOURNAL, {
        ...entry,
        cachedAt: Date.now()
      })
    );
    await Promise.all(promises);
    console.log('✅ Diario de ánimo guardado en caché offline');
  } catch (error) {
    console.error('❌ Error guardando diario offline:', error);
  }
};

/**
 * Obtener diario de ánimo desde caché
 */
export const getCachedMoodJournal = async () => {
  try {
    const entries = await readAllData(STORES.MOOD_JOURNAL);
    console.log('📦 Diario de ánimo cargado desde caché:', entries.length);
    return entries;
  } catch (error) {
    console.error('❌ Error leyendo diario offline:', error);
    return [];
  }
};

// ==================== QUEUE DE ACCIONES PENDIENTES ====================

/**
 * Agregar acción a la cola de pendientes (para ejecutar cuando vuelva internet)
 */
export const queuePendingAction = async (action) => {
  try {
    await writeData(STORES.PENDING_ACTIONS, {
      ...action,
      timestamp: Date.now(),
      status: 'pending'
    });
    console.log('📝 Acción agregada a la cola offline:', action.type);
  } catch (error) {
    console.error('❌ Error agregando acción pendiente:', error);
  }
};

/**
 * Obtener todas las acciones pendientes
 */
export const getPendingActions = async () => {
  try {
    const actions = await readAllData(STORES.PENDING_ACTIONS);
    return actions.filter(a => a.status === 'pending');
  } catch (error) {
    console.error('❌ Error leyendo acciones pendientes:', error);
    return [];
  }
};

/**
 * Marcar acción como completada
 */
export const completePendingAction = async (actionId) => {
  try {
    await deleteData(STORES.PENDING_ACTIONS, actionId);
    console.log('✅ Acción pendiente completada:', actionId);
  } catch (error) {
    console.error('❌ Error completando acción:', error);
  }
};

/**
 * Limpiar todas las acciones completadas
 */
export const clearCompletedActions = async () => {
  try {
    await clearStore(STORES.PENDING_ACTIONS);
    console.log('✅ Cola de acciones limpiada');
  } catch (error) {
    console.error('❌ Error limpiando cola:', error);
  }
};

/**
 * Limpiar toda la caché (útil para logout)
 */
export const clearAllCache = async () => {
  try {
    await Promise.all([
      clearStore(STORES.APPOINTMENTS),
      clearStore(STORES.PROFILE),
      clearStore(STORES.MESSAGES),
      clearStore(STORES.MOOD_JOURNAL),
      clearStore(STORES.PENDING_ACTIONS)
    ]);
    console.log('✅ Toda la caché offline limpiada');
  } catch (error) {
    console.error('❌ Error limpiando caché:', error);
  }
};

export { STORES };
