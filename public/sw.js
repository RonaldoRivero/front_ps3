const CACHE_NAME = 'psicoadmin-v6';
const urlsToCache = [
  '/',
  '/index.html',
  '/src/main.jsx',
  '/src/index.css',
];

// Instalación del Service Worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Cache abierto');
        return cache.addAll(urlsToCache);
      })
  );
});

// Activación del Service Worker
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Borrando cache antiguo:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Interceptar peticiones de red
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Devolver desde cache si existe
        if (response) {
          return response;
        }
        return fetch(event.request);
      })
  );
});

// Soporte para notificaciones push - ESTILO MÓVIL PROFESIONAL
self.addEventListener('push', (event) => {
  console.log('📬 Notificación push recibida:', event);
  
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = {
        title: 'PsicoAdmin',
        body: event.data.text()
      };
    }
  }
  
  // Configuración según tipo de notificación
  const notificationType = data.type || 'general';
  
  // Emojis y configuración por tipo para mejor visualización
  const configs = {
    appointment: {
      emoji: '📅',
      icon: '/flutter-logo.png',
      badge: '/flutter-logo.png',
      vibrate: [300, 100, 300, 100, 300],
      tag: 'appointment',
      requireInteraction: true,
      color: '#4F46E5', // Indigo
    },
    message: {
      emoji: '💬',
      icon: '/flutter-logo.png',
      badge: '/flutter-logo.png',
      vibrate: [200, 100, 200],
      tag: 'message',
      requireInteraction: false,
      color: '#10B981', // Green
    },
    reminder: {
      emoji: '⏰',
      icon: '/flutter-logo.png',
      badge: '/flutter-logo.png',
      vibrate: [500, 200, 500],
      tag: 'reminder',
      requireInteraction: true,
      color: '#F59E0B', // Orange
    },
    general: {
      emoji: '🔔',
      icon: '/flutter-logo.png',
      badge: '/flutter-logo.png',
      vibrate: [200, 100, 200],
      tag: 'general',
      requireInteraction: false,
      color: '#6366F1', // Blue
    }
  };
  
  const config = configs[notificationType] || configs.general;
  
  // Formatear título con emoji
  const title = `${config.emoji} ${data.title || 'PsicoAdmin'}`;
  
  // Formatear body con mejor presentación
  let body = data.body || 'Tienes una nueva notificación';
  
  // Agregar información adicional si existe
  if (data.subtitle) {
    body = `${data.subtitle}\n${body}`;
  }
  
  const options = {
    body: body,
    icon: config.icon,
    badge: config.badge,
    image: data.image || null,
    vibrate: config.vibrate,
    silent: false,
    
    // Datos personalizados
    data: {
      url: data.url || '/',
      timestamp: Date.now(),
      type: notificationType,
      ...data.extra_data
    },
    
    // Apariencia moderna
    tag: config.tag + '-' + (data.id || Date.now()),
    renotify: true,
    requireInteraction: config.requireInteraction,
    
    // Botones de acción con emojis más visibles
    actions: data.actions || [
      {
        action: 'open',
        title: '📱 Abrir',
      },
      {
        action: 'close',
        title: '❌ Cerrar',
      }
    ],
    
    // Metadatos
    timestamp: Date.now(),
    dir: 'ltr',
    lang: 'es-ES',
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Manejar clics en notificaciones - NAVEGACIÓN MEJORADA
self.addEventListener('notificationclick', (event) => {
  console.log('👆 Click en notificación:', event);
  
  const notification = event.notification;
  const action = event.action;
  const notificationData = notification.data || {};
  
  // Cerrar la notificación
  notification.close();

  // Si presionó "cerrar", no hacer nada más
  if (action === 'close') {
    return;
  }

  // URL a abrir (de la notificación o por defecto)
  const urlToOpen = new URL(notificationData.url || '/', self.location.origin).href;
  
  event.waitUntil(
    clients.matchAll({ 
      type: 'window', 
      includeUncontrolled: true 
    }).then((clientList) => {
      // Buscar si ya hay una ventana/pestaña abierta de la PWA
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        const clientUrl = new URL(client.url);
        
        // Si la ventana es de nuestro dominio
        if (clientUrl.origin === self.location.origin) {
          // Enfocar la ventana
          if ('focus' in client) {
            client.focus();
          }
          // Navegar a la URL de la notificación
          if ('navigate' in client) {
            return client.navigate(urlToOpen);
          }
          return client;
        }
      }
      
      // Si no hay ventana abierta, abrir una nueva
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
