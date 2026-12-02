# PinkHighland Manor

A first-person 3D visit to a Georgian-style European manor that runs in the browser, phone included.

Walk up the front steps at dusk into a green-silk great hall, climb the spiral stair to a red-silk long gallery of works and drawings by Helbron Cedner, then on to a walnut library and a glass watchmaker's room, or go down to a vaulted basement workshop. Every painting, cabinet and instrument can be opened for a closer look. Press **H** for the Visitor Companion: a handbook, an AI butler, a keepsake card of your own, and a river that carries wishes.

## Run

The page is static. Serve this folder with any static web server and open `index.html`; the browser cannot load modules or models from `file://`.

```bash
python3 -m http.server 8080      # then open http://localhost:8080
```

On ModelScope Studio (Gradio SDK, basic CPU), `app.py` serves the site and an `/api/butler` endpoint. Set `MODELSCOPE_API_KEY` as a secret to enable the online AI butler; without it, the butler answers in offline mode from the curator's notes.

## Controls

| Desktop | Phone / tablet |
|---|---|
| WASD or arrow keys to walk; hold Shift to hurry | Joystick, bottom left |
| Mouse to look (click to lock, Esc to release) | Drag anywhere else to look |
| Click or E to inspect | Tap an object, or **Inspect** |
| M catalogue · H companion · T dusk/night | Buttons, top right |

## Notes

- The 3D manor models were generated with Lux3D. The architecture and furnishings are built in code with three.js r170.
- The museum paintings are public-domain reproductions, hung for reference and labelled as such. Furnishings are new pieces made in period style, not antiques.
