// White screens with shades of green: the Berry Hub brand colours (see CLAUDE.md "Design").
// Every screen takes its colours from here, so changing a value here changes it everywhere.
export const colors = {
  bg: '#FFFFFF', // screen backgrounds
  card: '#FFFFFF', // cards and inputs (a border separates them from the background)
  cardAlt: '#F2F7EC', // very pale green: image placeholders, secondary surfaces
  border: '#DCE7D3', // light green-grey lines
  text: '#173F17', // dark green: headings and body text
  muted: '#5C6B5C', // grey-green: secondary text, placeholders, inactive tabs
  primary: '#488E1F', // green: buttons, prices, active tab, highlights
  primarySoft: 'rgba(72,142,31,0.12)', // pale green circle behind icons
  accent: '#8CC63F', // light green: decorative touches only (too pale for text on white)
  onPrimary: '#FFFFFF', // text and icons sitting on a green button
  danger: '#C62828', // errors
  success: '#488E1F',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

export const formatPrice = (cents, unit) =>
  cents == null ? 'Ask for price' : `$${(cents / 100).toFixed(2)}${unit ? ` / ${unit}` : ''}`;
