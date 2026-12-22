// Lieux importants demandés en plus des fiches de web/data.js.
// Rien n'est inventé : seuls les NOMS sont écrits ici ; coordonnées, textes et photos viennent de
// Wikidata / Wikipédia / Wikimedia Commons au moment de la construction, et sont validés
// (les coordonnées doivent tomber dans la zone de la ville, sinon la fiche reste sans photo ni GPS).
// wp : titres d'articles candidats par langue (le premier qui existe ET se situe dans la bonne zone est retenu).
export const BOX = {
  makkah: { lat: [21.20, 21.65], lon: [39.60, 40.10] },
  madinah: { lat: [24.30, 24.65], lon: [39.40, 39.85] }
};

// Fiches déjà dans data.js : titres Wikipédia candidats pour retrouver l'élément Wikidata (photos, catégorie Commons).
export const WP_FOR_CURATED = {
  haram: { en: ['Masjid al-Haram'], ar: ['المسجد الحرام'] },
  kaaba: { en: ['Kaaba'], ar: ['الكعبة'] },
  'safa-marwa': { en: ['Safa and Marwa'], ar: ['الصفا والمروة'], cat: ['Safa and Marwa', 'As-Safa', 'Mount Safa', 'Marwah'], search: ['Mount Safa Mecca', 'Mount Marwah Mecca', 'Safa Marwa Masjid al-Haram'] },
  maqam: { en: ['Maqam Ibrahim', 'Maqam-e-Ibrahim'], ar: ['مقام إبراهيم'] },
  zamzam: { en: ['Zamzam Well'], ar: ['بئر زمزم'] },
  nour: { en: ['Jabal al-Nour'], ar: ['جبل النور'] },
  thawr: { en: ['Jabal Thawr'], ar: ['جبل ثور'] },
  mualla: { en: ['Jannat al-Mu\'alla', 'Jannat al-Mualla'], ar: ['مقبرة المعلاة'] },
  mina: { en: ['Mina, Saudi Arabia'], ar: ['منى'] },
  arafat: { en: ['Mount Arafat'], ar: ['عرفة'] },
  muzdalifah: { en: ['Muzdalifah'], ar: ['مزدلفة'], cat: ['Muzdalifah'], search: ['Muzdalifah'] },
  nabawi: { en: ['Prophet\'s Mosque'], ar: ['المسجد النبوي'] },
  rawdah: { en: ['Riyad ul Jannah', 'Rawdah Sharif'], ar: ['الروضة الشريفة'], cat: ['Al-Masjid an-Nabawi', 'Interior of Masjid al-Nabawi'], search: ['Rawdah Prophet\'s Mosque', 'Riyad ul Jannah'], files: ['File:Al-Rawda.JPG', 'File:Rawdah by Uleke.jpg', 'File:The Rawda in the Prophet\'s Mosque (2022) (1).jpg'], must: 'rawd|rawda|riyad|jannah|روضة' },
  quba: { en: ['Quba Mosque'], ar: ['مسجد قباء'] },
  qiblatayn: { en: ['Masjid al-Qiblatayn'], ar: ['مسجد القبلتين'] },
  ghamama: { en: ['Mosque of Al-Ghamama'], ar: ['مسجد الغمامة'] },
  uhud: { en: ['Mount Uhud'], ar: ['جبل أحد'] },
  baqi: { en: ['Al-Baqi\' Cemetery', 'Al-Baqi Cemetery'], ar: ['مقبرة البقيع'] }
};

const L = (ar, fr, en) => ({ ar, fr, en });
export const EXTRA = [
  { id: 'black-stone', city: 'makkah', kind: 'religious', name: L('الحجر الأسود', 'La Pierre noire', 'The Black Stone'), wp: { en: ['Black Stone'], ar: ['الحجر الأسود'] } },
  { id: 'masaa', city: 'makkah', kind: 'religious', name: L('المسعى', 'Al-Mas\'a (couloir du Sa\'i)', 'Al-Mas\'a (Sa\'i gallery)'), wp: { en: ['Sa\'i (Islam)', 'Sa\'i'], ar: ['المسعى', 'السعي'] }, noArticle: true, cat: ['Mas\'a', 'Sa\'yee', 'Masjid al-Haram'], files: ['File:Mas\'aa2.jpg', 'File:Mas\'aa3.jpg', 'File:بداية السعي.jpg'], commonsSearch: ['Masa Masjid al-Haram', 'Sai Safa Marwa gallery Mecca', 'Mas\'a Mecca Sa\'i gallery'], must: 'mas.?a|sa.?[iy]|sa.?ee|safa|marwa|صفا|مسعى|سعي' },
  { id: 'hira', city: 'makkah', kind: 'historical', name: L('غار حراء', 'Grotte de Hira', 'Cave of Hira'), wp: { en: ['Cave of Hira'], ar: ['غار حراء'] } },
  { id: 'jinn', city: 'makkah', kind: 'religious', name: L('مسجد الجن', 'Mosquée al-Jinn', 'Masjid al-Jinn'), wp: { en: ['Masjid al-Jinn', 'Al-Jinn Mosque'], ar: ['مسجد الجن'] } },
  { id: 'taneem', city: 'makkah', kind: 'religious', name: L('مسجد التنعيم (مسجد عائشة)', 'Mosquée at-Tan\'im (Aïcha)', 'Masjid at-Tan\'im (Aisha)'), wp: { en: ['Masjid Aisha', 'Masjid al-Tan\'im'], ar: ['مسجد التنعيم', 'مسجد عائشة'] } },
  { id: 'rahma', city: 'makkah', kind: 'holy', name: L('جبل الرحمة', 'Jabal ar-Rahma (mont de la Miséricorde)', 'Jabal al-Rahma (Mount of Mercy)'), wp: { en: ['Jabal Rahmah', 'Jabal al-Rahmah'], ar: ['جبل الرحمة'] }, commonsSearch: ['Jabal Rahmah Arafat'], must: 'rahma|rahmah|mercy|arafa|عرف|رحمة' },
  { id: 'jamarat', city: 'makkah', kind: 'holy', name: L('جسر الجمرات', 'Pont de Jamarat', 'Jamarat Bridge'), wp: { en: ['Jamarat Bridge', 'Jamarat'], ar: ['جسر الجمرات', 'الجمرات'] } },
  { id: 'green-dome', city: 'madinah', kind: 'religious', name: L('القبة الخضراء', 'Le Dôme vert', 'The Green Dome'), wp: { en: ['Green Dome'], ar: ['القبة الخضراء'] } },
  { id: 'jumuah', city: 'madinah', kind: 'religious', name: L('مسجد الجمعة', 'Mosquée al-Jumu\'a', 'Masjid al-Jumu\'ah'), wp: { en: ['Masjid al-Jumu\'ah', 'Masjid al-Jumuah', 'Friday Mosque (Medina)'], ar: ['مسجد الجمعة'] } },
  { id: 'uthman-well', city: 'madinah', kind: 'historical', name: L('بئر عثمان (بئر رومة)', 'Puits d\'Uthman (Rûma)', 'Well of Uthman (Rumah)'), wp: { en: ['Well of Rumah', 'Rumah Well', 'Bir Uthman'], ar: ['بئر رومة', 'بئر عثمان'] }, cat: ['Well of Rumah', 'Bir Rumah', 'Rumah well'], commonsSearch: ['Bir Rumah Medina', 'Well of Uthman Medina'], must: 'ruma|uthman|othman|عثمان|رومة' },
  { id: 'seven-mosques', city: 'madinah', kind: 'historical', name: L('المساجد السبعة (موقع غزوة الخندق)', 'Les Sept Mosquées (site de la bataille du Fossé)', 'Seven Mosques (Battle of the Trench site)'), wp: { en: ['Seven Mosques'], ar: ['المساجد السبعة'] } },
  { id: 'hejaz-station', city: 'madinah', kind: 'historical', name: L('محطة الحجاز التاريخية', 'Gare historique du Hedjaz', 'Hejaz Railway Station'), wp: { en: ['Hejaz Railway Museum', 'Medina railway station', 'Hejaz railway station'], ar: ['محطة سكة حديد الحجاز بالمدينة المنورة', 'محطة الحجاز'] }, cat: ['Hejaz Railway Museum', 'Medina railway station', 'Hejaz railway station (Medina)'], commonsSearch: ['Hejaz Railway Museum Medina'], must: 'hejaz|hijaz|railway|station|حجاز' }
];

// Photos de couverture des villes (cartes Accueil / Carte). Vide = le script propose des candidats
// (dossier cover-candidates + planche dans le rapport) ; on y épingle ensuite les fichiers choisis.
export const COVERS = {
  makkah: ['File:صحن الطواف خلال إحدى الصلوات في المسجد الحرام.jpg'],
  madinah: ['File:المسجد النبوي الشريف.jpg', 'File:Medium shot of the Green Dome at The Prophet\'s Mosque (Al Masjid-e-Nabawi).jpg']
};
export const COVER_SEARCH = {
  makkah: { cats: ['Masjid al-Haram', 'Kaaba', 'Mecca'], queries: ['Masjid al-Haram Kaaba aerial view', 'Kaaba Mecca panorama day', 'Great Mosque of Mecca daytime'] },
  madinah: { cats: ['Al-Masjid an-Nabawi', 'Green Dome', 'Medina'], queries: ['Prophet\'s Mosque Medina day', 'Masjid an-Nabawi umbrellas courtyard', 'Green Dome Medina daytime'] }
};
