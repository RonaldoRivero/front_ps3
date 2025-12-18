import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api';

export default function ClinicSelectorPage() {
  const navigate = useNavigate();
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedClinic, setSelectedClinic] = useState(null);

  useEffect(() => {
    // Cargar lista de clínicas desde el backend
    const fetchClinics = async () => {
      try {
        const response = await fetch('https://api.psicoadmin.xyz/api/tenants/');
        const data = await response.json();
        setClinics(data.results || []);
      } catch (err) {
        console.error('Error cargando clínicas:', err);
        setError('No se pudieron cargar las clínicas');
      } finally {
        setLoading(false);
      }
    };

    fetchClinics();
  }, []);

  const handleClinicSelect = (clinic) => {
    // Guardar la clínica seleccionada en localStorage
    localStorage.setItem('selectedTenant', clinic.schema_name);
    localStorage.setItem('selectedClinicName', clinic.name);
    
    // Redirigir al login
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600 text-lg">Cargando clínicas...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Error</h1>
          <p className="text-gray-600 mb-8">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="w-full bg-indigo-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-indigo-700 transition-colors"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl p-8">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-10 h-10 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Selecciona tu Clínica
          </h1>
          <p className="text-gray-600">
            Elige la clínica a la que deseas acceder
          </p>
        </div>

        {clinics.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500">No hay clínicas disponibles</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            {clinics.map((clinic) => (
              <button
                key={clinic.id}
                onClick={() => handleClinicSelect(clinic)}
                className="p-6 border-2 border-gray-200 rounded-xl hover:border-indigo-500 hover:bg-indigo-50 transition-all text-left group"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 mb-1 group-hover:text-indigo-600">
                      {clinic.name}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {clinic.schema_name}.psicoadmin.xyz
                    </p>
                  </div>
                  <svg className="w-6 h-6 text-gray-400 group-hover:text-indigo-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="pt-6 border-t border-gray-200">
          <p className="text-sm text-gray-600 text-center">
            ¿No encuentras tu clínica?{' '}
            <a href="https://www.psicoadmin.xyz" className="text-indigo-600 hover:underline font-semibold">
              Regístrate aquí
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
