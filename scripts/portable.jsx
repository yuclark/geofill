import {createRoot} from 'react-dom/client'
import GeoFill from '../components/GeoFill.jsx'
import bundledAtlas from '../public/atlas.json'
import reliefUrl from '../public/relief.webp'
import logo from '../app/icon.svg'

createRoot(document.getElementById('root')).render(
  <GeoFill bundledAtlas={bundledAtlas} reliefUrl={reliefUrl} logo={logo}/>
)
