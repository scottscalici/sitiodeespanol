import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchNotaVisible } from '../../utils/notasData';

// The way into "Mi nota". Nothing shows until the teacher opens it to students.
export default function MiNotaLink({ children = 'Mi nota', ...props }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    fetchNotaVisible().then(setVisible).catch((err) => console.error('Error loading the switch of "Mi nota":', err));
  }, []);
  return visible ? <Link to="/mi-nota" {...props}>{children}</Link> : null;
}
