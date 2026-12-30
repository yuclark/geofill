const icons={
 compare:'M9 4H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4V4Zm6 2h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-4V6ZM12 2v20',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-20 0h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20Z',
 trophy:'M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2c0 5 1 7 5 7m11-7h4c0 5-1 7-5 7m-5 3v5m-5 1h10',
 share:'M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8.6 10.5l6.8-4m0 11-6.8-4',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1.5 1.2-2 1.2-2 3m0 3h.01',
 shuffle:'M3 6h2c6 0 7 12 13 12h3m-4-4 4 4-4 4M3 18h2q3 0 5-4m4-6q2-2 4-2h3m-4-4 4 4-4 4',
 layers:'m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5',
 swap:'M3 8h17l-4-4M21 16H4l4 4',
 down:'m6 9 6 6 6-6', plus:'M12 5v14M5 12h14', close:'M6 6l12 12M18 6 6 18',
 replay:'M3 11a9 9 0 1 1 2 7M3 4v7h7', pause:'M8 5v14M16 5v14', play:'M6 3v18l14-9Z',
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6',
 drop:'M12 2C10 6 4.5 10 4.5 14.5a7.5 7.5 0 0 0 15 0C19.5 10 14 6 12 2Z',
 minus:'M5 12h14', reset:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
 link:'m9 15 6-6m-4-3 2-2a5 5 0 0 1 7 7l-3 3m-4 4-2 2a5 5 0 0 1-7-7l3-3',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 check:'m4 12 5 5L20 6', target:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.01'
}
export const icon = name => '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>'
export function addIcons(root=document) {
  root.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
}
