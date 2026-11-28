// Dark screens with orange accents, per the Berry Hub wireframes.
export const colors = {
  bg: '#0E0E0E',
  card: '#181818',
  cardAlt: '#202020',
  border: '#2A2A2A',
  text: '#F5F5F5',
  muted: '#9A9A9A',
  orange: '#F07A1A',
  orangeSoft: 'rgba(240,122,26,0.15)',
  danger: '#E5484D',
  success: '#3DD68C',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

export const formatPrice = (cents, unit) =>
  cents == null ? 'Ask for price' : `$${(cents / 100).toFixed(2)}${unit ? ` / ${unit}` : ''}`;
