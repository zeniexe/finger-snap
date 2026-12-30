# Finger snap

Snap your fingers and the computer hears it. It can tell a snap from a clap, a knock on the desk, typing, talking and music, and it knows one snap from three in a row.

## Run it

```
npm start
```

Open http://localhost:8080, press **Listen**, and snap.

## How it tells

No AI model and no speech recognition, only the shape of the sound:

- A snap is over in a few thousandths of a second, is strongest near 1900 Hz and has almost nothing low in it.
- A clap is louder, and about half of it is low.
- A knock is nearly all low.

It was tuned on recordings of one person's snaps, claps and knocks, so your room and your hands may need the numbers in `snap.js` moved a little.

## Use it

```js
import { hearClaps } from './snap.js';

const ear = await hearClaps({ onClap: (x) => console.log(x.kind) }); // x.kind is 'three' for three in a row
ear.stop();
```

## Tests

```
npm test
```

Four checks on made up sounds.

## Privacy

It looks at each crack for a quarter of a second, as numbers. No sound is kept, saved or sent.

## Who made this

Zander Covell. I build software by directing AI: I decide what it should do, how it should feel and what it must never do, use every build myself, and send it back until it is right. Claude writes the code and runs most of the tests. This piece comes out of Omen, the system that runs my PC. More at [firstroundleads.com](https://firstroundleads.com).

The code is here to read and run. If you want to use it in something of yours, ask me.
