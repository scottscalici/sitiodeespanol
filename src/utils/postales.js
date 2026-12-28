import { countriesIn } from './telePlaces';

// A postcard for a day without class has its own date, `extra: 'YYYY-MM-DD'`, the same for
// every section. It stays on the home page until the next one or the next class day.
export const extraToday = (items, calendar, today) => {
  const [latest] = (items || []).filter((i) => i.extra && i.extra <= today).sort((a, b) => b.extra.localeCompare(a.extra));
  const classSince = latest && (calendar || []).some((c) => c.dia != null && c.fecha >= latest.extra && c.fecha <= today);
  return latest && !classSince ? latest : null;
};

export const extraLabel = (fecha) => ([0, 6].includes(new Date(`${fecha}T12:00:00`).getDay()) ? 'Postal de fin de semana' : 'Postal de vacaciones');

// The day a class got a postcard: its día's date, or its own. Undefined if it hasn't come yet.
export const arrivedOn = (item, days, today) => days.get(Number(item.dia)) || (item.extra && item.extra <= today ? item.extra : undefined);

// code -> { all, read }: the postcards the class has had from each country, and how many were read.
export const byCountry = (had, done) => {
  const found = {};
  had.forEach((item) =>
    countriesIn(item.location).forEach((code) => {
      found[code] ||= { all: [], read: 0 };
      found[code].all.push(item);
      if (done[item.id]) found[code].read += 1;
    })
  );
  return found;
};
