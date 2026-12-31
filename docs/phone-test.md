# Test on real phones

Allow about 30 minutes for each phone. Use one iPhone with current iOS and one Android phone with 4 to 6 GB of memory. Browser engines on a computer cannot show what happens when a phone runs short of memory.

Write down the model, the system version and, for each step, *works* or what happened. A page that reloads by itself counts as a failure: the phone ran out of memory.

| # | Step | Expected |
|---|---|---|
| 1 | Website image pack: add 20 photographs from the camera, make all images | Ends within a few minutes and the page does not reload |
| 2 | Save the ZIP and open it in Files | Every image opens |
| 3 | Resize one photograph taken in portrait | It stands upright |
| 4 | Compress one photograph to 300 kB | The result is under 300 kB |
| 5 | Merge two PDF files, move a page with a finger, turn a page | The new PDF opens and has the right order |
| 6 | Merge PDF files with more than 200 pages together | The page does not reload |
| 7 | CSV to Excel with a file that holds Arabic text, then open the result | The text is correct |
| 8 | Social media images: drag and zoom inside a frame | The frame follows the finger and the page does not scroll |
| 9 | Settings: download the Image studio, close the browser, turn on flight mode, open the tool | It opens and works |
| 10 | Add DdotsKit to the home screen and open it | It opens without the browser's bars |
| 11 | Repeat steps 3 and 5 in Arabic | The layout is mirrored and nothing is cut off |
| 12 | Lock the phone while step 1 runs, then unlock it | The work continues, or can be started again without losing finished images |

If step 1 or 6 fails, lower the limits in the tool's file in `packages/tools/src` and test again.
