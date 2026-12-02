# PinkHighland Manor

**Walk a European manor in your browser. Leave something real behind: keepsakes, wishes and support for artists, recorded on ME Network.**

| | |
|---|---|
| Hackathon | MetaEarth Hackathon 2026: HARBOR |
| Track | Consumer Products & Payments |
| Team | PinkHighland *(members: TBD)* |
| Live demo | *(link TBD)* |
| Repository | https://github.com/Qq134243/pinkhighland-manor |
| Demo video | *(link TBD, 3–5 min, English)* |

---

## 1. One-line summary

PinkHighland Manor is a first-person 3D virtual tour of a Georgian-style European manor that runs in any browser, phone included. Visitors keep an on-chain keepsake card bound to their ME ID, float wishes down a river, ask an AI butler about the collection, and support the resident artist directly. Payments are split automatically by a smart contract on ME Network.

## 2. Target users

- **Art lovers and casual visitors** who can't travel to a gallery or estate, or who find online galleries flat and forgettable.
- **Independent artists and small studios** who need a better showroom than a social feed, and a way to get paid by their audience without platform middlemen. Our first resident artist is Helbron Cedner: 9 finished works and 6 sketches are on display.
- **Curators, venues and boutique hotels** that want to host a digital exhibition and share revenue with artists fairly and transparently.

## 3. The problem

1. **Online art is a grid of thumbnails.** It loses scale, light, setting and the feeling of discovery. Visitors scroll past and remember nothing.
2. **A virtual visit leaves nothing behind.** There is no proof you were there and nothing you own afterwards, so visitors have no reason to come back.
3. **Supporting an artist directly is hard.** Tips and sales go through platforms that take a cut, settle slowly and are opaque. When a curator or venue is involved, revenue splits are handled by hand and on trust.
4. **AI guides are unaccountable.** When an AI tells you about an artwork, you can't tell later what it said, which model said it, or whether the text was changed.

## 4. Core features

### Already built (pre-existing base, see §7)

- **A walkable manor.** A Palladian façade and night-time forecourt; a green-silk entrance hall; a red-silk long gallery on the 2nd floor; a walnut study and glass watchmaker's room on the 3rd; a vaulted basement workshop. 29 Lux3D-generated manor models plus procedural architecture, furniture and tools. All artworks and objects can be clicked open, with text and rotatable 3D views.
- **Runs everywhere.** Desktop uses WASD and the mouse. Phones get a virtual joystick and are forced into landscape. Quality tiers and dynamic resolution keep the frame rate up.
- **Visitor Companion (press H):**
  - **Collection Guide**: the story behind each piece.
  - **AI Butler**: answers questions about the manor and its objects. It only cites curator-provided material, and falls back to an offline guide when no server is available.
  - **Keepsake Card**: pick an artwork, write a note, get a designed card.
  - **Wish Letters**: write a wish. It becomes a paper boat floating down a real-time 3D river beneath the manor, and other visitors can stop a boat to read it.

### Built during HARBOR (on ME Network)

| Feature | What the visitor does | What happens on ME Network |
|---|---|---|
| **ME ID sign-in** | Signs in with ME ID / ME Pass on the cover page | The visitor's ME ID becomes their identity across the manor (cards, wishes, support) |
| **On-chain Keepsake Card** | Makes a keepsake card in front of an artwork | A non-transferable (soulbound) ERC-721 "proof of visit" is minted to the visitor's ME ID. It records the artwork, the visitor's note, a hash of the card image and the time. The card lists every manor room you have collected. |
| **Patronage with auto-split** | Taps "Support the artist" or "Collect" in the gallery | A `PatronageSplitter` contract receives the payment and splits it immediately between artist, manor and curator, using per-artwork shares. Every split is a public, verifiable transaction. |
| **Wish anchoring** | Sends a wish down the river | The wish's hash and timestamp are written on-chain. The wish text can stay private while its existence and integrity stay provable. |
| **AI Butler provenance** | Asks the AI Butler a question | The answer's hash, the model name and the time are anchored on-chain, so any AI-written text can be checked later. This is a small step toward trustworthy AI content. |

## 5. How we integrate ME Network

- **Smart contracts (Solidity, ME Network EVM):**
  - `ManorKeepsake`: a soulbound ERC-721 for proof-of-visit keepsake cards.
  - `PatronageSplitter`: receives payments and splits them by per-artwork shares (artist / manor / curator). Artists can be added without redeploying.
  - `ProvenanceRegistry`: anchors hashes of wishes and AI-generated content, with type, author ME ID (optional) and timestamp.
- **ME ID / ME Pass**: visitor sign-in and wallet. Keepsakes and patronage records are bound to the visitor's ME ID.
- **Front end**: the existing Three.js manor calls these contracts from the Visitor Companion, so on-chain actions happen *inside* the 3D tour rather than on a separate dApp page.
- **Proof for judges**: contract addresses, deployment transactions and sample mint / split / anchor transactions are listed in §9.

- **Network**: ME Network testnet, EVM chain ID 400 (Cosmos chain `mechain_400-1`). Payments use native MEC (EVM denom `umec`, 1 MEC = 10⁸ umec).
- **ME ID lookup**: the visitor's EVM address is converted to its `me1…` form and looked up in the ME Hub kyc module (`/metaearth/kyc/QuerySubAccountDidResponse`, the same call as the official SDK's `getMeIdBySubAccount`). Verified visitors get keepsakes minted with their ME ID.
- **Same-origin proxy**: the testnet RPC is HTTP-only, so the site's server relays a whitelist of JSON-RPC methods (`/api/me-rpc`) and ME ID lookups (`/api/me-id`) to keep the HTTPS page working.

## 6. Why it matters

- **For visitors**: a visit becomes something you keep, so there is a reason to come back and collect the rest of the manor.
- **For artists**: direct support with instant, transparent revenue splits, and no more manual settlement with curators or venues.
- **For the ME ecosystem**: a consumer-grade, visually rich app that brings non-crypto users to ME ID through art and storytelling instead of finance.

## 7. Pre-existing work vs. hackathon work

As the rules require, here is exactly what existed before HARBOR.

- **Pre-existing (baseline commit `31e42ff`)**: the full 3D manor (architecture, 29 Lux3D models, procedural furniture and tools, lighting, mobile controls), the artist gallery, and the Visitor Companion (collection guide, AI butler, keepsake card, wish letters). The Companion modules were adapted from our earlier PinkHighland cloud gallery project. **The baseline has no blockchain functionality.**
- **New during HARBOR (every commit after `31e42ff`)**: ME ID sign-in, the three smart contracts and their deployment on ME Network, on-chain keepsake minting, patronage with auto-split, wish anchoring, AI butler provenance, and the related UI inside the manor.

Only the second list should be judged.

## 8. Tech stack

- **3D**: three.js r170, Lux3D (AI-generated 3D models, compressed with meshopt and WebP), procedural geometry and textures
- **AI Butler**: ModelScope API-Inference (Qwen models) through a server-side proxy (`app.py` / `serve.mjs`). The API key stays on the server.
- **Wish Letters storage**: WorkBuddy Cloud database
- **Blockchain**: Solidity on ME Network (EVM), ME ID / ME Pass
- **Hosting**: static site, plus a ModelScope Studio deployment for the AI proxy

## 9. On-chain records

*(To be filled in after deployment.)*

| Item | Address / Tx |
|---|---|
| `ManorKeepsake` contract | |
| `PatronageSplitter` contract | |
| `ProvenanceRegistry` contract | |
| Sample keepsake mint | |
| Sample patronage split | |
| Sample wish / AI anchor | |

## 10. How to run locally

```bash
git clone https://github.com/Qq134243/pinkhighland-manor.git
cd pinkhighland-manor
node serve.mjs          # Node 18+, then open http://localhost:8080
# Optional: export MODELSCOPE_API_KEY=... to enable the online AI Butler
```

Open in desktop Chrome, Edge or Safari, or on a phone in landscape. Press **H** in the manor to open the Visitor Companion.

## 11. Roadmap after HARBOR

- Open the manor to more artists, with one wing per artist and their own split settings.
- Keepsake collections and seasonal events (e.g. "collect all five rooms").
- A white-label manor for venues and boutique hotels to host paid digital exhibitions with on-chain revenue sharing.
