const barcelona = {
  city: 'Barcelona, Spain',
  climate:
    'At Barcelona Airport, AEMET recorded 69% average relative humidity in its 1981–2010 climate normals. Your own wash-day conditions can vary.',
  climateSource:
    'https://www.aemet.es/es/serviciosclimaticos/datosclimatologicos/valoresclimatologicos?l=0076',
  water:
    'Water hardness depends on your supply area. Aigües de Barcelona can show the latest reading for your address.',
  waterSource:
    'https://www.aiguesdebarcelona.cat/es/servicio-agua/calidad-del-agua/buscador-calidad-del-agua',
} as const;

export function cityContext(input: unknown) {
  if (typeof input !== 'string') return null;
  const name = input
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .trim()
    .toLowerCase()
    .replace(/,\s*/g, ', ');
  return ['barcelona, spain', 'barcelona, espana', 'barcelona, espanya', 'barcelona, es'].includes(
    name,
  )
    ? barcelona
    : null;
}
