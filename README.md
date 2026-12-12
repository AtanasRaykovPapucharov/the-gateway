# Порталът / The Gateway

Колоритна low-poly 3D игра, в която пътуваш от свят на свят през скрити портали. Вдъхновена от „Ендимион“ и „Триумфът на Ендимион“ на Дан Симънс (виж диалога „За играта“). Всички светове, герои и реплики са оригинални.

A colourful low-poly 3D journey through hidden portals across seven worlds, inspired by Dan Simmons' *Endymion* books.

## Стек / Stack

- **Quasar 2** (Vite, `@quasar/app-vite` 3) + **Vue 3**
- **Pinia**: прогрес, настройки и HUD състояние (запис в `localStorage`)
- **vue-i18n**: английски и български (`src/i18n/en-US`, `src/i18n/bg`)
- **three.js**: рендериране, шейдъри, bloom
- **simplex-noise**: процедурен терен
- **WebAudio**: цялата музика и всички звуци се генерират в реално време, без аудио файлове
- **@fontsource**: Cormorant Garamond + Nunito (латиница + кирилица), вградени в билда

## Стартиране / Run

```bash
npm install
npm run dev      # http://localhost:9000
npm run build    # -> dist/spa
```

## Vercel

`vercel.json` е готов: build `npm run build`, output `dist/spa`, SPA rewrites и дълъг кеш за `/assets`.
Import the repo in Vercel and deploy. No settings needed.

## Как се играе / How to play

| | Desktop | Touch |
|---|---|---|
| Движение | WASD / стрелки | левият джойстик |
| Бягане | Shift | джойстикът до ръба |
| Скок | Space | бутон ✦ |
| Камера | влачене с мишката, колелце за приближаване | влачене, щипане |
| Пауза | Esc / P | бутон ⏸ |

Gamepad also works.

Всеки свят има **мисия**. Когато я изпълниш, порталът се събужда, но остава **скрит**. Следвай **резонанса** (светещия кристал горе и звуковия пинг, който се ускорява). Когато си близо, порталът изплува от земята. Ако търсенето продължи повече от 70 секунди, „шепотът на Лира“ (розова стрелка) показва посоката. Във всеки свят има и по 2 скрити **спомена**, които се пазят в Кодекса.

## Светове / Worlds

| # | Свят | Мисия |
|---|---|---|
| I | Мактос: Златните ливади | събери 5 Късчета зора край Спящите монолити |
| II | Лунара: Морето на двете луни | плувай между островите и запали 4 фара |
| III | Ветровитите върхове | бий 4 камбани в реда, показан от каменната плоча |
| IV | Силварис: Гората на фенерите | хвани 5 бягащи семенни духа |
| V | Ашкара: Червените пясъци | пренеси 4 водни семена до оазиса, пази се от вихрите |
| VI | Кандора: Бледата цитадела | открадни 3 Бледи знака, без да те засекат прожекторите |
| VII | Тъканта | следвай 7 отгласа по светлинни мостове между летящи острови |

## Анимации / Animation

Процедурни, без готови анимационни файлове: махане на ръце и крака според скоростта, squash & stretch при скок и приземяване, накланяне в завоите, дишане, мигане и оглеждане в покой, плуване с загребвания, фенер като махало, пелерина и шал, реагиращи на движението. Тревата се разтваря около героя. Има прах под краката, вълнички във водата, разклащане на камерата при силно приземяване, появяване на героя от светлина, предмети, които се привличат и „поглъщат“, и портал, който се сглобява от летящи камъни.

## Структура / Structure

```
src/
  game/            three.js engine (no Vue inside)
    Game.js        renderer, loop, camera, portal flow, events
    World.js       generic world builder (terrain, water, props, lore, warden)
    worlds/        the seven world definitions (+ colours)
    missions.js    collect / activate (sequence) / deliver / stealth / path
    Player.js      traveller model, movement, swimming, jumping
    Portal.js      hidden portal: dormant → awake → revealed
    fx/            shaders: sky, water, particles, portal, aurora, bursts
    audio/         generative music, ambience, SFX
    MenuScene.js   animated 3D menu backdrop
  stores/game.js   Pinia store
  i18n/            EN + BG texts and the full story
  pages/           MenuPage, PlayPage
  components/      HUD, story dialog, touch controls, settings, codex, worlds, ending
```

Debug in the console: `__game.debugComplete()`, `__game.debugTeleport(x, z)`.

*Fan-made, non-commercial. All visuals and audio are procedural.*
