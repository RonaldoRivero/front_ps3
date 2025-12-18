// EJEMPLO: Cómo usar el sistema offline en MyAppointmentsPage.jsx

import { useState, useEffect } from 'react';
import { 
  cacheAppointments, 
  getCachedAppointments 
} from '../utils/offlineStorage';

export default function MyAppointmentsPageWithOffline() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    loadAppointments();
  }, []);

  const loadAppointments = async () => {
    setLoading(true);

    try {
      if (navigator.onLine) {
        // Si hay internet, cargar del servidor
        const response = await fetch('https://api.psicoadmin.xyz/api/appointments/', {
          headers: {
            'Authorization': `Token ${localStorage.getItem('authToken')}`,
            'X-Tenant-Schema': localStorage.getItem('selectedTenant')
          }
        });

        if (response.ok) {
          const data = await response.json();
          setAppointments(data);
          
          // Guardar en caché para uso offline
          await cacheAppointments(data);
          console.log('✅ Citas guardadas en caché');
        }
      } else {
        // Si NO hay internet, cargar desde caché
        const cached = await getCachedAppointments();
        setAppointments(cached);
        console.log('📦 Citas cargadas desde caché offline');
      }
    } catch (error) {
      console.error('Error cargando citas:', error);
      
      // Si falla, intentar cargar desde caché
      const cached = await getCachedAppointments();
      if (cached.length > 0) {
        setAppointments(cached);
        console.log('📦 Usando caché como respaldo');
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div>Cargando citas...</div>;
  }

  return (
    <div>
      <h2>Mis Citas</h2>
      
      {!isOnline && (
        <div className="bg-yellow-100 border border-yellow-300 rounded p-3 mb-4">
          ⚠️ Mostrando datos guardados (modo offline)
        </div>
      )}

      {appointments.length === 0 ? (
        <p>No tienes citas programadas</p>
      ) : (
        <ul>
          {appointments.map(apt => (
            <li key={apt.id}>
              {apt.date} - {apt.professional_name}
              {apt.cachedAt && (
                <span className="text-xs text-gray-500 ml-2">
                  (guardado {new Date(apt.cachedAt).toLocaleString()})
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
