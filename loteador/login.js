(() => {
  // The shared login view can still be cached with a relative script URL.
  if (typeof window.onGoogleLogin === 'function' ||
      document.querySelector('script[src="/login.js"]')) return;
  const script = document.createElement('script');
  script.src = '/login.js';
  document.head.append(script);
})();
