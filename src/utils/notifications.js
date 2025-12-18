// src/utils/notifications.js

const API_BASE = 'https://backend-sp3-5xin.onrender.com/api';

/**
 * Convertir base64 URL-safe a Uint8Array
 */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Solicitar permiso de notificaciones
 */
export const requestNotificationPermission = async () => {
  if (!('Notification' in window)) {
    console.log('❌ Este navegador no soporta notificaciones');
    return false;
  }

  if (Notification.permission === 'granted') {
    console.log('✅ Permiso de notificaciones ya concedido');
    return true;
  }

  if (Notification.permission === 'denied') {
    console.log('❌ Permiso de notificaciones denegado');
    return false;
  }

  const permission = await Notification.requestPermission();
  console.log(`📋 Permiso de notificaciones: ${permission}`);
  return permission === 'granted';
};

/**
 * Obtener clave pública VAPID del servidor
 */
export const getVapidPublicKey = async (token, tenant) => {
  const response = await fetch(`${API_BASE}/notifications/vapid-public-key/`, {
    headers: {
      'Authorization': `Token ${token}`,
      'X-Tenant-Schema': tenant,
    }
  });

  if (!response.ok) {
    throw new Error('Error obteniendo clave VAPID');
  }

  const data = await response.json();
  // El backend devuelve "public_key" no "publicKey"
  return data.public_key || data.publicKey;
};

/**
 * Suscribir al usuario a notificaciones push
 */
export const subscribeToPushNotifications = async (token, tenant) => {
  try {
    // 1. Verificar soporte
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      throw new Error('Push notifications no soportadas');
    }

    // 2. Solicitar permiso
    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) {
      throw new Error('Permiso de notificaciones denegado');
    }

    // 3. Esperar a que el Service Worker esté listo
    const registration = await navigator.serviceWorker.ready;

    // 4. Obtener clave pública VAPID
    const vapidPublicKey = await getVapidPublicKey(token, tenant);
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);

    // 5. Suscribirse a push
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey
    });

    console.log('✅ Suscripción push creada:', subscription);

    // 6. Enviar suscripción al backend
    const response = await fetch(`${API_BASE}/notifications/subscribe/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Token ${token}`,
        'X-Tenant-Schema': tenant,
      },
      body: JSON.stringify(subscription.toJSON())
    });

    if (!response.ok) {
      throw new Error('Error guardando suscripción en el servidor');
    }

    console.log('✅ Suscripción guardada en el servidor');
    return subscription;

  } catch (error) {
    console.error('❌ Error suscribiendo a push notifications:', error);
    throw error;
  }
};

/**
 * Desuscribir de notificaciones push
 */
export const unsubscribeFromPushNotifications = async (token, tenant) => {
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      console.log('⚠️ No hay suscripción activa');
      return;
    }

    // Desuscribir del navegador
    await subscription.unsubscribe();

    // Eliminar del servidor
    await fetch(`${API_BASE}/notifications/unsubscribe/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Token ${token}`,
        'X-Tenant-Schema': tenant,
      },
      body: JSON.stringify({
        endpoint: subscription.endpoint
      })
    });

    console.log('✅ Desuscripción exitosa');

  } catch (error) {
    console.error('❌ Error desuscribiendo:', error);
    throw error;
  }
};

/**
 * Verificar si el usuario está suscrito
 */
export const isPushSubscribed = async () => {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return false;
    }

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    return subscription !== null;

  } catch (error) {
    console.error('Error verificando suscripción:', error);
    return false;
  }
};
