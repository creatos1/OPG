// Importar las funciones necesarias de los SDKs de Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js";
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app); 
const db = getFirestore(app);

// Variables globales para almacenar ubicación (pre-carga)
let cachedLocation = null;

// Precargar ubicación al inicio
fetch('https://ipapi.co/json/')
  .then(res => res.json())
  .then(data => {
    cachedLocation = {
      ip: data.ip,
      city: data.city,
      region: data.region,
      country: data.country_name,
      provider: data.org
    };
    console.log("Ubicación precargada:", cachedLocation);
  })
  .catch(e => console.warn("No se pudo precargar ubicación"));

function getOS() {
  const ua = window.navigator.userAgent;
  if (/android/i.test(ua)) return "Android";
  if (/iPad|iPhone|iPod/.test(ua) && !window.MSStream) return "iOS";
  if (/Win/.test(ua)) return "Windows";
  if (/Mac/.test(ua)) return "MacOS";
  if (/Linux/.test(ua)) return "Linux";
  return "Desconocido";
}

/**
 * Registra el click de forma asíncrona ("Fire and Forget")
 * No espera confirmación para no bloquear la UI
 */
function trackClickFireAndForget(collectionName, linkId, url) {
  const clickData = {
    link_id: linkId,
    url: url,
    timestamp: serverTimestamp(),
    device: {
      os: getOS(),
      userAgent: navigator.userAgent,
      mobile: /Mobi|Android/i.test(navigator.userAgent)
    },
    location: cachedLocation || { error: "Not cached yet" }
  };

  // Enviar a Firestore sin await
  addDoc(collection(db, collectionName), clickData)
    .then(() => console.log(`Click registrado en ${collectionName}`))
    .catch(e => console.error("Error guardando click (background):", e));
}

function addTrackingListener(selector, collectionName, linkId) {
  const element = document.querySelector(selector);
  if (!element) return;

  element.addEventListener('click', (e) => {
    // 1. Disparar el guardado inmediatamente (sin esperar)
    trackClickFireAndForget(collectionName, linkId, element.href);

    // 2. Pequeño retraso artificial (150ms) solo para dar tiempo al thread de red a iniciar
    // Esto es imperceptible para el usuario pero ayuda a que la petición salga antes de cambiar de página.
    // NO usamos preventDefault() agresivo que rompa la experiencia.
    
    // Si es una pestaña nueva, no necesitamos hacer nada más, el navegador lo maneja en paralelo.
    if (element.target === '_blank') return;

    // Si es la misma pestaña, esperamos un poco
    e.preventDefault();
    setTimeout(() => {
      window.location.href = element.href;
    }, 150);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  // Ahora usamos las nuevas clases de botones
  addTrackingListener('.btn-buy-now-zg', 'clicksZG', 'zegucom_panel'); // Zegucom CTA
  addTrackingListener('.click-area-left', 'clicksZG', 'zegucom_background'); // Click en fondo Zegucom
  
  addTrackingListener('.btn-buy-now', 'clicksAZ', 'amazon_panel'); // Amazon CTA
  addTrackingListener('.click-area-right', 'clicksAZ', 'amazon_background'); // Click en fondo Amazon
});
