# Every design

In Obsidian each one starts with ```` ```handout ```` and `style:`. Then come its fields, a line of three dashes, and your text. In the browser the same fields are boxes to fill in, and your text goes in the big one. Leave out a field and the design uses its own words where it has some, such as Dead or Alive on a wanted poster. To have nothing there, write the field with nothing after it: `terms:`.

## Fields every design takes

| Field | What it does |
| --- | --- |
| `size` | Text size in percent, 60 to 180 |
| `script` | `runes` swaps letters for runes one for one; `shift 3` moves every letter three along the alphabet. Both can be worked out by players. Titles, names and dates stay readable |
| `file` | The name to save it under. Left out, the design and its title make one. (On a typed report it is the file number.) |
| `seed` | Any word. Changes the stains, folds and details; the **Shuffle** button writes one for you |

## Inside the text

`**bold**`, `*italic*`, `~~struck out~~`, `==highlighted==`, `__underlined__`, `||blacked out||`, `# headings`, lists, `---` for a rule, and `-- Name` for a signature. `[[Links]]` print as plain words. `%%Notes to yourself%%` never appear on the handout. A ransom note and a playbill set every word in a type of its own, so there only blacking out shows.

`image` takes a picture from your vault, such as `[[Red Marta.png]]`. A design that needs a face and gets none draws a stranger.

Seals and emblems: star, crown, skull, key, moon, flame, sword, eye, tree, anchor, or one or two letters.

## Letter

A folded letter on parchment, in a hand you choose, with a wax seal.

<img src="assets/designs/letter.webp" width="460" alt="Letter">

| Field | What it is |
| --- | --- |
| `hand` | Flowing, old, scrawl, formal or plain |
| `seal` | Star, crown, skull, key, moon, flame, sword, eye, tree, anchor, or one or two letters; no for none |
| `wax` | Red, blue, green, black, gold, purple or white |
| `ink` | Brown, black, blue, red, green or violet |
| `date` | A line at the top right |

~~~
```handout
style: letter
hand: flowing
seal: key
date: 14th of Highsun
---
My dear Corin,

The thing you asked me to find is under the mill at Saltmarsh, where your father hid it. Go at low tide and **go alone**. The miller is not to be trusted, whatever he tells you about the bell.

Burn this when you have read it.

-- Isolde
```
~~~

## Notice

A printed notice nailed to the board outside the tavern.

<img src="assets/designs/notice.webp" width="460" alt="Notice">

| Field | What it is |
| --- | --- |
| `title` | The big line at the top |
| `from` | Who put it up |

~~~
```handout
style: notice
title: Help Wanted
from: Ask for Brannoc at the Gilded Eel
---
Rats in the cellar of the Gilded Eel.
**Large rats.**

Two silver a tail, ale included. Bring your own light and do not mind the singing.
```
~~~

## Torn scrap

A scrap ripped from something bigger, scrawled in a hurry. Add blood if you must.

<img src="assets/designs/scrap.webp" width="440" alt="Torn scrap">

| Field | What it is |
| --- | --- |
| `hand` | Scrawl, plain, old, flowing or formal |
| `blood` | Yes for a splash of it |
| `ink` | Black, brown, blue, red, green or violet |

~~~
```handout
style: scrap
blood: yes
---
they are **in the walls**

third bell. DON'T let it hear you count

~~trust Aldous~~
```
~~~

## Journal page

A page out of a diary: ruled lines, a dated entry, an ink blot.

<img src="assets/designs/journal.webp" width="460" alt="Journal page">

| Field | What it is |
| --- | --- |
| `date` | Heads the page |
| `hand` | Old, flowing, scrawl, formal or plain |
| `ink` | Blue, black, brown, red, green or violet |
| `torn` | Yes if it was ripped out |

~~~
```handout
style: journal
date: Day 41
torn: yes
---
The compass still points at Harrow, whichever way he faces. We drew lots for who should tell him.

Water for nine days. **Six of us now**, though I count seven at supper.
```
~~~

## Terminal

A glowing screen on a dead ship. Green, amber, blue or red.

<img src="assets/designs/terminal.webp" width="460" alt="Terminal">

| Field | What it is |
| --- | --- |
| `title` | The bar along the top |
| `colour` | Green, amber, blue, red or white |

~~~
```handout
style: terminal
title: MV PERSEVERANCE // LOG 0417
---
> CRYO BAY 3 ........ OPEN
> CREW ABOARD ....... 12
> LIFE SIGNS ........ 13

SHIP: PLEASE DO NOT GO TO DECK C.

SHIP: IT HAS LEARNED TO USE THE DOORS.
```
~~~

## Wanted poster (Pro)

A wanted poster with your own portrait, a crime and a price.

<img src="assets/designs/wanted.webp" width="460" alt="Wanted poster">

| Field | What it is |
| --- | --- |
| `name` | Who is wanted |
| `image` | A picture in your vault; leave it out for a hooded stranger |
| `terms` | The line under it |
| `reward` | The price |
| `from` | Who is paying |
| `title` | The large word at the top |

~~~
```handout
style: wanted
name: Red Marta
terms: Dead or Alive
reward: 500 Gold Crowns
from: By order of the Harbour Watch
title: Wanted
---
For the theft of the Tide Bell and the sinking of three honest ships
```
~~~

## Treasure map (Pro)

A chart drawn with a pen on a burnt sheet. List the places and it finds room for them, the way there and a red X.

<img src="assets/designs/map.webp" width="460" alt="Treasure map">

| Field | What it is |
| --- | --- |
| `title` | The name on the banner |
| `land` | Island, islands or coast |
| `route` | No to leave out the dashed line |
| `compass` | No to leave it out |
| `sea` | What is out there: both, monster, ship or no |
| `scale` | What the scale counts, such as leagues or paces; no for none |
| `sign` | Who drew it |
| `hand` | Old, flowing, scrawl, formal or plain |
| `ink` | Brown, black, blue, red, green or violet |

Every line of a list is a place, such as `- Crookback (mountain)`. The word in brackets says what to draw. Without one the name decides, so Lantern Wood and Gull Point draw themselves. `- x: Dig here` is the red X; without one, the last place gets it. Any other text becomes a note, in a corner if it is short and under the map if it is longer.

It can draw a cove, cape, beach, volcano, mountain, hill, forest, tree, swamp, river, lake, waterfall, cave, village, lighthouse, tower, castle, church, ruins, stones, graves, skull, camp, well, gallows, crossroads, bridge, gate, shipwreck, reef, islet, whirlpool, monster, ship or field.

~~~
```handout
style: map
title: The Isle of Long Tarry
scale: Leagues
sign: Tobias Wren, ship's boy
---
- Widow's Landing (cove)
- Lantern Wood (forest)
- Crookback (mountain)
- Mother Hollow (cave)
- Bittern Fen (swamp)
- The Nine Stones (stones)
- x: Dig here

Dig by daylight. There were seven stones when we came ashore. Now there are nine, and we are two short.
```
~~~

## Newspaper (Pro)

A front page with a masthead, headline, halftone photo and columns.

<img src="assets/designs/newspaper.webp" width="460" alt="Newspaper">

| Field | What it is |
| --- | --- |
| `paper` | The name of the paper |
| `date` | Under the masthead, in the middle |
| `price` | Under the masthead, on the right |
| `edition` | Under the masthead, on the left |
| `headline` | The big one |
| `under` | The line under the headline |
| `image` | A picture in your vault |
| `caption` | Under the picture |
| `columns` | 1 to 4; left out, it follows the length |

`## Boats Warned Off` starts another story.

~~~
```handout
style: newspaper
paper: The Arkmouth Courier
date: Tuesday, October 14, 1924
price: Two Cents
edition: Late Edition
headline: Lighthouse Goes Dark; Keeper Missing
under: Fishermen report singing on the rocks
caption: Mr. Obed Thorne, last seen Sunday
---
The lamp at Gull Point failed shortly after midnight on Sunday, and when Mr. Silas Crane rowed out at first light he found the door barred from the inside and the table laid for two.

The keeper, Mr. Obed Thorne, has served at the Point for thirty-one years. His logbook is complete until the night in question. The last entry is a single word, which the constable declined to share with this newspaper.

## Boats Warned Off

The harbour master has asked all vessels to keep two miles clear of the Point until the lamp is relit. Several crews say they will not go near it whether it is lit or not.

Anyone with news of Mr. Thorne is asked to call at the station house on Water Street.
```
~~~

## Scroll (Pro)

A long parchment scroll, open between two turned rollers, with a seal on a cord.

<img src="assets/designs/scroll.webp" width="460" alt="Scroll">

| Field | What it is |
| --- | --- |
| `title` | The big line at the top |
| `from` | The line under the title |
| `hand` | Book, uncial, gothic or cursive |
| `ink` | Black, brown, blue, red, green or violet |
| `image` | A picture in your vault, drawn in lines |
| `sign` | The signature at the foot |
| `rollers` | Dark wood, light wood or bone; no for a scroll that curls round by itself |
| `crest` | What is pressed into the seal: an emblem, or one or two letters; no for no seal |
| `wax` | Red, blue, green, black, gold, purple or white |

~~~
```handout
style: scroll
title: The Oath of the Lamp
from: sworn under Hollow Hill by the nine who keep it
hand: book
sign: Oswin, the ninth
rollers: dark
crest: flame
wax: red
---
We who keep the lamp swear to watch the door beneath the hill, and to wake **no one** who sleeps behind it.

Each night we shall count them by its light, write down the number, and tell it to nobody.

Nine were laid there. Nine have been counted, every night, for three hundred years.

Tonight there were ten.
```
~~~

## Book cover (Pro)

An old leather-bound book with a gilt title, metal corners and a clasp.

<img src="assets/designs/book.webp" width="460" alt="Book cover">

| Field | What it is |
| --- | --- |
| `title` | Pressed into the leather in gold |
| `from` | Who wrote it |
| `emblem` | In the middle; an emblem, or one or two letters; no for none |
| `image` | A picture in your vault, framed in the middle |
| `colour` | Brown, black, red, green or blue |
| `metal` | Brass, iron or silver; no for plain leather without a clasp |
| `clasp` | Yes, or no to leave it off |
| `label` | Yes to put your text on a paper label; long text always goes on one |

~~~
```handout
style: book
title: A Grimoire of Shut Doors
from: Ignace Tallow
emblem: key
colour: green
metal: brass
---
Keep it shut. Keep it locked.

If it knocks, do not answer.
```
~~~

## Potion bottle (Pro)

A corked glass bottle with a potion in it and an old paper label round it.

<img src="assets/designs/potion.webp" width="336" alt="Potion bottle">

| Field | What it is |
| --- | --- |
| `name` | The big line on the label |
| `kind` | The line under it: a dose, a type, a price |
| `colour` | Of the potion: red, blue, green, gold, violet, black or clear |
| `shape` | Round, tall or square |
| `emblem` | On the label: an emblem, or one or two letters; no for none |
| `warning` | A red band at the foot of the label |
| `from` | Who made it |
| `wax` | Dips the cork in wax: red, blue, green, black, gold, purple or white; no for bare cork and twine |
| `image` | A picture in your vault, engraved on the label |

~~~
```handout
style: potion
name: Borrowed Time
kind: One spoonful, once
colour: red
shape: round
emblem: skull
from: Sister Quill, Lantern Row
---
Gives back **one hour** you have already spent.

Do not ask whose hour it was.
```
~~~

## Phone messages (Pro)

A phone with a conversation on its lit screen. Start a line with ">" for what its owner sent.

<img src="assets/designs/phone.webp" width="396" alt="Phone messages">

| Field | What it is |
| --- | --- |
| `name` | Who the messages are from |
| `caption` | The small line under the name, such as a number |
| `time` | The clock at the top left |
| `battery` | How full it is, such as 9% |
| `signal` | Full, weak or none |
| `status` | The line under the last message sent: delivered, read, not delivered or no |
| `typing` | Yes for three dots, as if an answer is coming |
| `draft` | Words typed but not sent yet; no to put the keys away |
| `theme` | Dark or light |
| `colour` | The bubbles that were sent: blue, green, violet, orange, red, pink or grey |
| `cracked` | Yes for broken glass |
| `image` | Their picture, or a photo in the messages: put [photo] on a line of its own where it belongs |

An empty line starts a new bubble, and a line that starts with `>` was sent from this phone. `[21:14]` or `--- Today` stands in the middle. `[photo]` on a line of its own is a picture.

~~~
```handout
style: phone
name: Do Not Answer
time: 02:17
battery: 9%
status: not delivered
cracked: yes
image: 
---
--- Today 02:14

Are you still awake?

> Who is this?

You saved me as Do Not Answer.

> Very funny. I live alone.

[photo]

Not tonight.
```
~~~

## Instant photo (Pro)

A square instant photograph with a line in marker under it. Longer text goes on a yellow page that it is taped to.

<img src="assets/designs/photo.webp" width="369" alt="Instant photo">

| Field | What it is |
| --- | --- |
| `caption` | The line under the picture; left out, your text goes there |
| `date` | Small, in the corner |
| `image` | A picture in your vault |
| `scene` | What it shows when you give no picture: figure, corridor, house, door or lights |
| `tape` | Yes, pin or no |
| `hand` | Marker, plain, flowing, scrawl, old or formal |
| `ink` | Black, blue, red, green, violet or brown |

~~~
```handout
style: photo
date: Oct 9
---
8 of 8.
He is closer in every one.
```
~~~

## Typed report (Pro)

A typed file with a clipped photo, a rubber stamp and blacked-out words.

<img src="assets/designs/dossier.webp" width="460" alt="Typed report">

| Field | What it is |
| --- | --- |
| `title` | The first line |
| `file` | The file number |
| `subject` | Who or what |
| `date` | When |
| `image` | A clipped photo |
| `stamp` | What the stamp says, or no |

~~~
```handout
style: dossier
title: Field Report
file: 27-B / 1931
subject: The Wexcombe Disturbances
date: 3 November 1931
image: 
stamp: TOP SECRET
---
Agents ||Pell and Marsh|| reached the village at 0540. The church clock was running backwards. No villager would say since when.

The well was sealed on arrival. It was **not** sealed at departure.

Recommend the file stay closed and that ||nobody named Ruth|| be sent there again.
```
~~~

## Clipboard record (Pro)

A filled-in form on a worn clipboard with a steel clip, for a hospital, a police station or an inspector.

<img src="assets/designs/record.webp" width="460" alt="Clipboard record">

| Field | What it is |
| --- | --- |
| `title` | What the form is, in large print |
| `from` | The hospital, station or office |
| `name` | Who or what it is about |
| `number` | The number of the record, in red |
| `date` | When |
| `image` | A photo held on with a paper clip |
| `emblem` | Printed beside the title; an emblem, or one or two letters |
| `stamp` | What the rubber stamp says |
| `sign` | Who signed it, or no |
| `label` | Punched into a strip of tape on the board |
| `hand` | Typed, or a handwriting: plain, flowing, scrawl, old or formal |
| `ink` | Blue, black, brown, green, red or violet |
| `colour` | The paper: white, yellow, green, pink, blue or brown |
| `board` | Brown, wood or black |

`Pulse: none` fills in a box, `[x] Restrained` is a box with a cross in it, `# Night notes` starts a new part, and the rest is written on the lines.

~~~
```handout
style: record
title: Admission Record
from: Merrow Quay Infirmary
name: Unknown man, about 40
number: 0417
date: 9 Feb 1953
image: 
emblem: anchor
stamp: DECEASED
sign: Ada Pell
label: WARD 9
hand: plain
ink: blue
---
Pulse: none
Weight: 71 kg
Brought in: 02:10
Bed: 4

[x] Restrained
[ ] Breathing
[x] Talking

# Night notes

Taken from the river and pronounced dead at 02:40. At 03:15 he asked me for a glass of water.

He is polite. Every night he reads out four names, always in the same order. The first three were patients here, and they died **in that order**.

The fourth name is mine.
```
~~~

## Postcard (Pro)

An old postcard, seen from its written side, with a stamp, a postmark and the picture side of another one behind it.

<img src="assets/designs/postcard.webp" width="460" alt="Postcard">

| Field | What it is |
| --- | --- |
| `to` | The name and address; each comma starts a new line |
| `from` | Who wrote it, as a signature |
| `place` | Round the postmark, and on the picture |
| `date` | In the postmark |
| `stamp` | What it is worth, an emblem, or both: 5 crowns, key; no for none |
| `country` | The name on the stamp |
| `colour` | The ink of the stamp: red, blue, green, violet, brown or black |
| `image` | A picture in your vault, for the picture side |
| `view` | The picture side when you give no picture: lighthouse or mountains; no for none |
| `caption` | The small print under the message, and the words on the picture; left out, it is the place |
| `title` | Printed at the top |
| `hand` | Old, flowing, scrawl, formal or plain |
| `ink` | Blue, black, brown, red, green or violet |

~~~
```handout
style: postcard
to: Miss Nora Finch, The Bakery, 14 Candle Lane, Low Harrow
from: Tilda
place: Gannet Head
date: 3 Sep 1931
stamp: 5
country: Ostrel
title: Post Card
---
Dear Nora,
The hotel is as good as they say, and quite empty.

Every night the lighthouse blinks at our window. Papa counts the flashes and writes them down.

Today I asked the porter. He says there has been **no lamp in it for thirty years**.
```
~~~

## ID badge (Pro)

A staff pass in clear plastic on a lanyard, with a photo, a chip and a seal that shimmers.

<img src="assets/designs/badge.webp" width="380" alt="ID badge">

| Field | What it is |
| --- | --- |
| `name` | Who it belongs to |
| `title` | What they do |
| `from` | The organisation, across the top |
| `department` | The small line above the name |
| `id` | The number under the bar code |
| `access` | What the coloured strip says, or no |
| `date` | When it runs out |
| `colour` | Red, blue, green, orange, violet, yellow or black |
| `emblem` | The sign beside the organisation: an emblem, or one or two letters |
| `image` | The photo |
| `stamp` | A word stamped across it, such as REVOKED |

~~~
```handout
style: badge
name: Nora Vasek
title: Night Custodian
from: Marrow Lane Institute
department: Lower Stacks
id: MLI-0417
access: Level 4
date: 31 Oct 2026
colour: red
emblem: eye
---
Valid from 22:00 to 05:00 only. Wear it below ground at all times.

Do not hold doors for colleagues, **even if they know your name**.

If found, do not return.
```
~~~

## Metal plaque (Pro)

An engraved plate of brass, bronze, iron or silver, for a bench, a tomb, a ship or a door.

<img src="assets/designs/plaque.webp" width="460" alt="Metal plaque">

| Field | What it is |
| --- | --- |
| `title` | Cut largest |
| `caption` | A small line above the title |
| `date` | Under the title |
| `from` | Who put it up, at the foot |
| `metal` | Brass, bronze, iron or silver |
| `shape` | Straight, cut, round, scooped or oval |
| `letters` | Cut into the metal, or raised from it |
| `emblem` | Cast at the top; an emblem, or one or two letters |
| `image` | A picture in your vault, engraved at the top |
| `age` | Worn, new, old or green |
| `screws` | Screws, bolts or studs; no for none |

~~~
```handout
style: plaque
title: Edith Marrow
caption: In loving memory of
date: 1868 to 1931
metal: brass
shape: scooped
emblem: anchor
---
She sat here every evening and watched the tide.

Please leave her the left side.
```
~~~

## Royal decree (Pro)

A proclamation with a crest, blackletter title, signature and ribboned seal.

<img src="assets/designs/decree.webp" width="460" alt="Royal decree">

| Field | What it is |
| --- | --- |
| `title` | The blackletter line |
| `crest` | An emblem, or one or two letters; no for none |
| `from` | The line under the title |
| `sign` | The signature |
| `wax` | Red, blue, green, black, gold, purple or white |

~~~
```handout
style: decree
title: By Royal Decree
crest: crown
from: Aldric the Fourth, King of the Nine Rivers
sign: Aldric R.
wax: red
---
Let it be known that from the first frost **no bell shall be rung** within the walls of Harrowgate, by night or by day, for any cause whatsoever.

Whoso rings a bell shall answer for what comes to it.
```
~~~

## Item card (Pro)

A poker-size card for an item, a spell or a person. Prints at 2.5 by 3.5 inches.

<img src="assets/designs/card.webp" width="276" alt="Item card">

| Field | What it is |
| --- | --- |
| `name` | The big line |
| `kind` | The line under the picture |
| `image` | A picture in your vault |
| `emblem` | Drawn when there is no picture; an emblem, or one or two letters |
| `cost` | In the corner |
| `colour` | Blue, red, green, violet, gold or black |

~~~
```handout
style: card
name: Lantern of the Drowned
kind: Wondrous item, rare
emblem: flame
cost: 350 gp
colour: blue
---
Burns under water without fuel.

While it is lit, **the drowned can see you** and may be spoken with. They are not obliged to be polite.
```
~~~

## Carved stone (Pro)

Words cut into a cracked slab. Runes suit it, and players can work them out.

<img src="assets/designs/stone.webp" width="460" alt="Carved stone">

| Field | What it is |
| --- | --- |
| `title` | Cut larger, above the rest |
| `emblem` | An emblem at the top, or one or two letters |
| `moss` | Yes for a green edge |

~~~
```handout
style: stone
emblem: moon
moss: yes
script: runes
---
Three keys for the king asleep

Two he gave and one he keeps
```
~~~

## Tavern menu (Pro)

A chalked board in a wooden frame. "- Stew: 3 cp" lines the prices up.

<img src="assets/designs/menu.webp" width="460" alt="Tavern menu">

| Field | What it is |
| --- | --- |
| `title` | The name of the house |
| `under` | The line below it |
| `foot` | The line at the bottom |

`## To Drink` is a heading, and `- Small beer: 1 cp` puts the price at the end of the line.

~~~
```handout
style: menu
title: The Gilded Eel
under: Hot food till the lamps go out
foot: No weapons on the tables
---
## To Eat
- Eel pie: 4 cp
- Yesterday’s stew: 2 cp
- Tomorrow’s stew: 9 cp

## To Drink
- Small beer: 1 cp
- Dwarven black: 6 cp
- What the wizard left: free
```
~~~

## Contract (Pro)

Numbered terms, a line for each party to sign, and a thumbprint in blood.

<img src="assets/designs/contract.webp" width="460" alt="Contract">

| Field | What it is |
| --- | --- |
| `title` | The top line |
| `sign` | Who signs, split by commas; add * after a name already signed |
| `thumb` | Yes for a bloody thumbprint |
| `seal` | An emblem, or one or two letters |
| `wax` | Black, red, blue, green, gold, purple or white |

~~~
```handout
style: contract
title: Articles of Bargain
sign: Mr. Vane*, The Undersigned
thumb: yes
seal: eye
---
Between **Mr. Vane**, hereafter the Lender, and the Undersigned, hereafter the Borrower:

1. The Borrower shall have seven years of good fortune.
2. The Lender shall have the eighth.
3. No bridge, church or running water shall excuse the Borrower from Article 2.
```
~~~

## Telegram (Pro)

Typed strips pasted on a form. Full stops turn into STOP by themselves.

<img src="assets/designs/telegram.webp" width="460" alt="Telegram">

| Field | What it is |
| --- | --- |
| `office` | The company at the top |
| `to` | Who it is for |
| `from` | Who sent it |
| `date` | When |
| `stop` | No to leave full stops alone |

~~~
```handout
style: telegram
office: Meridian Telegraph Company
to: Miss E. Hartwell, Hotel Metropole, Cairo
from: Prof. Lindqvist
date: 9 Mar 1926  4.12 PM
---
Do not open the third case. Repeat do not. Two of the diggers have started speaking it. Coming by first boat.
```
~~~

## Ransom note (Pro)

Letters cut out of old papers and glued down one by one.

<img src="assets/designs/ransom.webp" width="460" alt="Ransom note">

| Field | What it is |
| --- | --- |
| `paper` | White or brown |

~~~
```handout
style: ransom
---
We have the prince.

Leave the crown at the old well by midnight or you get him back in pieces
```
~~~

## Page from a tome (Pro)

A leaf from an old book, with a painted first letter and notes in the margin.

<img src="assets/designs/tome.webp" width="460" alt="Page from a tome">

| Field | What it is |
| --- | --- |
| `title` | The chapter |
| `page` | The page number |
| `note` | Something scribbled in the margin |
| `colour` | Blue, red, green or violet, for the first letter |

~~~
```handout
style: tome
title: Of the Lamps Below
page: cxvii
note: He is wrong. I counted nine.
colour: blue
---
There are eight lamps beneath the city, and each was lit by a different hand. While they burn the river keeps its bed. The first is under the granary. The second moves.

*Speak no name in their light*, for the lamps have been alone a long while, and they are listening for someone to answer to.
```
~~~

## Playbill (Pro)

A Victorian bill: every line you write is set in a different type to fill the width.

<img src="assets/designs/playbill.webp" width="460" alt="Playbill">

| Field | What it is |
| --- | --- |
| `title` | The top line |
| `colour` | Red, blue or black, for the loudest lines |

Every line of your text is set in a type of its own, as wide as the bill.

~~~
```handout
style: playbill
title: One Night Only
---
at the Orpheum Theatre
THE GREAT ZANDER
master of the unseen world
will saw a living volunteer
IN HALF
and for the first time
put them back together
Doors at seven
Sixpence
```
~~~

## Datapad (Pro)

A lit slate from a brighter future, with a header, a status and a bar code.

<img src="assets/designs/datapad.webp" width="460" alt="Datapad">

| Field | What it is |
| --- | --- |
| `title` | The header |
| `from` | The sender |
| `status` | The tag at the top right |
| `image` | A picture in your vault |
| `colour` | Cyan, orange, violet, green or red |

~~~
```handout
style: datapad
title: Cargo Manifest
from: Port Authority, Ring 4
status: FLAGGED
colour: orange
---
- Water filters, 40 crates
- Seed stock, 12 crates
- Item 3: **||declared as furniture||**

Customs officer notes that the furniture is warm and asks that it be moved away from her desk.
```
~~~
