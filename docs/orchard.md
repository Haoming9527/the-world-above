# Old Seed Garden

The east gate slides into a brick wall. A garden path bends into a former landing. On Lian’s desk upstairs, a field record for tree 47 sits beside a painting of the Snyder pear from Earth. The keeper’s register traces the cutting back to the landing. The garden belongs to the harbour school now.

## Finding the thread

Read the open journal and look at the archival pear plate in the apartment. The enamel index at the garden leads to Row D and the young Snyder on stock 47. Check its brass tag. Close focus resolves one open blossom beside five buds. Its visible blossom and the bee share the same world transform. See the [Snyder model](snyder.md), [orchard stock](pear.md) and [lens tests](optics.md).

Follow the brick-walled lane past the trees to the Moon Room. Beside the old brass bell is a page from a school notebook. A crease in the actual page and a light pencil mark meet at the fold. The fixture carries the name of an earlier Gannet. The impact that makes the sound is the same one that sends its hammer back into the cavity.

## The signal

Mei walks from the potting bench to the east gate around 07:47 and returns around 08:44 local time. If a visitor stops in the path she waits. If the room is empty the bell rings on its own. During her shift two closely spaced hits can draw a turn toward the sound and a two-note reply. There is no task marker.

The mechanism measures the interval between hits on the sound bow. A second such hit 0.324 to 5.4 seconds later forms a pair. After 21 seconds the same signal may be recognized again. This avoids answering every strike during a long peal. The wait includes the sound's flight from the fixed bell to her current position. Sound starts at the mouth in the actor's local frame. The audio system accounts separately for the return path. Arrival at the gate also changes the gesture. Close to the tool rack Mei keeps both arms down.

## Verification

Run from the project directory. Browser checks use the development server. The two gesture tests use a 16–240 Hz range of simulation steps and a fixed ground support. They also exercise absence, time cuts, missed pulls and repeated strikes. The measured audio and its source appear in [audio](audio.md). The notes on [residents](residents.md) describe the distinct pose used at the gate.

```sh
node --test tests/hammer.test.mjs tests/family.test.mjs
node scripts/residents/garden-check.mjs
OUT=../scratch/blossom node tests/garden.mjs
OUT=../scratch/blossom node tests/garden.mjs --touch
OUT=../scratch/blossom node tests/reply.mjs
OUT=../scratch/blossom node tests/reply.mjs --touch
```

The browser itinerary uses the gate in both directions, waits on its threshold, blocks Mei's walk, uses the brass bell, reads the note, operates the tap, tries the reclining seat, inspects the trees and checks the night roster. The reply study pulls the bell twice at 06:18 and again during the gate shift at 08:00. The audio cue begins 948 ms after the second contact reaches Mei. The test checks her lips at 415 ms and 1,215 ms into her reply, the position of the sound, the raised hand at the gate, her occupied arms at the bench and a late turn by the listener. The shift test samples the actual curve at 481 positions.

