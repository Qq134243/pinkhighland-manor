# PinkHighland Manor

**Walk a European manor in your browser, and leave something real behind: keepsakes, wishes and support for the artist, recorded on ME Network.**

| | |
|---|---|
| Hackathon | MetaEarth Hackathon 2026: HARBOR |
| Track | Consumer Products & Payments |
| Team | Pink Highland · captain Liu Haochen (刘昊辰, ME ID 2611218558336) · Qiu Xianli (仇显利) |
| Live demo | https://huggingface.co/spaces/haocheno/pinkhighland-manor |
| Repository | https://github.com/Qq134243/pinkhighland-manor |
| Demo video | *(link TBD, English voice-over and subtitles)* |
| Network | ME Network testnet · EVM chain ID 400 · Cosmos chain `mechain_400-1` |

---

## 1. Summary

PinkHighland Manor is a first-person 3D tour of a Georgian-style European manor. It runs in any modern browser, phones included. Inside the tour, visitors connect a wallet and use ME Network without leaving the 3D world:

- the wallet bar shows their **ME ID**;
- they mint a soulbound **keepsake card** with their ME ID printed on it;
- they **support the resident artist**, with the payment split on chain between artist, manor and curator in the same transaction;
- they **anchor** their wishes and the AI butler's answers with a timestamp.

## 2. Target users

- **Art lovers and casual visitors** who can't travel to a gallery or estate, or who find online galleries flat and forgettable.
- **Independent artists and small studios** who need a better showroom than a social feed, and a direct, transparent way to be paid by their audience. Our resident artist is Helbron Cedner: 9 finished works and 6 drawings hang in the Long Gallery.
- **Curators, venues and boutique hotels** that want to host a digital exhibition and share revenue with artists fairly.

## 3. The problem

1. **Online art is a grid of thumbnails.** It loses scale, light, setting and the feeling of discovery.
2. **A virtual visit leaves nothing behind.** There is no proof you were there and nothing you own afterwards.
3. **Paying an artist directly is hard.** Platforms take a cut and settle slowly. When a curator or venue is involved, revenue is split by hand and on trust.
4. **AI guides are unaccountable.** You can't check later what an AI said, which model said it, or whether the text has changed.

## 4. What we built

### The manor (pre-existing base, see §7)

- A Palladian façade and forecourt at dusk or night, then a green-silk Great Hall, the red-silk Long Gallery, a walnut Library with a glass watchmaker's room, and a vaulted basement workshop. It is built from 29 Lux3D-generated models plus code-built architecture and furniture.
- Every painting and object can be inspected, with text and rotatable 3D views. Desktop uses WASD and the mouse; phones get a joystick and forced landscape.
- **Visitor Companion** (press H): Handbook, an AI Butler (answers from the curator's notes only), Keepsake cards, and Letters of Wishes (wishes float as paper boats down a real-time 3D river).

### New during HARBOR: ME Network inside the tour

| Feature | What the visitor does | What happens on ME Network |
|---|---|---|
| **Wallet + ME ID** | Presses *Connect Wallet* in the Companion | The page adds or switches to ME Network Testnet and converts the address to its `me1…` form. It then queries the ME Hub kyc module, first as a bound ETH sub-account (`QuerySubAccountDidResponse`), then as a main account (`did/did`), and shows *ME ID ✓ 2612024854677*. |
| **On-chain keepsake** | Designs a card and presses *Mint on ME Network* | `ManorKeepsake` mints a **soulbound ERC-721 (ERC-5192)** proof of visit holding the artwork key, the keccak hash of the card PNG and the hash of the note. When the wallet has an ME ID, the ME ID is **printed on the card**, so it is part of the hashed image. |
| **Support the artist** | Chooses 0.01 / 0.05 / 0.1 MEC on an artist's work, adds an optional public message | `PatronageSplitter` splits the payment **80 / 15 / 5 (artist / manor / curator) in the same transaction**. A payee that cannot receive has its share held for later withdrawal. Totals per artwork are read back from chain. |
| **Wish anchoring** | Sends a wish, then *Anchor this wish* | `ProvenanceRegistry` stores the wish's hash with its author and time. The words stay private; the existence and integrity of the wish can be proven. |
| **AI answer provenance** | *Anchor this answer* under a live AI answer | The hash, the **model name** and the time are stored, so anyone can later verify an AI-written answer. Offline (non-AI) answers get no button. |

## 5. How we integrate ME Network

- **Contracts** (Solidity 0.8.24, compiled for the Paris EVM target, deployed on the ME testnet EVM):
  - `ManorKeepsake`: soulbound ERC-721 with ERC-5192 `locked`. `mint` is the visitor's own mint; `mintFor` is a minter-only mint that stores an ME ID.
  - `PatronageSplitter`: per-artwork payees and basis-point shares, a push payment with pull fallback, and a reentrancy guard.
  - `ProvenanceRegistry`: one anchor per hash, with author, time, kind (wish / AI answer / keepsake / other) and a reference string such as the model name.
- **ME ID / ME Hub**: identity lookups go through the Hub REST kyc and did modules. Our demo identity holds a **testnet ME ID (KYC level 2)**, and its MetaMask address is **bound as a sub-account with `MsgCreateSubAccount`**, signed with cosmjs. The chain requires the sub-account to share the ME ID account's key, which we satisfy (`chain/scripts/demo-identity.js`).
- **Front end**: the existing three.js tour loads `js/chain.js`, which attaches to the Visitor Companion. Reads go to the official testnet HTTPS gateways (EVM `beta-hub-8545`, Hub REST `beta-hub-1317`); every write is signed in the visitor's own wallet, and the page never sees a private key.
- **Units**: MEC has 18 decimals on the EVM layer and 8 decimals (`umec`) on the Hub. We measured this on chain.
- **Robustness**: the gateway balances across nodes that can lag, so post-transaction reads are pinned to the receipt's block and retried.

## 6. Why it matters

- **For visitors**: a visit becomes something you keep, tied to your ME ID, and a reason to come back and collect the other rooms.
- **For artists**: direct support with instant, transparent splits, and no more settling up by hand with curators and venues.
- **For the ME ecosystem**: a consumer app with a rich look that brings people to ME ID through art and storytelling rather than finance.

## 7. Pre-existing work vs. hackathon work

- **Pre-existing (baseline commit `31e42ff`)**: the 3D manor (architecture, 29 Lux3D models, furniture, lighting, mobile controls), the artist's gallery, and the Visitor Companion (adapted from our earlier PinkHighland cloud gallery). **The baseline has no blockchain functionality, and its interface was in Chinese.**
- **New during HARBOR (every commit after `31e42ff`)**:
  - the three contracts, tests and deployment;
  - wallet and ME ID integration;
  - on-chain keepsakes with the ME ID printed on the card;
  - patronage with automatic splitting;
  - anchoring of wishes and AI answers;
  - the testnet ME ID demo identity with a bound sub-account;
  - a static build for Hugging Face;
  - an end-to-end browser test that sends real testnet transactions;
  - a full English interface, including the keepsake card template.

Only the second list should be judged.

## 8. Tech stack

- **3D**: three.js r170; Lux3D AI-generated models (meshopt and WebP compressed); procedural geometry and textures
- **Chain**: Solidity, Hardhat, ethers v6 (browser and scripts), cosmjs (Hub transactions), ME Network testnet
- **AI butler**: ModelScope API-Inference (Qwen models) through a small server-side proxy (`serve.mjs` / `app.py`). The API key stays on the server. The static demo runs the butler offline.
- **Hosting**: Hugging Face static Space (live demo); `node serve.mjs` for the full local version

## 9. On-chain records (ME Network testnet, EVM chain ID 400)

Full records: `chain/deployments/metestnet.json` and `chain/deployments/metestnet-samples.json`.

| Item | Address / Tx |
|---|---|
| `ManorKeepsake` | `0x974fBF31a2F6c303c33C52Cd4e484Bae1F6e0007` (deploy tx `0xbd57e14a426cd1f681b512ea8d8aad9851c7bde279a464255459d23bd3b3ed8f`) |
| `PatronageSplitter` | `0xbe773f20BBAe226302c4342955309286A6308A2f` (deploy tx `0x3876d767f21e2662e31c9ea956c8ae0f351dda68613234ca90100073f814e3b6`) |
| `ProvenanceRegistry` | `0x4182fEDCa1a56d445a48D9cF42CA2F4Dd3d76C8A` (deploy tx `0xa5aee06336df0a3d24dfe3dc3ba8c6e9c4699e1ff142cfbbd9bf3193d470d39e`) |
| Revenue splits | 15 artworks at 80 / 15 / 5, one `setSplit` tx each |
| Sample keepsake mint (token #1) | `0x20bbd282d28727423e4443a326ba3bf4e52c1d019447923da623884d1a564fc6` |
| Sample patronage: 0.01 MEC split into 0.008 + 0.0015 + 0.0005 | `0x709bb80385946cb0e44325e9cd25969d3aa6b698066892f3bd11a097c94f418f` |
| Sample wish anchor | `0xf76ff75435baf97b2d098ae4d61a2329bd49a077695937a87be927bb3217823f` |
| Sample AI butler answer anchor (model recorded) | `0x70904bf21631912d14635723261d8f96404042615c2cd5cecb304d20569d262a` |
| Demo ME ID | `2612024854677` (testnet, active, KYC level 2), main account `me1ffkm62qzrwy705k8e978k6qvs8ejazlgf49dn6` |
| Sub-account binding (`MsgCreateSubAccount`, Hub) | tx `A940FC2D0C1CAAB1C1BA02436A5D771652CA1581B59F1C90A6B97BB1BE11AFE6`; sub-account `0xc257083Eb6bb7d4B25dCfAdd0FA6BFd27487F3Cb` |

The browser test (`tools/chain-test.mjs`) has also produced dozens of further support, mint and anchor transactions from the live demo.

*Demo stage: all three payee roles currently point to the team's deployer wallet; they will be switched to the artist's, manor's and curator's own wallets with `setSplit`.*

## 10. How to try it

**Online:** open the live demo, press *Enter the Manor*, then *Begin the Tour*. Press **H**, then *Connect Wallet* (MetaMask; the page adds ME Network Testnet). Test MEC is free at https://www.mec.me/en-US/faucet.

**Locally (full version with the online AI butler):**

```bash
git clone https://github.com/Qq134243/pinkhighland-manor.git
cd pinkhighland-manor
export MODELSCOPE_API_KEY=...   # optional: online AI butler
node serve.mjs                  # http://localhost:8080
```

Contracts: `cd chain && npm install && npx hardhat test` (9 tests).

## 11. Roadmap

- Open the manor to more artists, with one wing per artist and their own split settings.
- ME ID-verified keepsakes minted by the manor (`mintFor`), keepsake collections and seasonal events.
- A white-label manor for venues and boutique hotels, for paid digital exhibitions with on-chain revenue sharing.
