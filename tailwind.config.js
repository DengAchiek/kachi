export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { ink: '#111827', gold: '#D6B779', ivory: '#F5F2EC', charcoal: '#202020', slate: '#6B7280' },
    fontFamily: { heading: ['Manrope', 'system-ui', 'sans-serif'], body: ['Inter', 'system-ui', 'sans-serif'], mono: ['Space Mono', 'ui-monospace', 'monospace'] },
  } },
  plugins: [],
};
