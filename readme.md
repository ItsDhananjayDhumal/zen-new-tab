# My New Tab

A new tab page for [Zen Browser](https://zen-browser.app) on Windows: a 24-hour clock, a search bar, your sites and
your own wallpaper. Move and restyle all of it, right on the page.

![The new tab page with a clock, a search bar and a row of sites](images/page.jpg)

It is also the page Zen shows when it starts and in new windows, unless you choose your own home page in the settings.

## Make it yours

The same page with a few settings changed:

![The same page with a bold clock at the top left and sites down the right side](images/restyled.jpg)

Open a new tab, move the mouse and click the button at the bottom right. Everything is saved as you change it; press
Done or <kbd>Esc</kbd> when finished.

![The options panel next to the page](images/customize.jpg)

| Part | What you can change |
|---|---|
| **Position** | Drag the clock, search bar or sites. They snap to the middle and to each other; hold <kbd>Alt</kbd> to move freely. Arrow keys move by 1 pixel, <kbd>Shift</kbd> + arrow by 10 |
| **Clock** | Any installed font, size, thickness, color, spacing, shadow, seconds on or off |
| **Search** | Size, roundness, colors, border, blur, font and hint text. It uses Zen's default search engine; a web address opens directly |
| **Sites** | Add, edit, remove and drag to reorder. Use the site's own icon or your own image |
| **Wallpaper** | Any image from your computer, with fit, position, darken, blur and fade-in time |

## Install

1. Download this repository (**Code > Download ZIP**) and unpack it.
2. Run `Install.cmd` and accept the Windows prompt.
3. Close every Zen window and open Zen again. From the second start on, it is the start page too.

The installer copies the page and a small startup script into Zen's program folder. The script loads the page as a
built-in extension.

## Privacy

Only what you search for leaves the page, to your search engine. Settings, sites and images stay in your Zen profile. Site icons come from what Zen saved
when you visited the site; until then you see the first letter. The wallpaper is a copy, so you can move or delete
the original file.

## Turn it off or remove it

Zen's add-ons page (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>A</kbd>) has a switch for My New Tab. `Uninstall.cmd` removes
the files from Zen's folder. Your settings are kept, and an entry that does nothing can stay on the add-ons page.

## Good to know

- Made for and tested with Zen 1.28b on Windows 11.
- If Zen's normal new tab page is back after an update, run `Install.cmd` again.
- Goes well with [Tabs on Top](https://github.com/ItsDhananjayDhumal/zen-tabs-on-top), which moves Zen's compact mode
  tabs into the top toolbar.

## License

[MIT](LICENSE)
