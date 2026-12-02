# PinkHighland Manor

A first-person 3D visit to a Georgian-style European manor that runs in the browser, phone included, with visitor features recorded on **ME Network**.

- **Live demo (ME Network testnet):** https://huggingface.co/spaces/haocheno/pinkhighland-manor
- **Hackathon:** MetaEarth Hackathon 2026: HARBOR · track *Consumer Products & Payments*
- **Project description:** [`docs/HARBOR-project-description.md`](docs/HARBOR-project-description.md)

## What you can do

Walk up the front steps at dusk into a green-silk great hall, climb the spiral stair to a red-silk long gallery of the founder's work, then on to a walnut library and a glass watchmaker's room, or go down to a vaulted basement workshop. Every painting, cabinet and instrument can be opened for a closer look.

Press **H** for the **Visitor Companion**:

| Tab | What it does | On ME Network |
|---|---|---|
| **Handbook** | The story behind each piece, with 3D viewing | **Support the Artist**: pay in MEC; `PatronageSplitter` splits the payment 80 / 15 / 5 (artist / manor / curator) within the same transaction |
| **The Butler** | An AI butler that answers only from the curator's notes, with an offline mode | **Anchor this answer**: the hash, model name and time go to `ProvenanceRegistry` |
| **Keepsake** | Design a card for an artwork, with your own note | **Mint on ME Network**: a soulbound ERC-721 (ERC-5192) proof of visit. The card shows your **ME ID** when your wallet is bound to one |
| **Letters of Wishes** | Send a wish down a real-time 3D river as a paper boat | **Anchor this wish**: its fingerprint is recorded; the words stay private |

The wallet bar shows your `0x…` address, its `me1…` form, and your **ME ID**. The ME ID is looked up on the ME Hub kyc module, first as a bound ETH sub-account and then as a main account.

## ME Network integration

| Contract (testnet, EVM chain ID 400) | Address |
|---|---|
| `ManorKeepsake` | `0x974fBF31a2F6c303c33C52Cd4e484Bae1F6e0007` |
| `PatronageSplitter` | `0xbe773f20BBAe226302c4342955309286A6308A2f` |
| `ProvenanceRegistry` | `0x4182fEDCa1a56d445a48D9cF42CA2F4Dd3d76C8A` |

- Contracts and tests: [`chain/`](chain/) (Hardhat, Solidity 0.8.24, Paris EVM target). Deployment and sample transactions: `chain/deployments/metestnet.json` and `chain/deployments/metestnet-samples.json`.
- Browser integration: [`js/chain.js`](js/chain.js). Reads go to the official testnet HTTPS gateways (`beta-hub-8545` / `beta-hub-1317.explorer-testnet.me`); every write is signed in the visitor's own wallet.
- ME ID: the demo identity (testnet ME ID `2612024854677`) has its MetaMask address bound as a sub-account through `MsgCreateSubAccount`. See `chain/scripts/demo-identity.js`.
- Notes in Chinese, with all measured network facts: [`docs/ME-接入说明.md`](docs/ME-接入说明.md).

## Run it locally

Requires Node 18+ and a desktop browser (Chrome, Edge or Safari). A phone also works in landscape.

```bash
git clone https://github.com/Qq134243/pinkhighland-manor.git
cd pinkhighland-manor
node serve.mjs              # then open http://localhost:8080
```

- **Online AI butler (optional):** `export MODELSCOPE_API_KEY=…` before `node serve.mjs`. Without it the butler answers in offline mode from the curator's notes.
- **On-chain features:** install MetaMask, open the Companion (H) and press **Connect Wallet**. The page offers to add *ME Network Testnet* (chain ID 400, currency MEC). Test MEC is free at the [ME faucet](https://www.mec.me/en-US/faucet).

### Controls

| Desktop | Phone / tablet |
|---|---|
| WASD or arrow keys to walk; hold Shift to hurry | Joystick, bottom left |
| Mouse to look (click to lock, Esc to release) | Drag anywhere else to look |
| Click or E to inspect | Tap an object, or **Inspect** |
| M catalogue · H companion · T dusk/night | Buttons, top right |

### Contracts

```bash
cd chain
npm install
npx hardhat test                                                    # 9 tests
npx hardhat run scripts/check-network.js --network metestnet        # read-only check, simulates deployment
# deploying needs ME_DEPLOYER_KEY in chain/.env (node scripts/new-deployer.js) and test MEC
```

### Browser test on the real testnet

```bash
cd chain && npx hardhat run scripts/fund-tester.js --network metestnet   # throwaway visitor wallet
cd ../tools && node chain-test.mjs out                                   # 12 checks, real transactions
```

## Builds

`cd tools && node package.mjs` produces three builds:

- `dist/hf`: static site **with** the ME Network features (deployed to Hugging Face Spaces).
- `dist/web` and `dist/modelscope`: the same tour **without** any on-chain code. The build script removes the chain files and tags, then scans the output and fails if anything is left.

## Project layout

```
index.html, css/            page and styles (css/chain.css for the ME Network UI)
js/main.js                  renderer, quality tiers, loading, input, main loop
js/world.js, arch.js, …     the manor: architecture, Regency decoration, façade, basement workshop
js/content.js               every label and description in the collection
js/companion.js             Visitor Companion: Handbook, Butler, Keepsake, Letters of Wishes
js/chain.js                 ME Network features (wallet, ME ID, keepsake mint, patronage, anchoring)
js/chain-config.js          public chain config (generated by chain/scripts/site-config.js)
chain/                      Solidity contracts, tests, deploy and demo-identity scripts
tools/                      packaging, asset pipeline, headless-browser tests
assets/                     compressed models (29 Lux3D manor models + 3D works), photographs, fonts
```

## Credits and notes

- The artworks and drawings are by founder **Helbron Cedner**. The 3D manor models were generated with **Lux3D**; the architecture and furnishings are built in code with three.js r170.
- The museum paintings are public-domain reproductions, hung for reference and labelled as such. Furnishings are new pieces made in period style, not antiques.
- Testnet only: test MEC has no value.
