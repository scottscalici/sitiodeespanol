import { Link, useLocation } from 'react-router-dom';

// The way out of a reading: to the shelf it was taken from, or to the Dashboard.
export default function BackToShelf({ className }) {
  const from = useLocation().state?.from;
  return from ? (
    <Link to={from} state={{ again: true }} className={className}>← Volver a la Biblioteca</Link>
  ) : (
    <Link to="/" className={className}>← Volver al Dashboard</Link>
  );
}
