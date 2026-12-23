import { Component, lazy, Suspense } from 'react';

// Use this one everywhere. The drawings behind the avatars are 1.4 MB, so they
// download on their own and a plain circle holds the space until they arrive;
// otherwise every page with an avatar on it would wait for them.
const StudentAvatarArt = lazy(() => import('./StudentAvatarArt'));

const Placeholder = ({ size = 40, className = '' }) => (
  <div className={`relative shrink-0 rounded-full bg-slate-700 ${className}`} style={{ width: size, height: size }} />
);

// An avatar that can't be drawn or downloaded stays a plain circle. It must not
// take the page around it down.
class KeepPage extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function StudentAvatar(props) {
  const circle = <Placeholder size={props.size} className={props.className} />;
  return (
    <KeepPage fallback={circle}>
      <Suspense fallback={circle}>
        <StudentAvatarArt {...props} />
      </Suspense>
    </KeepPage>
  );
}
