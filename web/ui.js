const I = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  home: I('<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'),
  map: I('<path d="M9 4l6 2 5-2v14l-5 2-6-2-5 2V6z"/><path d="M9 4v14M15 6v14"/>'),
  heart: I('<path d="M12 21s-8-5.5-8-11a4.5 4.5 0 018-2.7A4.5 4.5 0 0120 10c0 5.5-8 11-8 11z"/>'),
  book: I('<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h11"/>'),
  plan: I('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
  landmarks: I('<path d="M12 3l9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>'),
  mosques: I('<path d="M4 21V12h16v9"/><path d="M7 12a5 5 0 0110 0"/><path d="M12 3v4M10 21v-4a2 2 0 014 0v4"/>'),
  hotels: I('<path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 00-3-3h-8v6"/><circle cx="7" cy="11" r="1.5"/>'),
  restaurants: I('<path d="M6 3v7a2 2 0 004 0V3M8 12v9M17 3c-2.5 2-2.5 7 0 9v9"/>'),
  shops: I('<path d="M4 9l1-5h14l1 5M4 9v11h16V9M9 20v-6h6v6"/>'),
  pharmacy: I('<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'),
  medical: I('<path d="M4 21V5h16v16M12 9v6M9 12h6"/>'),
  toilets: I('<circle cx="8" cy="4.5" r="1.7"/><circle cx="17" cy="4.5" r="1.7"/><path d="M6 21v-7H5l1-5h4l1 5h-1v7M15 21v-8h-1l1.5-4h3L20 13h-1v8"/>'),
  water: I('<path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z"/>'),
  transport: I('<rect x="5" y="4" width="14" height="13" rx="2"/><path d="M5 12h14M8 20v-3M16 20v-3"/>'),
  info: I('<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>'),
  back: I('<path d="M15 5l-7 7 7 7"/>'),
  pin: I('<path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
  star: I('<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.3l1.1-6.2L3 9.7l6.2-.9z"/>'),
  search: I('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  route: I('<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 000-6h-4a3 3 0 010-6h6"/>'),
  share: I('<circle cx="6" cy="12" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M8 11l8-4M8 13l8 4"/>'),
  phone: I('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A15 15 0 013 6a2 2 0 012-2z"/>'),
  locate: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
  compass: I('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/><path d="M12 2v2M22 12h-2M12 22v-2M2 12h2"/>')
};
// Ordre des catégories à l'écran
export const CATS = ['landmarks', 'mosques', 'hotels', 'restaurants', 'shops', 'pharmacy', 'medical', 'toilets', 'water', 'transport', 'info'];
