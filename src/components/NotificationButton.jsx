import React, { useState, useEffect } from 'react';
import { usePWA } from '../hooks/usePWA';
import {
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  isPushSubscribed
} from '../utils/notifications';
import { getTenantFromHostname } from '../config/tenants';

const NotificationButton = () => {
  const { isPWA } = usePWA(); // Detectar si es PWA
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Solo mostrar si es PWA instalada
  if (!isPWA) {
    return null; // No renderizar nada en navegador web
  }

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
      const token = localStorage.getItem('authToken');
      const tenant = localStorage.getItem('selectedTenant') || getTenantFromHostname();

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
