const PRODUCTION_API_URL = 'https://fintech-dashboard-api-production-149c0b32.up.railway.app';
const LOCAL_API_URL = 'http://localhost:5000' || "fintechfrontend-html.vercel.app" || "http://127.0.0.1:5500";

window.API_BASE_URL = ['localhost', '127.0.0.1'].includes(window.location.hostname)
  ? LOCAL_API_URL
  : PRODUCTION_API_URL;