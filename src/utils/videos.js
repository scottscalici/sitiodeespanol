import { getYouTubeId } from './songs';

// Where a video lives, from whatever link was pasted. The school blocks YouTube for
// students, so most of them are in Google Drive (shared with "anyone with the link").
const DRIVE = /(?:drive|docs)\.google\.com\/(?:file\/d\/|(?:open|uc|thumbnail)\?(?:.*&)?id=)([\w-]{25,})/i;
const TIKTOK = /tiktok\.com\/(?:.*\/)?(?:video|v2)\/(\d+)/i;

export const videoSource = (url) => {
  const link = String(url || '').trim();
  const drive = link.match(DRIVE)?.[1];
  if (drive) return { kind: 'drive', id: drive, url: `https://drive.google.com/file/d/${drive}/preview` };
  const youtube = getYouTubeId(link);
  if (youtube) return { kind: 'youtube', id: youtube, url: `https://www.youtube.com/embed/${youtube}` };
  const tiktok = link.match(TIKTOK)?.[1];
  if (tiktok) return { kind: 'tiktok', id: tiktok, url: `https://www.tiktok.com/embed/v2/${tiktok}` };
  if (/\.(mp4|webm|m4v|mov)(\?|$)/i.test(link)) return { kind: 'file', id: link, url: link };
  return link ? { kind: 'page', id: link, url: link } : null;
};

// The link to save: one that plays inside a page. Anything unknown stays as typed.
export const playableUrl = (url) => {
  const source = videoSource(url);
  return source && source.kind !== 'page' ? source.url : String(url || '').trim();
};

// Pictures to try, in order: the teacher's own, then the one the site it lives in has.
export const videoPictures = (source, own) =>
  [
    own && !/\/video\.png/.test(own) && own, // video.png is a stand-in, not a picture of it
    source?.kind === 'drive' && `https://drive.google.com/thumbnail?id=${source.id}&sz=w800`,
    source?.kind === 'youtube' && `https://img.youtube.com/vi/${source.id}/hqdefault.jpg`,
  ].filter(Boolean);
