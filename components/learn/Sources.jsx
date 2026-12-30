import s from '../../app/learn/learn.module.css'

export default function Sources() {
  return <aside className={s.note}>
    <strong>Midyear 2023 estimates</strong>
    <p>Population figures come from <a href="https://population.un.org/wpp/">UN World Population Prospects 2024</a> (1 July), except
      for <a href="https://www.asub.ax/sv/statistik/befolkningsrorelsen-andra-kvartalet-2023">Åland</a> and <a href="https://www.nirc.gov.au/files/assets/public/v/1/economic-development/documents/2025/dpp-nirc-annual-economic-update-2025-final-26-january-2025.pdf#page=9">Norfolk Island</a> (30 June).
      Density uses GeoFill land area. Boundaries can differ between sources, especially for overseas territories.</p>
  </aside>
}
