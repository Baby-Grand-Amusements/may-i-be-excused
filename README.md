<p align="center">
  <img src="docs/images/cover.jpg" alt="May I Be Excused? A candlelit supper table seen from one end. A mother, father, sister and grandmother with waxy faces have stopped eating and are all staring at you" width="800">
</p>

<h1 align="center">May I Be Excused?</h1>

<p align="center">Supper is at eight. You are strapped to the chair.<br>They are sure you are their son.</p>

<p align="center"><a href="https://baby-grand-amusements.github.io/may-i-be-excused/"><b>Play it in your browser</b></a></p>

A short first-person horror game about table manners. While the cutlery is loud, lean under the table and saw at the straps on your legs. When it goes quiet, be sitting up straight before they look. There are four courses, and then there's the hallway.

It takes about ten minutes. Wear headphones: you'll hear them stop eating before you see it.

> **Contains jump scares, flashing light, body horror and restraint.** "Softer scares, no flashing" on the title screen tones down the first two.

| | |
| --- | --- |
| ![Your two hands on a stained tablecloth, either side of a plate holding something dark with a bone in it](docs/images/eat.jpg) | ![Under the table. Leather straps hold two legs to the chair, and a hand works at one with a table knife](docs/images/under.jpg) |
| **Eat when you're told.** You don't have to swallow. | **Cut while it's loud.** Don't let the leather shriek. |
| ![Somebody tall in a dark dress stands right beside your chair. Only an arm and a long pale hand can be seen](docs/images/grandmother.jpg) | ![A dark hallway hung with portraits, with a door at the far end. A caption reads: Thomas. Let me look at you](docs/images/hallway.jpg) |
| **Don't look at Grandmother's face.** She'll be up in a minute. | **Don't look back.** They only want to see you. |

## Play

**[Play online](https://baby-grand-amusements.github.io/may-i-be-excused/)**, nothing to install. It's about a 12 MB download. It's best on a computer, and works on a phone too.

| | Mouse and keyboard | Touch |
| --- | --- | --- |
| Look | Move the mouse | Drag |
| Lean under the table | Hold Space or the right mouse button | Hold **Lean under** |
| Eat, spit | Click | Tap the right-hand button |
| Cut, walk | Hold the left mouse button or E | Hold the right-hand button |
| Pause | Esc | **II**, top right |

To run it yourself, you need [Node.js](https://nodejs.org) 20.11 or newer.

```bash
npm start
```

Then open http://localhost:8080. There is no build step, but it does need a web server, because browsers won't load the models from a file you double-click. `npm test` checks the rules, and sends simulated diners through every course to make sure each one can be won.

## How it is made

[Babylon.js](https://www.babylonjs.com) does the 3D: rendering, candlelight and shadows, the mirror, the changing faces and the film effects. The rest is plain JavaScript.

| Where | What |
| --- | --- |
| `js/supper.js` | The rules. It knows nothing about graphics. Spoilers inside. |
| `js/game.js` | Runs the evening, from the title to the front door |
| `js/figures.js` | The family, and your hands |
| `js/house.js` | The dining room and the hallway |
| `js/paint.js` | Draws the wallpaper, linen, wood and food |
| `js/sound.js` | Places the sounds around your head |
| `js/lines.js` | Everything they say. More spoilers. |
| `test/` | Checks the rules. `node test/bots.js` prints how hard each course is. |
| `tools/` | The scripts that sculpted the family, recorded the voices, made the sounds and painted the portraits. You don't need them to play. |

## Credits

- [Babylon.js](https://www.babylonjs.com) ([Apache 2.0](licenses/babylonjs-apache-2.0.txt)).
- The voices are [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) text-to-speech (Apache 2.0), blended and processed.
- The IM Fell English fonts by Igino Marini and Pinyon Script by Nicole Fally are used under the SIL Open Font License ([IM Fell](licenses/im-fell-ofl.txt), [Pinyon Script](licenses/pinyon-script-ofl.txt)).
- The models, pictures, sound effects and music are all made in code.
- From the same place, and much nicer: [Uninstall Wizard](https://github.com/dills122/uninstall-wizard), [Emotional Baggage](https://github.com/dills122/emotional-baggage) and [Nothing There](https://github.com/dills122/nothing-there).

## License

The code is [MIT](LICENSE). The art, the writing and the characters are not: see the [art license](ART_LICENSE.md). The engine and fonts keep their own licenses, listed above.
