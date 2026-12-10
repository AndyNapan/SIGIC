// Configuración de Firebase (no es secreta: es la config pública de la app web).
// Cópiala desde: Consola de Firebase → Configuración del proyecto → Tus apps → App web.
export const firebaseConfig = {
  apiKey: "AIzaSyDqqFgJPFKkoQhyVchmXp4nAZDM5sJVxR4",
  authDomain: "sigic-34906.firebaseapp.com",
  projectId: "sigic-34906",
  storageBucket: "sigic-34906.firebasestorage.app",
  messagingSenderId: "1062211053111",
  appId: "1:1062211053111:web:d56f991ed7bbc1ccd201b2"
};

// Dominios de correo que pueden ingresar. Ajusta al dominio institucional real.
// Se compara el dominio completo (no "termina en"), así que
// "alguien@certus.edu.pe.otrositio.com" NO pasa.
export const ALLOWED_DOMAINS = ['certus.edu.pe'];