// Loads the scripts that let YouTube and Spotify players say what they are doing.

export function addScript(src, onError) {
  const script = document.createElement('script');
  script.src = src;
  script.async = true;
  script.onerror = () => onError(new Error(`Could not load ${src}`));
  document.head.appendChild(script);
}

let youtubeApi;
export const loadYouTube = () =>
  (youtubeApi ||= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    addScript('https://www.youtube.com/iframe_api', reject);
    // A school filter may answer with a page of its own instead of an error.
    setTimeout(() => reject(new Error('YouTube took too long')), 7000);
  }).catch((err) => {
    youtubeApi = null; // so the next song tries again
    throw err;
  }));

// Whether this network lets YouTube through (many schools don't).
export const youtubeWorks = () => loadYouTube().then(() => true, () => false);
