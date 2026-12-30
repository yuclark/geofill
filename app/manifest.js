export default function manifest() {
  return {
    name: 'GeoFill — True Size of Countries',
    short_name: 'GeoFill',
    description: 'Compare the true size of countries on an equal-area map by pouring one country into another.',
    start_url: '/',
    display: 'standalone',
    background_color: '#a7deea',
    theme_color: '#204fe6',
    icons: [
      {src:'/app-192.png', sizes:'192x192', type:'image/png'},
      {src:'/app-512.png', sizes:'512x512', type:'image/png'},
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml'
      }
    ]
  }
}
