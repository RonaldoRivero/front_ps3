# 🔔 Notificaciones Push - Solo en PWA Instalada

## 📋 Estrategia de Implementación

Las notificaciones push estarán **exclusivamente disponibles en la PWA instalada**, no en el navegador web. Esto garantiza:

- ✅ Mejor experiencia de usuario (las notificaciones son para apps)
- ✅ Incentivo para instalar la PWA
- ✅ Menos problemas de permisos rechazados
- ✅ Comportamiento más profesional

---

## 🎯 Flujo de Implementación

### 1. Hook de detección PWA + Notificaciones

Crear `src/hooks/useNotifications.js`:

```javascript
import { useState, useEffect } from 'react';
import { usePWA } from './usePWA';

const VAPID_PUBLIC_KEY = 'BNVdhBTDqH9WQRtYuLqy1VjA7QSEZPwlM0vgxmVn4K3a6to8unUoie_ZaqA8TzXAg49ExZ8PXqccm63T0tmq_j0';

export const useNotifications = () => {
  const { isPWA } = usePWA();
  const [permission, setPermission] = useState(Notification.permission);
  const [subscription, setSubscription] = useState(null);
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    // Solo soportar notificaciones en PWA instalada
    const supported = isPWA && 'serviceWorker' in navigator && 'Notification' in window;
    setIsSupported(supported);

    if (supported && permission === 'granted') {
      getSubscription();
    }
  }, [isPWA, permission]);

  const requestPermission = async () => {
    if (!isPWA) {
      throw new Error('Las notificaciones solo están disponibles en la app instalada');
    }

    if (!isSupported) {
      throw new Error('Las notificaciones no están soportadas en este dispositivo');
    }

    const result = await Notification.requestPermission();
    setPermission(result);

    if (result === 'granted') {
      await subscribeToPush();
    }

    return result;
  };

  const subscribeToPush = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
      });

      // Enviar suscripción al backend
      const token = localStorage.getItem('token');
      const tenant = localStorage.getItem('selectedClinic');
      
      const response = await fetch('https://api.psicoadmin.xyz/api/notifications/subscribe/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Token ${token}`,
          'X-Tenant-Schema': tenant
        },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          keys: {
            p256dh: arrayBufferToBase64(subscription.getKey('p256dh')),
            auth: arrayBufferToBase64(subscription.getKey('auth'))
          }
        })
      });

      if (!response.ok) {
        throw new Error('Error al registrar suscripción en el servidor');
      }

      setSubscription(subscription);
      return subscription;
    } catch (error) {
      console.error('Error suscribiéndose a push:', error);
      throw error;
    }
  };

  const unsubscribe = async () => {
    if (!subscription) return;

    try {
      const token = localStorage.getItem('token');
      const tenant = localStorage.getItem('selectedClinic');

      // Desuscribir del servidor
      await fetch('https://api.psicoadmin.xyz/api/notifications/unsubscribe/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Token ${token}`,
          'X-Tenant-Schema': tenant
        },
        body: JSON.stringify({
          endpoint: subscription.endpoint
        })
      });

      // Desuscribir localmente
      await subscription.unsubscribe();
      setSubscription(null);
    } catch (error) {
      console.error('Error desuscribiéndose:', error);
      throw error;
    }
  };

  const getSubscription = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.getSubscription();
      setSubscription(sub);
      return sub;
    } catch (error) {
      console.error('Error obteniendo suscripción:', error);
      return null;
    }
  };

  return {
    isPWA,
    isSupported,
    permission,
    subscription,
    isSubscribed: !!subscription,
    requestPermission,
    subscribeToPush,
    unsubscribe
  };
};

// Utilidades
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

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}
```

---

### 2. Componente de Configuración de Notificaciones

Crear `src/components/NotificationSettings.jsx`:

```javascript
import React, { useState } from 'react';
import { useNotifications } from '../hooks/useNotifications';
import { Bell, BellOff, AlertCircle, CheckCircle } from 'lucide-react';

export default function NotificationSettings() {
  const {
    isPWA,
    isSupported,
    permission,
    isSubscribed,
    requestPermission,
    unsubscribe
  } = useNotifications();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleToggleNotifications = async () => {
    setLoading(true);
    setError(null);

    try {
      if (isSubscribed) {
        await unsubscribe();
      } else {
        const result = await requestPermission();
        
        if (result !== 'granted') {
          setError('Permiso de notificaciones denegado');
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Si NO está en PWA, mostrar mensaje de instalación
  if (!isPWA) {
    return (
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-blue-900">
              Instala la app para recibir notificaciones
            </h3>
            <p className="text-sm text-blue-700 mt-1">
              Las notificaciones push solo están disponibles en la aplicación instalada.
              Instala la app para recibir recordatorios de citas y actualizaciones importantes.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Si no está soportado
  if (!isSupported) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-gray-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-gray-900">
              Notificaciones no disponibles
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              Tu dispositivo o navegador no soporta notificaciones push.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Si está en PWA y soportado
  return (
    <div className="bg-white border rounded-lg p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {isSubscribed ? (
            <Bell className="w-5 h-5 text-green-600" />
          ) : (
            <BellOff className="w-5 h-5 text-gray-400" />
          )}
          <div>
            <h3 className="font-semibold text-gray-900">
              Notificaciones Push
            </h3>
            <p className="text-sm text-gray-600">
              {isSubscribed 
                ? '✅ Activas - Recibirás notificaciones' 
                : 'Desactivadas - No recibirás notificaciones'}
            </p>
          </div>
        </div>

        <button
          onClick={handleToggleNotifications}
          disabled={loading}
          className={`px-4 py-2 rounded-lg font-medium transition ${
            isSubscribed
              ? 'bg-red-100 text-red-700 hover:bg-red-200'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          } disabled:opacity-50`}
        >
          {loading ? 'Cargando...' : isSubscribed ? 'Desactivar' : 'Activar'}
        </button>
      </div>

      {error && (
        <div className="mt-3 bg-red-50 border border-red-200 rounded p-3 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {isSubscribed && (
        <div className="mt-3 bg-green-50 border border-green-200 rounded p-3 flex items-start gap-2">
          <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-green-700">
            Recibirás notificaciones sobre tus citas, mensajes y actualizaciones importantes.
          </p>
        </div>
      )}
    </div>
  );
}
```

---

### 3. Actualizar Service Worker

Agregar al `public/service-worker.js`:

```javascript
// Manejar notificaciones push
self.addEventListener('push', function(event) {
  console.log('Push recibido:', event);

  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = {
        title: 'Nueva notificación',
        body: event.data.text()
      };
    }
  }

  const title = data.title || 'Psico Admin';
  const options = {
    body: data.body || 'Tienes una nueva notificación',
    icon: data.icon || '/icons/icon-192x192.png',
    badge: '/icons/badge-72x72.png',
    data: {
      url: data.url || '/',
      timestamp: new Date().getTime()
    },
    vibrate: [200, 100, 200],
    tag: 'notification-' + new Date().getTime(),
    requireInteraction: false
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Manejar clic en notificación
self.addEventListener('notificationclick', function(event) {
  console.log('Notificación clickeada:', event);
  
  event.notification.close();

  const urlToOpen = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then(function(clientList) {
      // Si ya hay una ventana abierta, enfocarla y navegar
      for (let client of clientList) {
        if (client.url === self.location.origin + urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      
      // Si no hay ventana abierta, abrir una nueva
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
```

---

### 4. Integrar en Settings/Perfil

```javascript
// En src/pages/SettingsPage.jsx o ProfilePage.jsx

import NotificationSettings from '../components/NotificationSettings';

function SettingsPage() {
  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">Configuración</h1>

      {/* Sección de Notificaciones */}
      <section className="mb-6">
        <h2 className="text-lg font-semibold mb-3">Notificaciones</h2>
        <NotificationSettings />
      </section>

      {/* Otras configuraciones... */}
    </div>
  );
}
```

---

## 🎯 Comportamiento Esperado

### En Navegador Web:
- ❌ NO se muestra opción para activar notificaciones
- ℹ️ Mensaje: "Instala la app para recibir notificaciones"

### En PWA Instalada:
- ✅ Botón para activar/desactivar notificaciones
- ✅ Solicita permiso al activar
- ✅ Registra suscripción en el backend
- ✅ Muestra estado actual (activado/desactivado)

---

## 🧪 Testing

### 1. Probar en navegador:
```javascript
// Debe mostrar: isPWA = false
console.log('¿Es PWA?', window.matchMedia('(display-mode: standalone)').matches);
```

### 2. Probar en PWA instalada:
```javascript
// Debe mostrar: isPWA = true
console.log('¿Es PWA?', window.matchMedia('(display-mode: standalone)').matches);
```

### 3. Enviar notificación de prueba (PowerShell):
```powershell
$token = "tu_token_de_admin"
$body = @{
    user_id = 123
    title = "Prueba de Notificación"
    body = "Esta es una prueba desde PowerShell"
    url = "/appointments"
} | ConvertTo-Json

Invoke-RestMethod -Uri "https://api.psicoadmin.xyz/api/notifications/send/" `
    -Method POST `
    -Headers @{
        "Authorization" = "Token $token"
        "X-Tenant-Schema" = "bienestar"
        "Content-Type" = "application/json"
    } `
    -Body $body
```

---

## ✅ Ventajas de este Enfoque

1. **UX Clara**: Los usuarios saben que necesitan la app para notificaciones
2. **Menos Rechazos**: No se piden permisos en el navegador (donde la gente tiende a denegar)
3. **Incentivo de Instalación**: Motiva a los usuarios a instalar la PWA
4. **Profesional**: Comportamiento similar a apps nativas
5. **Mejor Retención**: Los usuarios de PWA tienden a ser más activos

---

¿Quieres que implemente estos archivos en el frontend o tienes alguna pregunta sobre el flujo?
