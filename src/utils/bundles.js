import { getCachedCollection } from './firestoreCache';

// Curiosidades, destacados… live in one document each, as { items: { id: {…} } }.
export const fetchBundle = async (name) => {
  const docs = await getCachedCollection(name);
  const bundle = docs.find((d) => d.id === '_bundle');
  return bundle ? Object.entries(bundle.items || {}).map(([id, item]) => ({ ...item, id })) : docs;
};

export const pictureOf = (item) => item.img || item.image_url || item.imagen;
