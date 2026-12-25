# Borderlands

A two-player map game. Every game draws a new island. Take turns claiming one land, but never share a border with your rival. If you have no land left to claim on your turn, you lose.

**Reverse Borderlands** turns the rule around: you may settle beside your rival, but two of your own lands may never share a border.

In both games, touching at a corner is fine. Mathematicians know them as [Snort](https://en.wikipedia.org/wiki/Snort_(game)) and [Col](https://en.wikipedia.org/wiki/Col_(game)).

## Play

- **Same device:** two players take turns.
- **Computer:** easy, medium or hard.
- **Two devices:** one player taps *Create a game* and sends the link or code. No accounts needed.

Players choose their colours, and a coin toss decides who goes first. Islands come in three sizes, with about 13, 21 or 30 lands.

The player who creates the game must keep the page open. If either phone sleeps or reloads, the game carries on when it returns.

Moves travel through free public MQTT relays, so players can be on different networks. Messages are scrambled with a key made from the game code and hold no personal details. The relays are shared test services without any promise of uptime, so the game uses several at once.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page and styles |
| `island.js` | Island maker, rules and the computer player |
| `game.js` | Screens, drawing and touch |
| `online.js` | Linking two devices |

There is no build step. To run it locally, serve the folder, for example with `python3 -m http.server`.

## Credits

Device linking uses [MQTT.js](https://github.com/mqttjs/MQTT.js) (MIT), with public relays by Eclipse, shiftr.io, Mosquitto, EMQX and HiveMQ.
