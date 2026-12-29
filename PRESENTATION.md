# BuildMate AI · Grade 12 demo

Run `npm start` in the CP4-5 PTASK folder and open [BuildMate](http://localhost:3000). Use the address printed by the terminal if the server uses another port.

## One-minute walkthrough

1. **Parts guide** — Click RAM, then SSD. Explain that RAM holds the work open right now. An SSD keeps saved files even after shutdown.
2. **Take the quiz** — Pick an answer. The star marks the correct part. Each of the six questions appears once, and the buttons lock until you press Next.
3. **SFX** — Turn sound off, click a card, then turn sound back on. The browser remembers the setting. The burst is a short CSS animation.
4. **Check my PC** — Try Ryzen 5 5600G, 16 GB RAM, 512 GB SSD, integrated Radeon graphics, MSI B550M PRO-VDH WIFI and Corsair CV550 550W. The counter reaches 6/6 when all six entries pass the form checks. Compatibility still needs to be checked.
5. **Back to chat** — Pick a sample question, edit it and press Send. The striped bar shows when the site is waiting for the server.

## Subscription demo

Open **Menu → Subscriptions** and choose Student (₱199), Pro (₱499) or Business (₱1,499). Select **Demo checkout**, choose GCash, Google Pay, bank transfer or a credit or debit card, then press **Simulate payment**. The demo receipt shows the monthly price and an actual charge of ₱0.

The guide, quiz, sound effects and field counter work without an AI request. Chat and analysis need an internet connection and a configured AI provider.

## How to explain the code

| File in public | What to point out |
| --- | --- |
| landing.html and index.html | HTML provides the buttons, images, text and forms. |
| assets/fonts/BuildMateCutout.woff2 | Headings and buttons use a mix of letter sizes and angles. BuildMate Ink uses a smaller tilt for prices and hardware details. Chat messages use the original straight font for readability. Both fonts come from DejaVu and load locally. The text stays editable and selectable. |
| subscriptions.js | Both menus show the same three monthly prices. Clicking a plan saves a preference in localStorage on this browser. The checkout changes what is shown on screen. It never contacts a payment provider or saves payment details. |
| navigation.js | Moving the pointer or pressing an arrow key gives a menu button focus. CSS uses that focus to highlight the selected button. |
| assets/navigation/menu.css | CSS reveals the background, hardware and labels one after another. Choosing a command adds the `chosen` class for a diagonal sweep. Escape closes the menu faster. |
| guide.js | The parts array contains six objects. Each object has a label, drawing, explanation, tip and question. A loop makes the six cards. |
| guide.css and effects.css | CSS controls the colors and angled shapes. Keyframes make the burst grow and fade. Reduced motion skips the burst. |
| effects.js | One click listener checks which button was pressed. Web Audio changes the pitch and volume of a short tone. The mute switch saves its setting in localStorage. |
| script.js | The checker counts all six required entries. A shortcut fills the text box, and Send makes the request to the server. |

## Sample explanation

“Kapag pinindot ko ang GPU, hinahanap ng JavaScript ang description nito sa listahan ng parts. Sa quiz, pareho pa rin ang cards. Ang nagbabago lang ay ang gagawin kapag nag-click. Iko-compare ng program ang pinili ko sa tamang sagot. Kapag tama, dagdag isang point. Pagkatapos, ipapakita ang explanation para alam ko kung bakit iyon ang sagot.”
