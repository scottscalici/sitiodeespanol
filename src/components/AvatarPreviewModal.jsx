import StudentAvatar from './StudentAvatar';

// A larger look at one student's avatar, opened by clicking their (small)
// avatar in a list like LeaderboardCard — same backdrop/card convention as
// the app's other modals (e.g. CalentamientoEngine.jsx's feedback modal):
// backdrop click closes, the card itself stops that click from bubbling.
// The backdrop's own click also stops propagation — some callers (e.g.
// HallOfFameCard) nest the avatar button inside their own clickable
// card, and without this a backdrop click would close the modal AND
// immediately trigger that outer card's own click-to-navigate.
export default function AvatarPreviewModal({ avatarConfig, uid, name, onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-6"
      onClick={(e) => { e.stopPropagation(); onClose(); }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xs rounded-3xl border-2 border-slate-700 bg-slate-800 p-8 text-center shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full bg-slate-700 text-slate-300 hover:bg-slate-600 hover:text-white transition-colors"
        >
          ✕
        </button>
        <div className="flex justify-center mb-4">
          <StudentAvatar avatarConfig={avatarConfig} uid={uid} size={180} />
        </div>
        {name && <p className="text-lg font-black text-slate-100 truncate">{name}</p>}
      </div>
    </div>
  );
}
