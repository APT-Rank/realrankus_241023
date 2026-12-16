/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Jua"', '"Gowun Dodum"', 'sans-serif'],
        body: ['"Gowun Dodum"', '"Noto Sans KR"', 'sans-serif'],
      },
      colors: {
        ac: {
          cream: '#FFFDF5',
          parchment: '#FDF6E3',
          sand: '#F5E8C7',
          wood: '#C8A27A',
          woodDark: '#8D6E63',
          bark: '#5D4037',
          leaf: '#66BB6A',
          leafDark: '#43A047',
          mint: '#A8DF8E',
          sky: '#7EC8E3',
          river: '#5BB5D5',
          peach: '#FF9F87',
          coral: '#F47C7C',
          sun: '#FFD966',
          sunDark: '#E6A800',
          lavender: '#C5A3FF',
        },
      },
      boxShadow: {
        ac: '0 4px 0 rgba(141, 110, 99, 0.25), 0 8px 20px rgba(93, 64, 55, 0.08)',
        'ac-sm': '0 3px 0 rgba(141, 110, 99, 0.22)',
        'ac-btn': '0 4px 0 rgba(0, 0, 0, 0.16)',
      },
    },
  },
  plugins: [],
};
