import {createRoot} from 'react-dom/client'
import GeoFill from '../components/GeoFill.jsx'
import bundledAtlas from '../public/atlas.json'
import reliefUrl from '../public/relief.webp'
import satelliteUrl from '../public/satellite.webp'
import bundledPopulation from '../public/population.json'
import bundledPopHistory from '../public/population-history.json'
import logo from '../app/icon.svg'

createRoot(document.getElementById('root')).render(
  <GeoFill bundledAtlas={bundledAtlas} satelliteUrl={satelliteUrl} bundledPopulation={bundledPopulation} bundledPopHistory={bundledPopHistory} reliefUrl={reliefUrl} logo={logo}/>
)
