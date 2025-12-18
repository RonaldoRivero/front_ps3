# 🔔 Guía Completa - Notificaciones Push para PWA

## 📋 Índice
1. [Backend Django - Configuración](#backend-django)
2. [Frontend - Service Worker](#frontend-service-worker)
3. [Frontend - Suscripción](#frontend-suscripción)
4. [Enviar Notificaciones](#enviar-notificaciones)
5. [Testing](#testing)

---

## 🔧 BACKEND DJANGO

### **PASO 1: Instalar dependencias**

```bash
pip install pywebpush py-vapid
```

Agregar a `requirements.txt`:
```
pywebpush==1.14.0
py-vapid==1.9.0
```

### **PASO 2: Generar claves VAPID**

Ejecutar en terminal Python:

```python
from vapid import Vapid

vapid = Vapid()
vapid.generate_keys()

print("Public Key:")
print(vapid.public_key.decode('utf-8'))
print("\nPrivate Key:")
print(vapid.private_key.decode('utf-8'))
```

**Guardar las claves en `.env`:**
```env
VAPID_PUBLIC_KEY=BDd3_hVL...tu_clave_publica...
VAPID_PRIVATE_KEY=wpA8cZ...tu_clave_privada...
VAPID_CLAIM_EMAIL=admin@psicoadmin.xyz
```

### **PASO 3: Crear modelo para suscripciones**

**`apps/notifications/models.py`**

```python
from django.db import models
from django.conf import settings

class PushSubscription(models.Model):
    """
    Guarda las suscripciones de notificaciones push de cada usuario.
    Cada usuario puede tener múltiples dispositivos suscritos.
    """
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='push_subscriptions'
    )
    
    # Datos de la suscripción (JSON de la API de Push)
    endpoint = models.URLField(max_length=500, unique=True)
    p256dh = models.CharField(max_length=255)  # Clave pública del cliente
    auth = models.CharField(max_length=255)     # Secret de autenticación
    
    # Metadata
    user_agent = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_used = models.DateTimeField(auto_now=True)
    is_active = models.BooleanField(default=True)
    
    class Meta:
        db_table = 'push_subscriptions'
        verbose_name = 'Suscripción Push'
        verbose_name_plural = 'Suscripciones Push'
        indexes = [
            models.Index(fields=['user', 'is_active']),
            models.Index(fields=['endpoint']),
        ]
    
    def __str__(self):
        return f"{self.user.email} - {self.endpoint[:50]}..."
    
    def to_dict(self):
        """Convierte la suscripción al formato esperado por pywebpush"""
        return {
            "endpoint": self.endpoint,
            "keys": {
                "p256dh": self.p256dh,
                "auth": self.auth
            }
        }


class PushNotification(models.Model):
    """
    Historial de notificaciones enviadas.
    """
    STATUS_CHOICES = (
        ('pending', 'Pendiente'),
        ('sent', 'Enviada'),
        ('failed', 'Fallida'),
    )
    
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='push_notifications'
    )
    
    title = models.CharField(max_length=255)
    body = models.TextField()
    url = models.CharField(max_length=500, blank=True, null=True)
    icon = models.URLField(blank=True, null=True)
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    error_message = models.TextField(blank=True, null=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    sent_at = models.DateTimeField(blank=True, null=True)
    
    class Meta:
        db_table = 'push_notifications'
        verbose_name = 'Notificación Push'
        verbose_name_plural = 'Notificaciones Push'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.title} - {self.user.email}"
```

### **PASO 4: Crear serializers**

**`apps/notifications/serializers.py`**

```python
from rest_framework import serializers
from .models import PushSubscription, PushNotification

class PushSubscriptionSerializer(serializers.Serializer):
    """
    Serializer para recibir suscripciones del frontend.
    """
    endpoint = serializers.URLField(max_length=500)
    keys = serializers.DictField(
        child=serializers.CharField()
    )
    
    def validate_keys(self, value):
        """Validar que keys contenga p256dh y auth"""
        if 'p256dh' not in value or 'auth' not in value:
            raise serializers.ValidationError(
                "keys debe contener 'p256dh' y 'auth'"
            )
        return value
    
    def create(self, validated_data):
        """Crear o actualizar suscripción"""
        user = self.context['request'].user
        endpoint = validated_data['endpoint']
        keys = validated_data['keys']
        
        subscription, created = PushSubscription.objects.update_or_create(
            endpoint=endpoint,
            defaults={
                'user': user,
                'p256dh': keys['p256dh'],
                'auth': keys['auth'],
                'user_agent': self.context['request'].META.get('HTTP_USER_AGENT', ''),
                'is_active': True,
            }
        )
        
        return subscription


class SendPushNotificationSerializer(serializers.Serializer):
    """
    Serializer para enviar notificaciones push.
    """
    user_id = serializers.IntegerField(required=False)
    user_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False
    )
    title = serializers.CharField(max_length=255)
    body = serializers.CharField()
    url = serializers.CharField(max_length=500, required=False, allow_blank=True)
    icon = serializers.URLField(required=False, allow_blank=True)
    
    def validate(self, data):
        """Validar que se proporcione user_id o user_ids"""
        if not data.get('user_id') and not data.get('user_ids'):
            raise serializers.ValidationError(
                "Debe proporcionar 'user_id' o 'user_ids'"
            )
        return data


class PushNotificationSerializer(serializers.ModelSerializer):
    """
    Serializer para ver historial de notificaciones.
    """
    class Meta:
        model = PushNotification
        fields = [
            'id', 'title', 'body', 'url', 'icon',
            'status', 'error_message', 'created_at', 'sent_at'
        ]
        read_only_fields = fields
```

### **PASO 5: Crear vistas**

**`apps/notifications/views.py`**

```python
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.conf import settings
from django.utils import timezone
from pywebpush import webpush, WebPushException
import json
import logging

from .models import PushSubscription, PushNotification
from .serializers import (
    PushSubscriptionSerializer,
    SendPushNotificationSerializer,
    PushNotificationSerializer
)

logger = logging.getLogger(__name__)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def subscribe_push(request):
    """
    Suscribir al usuario a notificaciones push.
    
    POST /api/notifications/subscribe/
    Body: {
        "endpoint": "https://fcm.googleapis.com/fcm/send/...",
        "keys": {
            "p256dh": "...",
            "auth": "..."
        }
    }
    """
    serializer = PushSubscriptionSerializer(
        data=request.data,
        context={'request': request}
    )
    
    if serializer.is_valid():
        subscription = serializer.save()
        
        logger.info(f"✅ Usuario {request.user.email} suscrito a push notifications")
        
        return Response({
            'success': True,
            'message': 'Suscripción exitosa a notificaciones push'
        }, status=status.HTTP_201_CREATED)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def unsubscribe_push(request):
    """
    Desuscribir al usuario de notificaciones push.
    
    POST /api/notifications/unsubscribe/
    Body: {
        "endpoint": "https://fcm.googleapis.com/fcm/send/..."
    }
    """
    endpoint = request.data.get('endpoint')
    
    if not endpoint:
        return Response(
            {'error': 'endpoint es requerido'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    deleted_count = PushSubscription.objects.filter(
        user=request.user,
        endpoint=endpoint
    ).delete()[0]
    
    if deleted_count > 0:
        logger.info(f"✅ Usuario {request.user.email} desuscrito de push notifications")
        return Response({
            'success': True,
            'message': 'Desuscripción exitosa'
        })
    
    return Response({
        'success': False,
        'message': 'Suscripción no encontrada'
    }, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_push_notification(request):
    """
    Enviar notificación push a uno o varios usuarios.
    Requiere permisos de admin o staff.
    
    POST /api/notifications/send/
    Body: {
        "user_id": 123,  // o "user_ids": [123, 456]
        "title": "Nueva cita",
        "body": "Tienes una cita el 25/11 a las 10:00",
        "url": "/appointments/123",  // opcional
        "icon": "/icons/icon-192x192.png"  // opcional
    }
    """
    # Verificar permisos
    if not (request.user.is_staff or request.user.user_type == 'admin'):
        return Response(
            {'error': 'No tienes permisos para enviar notificaciones'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    serializer = SendPushNotificationSerializer(data=request.data)
    
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    data = serializer.validated_data
    
    # Determinar usuarios destinatarios
    user_ids = []
    if data.get('user_id'):
        user_ids = [data['user_id']]
    elif data.get('user_ids'):
        user_ids = data['user_ids']
    
    # Preparar payload de la notificación
    payload = {
        'title': data['title'],
        'body': data['body'],
        'url': data.get('url', '/'),
        'icon': data.get('icon', '/icons/icon-192x192.png'),
    }
    
    results = {
        'total': len(user_ids),
        'sent': 0,
        'failed': 0,
        'errors': []
    }
    
    # Enviar a cada usuario
    for user_id in user_ids:
        result = _send_push_to_user(user_id, payload)
        if result['success']:
            results['sent'] += result['count']
        else:
            results['failed'] += 1
            results['errors'].append({
                'user_id': user_id,
                'error': result['error']
            })
    
    return Response(results, status=status.HTTP_200_OK)


def _send_push_to_user(user_id, payload):
    """
    Función interna para enviar notificación push a un usuario específico.
    Envía a todos los dispositivos suscritos del usuario.
    """
    from django.contrib.auth import get_user_model
    User = get_user_model()
    
    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return {
            'success': False,
            'error': f'Usuario {user_id} no encontrado',
            'count': 0
        }
    
    # Obtener todas las suscripciones activas del usuario
    subscriptions = PushSubscription.objects.filter(
        user=user,
        is_active=True
    )
    
    if not subscriptions.exists():
        return {
            'success': False,
            'error': f'Usuario {user.email} no tiene suscripciones activas',
            'count': 0
        }
    
    sent_count = 0
    vapid_claims = {
        "sub": f"mailto:{settings.VAPID_CLAIM_EMAIL}"
    }
    
    # Crear registro de notificación
    notification = PushNotification.objects.create(
        user=user,
        title=payload['title'],
        body=payload['body'],
        url=payload.get('url'),
        icon=payload.get('icon'),
        status='pending'
    )
    
    # Enviar a cada dispositivo
    for subscription in subscriptions:
        try:
            webpush(
                subscription_info=subscription.to_dict(),
                data=json.dumps(payload),
                vapid_private_key=settings.VAPID_PRIVATE_KEY,
                vapid_claims=vapid_claims
            )
            
            subscription.last_used = timezone.now()
            subscription.save()
            sent_count += 1
            
            logger.info(f"✅ Push enviado a {user.email}")
            
        except WebPushException as e:
            logger.error(f"❌ Error enviando push a {user.email}: {str(e)}")
            
            # Si el endpoint expiró (410), desactivar suscripción
            if e.response and e.response.status_code == 410:
                subscription.is_active = False
                subscription.save()
                logger.info(f"🗑️ Suscripción desactivada (endpoint expirado)")
    
    # Actualizar estado de la notificación
    if sent_count > 0:
        notification.status = 'sent'
        notification.sent_at = timezone.now()
    else:
        notification.status = 'failed'
        notification.error_message = 'No se pudo enviar a ningún dispositivo'
    
    notification.save()
    
    return {
        'success': sent_count > 0,
        'count': sent_count,
        'error': None if sent_count > 0 else 'No se envió a ningún dispositivo'
    }


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_vapid_public_key(request):
    """
    Obtener la clave pública VAPID para suscripciones.
    
    GET /api/notifications/vapid-public-key/
    """
    return Response({
        'publicKey': settings.VAPID_PUBLIC_KEY
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def notification_history(request):
    """
    Obtener historial de notificaciones del usuario.
    
    GET /api/notifications/history/
    """
    notifications = PushNotification.objects.filter(
        user=request.user
    ).order_by('-created_at')[:50]
    
    serializer = PushNotificationSerializer(notifications, many=True)
    
    return Response({
        'count': notifications.count(),
        'results': serializer.data
    })
```

### **PASO 6: Crear URLs**

**`apps/notifications/urls.py`** (crear archivo)

```python
from django.urls import path
from . import views

app_name = 'notifications'

urlpatterns = [
    # Suscripción
    path('subscribe/', views.subscribe_push, name='subscribe_push'),
    path('unsubscribe/', views.unsubscribe_push, name='unsubscribe_push'),
    path('vapid-public-key/', views.get_vapid_public_key, name='vapid_public_key'),
    
    # Envío
    path('send/', views.send_push_notification, name='send_push'),
    
    # Historial
    path('history/', views.notification_history, name='notification_history'),
]
```

**Agregar a `config/urls.py`:**

```python
urlpatterns = [
    # ... otras rutas
    path('api/notifications/', include('apps.notifications.urls')),
]
```

### **PASO 7: Configurar settings.py**

```python
# config/settings.py

# Agregar app
INSTALLED_APPS = [
    # ...
    'apps.notifications',
]

# Cargar claves VAPID desde .env
VAPID_PUBLIC_KEY = os.getenv('VAPID_PUBLIC_KEY', '')
VAPID_PRIVATE_KEY = os.getenv('VAPID_PRIVATE_KEY', '')
VAPID_CLAIM_EMAIL = os.getenv('VAPID_CLAIM_EMAIL', 'admin@psicoadmin.xyz')
```

### **PASO 8: Migraciones**

```bash
python manage.py makemigrations notifications
python manage.py migrate
```

---

## 💻 FRONTEND - SERVICE WORKER

Ya tienes el Service Worker en `public/sw.js` de la guía PWA. Asegúrate que tenga esto:

```javascript
// public/sw.js

// 🔔 NOTIFICACIONES PUSH
self.addEventListener('push', (event) => {
  console.log('📬 Notificación push recibida:', event);
  
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'PsicoAdmin';
  const options = {
    body: data.body || 'Tienes una nueva actualización',
    icon: data.icon || '/icons/icon-192x192.png',
    badge: '/icons/badge-72x72.png',
    vibrate: [200, 100, 200],
    data: {
      url: data.url || '/',
      dateOfArrival: Date.now(),
    },
    actions: [
      {
        action: 'open',
        title: 'Abrir',
      },
      {
        action: 'close',
        title: 'Cerrar',
      }
    ],
    requireInteraction: false,
    tag: 'psicoadmin-notification',
    renotify: true,
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Click en notificación
self.addEventListener('notificationclick', (event) => {
  console.log('👆 Click en notificación:', event);
  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  // Abrir URL de la notificación
  const urlToOpen = event.notification.data.url;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Si ya hay una ventana abierta, enfocarla
        for (let client of clientList) {
          if (client.url === urlToOpen && 'focus' in client) {
            return client.focus();
          }
        }
        // Si no, abrir nueva ventana
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});
```

---

## 🎨 FRONTEND - SUSCRIPCIÓN

### **Archivo de utilidades** - `src/utils/notifications.js`

```javascript
// src/utils/notifications.js

const API_BASE = 'https://api.psicoadmin.xyz/api';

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
  return data.publicKey;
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
```

### **Componente React** - `src/components/NotificationButton.jsx`

```jsx
import React, { useState, useEffect } from 'react';
import {
  requestNotificationPermission,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  isPushSubscribed
} from '../utils/notifications';

const NotificationButton = () => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Verificar estado al montar
  useEffect(() => {
    checkSubscriptionStatus();
  }, []);

  const checkSubscriptionStatus = async () => {
    const subscribed = await isPushSubscribed();
    setIsSubscribed(subscribed);
  };

  const handleToggleNotifications = async () => {
    setIsLoading(true);

    try {
      const token = localStorage.getItem('token');
      const tenant = localStorage.getItem('clinic'); // 'bienestar' o 'mindcare'

      if (!token || !tenant) {
        alert('Por favor, inicia sesión primero');
        return;
      }

      if (isSubscribed) {
        // Desuscribir
        await unsubscribeFromPushNotifications(token, tenant);
        setIsSubscribed(false);
        alert('✅ Notificaciones desactivadas');
      } else {
        // Suscribir
        await subscribeToPushNotifications(token, tenant);
        setIsSubscribed(true);
        alert('✅ Notificaciones activadas');
      }

    } catch (error) {
      console.error('Error:', error);
      alert('❌ Error: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      onClick={handleToggleNotifications}
      disabled={isLoading}
      className={`
        px-4 py-2 rounded-lg font-medium transition-all
        ${isSubscribed 
          ? 'bg-gray-200 text-gray-700 hover:bg-gray-300' 
          : 'bg-indigo-600 text-white hover:bg-indigo-700'
        }
        ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}
      `}
    >
      {isLoading ? (
        '⏳ Cargando...'
      ) : isSubscribed ? (
        '🔕 Desactivar Notificaciones'
      ) : (
        '🔔 Activar Notificaciones'
      )}
    </button>
  );
};

export default NotificationButton;
```

---

## 📤 ENVIAR NOTIFICACIONES

### **Desde Django Admin o Scripts**

```python
# Script de ejemplo
from apps.notifications.views import _send_push_to_user

# Enviar a un usuario específico
payload = {
    'title': 'Nueva cita agendada',
    'body': 'Tienes una cita el 25/11 a las 10:00 AM',
    'url': '/appointments/123',
    'icon': '/icons/icon-192x192.png'
}

result = _send_push_to_user(user_id=49, payload=payload)
print(result)
```

### **Desde una vista (ejemplo: al crear cita)**

```python
# apps/appointments/views.py

from apps.notifications.views import _send_push_to_user

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_appointment(request):
    # ... crear cita ...
    
    # Enviar notificación al paciente
    payload = {
        'title': 'Cita agendada',
        'body': f'Cita con {professional.name} el {appointment.date}',
        'url': f'/appointments/{appointment.id}',
    }
    
    _send_push_to_user(
        user_id=appointment.patient.id,
        payload=payload
    )
    
    return Response({'success': True})
```

---

## ✅ TESTING

### **1. Probar en navegador:**

```javascript
// Abrir consola del navegador y ejecutar:
const token = localStorage.getItem('token');
const tenant = localStorage.getItem('clinic');

// Suscribirse
await subscribeToPushNotifications(token, tenant);
```

### **2. Enviar notificación de prueba:**

Desde PowerShell:

```powershell
$token = "7ee448c1ee122ddf905c52433bb1d96c959aa280"  # Tu token
$headers = @{
    'Authorization' = "Token $token"
    'X-Tenant-Schema' = 'bienestar'
    'Content-Type' = 'application/json'
}

$body = @{
    user_id = 49  # ID del usuario
    title = "Prueba de notificación"
    body = "Esta es una notificación de prueba"
    url = "/"
} | ConvertTo-Json

Invoke-RestMethod -Uri 'https://api.psicoadmin.xyz/api/notifications/send/' -Method POST -Headers $headers -Body $body
```

### **3. Ver historial:**

```powershell
Invoke-RestMethod -Uri 'https://api.psicoadmin.xyz/api/notifications/history/' -Headers $headers
```

---

## 📝 Resumen de URLs

| Endpoint | Método | Descripción |
|---|---|---|
| `/api/notifications/vapid-public-key/` | GET | Obtener clave pública VAPID |
| `/api/notifications/subscribe/` | POST | Suscribirse a push |
| `/api/notifications/unsubscribe/` | POST | Desuscribirse |
| `/api/notifications/send/` | POST | Enviar notificación (admin) |
| `/api/notifications/history/` | GET | Ver historial |

---

**¡Listo! Ahora tienes notificaciones push completas en tu PWA.** 🎉
