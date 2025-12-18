import { useState, useEffect } from 'react';

export function usePWA() {
  const [isPWA, setIsPWA] = useState(false);
  const [isInstallable, setIsInstallable] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    // Detectar si está instalada como PWA
    const checkPWA = () => {
      const standalone = 
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true;
      
      setIsPWA(standalone);
      console.log('🔍 PWA detectada:', standalone);
    };

    checkPWA();

    // Escuchar evento beforeinstallprompt (cuando es instalable pero no instalada)
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
      console.log('✅ App es instalable');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Escuchar cuando se instala
    const handleAppInstalled = () => {
      setIsPWA(true);
      setIsInstallable(false);
      setDeferredPrompt(null);
      console.log('✅ App instalada');
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) {
      console.warn('No hay prompt de instalación disponible');
      return false;
    }

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      console.log('✅ Usuario aceptó instalar');
      return true;
    } else {
      console.log('❌ Usuario rechazó instalar');
      return false;
    }
  };

  return {
    isPWA,              // true si está instalada y abierta como app
    isInstallable,      // true si puede instalarse pero no está instalada
    promptInstall,      // función para mostrar prompt de instalación
  };
}

// Hook adicional para detectar tipo de dispositivo
export function useDeviceType() {
  const [deviceType, setDeviceType] = useState({
    isMobile: false,
    isTablet: false,
    isDesktop: false,
    isIOS: false,
    isAndroid: false,
  });

  useEffect(() => {
    const userAgent = navigator.userAgent.toLowerCase();
    const isMobile = /iphone|ipod|android|blackberry|windows phone/i.test(userAgent);
    const isTablet = /ipad|android(?!.*mobile)/i.test(userAgent);
    const isIOS = /iphone|ipad|ipod/.test(userAgent);
    const isAndroid = /android/.test(userAgent);

    setDeviceType({
      isMobile,
      isTablet,
      isDesktop: !isMobile && !isTablet,
      isIOS,
      isAndroid,
    });
  }, []);

  return deviceType;
}
