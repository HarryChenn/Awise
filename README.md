<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg" />
    <img src="docs/logo.svg" alt="Awise" height="64" />
  </picture>
</h1>

**English** · [中文](README.zh-CN.md)

Answer twelve questions to furnish your room, then send the link to someone you might live with. They furnish theirs, the two rooms go side by side, and you can see how well you'd live together and what to talk about first.

**Try it: https://harrychenn.github.io/Awise/**

![A building cut open, one room per person](public/share.jpg)

## How it works

1. **Furnish the room.** Pick a name and a wall colour, then tap through one question at a time. Every answer puts something in the room: your bedtime sets the clock and the sky outside, a cat sits on the bed if you have one, and regular drinkers get a row of bottles.
2. **Say what matters most.** All twelve habits are listed together at the end, so you can weigh them against each other: *Whatever*, *Matters* or *Dealbreaker*. Each dealbreaker pins a red note to the board above the desk.
3. **Add the practical things.** Rent, move-in date, own or shared bedroom, area and contact details are all optional.
4. **Send the link.** Phones open the share sheet, computers copy it. The other person sees your room, but your answers stay folded away until they choose to look, so theirs aren't swayed. Tapping anything in a room tells you what it stands for. They furnish their own, see the comparison and send their link back. If you change your room later, send the link again: old links keep the old answers.
5. **Settle things.** For everything worth talking about, the same corner of both rooms is shown side by side with three rules to pick from. The ones you pick become a list of house rules. Send it, and your room link goes along with your picks inside: when the other person opens it, they see each rule you chose, agree one by one or all at once, add their own and send it back.
6. **Living with more than one?** Paste everyone's links (a whole group chat works) and Awise suggests the groups of three to five that get along best.

On a phone you can add it to the home screen, where it opens like an app and works offline. The interface is in English and Chinese. It opens in English the first time and remembers your choice.

## How the score works

![Two rooms side by side with a 45% score; numbers mark what to talk about, and the first item shows the same corner of both rooms](docs/compare.en.jpg)

- Fit has a direction. Someone tidy living with someone messy minds a lot; the messy one only gets nagged. So each person has their own happiness score.
- Everyone starts at 100. Each habit takes points off depending on how far apart you are and how much you care: *Whatever* counts 0.25, *Matters* 1, *Dealbreaker* 1.8. The further apart, the faster it adds up, so one big problem costs more than several small ones.
- Cleaning, bedtime and music count 1.2 times as much, and how close you want to be counts 0.8. Student surveys keep putting cleanliness, sleep schedules and noise at the top of roommate conflicts (see below).
- The total is 70% the less happy person and 30% the other. Each item shows how many points it cost.
- Hitting a dealbreaker halves the score and caps it at 49%, and every further one lowers it again. Answers like “I won’t live with a smoker” are dealbreakers by themselves. So is “Same gender only” when the other person isn't.
- Bedtimes depend on the rest: a late sleeper who plays music out loud costs more than one on headphones, and sharing a bedroom costs more than having your own.
- 85% and up says “You’d get along”. That line comes from the first version in 2022. Below it there is always something listed to talk about: if no single habit is far apart, it is the two that cost the most. If neither of you cares about anything you differ on, you get along at any score.
- For a group, every pair is compared. The hardest pair counts for 60% and the average for 40%.
- Rent, dates and number of roommates stay out of the percentage. They are listed separately as matching or not, with the rent and date that would work for everyone.

How well each pair of answers fits is written in the `FIT` tables in `src/engine/habits.ts`. The numbers are common-sense choices and have not been calibrated against real roommates.

The order of what matters most follows two studies. We could only read them through search excerpts, not in full, so we took the order from them and no numbers:

- [Peer Relations Study Group, University of Wisconsin–Madison, 2016](https://prsg.education.wisc.edu/wp-content/uploads/2016/11/Highlights-Roommate-hassles-Oct2016.pdf): 503 students in residence halls. Cleanliness, noise while sleeping or studying, and different sleep schedules are among the top sources of conflict.
- [Roje, Britvić and Tonković Grabovac, *Review of Psychology*, 2014](https://hrcak.srce.hr/128170): Croatian students. Attitudes to neatness and habits such as bringing guests into shared space matter for getting along, not personality alone.

## Where your answers go

They stay in your browser. When you share, they are written after the `#` in the link (along with the house rules you picked, if you send those), a part browsers never send to a server. There are no accounts and there is no backend. Anyone who has the link can read what's in it, contact details included, so send it only to people you might live with.

Clearing your browser clears your room too. At the bottom of **My Room** there is a moving link that holds everything on the device: your room, the rooms you received and the house rules. Open it on a new phone or computer and, once you confirm, it all moves over. Keep that one to yourself, because other people's contact details are in it.

The eight sample rooms are made up, and the site says so.

## The first version

Awise started in autumn 2022 as an iOS app that helped Emory students find off-campus roommates. It was written in SwiftUI by liu zhenke, Harry Chen, LinXuanYang, Tangyi Qian and others. The original code is kept unchanged in [`legacy-ios/`](legacy-ios) and the new version doesn't use it.

| | iOS app, 2022 | Website, now |
| :-- | :-- | :-- |
| Getting in | Install, sign up with a school email | Open a link |
| Questions | 31, most answered with a number from 1 to 10 | 12, each a plain sentence, then how much each one matters |
| Result | One number, lower is better | A percentage, higher is better, plus what to talk about and house rules to pick |
| Matches with | Everyone registered on the server | People who have swapped links |
| Server | Needed | None |

The first version could match strangers automatically and this one can't. That would need a server holding everyone's answers and a check on school emails.

## Development

```bash
npm install
npm run dev      # open the printed local address
npm test         # engine, copy and interface tests
npm run build    # static files in dist/
npm run smoke    # after a build: two people go through the whole flow in a browser
npm run look     # open the live site like a visitor, old links included; also runs after every deploy
```

Every push is tested and built; only `main` is published. In a fork, first set Settings → Pages → Source to GitHub Actions.

```
src/engine/    Questions, fit, link format, sample people (no UI, all tested)
  habits.ts    The twelve habits, how well each pair of answers fits, and in which direction
  match.ts     Score, dealbreakers, what to talk about, practical things
  house.ts     Three to five people: every pair, and the best groups
  link.ts      Room ↔ link
  deal.ts      House rules, and how they travel in the link
  moving.ts    The link that carries everything to another device
src/room/      The 3D room (three.js)
  house.ts     The house and furniture everyone has
  furnish.ts   The object behind each answer
  stuff.ts     Wood, cloth, plaster and cat fur, all computed in shaders
  Flat.tsx     The same room as a flat drawing, for when 3D can't load or isn't supported
  own.ts       Your own room: one stage kept alive and moved between pages
  load.ts      Downloads the 3D part, and tries again if that fails
  stage.ts     Lighting, camera, soft shadows
  snap.ts      Draws covers for rooms people send you
src/ui/        React pages
src/styles.css All styles; the visual rules are written at the top
src/i18n/      English and Chinese copy (en is the source of keys, zh is type-checked against it)
src/fonts/     Subset fonts from tools/font.py; rerun it when the copy gains new characters
tools/         Icons (npm run logo), sample covers (npm run covers), share image (npm run share), fonts
legacy-ios/    The 2022 SwiftUI code
```

## Look and feel

Clearly the same hand as [PlaVin](https://github.com/HarryChenn/Vinyl_Player_Simulator) and [PoCow](https://github.com/HarryChenn/PoCow): white pages, near-black text, almost no borders, black round buttons, Geist with Noto Sans SC, lucide icons, and one big scene alongside. Theirs are a record player and a card table; this one is a building cut open. Red is reserved for things to talk about.

The rooms are meant to be read. Only the walls are your colour; floors, furniture and fabrics look like the wood, paint and linen they'd be, so what stands out is your answers. Each answer is one recognisable thing, drawn a little larger than life: a pot on the boil if you cook every day, takeaway bags if you order in, two padlocked cupboards if you each use your own things. A red sign means no, a green one means welcome. Everything is modelled and textured in code, with no downloaded models or images.

People who play music have PlaVin's turntable in their room, and people who host a lot have PoCow's cards on the table.

Animations are skipped when the system asks for reduced motion. Licences for the bundled fonts and libraries ship as `licenses.txt`.
