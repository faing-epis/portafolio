// Configuración de backend para modo estático (GitHub Pages / navegador directo -> Apps Script)
// - Vacío ("") = usa el servidor Node.js local (/api/*)
// - URL "/exec" de Google Apps Script = funciona 100% estático (ej. GitHub Pages) sin servidor Node
window.EPIS_CONFIG = {
  GAS_API_URL: "https://script.google.com/macros/s/AKfycbyNWUOpn5F9v7ui4RwImaVGwaN6200G6qF5b5S5q_wOrIzxWG8lpacnBif8SqWw5ViD/exec"
};
