---
title: PinkHighland Manor
emoji: 🏰
colorFrom: pink
colorTo: yellow
sdk: static
app_file: index.html
pinned: false
short_description: Walk a European manor; keepsakes & patronage on ME Network
---

# PinkHighland Manor — MetaEarth HARBOR demo

A first-person 3D tour of a Georgian-style European manor that runs in the browser, phone included.
On top of it, visitors can use **ME Network (testnet)** without leaving the tour:

- **Wallet + ME ID**: connect an EVM wallet. The page converts the address to its `me1…` form and looks up the bound ME ID on the ME Hub.
- **On-chain keepsake**: mint a soulbound (non-transferable) keepsake card for the artwork you chose. Only hashes of the card image and your note go on chain.
- **Support the artist**: pay in test MEC; the `PatronageSplitter` contract splits it instantly, 80% artist / 15% manor / 5% curator.
- **Provenance**: anchor the fingerprint of a wish, or of an AI butler answer (with the model name), with a timestamp.

## How to try it

1. Press **Enter the Manor**, then **Begin the Tour**. Walk with WASD and the mouse, or the on-screen joystick on a phone.
2. Press **H** (or the buttons at the top right) to open the Visitor Companion.
3. Click **Connect Wallet**. Your wallet is asked to add **ME Network Testnet** (chain ID 400, currency MEC).
4. Get free test MEC at the [ME faucet](https://www.mec.me/en-US/faucet) (2 MEC per day).
5. Try **Support This Work** on an artist's work in the Handbook, **Mint on ME Network** in the Keepsake tab, and **Anchor this wish** in Letters of Wishes. If your wallet is bound to an ME ID, the wallet bar shows it and your keepsake card prints it.

## Contracts (ME Network testnet, EVM chain ID 400)

| Contract | Address |
|---|---|
| ManorKeepsake | `0x974fBF31a2F6c303c33C52Cd4e484Bae1F6e0007` |
| PatronageSplitter | `0xbe773f20BBAe226302c4342955309286A6308A2f` |
| ProvenanceRegistry | `0x4182fEDCa1a56d445a48D9cF42CA2F4Dd3d76C8A` |

## Notes

- Testnet only. Test MEC has no value.
- This is a static build, so the **AI butler runs in offline mode** here: it answers only from the curator's notes. The online AI butler, and anchoring its answers, need the project's small server. Run it locally (see the repository) or watch the demo video.
- **Letters of Wishes** runs in local mode here: the wish service the manor normally uses does not accept requests from this domain, so your wish floats only on your own river. You can still anchor its fingerprint on ME Network.
- The page never sees your private key. Every transaction is signed in your own wallet.
