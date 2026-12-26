// Public configuration only. Never put OAuth secrets or refresh tokens here.
window.MHJ_CONFIG = {
  googleClientId: '626039155068-60t1vqe7eqe73sknbs17us8iae4bn626.apps.googleusercontent.com',
  googleApiKey: 'AIzaSyCayA-etxDNL85RRKK1fLBBbBFap-jSiaw',
  workerBaseUrl: 'https://mhj.myhealthjournalapp.workers.dev/',
  appCheckSiteKey: ''
};
// If the browser shows a page from another version of the app, load the right page once.
(() => {
  try {
    if (document.documentElement.dataset.version === '3.1.2') return sessionStorage.removeItem('mhj:reloaded');
    if (sessionStorage.getItem('mhj:reloaded')) return;
    sessionStorage.setItem('mhj:reloaded', '1');
    location.reload();
  } catch { /* storage is off: keep the page as it is */ }
})();
