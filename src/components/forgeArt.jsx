// Drawing pieces shared by the full-screen forge (ForgeScene) and the daily
// plan card's small one (ForgePicture).

const HOT = [['#d63d0c', '#ff9a2e'], ['#ec5a10', '#ffc04d'], ['#b52c08', '#f2701a']];
const COLD = [['#17191d', '#3b4048'], ['#1e2126', '#454b54'], ['#121417', '#30343b']];

export function Coal({ x, y, size: s, index, lit }) {
  const [side, top] = (lit ? HOT : COLD)[index % 3];
  return (
    <>
      <path
        fill={side}
        d={`M${x - s} ${y + s * 0.5}L${x - s * 0.8} ${y - s * 0.35}L${x - s * 0.1} ${y - s * 0.75}L${x + s * 0.75} ${y - s * 0.4}L${x + s} ${y + s * 0.55}L${x} ${y + s}Z`}
      />
      <path
        fill={top}
        d={`M${x - s * 0.8} ${y - s * 0.35}L${x - s * 0.1} ${y - s * 0.75}L${x + s * 0.75} ${y - s * 0.4}L${x + s * 0.05} ${y - s * 0.05}Z`}
      />
    </>
  );
}

// Fills a 100x100 viewBox.
export function Flame() {
  return (
    <>
      <path fill="#e0440c" d="M50 0C58 26 92 40 92 70C92 90 74 100 50 100S8 90 8 70C8 50 24 44 30 26C36 36 44 30 50 0Z" />
      <path fill="#ff8a1e" d="M54 30C60 48 80 56 78 76C77 92 66 100 50 100S22 92 23 76C24 62 36 58 40 46C46 54 52 48 54 30Z" />
      <path fill="#ffd766" d="M50 60C55 70 66 76 64 86C62 96 57 100 50 100S37 96 36 86C35 78 46 74 50 60Z" />
    </>
  );
}
