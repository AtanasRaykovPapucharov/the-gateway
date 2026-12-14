// Game Book Hub – SEO за книга-игра: заглавие, описание, canonical и преглед при споделяне в index.html.
// Работи с каквото и да е index.html (не зависи от предишни промени – затова няма конфликти като при patch).
//
//   cd път/до/tefter
//   node път/до/seo-book.mjs tefter
//
// Имена: the-gateway, mathworld, tefter, kitarista-game-book, 4am, fisher, vanda-wild, citadels, silent-axiom, chess-fighter
// Пипа само index.html (и "description" в package.json, ако index.html го ползва чрез <%= productDescription %>).
// Може да се пуска повече от веднъж – резултатът е същият.
import fs from 'node:fs'

const BOOKS = {
  "mathworld": {
    "title": "Атласът на знанието – Научна книга-игра | Game Book Hub",
    "short": "Атласът на знанието – Научна книга-игра",
    "name": "Атласът на знанието",
    "description": "Интерактивно приключение през математика, физика, химия, астрономия и информатика.",
    "url": "https://gamebookhub.com/theatlasofknowledge/",
    "image": "https://gamebookhub.com/og/scischool.jpg?v=3",
    "type": "book"
  },
  "tefter": {
    "title": "Тефтерът – Книга-игра за пари | Game Book Hub",
    "short": "Тефтерът – Книга-игра за пари",
    "name": "Тефтерът",
    "description": "Помогни на Нела да спаси книжарницата на дядо си – и научи как работят парите, инвестициите и търговията.",
    "url": "https://gamebookhub.com/theledger/",
    "image": "https://gamebookhub.com/og/tefter.jpg?v=3",
    "type": "book"
  },
  "kitarista-game-book": {
    "title": "Китариста – книга-игра | Game Book Hub",
    "short": "Китариста – книга-игра",
    "name": "Китариста",
    "description": "Томи получава китара и глас от дълбините на космоса. Зарове, избори, уроци и твоя собствена песен.",
    "url": "https://gamebookhub.com/kitarista/",
    "image": "https://gamebookhub.com/og/kitarista.jpg?v=3",
    "type": "book"
  },
  "4am": {
    "title": "Четири сутринта – Книга-игра за оцеляване | Game Book Hub",
    "short": "Четири сутринта – Книга-игра за оцеляване",
    "name": "Четири сутринта",
    "description": "Оцеляване по време на война: зарове, избори, съвети от наръчника и твой собствен семеен план.",
    "url": "https://gamebookhub.com/04am/",
    "image": "https://gamebookhub.com/og/04am.jpg?v=3",
    "type": "book"
  },
  "fisher": {
    "title": "Рибаря – книга-игра | Game Book Hub",
    "short": "Рибаря – книга-игра",
    "name": "Рибаря",
    "description": "Книга-игра за риболов: зарове, карти, избори, мистерия и 100-часов маратон.",
    "url": "https://gamebookhub.com/theangler/",
    "image": "https://gamebookhub.com/og/ribarya.jpg?v=3",
    "type": "book"
  },
  "vanda-wild": {
    "title": "Дивата Ванда – книга-игра | Game Book Hub",
    "short": "Дивата Ванда – книга-игра",
    "name": "Дивата Ванда",
    "description": "Книга-игра и курс по рисуване – за една планина и за това как винаги срещаш този, когото търсиш.",
    "url": "https://gamebookhub.com/vandawild/",
    "image": "https://gamebookhub.com/og/vanda.jpg?v=3",
    "type": "book"
  },
  "citadels": {
    "title": "Цитадели на вятъра – книга-игра | Game Book Hub",
    "short": "Цитадели на вятъра – книга-игра",
    "name": "Цитадели на вятъра",
    "description": "Книга-игра с 3D зар, походови битки и песенни пъзели – три сюжетни линии и 10 финала, два от тях тайни.",
    "url": "https://gamebookhub.com/citadelsofthewind/",
    "image": "https://gamebookhub.com/og/hub.jpg?v=3",
    "type": "book"
  },
  "silent-axiom": {
    "title": "Тихата аксиома – Стратегическа игра за първия контакт | Game Book Hub",
    "short": "Тихата аксиома – Стратегическа игра за първия контакт",
    "name": "Тихата аксиома",
    "description": "Научнофантастична стратегия и логика: всеки ход е 5 години, три действия, логически загадки и 9 финала.",
    "url": "https://gamebookhub.com/silentaxiom/",
    "image": "https://gamebookhub.com/og/hub.jpg?v=3",
    "type": "book"
  },
  "chess-fighter": {
    "title": "Chess Fighter – Шах + 3D бойна игра | Game Book Hub",
    "short": "Chess Fighter – Шах + 3D бойна игра",
    "name": "Chess Fighter",
    "description": "Шах и 3D бойна игра в едно, със залози във виртуално крипто.",
    "url": "https://gamebookhub.com/chessfighter/",
    "image": "https://gamebookhub.com/og/hub.jpg?v=3",
    "type": "website"
  },
  "the-gateway": {
    "title": "Порталът – 3D игра | Game Book Hub",
    "short": "Порталът – 3D игра",
    "name": "Порталът",
    "description": "Цветно нискополигонално 3D приключение през скрити портали и седем приказни свята. Във всеки свят изпълни мисията и следвай резонанса до скрития портал.",
    "url": "https://gamebookhub.com/thegateway/",
    "image": "https://gamebookhub.com/og/the-gateway.jpg?v=3",
    "type": "website"
  }
}

const name = process.argv[2]
const b = BOOKS[name]
if (!b) {
  console.error(`Непознато име „${name ?? ''}“. Едно от: ${Object.keys(BOOKS).join(', ')}`)
  process.exit(1)
}
if (!fs.existsSync('index.html')) {
  console.error('Няма index.html тук – пусни командата от папката на книгата (където е package.json).')
  process.exit(1)
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const eol = fs.readFileSync('index.html', 'utf8').includes('\r\n') ? '\r\n' : '\n'
let s = fs.readFileSync('index.html', 'utf8').replace(/\r\n/g, '\n')

// 1) махаме стария блок от този скрипт (ако е пускан) и старите og:/twitter:/canonical тагове
s = s.replace(/\n[ \t]*<!-- gbh-seo -->[\s\S]*?<!-- \/gbh-seo -->/g, '')
s = s.replace(/\n[ \t]*<meta\s+(?:name|property)\s*=\s*"(?:og:[^"]*|twitter:[^"]*)"[^>]*>/g, '')
s = s.replace(/\n[ \t]*<link\s+rel\s*=\s*"canonical"[^>]*>/g, '')

// 2) заглавие
if (/<title>[\s\S]*?<\/title>/.test(s)) s = s.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(b.title)}</title>`)
else s = s.replace(/<head>/, `<head>\n    <title>${esc(b.title)}</title>`)

// 3) описание: <%= productDescription %> → в package.json; иначе – направо тук
let usesPd = false
if (/<meta\s+name\s*=\s*"description"[^>]*>/.test(s)) {
  s = s.replace(/<meta\s+name\s*=\s*"description"[^>]*>/, (tag) => {
    if (tag.includes('productDescription')) {
      usesPd = true
      return tag
    }
    return `<meta name="description" content="${esc(b.description)}">`
  })
} else {
  s = s.replace(/\n([ \t]*)<\/head>/, `\n$1  <meta name="description" content="${esc(b.description)}">\n$1</head>`)
}

// 4) новият блок – точно преди </head>
const lines = [
  `<!-- gbh-seo -->`,
  `<link rel="canonical" href="${b.url}">`,
  `<meta property="og:type" content="${b.type}">`,
  `<meta property="og:site_name" content="Game Book Hub">`,
  `<meta property="og:title" content="${esc(b.short)}">`,
  `<meta property="og:description" content="${esc(b.description)}">`,
  `<meta property="og:url" content="${b.url}">`,
  `<meta property="og:image" content="${b.image}">`,
  `<meta property="og:image:width" content="1200">`,
  `<meta property="og:image:height" content="630">`,
  `<meta property="og:image:alt" content="${esc(b.name)}">`,
  `<meta property="og:locale" content="bg_BG">`,
  `<meta name="twitter:card" content="summary_large_image">`,
  `<meta name="twitter:title" content="${esc(b.short)}">`,
  `<meta name="twitter:description" content="${esc(b.description)}">`,
  `<meta name="twitter:image" content="${b.image}">`,
  `<!-- /gbh-seo -->`
]
const m = s.match(/\n([ \t]*)<\/head>/)
if (!m) {
  console.error('В index.html няма </head> – не пипам нищо.')
  process.exit(1)
}
const ind = m[1] + '  '
s = s.replace(/\n([ \t]*)<\/head>/, `\n${lines.map((l) => ind + l).join('\n')}\n$1</head>`)
if (/<html>/.test(s)) s = s.replace('<html>', '<html lang="bg">')
fs.writeFileSync('index.html', s.replace(/\n/g, eol))
console.log(`✓ index.html: ${b.title}`)

if (usesPd && fs.existsSync('package.json')) {
  const raw = fs.readFileSync('package.json', 'utf8')
  const out = raw.replace(/("description"\s*:\s*)"(?:[^"\\]|\\.)*"/, (_, k) => k + JSON.stringify(b.description))
  if (out !== raw) {
    fs.writeFileSync('package.json', out)
    console.log('✓ package.json: description')
  }
}
console.log('Провери с „git diff“, после: git commit -am "SEO" && git push')
