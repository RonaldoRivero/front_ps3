// EJEMPLO: Cómo usar offline queue para guardar datos sin internet

import { useState } from 'react';
import { saveMoodJournalOffline } from '../utils/offlineQueue';
import { cacheMoodJournal } from '../utils/offlineStorage';

export default function MoodJournalWithOffline() {
  const [mood, setMood] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const moodData = {
        mood,
        notes,
        date: new Date().toISOString()
      };

      // Esta función automáticamente:
      // - Si HAY internet: envía al servidor
      // - Si NO hay internet: guarda en cola para sincronizar después
      const response = await saveMoodJournalOffline(moodData);
      const result = await response.json();

      if (result.queued) {
        alert('✅ Guardado localmente. Se sincronizará cuando vuelva la conexión.');
        // Guardar también en caché local para que se vea en la lista
        await cacheMoodJournal([moodData]);
      } else {
        alert('✅ Guardado exitosamente');
      }

      // Limpiar formulario
      setMood('');
      setNotes('');

    } catch (error) {
      console.error('Error guardando:', error);
      alert('❌ Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2>¿Cómo te sientes hoy?</h2>
      
      <select 
        value={mood} 
        onChange={(e) => setMood(e.target.value)}
        required
      >
        <option value="">Selecciona...</option>
        <option value="muy_bien">😊 Muy bien</option>
        <option value="bien">🙂 Bien</option>
        <option value="neutral">😐 Neutral</option>
        <option value="mal">😔 Mal</option>
        <option value="muy_mal">😢 Muy mal</option>
      </select>

      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notas adicionales..."
      />

      <button type="submit" disabled={saving}>
        {saving ? 'Guardando...' : 'Guardar'}
      </button>

      {!navigator.onLine && (
        <p className="text-sm text-yellow-600 mt-2">
          📴 Sin conexión. Tu entrada se guardará y se enviará cuando vuelva internet.
        </p>
      )}
    </form>
  );
}
