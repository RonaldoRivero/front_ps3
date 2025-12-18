import React, { useState } from 'react';
import { usePWA } from '../hooks/usePWA';
import {
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  isPushSubscribed
} from '../utils/notifications';
import { getTenantFromHostname } from '../config/tenants';

export default function NotificationSettings() {
  const { isPWA } = usePWA();
  const [isSubscribed, setIsSubscribed] = React.useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  React.useEffect(() => {
    checkSubscriptionStatus();
  }, []);

  const checkSubscriptionStatus = async () => {
    if (!isPWA) return;
    const subscribed = await isPushSubscribed();
    setIsSubscribed(subscribed);
  };

  const handleToggleNotifications = async () => {
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('authToken');
      const tenant = localStorage.getItem('selectedTenant') || getTenantFromHostname();

      if (!token || !tenant) {
        setError('Por favor, inicia sesión primero');
        return;
      }

      if (isSubscribed) {
        await unsubscribeFromPushNotifications(token, tenant);
        setIsSubscribed(false);
      } else {
        await subscribeToPushNotifications(token, tenant);
        setIsSubscribed(true);
      }
    } catch (err) {
      console.error('Error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // RENDERIZADO VISIBLE PARA DEBUGGING
  // Mostrar SIEMPRE el componente con información de estado
  return (
    <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border-2 border-indigo-300 rounded-lg p-6 shadow-lg">
      {/* Header con estado */}
      <div className="mb-4 pb-4 border-b border-indigo-200">
        <h3 className="text-2xl font-bold text-indigo-900 mb-2">
          🔔 Notificaciones Push
        </h3>
        <div className="space-y-1 text-sm">
          <p className="font-medium text-gray-700">
            Estado de PWA: {isPWA ? '✅ App Instalada' : '❌ Navegador Web'}
          </p>
          <p className="font-medium text-gray-700">
            Notificaciones: {isSubscribed ? '✅ Activas' : '❌ Desactivadas'}
          </p>
        </div>
      </div>

      {/* Si NO está en PWA */}
      {!isPWA && (
        <div className="bg-blue-100 border-2 border-blue-300 rounded-lg p-4 mb-4">
          <div className="flex items-start gap-3">
            <svg className="w-6 h-6 text-blue-700 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h4 className="font-bold text-blue-900 mb-1">
                📱 Instala la app para recibir notificaciones
              </h4>
              <p className="text-sm text-blue-800 mb-3">
                Las notificaciones push solo funcionan en la aplicación instalada.
                Desde el navegador NO puedes activarlas.
              </p>
              <a 
                href="/descargar-app"
                className="inline-block px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition shadow"
              >
                📲 Ver instrucciones de instalación
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Si SÍ está en PWA */}
      {isPWA && (
        <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              {isSubscribed ? (
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              ) : (
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.618 5.984A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016zM12 9v2m0 4h.01" />
                </svg>
              )}
              <div>
                <p className="font-bold text-gray-900 text-lg">
                  {isSubscribed ? '✅ ACTIVAS' : '❌ DESACTIVADAS'}
                </p>
                <p className="text-sm text-gray-600">
                  {isSubscribed 
                    ? 'Recibirás notificaciones de citas y mensajes' 
                    : 'No recibirás notificaciones'}
                </p>
              </div>
            </div>

            <button
              onClick={handleToggleNotifications}
              disabled={loading}
              className={`px-6 py-3 rounded-lg font-bold text-lg transition-all shadow-md ${
                isSubscribed
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : 'bg-green-600 text-white hover:bg-green-700'
              } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {loading ? '⏳...' : isSubscribed ? '🔕 Desactivar' : '🔔 Activar'}
            </button>
          </div>

          {error && (
            <div className="bg-red-100 border-2 border-red-300 rounded-lg p-3 flex items-start gap-2">
              <svg className="w-5 h-5 text-red-700 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm font-medium text-red-800">{error}</p>
            </div>
          )}

          {isSubscribed && !error && (
            <div className="bg-green-100 border-2 border-green-300 rounded-lg p-3 flex items-start gap-2">
              <svg className="w-5 h-5 text-green-700 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm font-medium text-green-800">
                ✅ Recibirás notificaciones sobre tus citas, mensajes y novedades importantes
              </p>
            </div>
          )}
        </div>
      )}

      {/* Información técnica (para debugging) */}
      <div className="bg-gray-100 rounded p-3 text-xs text-gray-600 font-mono">
        <p>🔍 Debug Info:</p>
        <p>• isPWA: {String(isPWA)}</p>
        <p>• isSubscribed: {String(isSubscribed)}</p>
        <p>• loading: {String(loading)}</p>
        <p>• display-mode: {window.matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser'}</p>
      </div>
    </div>
  );
}
