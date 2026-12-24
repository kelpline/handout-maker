# Handout Maker

Turn a note into something you can put in a player's hands: a letter with a wax seal, a wanted poster, a treasure map, the front page of a newspaper, a potion with its label, the last messages on a cracked phone.

For game masters who prepare in [Obsidian](https://obsidian.md) and play D&D, Pathfinder, Call of Cthulhu, Delta Green, Mothership or anything else with paper in it.

![A table covered in handouts: a map, a newspaper, a poster, a letter, a book, a potion, a phone](assets/hero.webp)

## Make one in ten seconds

1. Select some text in a note.
2. Right-click, **Turn into a handout…**, and pick a design. (Or run **Insert a handout** from the command palette.)
3. It appears in the note. Press **Edit** under it, or click it, to change the words.

![Selecting a few lines, picking the letter, and the letter in the note](assets/demo.webp)

In the note it is a block of plain text like this one:

~~~
```handout
style: letter
date: 14th of Highsun
seal: key
---
My dear Corin,

The thing you asked me to find is under the mill at [[Saltmarsh]].
Go at low tide and **go alone**. %%The miller is lying.%%

-- Isolde
```
~~~

![A wanted poster beside the note that makes it](assets/in-a-note.webp)

Links print as plain words, without folders or headings, and `%%comments%%` never show, in the text or in the fields, so what you write for yourself stays with you.

## Hand it over

Under each handout there are buttons to:

- **Copy** it as a picture, to paste into Discord or any other app that takes pictures.
- **Save** it as a PNG in your vault, for Foundry, Roll20, Owlbear Rodeo or any other virtual tabletop.
- **Print** it: you get a PDF at its real size, on Letter or A4. A long letter goes over several pages, cut between lines; one that is only just too long for a page is made a little smaller instead, and you are told so. Item cards come out nine to a sheet with cut marks.
- Show it to **Players** in a window of its own, for a second screen or a shared one. Nothing else from your notes is in that window. (On a phone or tablet it is a tab of its own.)
- **Shuffle** it: same words, other stains, folds and details.

If the Atlas VTT plugin is switched on, an **Atlas** button appears as well, to send the picture to its player window. It was built from Atlas's published interface and has not been tried with Atlas itself yet, so please [open an issue](https://github.com/kelpline/handout-maker/issues) and say how it went.

![The players' window, with nothing in it but the letter](assets/players.webp)

Two commands do the whole note at once: **Print every handout in this note** packs them together to save paper, and **Save every handout in this note as pictures** saves them all. Handouts inside a comment are left out.

![Item cards, nine to a sheet](assets/cards.webp)

Everything is drawn on your device, and it works offline.

## The designs

| | |
| --- | --- |
| **Free** | Letter, Notice, Torn scrap, Journal page, Terminal |
| **Pro: paper and parchment** | Wanted poster, Treasure map, Newspaper, Scroll, Royal decree, Contract, Page from a tome, Tavern menu, Playbill |
| **Pro: things** | Book cover, Potion bottle, Carved stone, Metal plaque, Item card |
| **Pro: letters and files** | Telegram, Postcard, Ransom note, Typed report, Clipboard record, ID badge |
| **Pro: screens and photos** | Phone messages, Instant photo, Datapad |

![The designs to pick from](assets/gallery.webp)

[See every design and its fields](DESIGNS.md). Most of the Pro designs take a picture from your vault, such as a portrait for a poster or an ID badge: `image: [[Red Marta.png]]`.

The treasure map draws itself from a list of places. Write `- Crookback (mountain)`, `- Lantern Wood (forest)` and `- x: Dig here`, one to a line, and it finds room for them and the way between them.

Players like to work things out: `script: runes` or `script: shift 3` turns any text into a cipher they can break at the table.

## Free and Pro

The five free designs have no limits and no marks on them. Copy, save, print and show them, one at a time or a whole note at once. In a note that mixes free and Pro designs you can print or save just the free ones.

You can also write with all 23 Pro designs and see them in your notes, with PREVIEW written across them. **Handout Maker Pro** is a single payment of US$6 that takes the mark off and lets you copy, save and print them too, with item cards nine to a sheet and cut marks.

[Get Handout Maker Pro](https://kelpline.itch.io/handout-maker-pro). You get a key to paste into the plugin's settings. The key works on all your own devices, does not expire, and is checked on the device. Not for you? Write within 14 days for a full refund.

## Good to know

- **Needs:** Obsidian 1.13.0 or later.
- **Payment:** payment is required for full access. The free designs are free to use; the Pro designs need the one-time payment above. The plugin mentions Pro in its own windows and settings, and with a small label under a Pro design in your notes.
- **Network:** the plugin makes no network requests. The buttons for buying Pro and for help open a page in your browser, and the mail address opens your mail program.
- **Your data:** nothing is collected. The plugin reads the note a handout is in and the pictures it names. It writes the block you insert, a `seed:` line in that block when you press **Shuffle**, and the pictures and PDFs you ask for, in a folder called Handouts or one you choose. **Make an example note** in the settings adds a note called Handout examples. Its settings, with your Pro key as plain text, are in `data.json` in its own folder: leave that file out if you share or publish your vault.
- **Printing:** the PDF is saved in your vault and opens in a tab. To put it on paper, press the three dots above it, choose **Open in default app**, and print it from there at 100% or "actual size". Cards come out small otherwise.
- **Languages:** the lettering covers Western European alphabets. Other alphabets are drawn in a font from your device, and Hebrew and Arabic run from right to left.
- **What you make is yours:** use it in your games, on a stream, in a video or in an adventure you publish.

## Help

Something wrong, a lost key, or a design you wish for? [Open an issue](https://github.com/kelpline/handout-maker/issues) or write to kelpline.tools@gmail.com.

## Build it yourself

```
npm install
npm run build
```

MIT licensed. The bundled fonts have their own open licences, listed in [NOTICE.md](NOTICE.md). Handout Maker is not made or endorsed by Obsidian or by any game, app or publisher named here.
