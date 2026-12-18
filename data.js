// Lieux documentés. Coordonnées et faits relevés sur les pages citées le CONSULTED.
// coord: null = coordonnées non trouvées dans la source : aucun repère n'est inventé.
export const CONSULTED = '2026-12-17';
const wiki = (p) => ({ name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/' + p });
const moh = { name: 'Ministry of Hajj and Umrah', url: 'https://media1.haj.gov.sa/storage/uploads/EN-105.pdf' };
const haram = [21.4225, 39.82611];
const nabawi = [24.46833, 39.61083];
const P = (id, city, kind, coord, source, fr, ar, en, within) =>
  ({ id, city, kind, coord, source, within: within || null, text: { fr, ar, en } });
const T = (name, desc) => ({ name, desc });

export const PLACES = [
  P('haram', 'makkah', 'religious', haram, wiki('Masjid_al-Haram'),
    T('Masjid al-Haram', 'La Mosquée sacrée, qui entoure la Kaaba.'),
    T('المسجد الحرام', 'المسجد الذي يحيط بالكعبة المشرفة.'),
    T('Masjid al-Haram', 'The Sacred Mosque, which surrounds the Kaaba.')),
  P('kaaba', 'makkah', 'religious', [21.4225, 39.82617], wiki("Ka'ba"),
    T('La Kaaba', 'Édifice cubique au centre de Masjid al-Haram, direction de la prière. Le Tawaf consiste à en faire sept tours.'),
    T('الكعبة المشرفة', 'في وسط المسجد الحرام، وهي قبلة المسلمين، ويُطاف حولها سبعة أشواط.'),
    T('The Kaaba', 'Cube-shaped building at the centre of Masjid al-Haram and the direction of prayer. Tawaf is seven circuits around it.')),
  P('safa-marwa', 'makkah', 'religious', haram, moh,
    T('Safa et Marwa', "Le Sa'i : sept trajets, en commençant à Safa et en terminant à Marwa."),
    T('الصفا والمروة', 'السعي سبعة أشواط يبدأ بالصفا وينتهي بالمروة.'),
    T('Safa and Marwa', "Sa'i: seven laps, starting at Safa and ending at Marwa."), 'haram'),
  P('maqam', 'makkah', 'religious', haram, moh,
    T('Maqam Ibrahim', "Après le Tawaf, deux rak'a, de préférence derrière le Maqam ou ailleurs dans la mosquée selon les consignes."),
    T('مقام إبراهيم', 'تُصلى ركعتان بعد الطواف خلف المقام إن تيسر، أو في أي موضع من المسجد.'),
    T('Maqam Ibrahim', "After Tawaf, pray two rak'ahs, preferably behind the Maqam or elsewhere in the mosque as directed."), 'haram'),
  P('zamzam', 'makkah', 'religious', haram, moh,
    T('Eau de Zamzam', 'Boire de l’eau de Zamzam après le Tawaf est une Sunna.'),
    T('ماء زمزم', 'يُسنّ الشرب من ماء زمزم بعد الطواف.'),
    T('Zamzam water', 'Drinking Zamzam water after Tawaf is a Sunnah.'), 'haram'),
  P('nour', 'makkah', 'historical', [21.45806, 39.86139], wiki('Jabal_al-Nour'),
    T('Jabal al-Nour et grotte de Hira', "La grotte où, selon la tradition, la première révélation fut reçue. Montée raide d'environ 1 750 marches. La visite ne fait partie ni de la Omra ni du Hajj."),
    T('جبل النور وغار حراء', 'الغار الذي نزل فيه أول الوحي. الصعود شاق (نحو 1750 درجة). زيارته ليست من مناسك العمرة ولا الحج.'),
    T('Jabal al-Nour and Hira cave', 'The cave where, by tradition, the first revelation came. A steep climb of about 1,750 steps. Visiting is not part of Umrah or Hajj.')),
  P('thawr', 'makkah', 'historical', [21.3775, 39.85083], wiki('Jabal_Thawr'),
    T('Jabal Thawr', "La montagne de la grotte où le Prophète ﷺ et Abou Bakr s'abritèrent lors de l'Hégire."),
    T('جبل ثور', 'فيه الغار الذي أوى إليه النبي ﷺ وأبو بكر رضي الله عنه في الهجرة.'),
    T('Jabal Thawr', 'Home of the cave where the Prophet ﷺ and Abu Bakr took refuge during the Hijrah.')),
  P('mualla', 'makkah', 'historical', null, { name: 'Saudipedia', url: 'https://saudipedia.com/en/list-of-eight-islamic-historical-sites-in-makkah-al-mukarramah' },
    T("Al-Ma'la", 'Cimetière historique de La Mecque.'),
    T('مقبرة المعلاة', 'مقبرة مكة المكرمة التاريخية.'),
    T("Al-Ma'la", 'Historic cemetery of Makkah.')),
  P('mina', 'makkah', 'holy', null, wiki('Mina,_Saudi_Arabia'),
    T('Mina', 'Vallée des tentes et des Jamarat, lieu de séjour pendant le Hajj, au sud-est de La Mecque.'),
    T('منى', 'وادي الخيام والجمرات، يبيت فيه الحجاج، جنوب شرق مكة.'),
    T('Mina', 'Valley of tents and the Jamarat, where pilgrims stay during Hajj, southeast of Makkah.')),
  P('arafat', 'makkah', 'holy', [21.35472, 39.98389], wiki('Mount_Arafat'),
    T('Arafat', "Le 9 Dhou al-Hijja, la station à Arafat est le temps fort du Hajj."),
    T('عرفات', 'الوقوف بعرفة يوم التاسع من ذي الحجة أعظم أركان الحج.'),
    T('Arafat', 'On 9 Dhu al-Hijjah, standing at Arafat is the high point of Hajj.')),
  P('muzdalifah', 'makkah', 'holy', null, wiki('Muzdalifah'),
    T('Muzdalifah', 'Entre Mina et Arafat : on y passe la nuit après Arafat.'),
    T('مزدلفة', 'بين منى وعرفات، يبيت فيها الحجاج بعد الإفاضة من عرفة.'),
    T('Muzdalifah', 'Between Mina and Arafat: pilgrims spend the night after Arafat.')),

  P('nabawi', 'madinah', 'religious', nabawi, wiki("Prophet%27s_Mosque"),
    T('Masjid an-Nabawi', 'La mosquée du Prophète ﷺ.'),
    T('المسجد النبوي', 'مسجد رسول الله ﷺ.'),
    T("Al-Masjid an-Nabawi", "The Prophet's Mosque ﷺ.")),
  P('rawdah', 'madinah', 'religious', nabawi, wiki("Prophet%27s_Mosque"),
    T('La Rawdah', 'Espace entre le minbar et la chambre prophétique. La visite se réserve avec l’application officielle Nusuk.'),
    T('الروضة الشريفة', 'ما بين المنبر والحجرة النبوية. يُحجز موعد زيارتها عبر تطبيق «نسك».'),
    T('The Rawdah', 'The area between the minbar and the Prophet’s chamber. Visits are booked in the official Nusuk app.'), 'nabawi'),
  P('quba', 'madinah', 'religious', [24.43917, 39.61722], wiki('Quba_Mosque'),
    T('Mosquée de Quba', 'Considérée comme la première mosquée, bâtie du vivant du Prophète ﷺ.'),
    T('مسجد قباء', 'أول مسجد أُسس في الإسلام، بُني في عهد النبي ﷺ.'),
    T('Quba Mosque', 'Regarded as the first mosque, built during the lifetime of the Prophet ﷺ.')),
  P('qiblatayn', 'madinah', 'religious', [24.4841, 39.5789], wiki('Masjid_al-Qiblatayn'),
    T('Mosquée des deux Qiblas', 'Lieu associé à l’ordre de changer la qibla de Jérusalem vers La Mecque.'),
    T('مسجد القبلتين', 'ارتبط بتحويل القبلة من بيت المقدس إلى مكة المكرمة.'),
    T('Masjid al-Qiblatayn', 'Associated with the command to change the qibla from Jerusalem to Makkah.')),
  P('ghamama', 'madinah', 'historical', [24.465778, 39.606972], wiki('Mosque_of_Al-Ghamama'),
    T('Mosquée Al-Ghamama', 'À environ 500 m à l’ouest de la porte As-Salam. Son nom évoque le nuage.'),
    T('مسجد الغمامة', 'على نحو 500 متر غرب باب السلام.'),
    T('Al-Ghamama Mosque', 'About 500 m west of the As-Salam gate. Its name means cloud.')),
  P('uhud', 'madinah', 'historical', [24.51028, 39.61389], wiki('Mount_Uhud'),
    T('Mont Uhud', 'Au nord de Médine, site de la bataille d’Uhud (625) et du cimetière des martyrs.'),
    T('جبل أحد', 'شمال المدينة، موقع غزوة أحد ومقبرة الشهداء.'),
    T('Mount Uhud', 'North of Madinah, site of the Battle of Uhud (625) and the martyrs’ cemetery.')),
  P('baqi', 'madinah', 'historical', [24.4669, 39.6164], wiki('Al-Baqi_Cemetery'),
    T('Al-Baqi', 'Cimetière de Médine où reposent de nombreux proches et compagnons du Prophète ﷺ.'),
    T('البقيع', 'مقبرة المدينة، دُفن فيها كثير من آل البيت والصحابة.'),
    T('Al-Baqi', 'Madinah cemetery where many of the Prophet’s ﷺ relatives and companions are buried.'))
];

export const MOSQUES = { makkah: haram, madinah: nabawi };

// Guide Omra : étapes d'après le guide du ministère saoudien du Hajj et de la Omra.
const mohVisit = { name: 'Ministry of Hajj and Umrah, Umrah visit guide', url: 'https://haj.gov.sa/-/media/Project/HAJJ/Awareness-Guides/UMRAH-VISIT-GUIDE/English/EN-Umrah-visit-Guide.pdf' };
export const GUIDE_SOURCES = [mohVisit, moh];
export const GUIDE = [
  { id: 'prepare',
    fr: T('Se préparer', 'Visa et permis de Omra sur Nusuk. Ghusl ; parfum sur le corps et non sur les vêtements. Les hommes portent l’izar et le rida ; les femmes une tenue pudique.'),
    ar: T('الاستعداد', 'استخرج التأشيرة وتصريح العمرة عبر «نسك». اغتسل وتطيّب في البدن لا في الثياب. يلبس الرجل إزارًا ورداءً، وتلبس المرأة ثيابًا ساترة.'),
    en: T('Prepare', 'Get your visa and Umrah permit on Nusuk. Bathe; perfume the body, not the clothing. Men wear the izar and rida; women dress modestly.') },
  { id: 'ihram',
    fr: T('Ihram au Miqat', 'Formuler l’intention au Miqat (en avion : à l’annonce du passage). Pendant l’Ihram : ne pas couper cheveux ni ongles, pas de rapports intimes.'),
    ar: T('الإحرام من الميقات', 'انوِ العمرة من الميقات (وفي الطائرة عند الإعلان عن محاذاته). يحرم على المحرم قصّ الشعر والأظافر والجماع ومقدماته.'),
    en: T('Ihram at the Miqat', 'Make your intention at the Miqat (by air: when the crossing is announced). In Ihram, do not cut hair or nails and abstain from intimacy.'),
    dua: [{ ar: 'لَبَّيْكَ اللَّهُمَّ عُمْرَةً', ref: 'Guide du ministère du Hajj' }] },
  { id: 'talbiyah',
    fr: T('Talbiya', 'La répéter depuis l’entrée en Ihram.'),
    ar: T('التلبية', 'تُردَّد من حين الإحرام.'),
    en: T('Talbiyah', 'Repeat it from the moment you enter Ihram.'),
    dua: [{ ar: 'لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ', ref: 'Sahih al-Bukhari 1549 ; Sahih Muslim 1184' }] },
  { id: 'tawaf',
    fr: T('Tawaf', 'Sept tours, la Kaaba à votre gauche, en partant de la Pierre noire. Les hommes peuvent presser le pas aux trois premiers. Invoquer librement, suivre la foule sans la contrarier.'),
    ar: T('الطواف', 'سبعة أشواط والكعبة عن يسارك، تبدأ من الحجر الأسود وتنتهي به. يُسنّ للرجال الرَّمَل في الثلاثة الأولى. ادعُ بما تشاء ولا تزاحم.'),
    en: T('Tawaf', 'Seven circuits with the Kaaba on your left, starting at the Black Stone. Men may walk briskly in the first three. Supplicate freely and move with the crowd.'),
    dua: [{ ar: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', ref: 'Coran 2:201 ; Sunan Abi Dawud 1892 (entre le coin yéménite et la Pierre noire)' }] },
  { id: 'prayer',
    fr: T('Prière et Zamzam', "Deux rak'a (de préférence derrière le Maqam Ibrahim), avec Al-Kafirun puis Al-Ikhlas, puis boire de l’eau de Zamzam."),
    ar: T('الصلاة وزمزم', 'صلِّ ركعتين (خلف المقام إن تيسر) بالكافرون ثم الإخلاص، ثم اشرب من ماء زمزم.'),
    en: T('Prayer and Zamzam', "Pray two rak'ahs (preferably behind Maqam Ibrahim), reciting Al-Kafirun then Al-Ikhlas, then drink Zamzam.") },
  { id: 'sai',
    fr: T("Sa'i", 'Sept trajets entre Safa et Marwa : Safa → Marwa compte pour un, le retour pour un autre. Les hommes pressent le pas entre les repères verts.'),
    ar: T('السعي', 'سبعة أشواط بين الصفا والمروة: الذهاب شوط والرجوع شوط. يُسرع الرجال بين العلمين الأخضرين.'),
    en: T("Sa'i", 'Seven laps between Safa and Marwa: each one-way trip counts as one. Men walk briskly between the green markers.'),
    dua: [{ ar: 'إِنَّ الصَّفَا وَالْمَرْوَةَ مِن شَعَائِرِ اللَّهِ', ref: 'Coran 2:158' }] },
  { id: 'tahallul',
    fr: T('Tahallul', 'Les hommes se rasent ou raccourcissent les cheveux ; les femmes coupent environ 1 à 2 cm. La Omra est terminée.'),
    ar: T('التحلل', 'يحلق الرجل أو يقصّر، وتقصّ المرأة قدر أنملة. وبذلك تتم العمرة.'),
    en: T('Tahallul', 'Men shave or shorten their hair; women cut about 1 to 2 cm. Your Umrah is complete.') }
];

export const OFFICIAL = [
  { id: 'nusuk', url: 'https://www.nusuk.sa/', fr: 'Nusuk : permis, visites et Rawdah', ar: 'نسك: التصاريح والزيارات والروضة', en: 'Nusuk: permits, visits and Rawdah' },
  { id: 'train', url: 'https://sar.hhr.sa/timetable', fr: 'Train Haramain : horaires et billets', ar: 'قطار الحرمين: المواعيد والتذاكر', en: 'Haramain train: timetable and tickets' }
];
