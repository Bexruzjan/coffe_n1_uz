'use strict';
// Russian and Uzbek texts. English stays in index.html.
const PAGE = { // selector: [ru list, uz list], in page order
  'nav a.hidden': [['Меню','О нас','Отзывы'],['Menyu','Biz haqimizda','Fikrlar']],
  '.rise>span': [['Жарим не спеша.','Наливаем быстро.'],['Sekin qovuramiz.','Tez quyamiz.']],
  '#top>section:first-child p.mt-8': [['Обжариваем небольшими партиями по вторникам. Закажите заранее, и чашка будет ждать вас.'],['Har seshanba oz-ozdan qovuramiz. Oldindan buyurtma bering, qahvangiz tayyor turadi.']],
  'a.mt-10': [['Смотреть меню'],['Menyuni ko‘rish']],
  'p.absolute': [['Обжарка по вторникам'],['Seshanbada qovuriladi']],
  'main h2': [['Что мы варим','Мы знаем наших фермеров по имени.','Говорят гости','Ваш заказ'],['Menyumiz','Fermerlarimizni ismi bilan bilamiz.','Mijozlar fikri','Buyurtmangiz']],
  '#about p': [['Ember & Root начались с подержанного ростера и упрямой идеи: кофе должен передавать вкус места, где вырос.','Мы покупаем зерно напрямую у небольших ферм Эфиопии, Колумбии и Гватемалы. Всю выпечку готовим на месте.'],['Ember & Root bitta eski qovurish uskunasi va qat’iy g‘oyadan boshlangan: qahva o‘zi o‘sgan joy ta’mini berishi kerak.','Donni Efiopiya, Kolumbiya va Gvatemaladagi kichik fermalardan to‘g‘ridan-to‘g‘ri olamiz. Pishiriqlarni o‘zimizda tayyorlaymiz.']],
  'blockquote': [['«Лучший флэт уайт в городе. Заказываю заранее и не жду».','«Булочка с кардамоном опасно вкусная. V60 ещё лучше».','«Объяснили про кофе по-дружески. Купила пачку домой».'],['«Shahardagi eng yaxshi flat white. Oldindan buyurtma beraman, kutmayman».','«Kardamonli bulochka juda mazali. V60 undan ham zo‘r».','«Qahva haqida do‘stdek tushuntirishdi. Uyga bir qadoq oldim».']],
  '#checkout p.head>span:first-child': [['Итого'],['Jami']],
  '#empty': [['Корзина пуста. Добавьте что-нибудь из меню.'],['Savat bo‘sh. Menyudan biror narsa qo‘shing.']],
  '#form label>span': [['Имя','Телефон','Когда заберёте','Комментарий (необязательно)'],['Ism','Telefon','Qachon olib ketasiz','Izoh (ixtiyoriy)']],
  '#form option': [['Как можно скорее','Через 15 минут','Через 30 минут','Через 1 час'],['Imkon qadar tez','15 daqiqadan keyin','30 daqiqadan keyin','1 soatdan keyin']],
  'footer': [['Ember & Root. Ежедневно с 7:00 до 19:00.'],['Ember & Root. Har kuni 7:00 dan 19:00 gacha.']],
};
const WORDS = { // English: [ru, uz]
  'Order': ['Заказ','Buyurtma'], 'Add': ['Добавить','Qo‘shish'], 'Added': ['Добавлено','Qo‘shildi'],
  'Place order': ['Оформить заказ','Buyurtma berish'], 'Sending…': ['Отправляем…','Yuborilmoqda…'],
  'Add at least one item to your order.': ['Добавьте хотя бы одну позицию.','Kamida bitta mahsulot qo‘shing.'],
  'Please enter your name.': ['Введите ваше имя.','Ismingizni kiriting.'],
  'Please enter a valid phone number.': ['Введите правильный номер телефона.','Telefon raqamini to‘g‘ri kiriting.'],
  'Too many orders from this connection. Please try again in a few minutes.': ['Слишком много заказов. Попробуйте через несколько минут.','Buyurtmalar juda ko‘p. Birozdan keyin urinib ko‘ring.'],
  'Something went wrong. Please try again.': ['Что-то пошло не так. Попробуйте ещё раз.','Xatolik yuz berdi. Qayta urinib ko‘ring.'],
  'Order received': ['Заказ принят','Buyurtma qabul qilindi'],
  'The menu could not be loaded. Please refresh the page.': ['Не удалось загрузить меню. Обновите страницу.','Menyu yuklanmadi. Sahifani yangilang.'],
  'Espresso': ['Эспрессо','Espresso'], 'Filter': ['Фильтр','Filtr'], 'Pastries': ['Выпечка','Pishiriqlar'],
};
const DESC = {
  'esp-single': ['Эфиопия Гуджи. Черничный джем, тёмное какао.','Efiopiya Guji. Chernika murabbosi, qora kakao.'],
  'esp-flat': ['Двойной ристретто, шелковистая молочная пена.','Ikki hissa ristretto, mayin sut ko‘pigi.'],
  'esp-cortado': ['Поровну эспрессо и тёплого молока.','Teng miqdorda espresso va iliq sut.'],
  'esp-amber': ['Эспрессо с тоником, апельсиновая цедра, лёд.','Tonikli espresso, apelsin po‘sti, muz.'],
  'fil-v60': ['Сменный сорт, завариваем под заказ.','O‘zgarib turadigan nav, buyurtmaga damlanadi.'],
  'fil-batch': ['Фильтр дня. Можно добавку.','Kunlik filtr qahva. Qo‘shimcha quyib beramiz.'],
  'fil-cold': ['Настаивается 18 часов, подаётся со льдом.','18 soat damlanadi, muz bilan beriladi.'],
  'pas-croissant': ['Слоёное тесто своими руками, печём в 7 утра.','O‘zimiz qatlaymiz, ertalab 7 da pishiramiz.'],
  'pas-cardamom': ['Мягкая, липкая, с жемчужным сахаром.','Yumshoq, shirin, ustida yirik shakar.'],
  'pas-brownie': ['Плотный, с солью, без глютена.','Zich, tuzli, glyutensiz.'],
};
let lang = 'ru';
try { lang = localStorage.getItem('lang') || 'ru'; } catch {}
const t = (en) => (lang === 'en' ? en : WORDS[en]?.[lang === 'ru' ? 0 : 1] || en);
const desc = (i) => (lang === 'en' ? i.desc : DESC[i.id]?.[lang === 'ru' ? 0 : 1] || i.desc);
const original = new Map();
function translatePage() {
  document.documentElement.lang = lang;
  for (const [sel, v] of Object.entries(PAGE)) document.querySelectorAll(sel).forEach((e, n) => {
    if (!original.has(e)) original.set(e, e.textContent);
    e.textContent = lang === 'en' ? original.get(e) : v[lang === 'ru' ? 0 : 1][n];
  });
  document.querySelector('a[href="#checkout"]').firstChild.textContent = t('Order') + ' ';
  document.querySelector('#send').textContent = t('Place order');
  document.querySelector('#msg').textContent = '';
}
