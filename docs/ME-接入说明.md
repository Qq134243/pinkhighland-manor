# ME Network 接入说明（庄园云参观 × MetaEarth HARBOR）

2026-12-03 整理。依据是官方文档仓库 [openmetaearth/me-docs](https://github.com/openmetaearth/me-docs)（最近更新 2026-09-14）、官方 JS SDK 源码 [openmetaearth/meta-earth-js-sdk](https://github.com/openmetaearth/meta-earth-js-sdk)（`src/config/define.ts`、`src/api/identity.ts`），所有数值都在测试网上实测过。

## 1. 测试网参数（实测）

| 项目 | 值 |
|---|---|
| EVM JSON-RPC | `http://118.175.0.249:8545`（只有 http，没有 https） |
| EVM Chain ID | **400**（`0x190`） |
| Hub REST | `http://118.175.0.249:1317` |
| Cosmos 链 ID | `mechain_400-1` |
| 原生币 | MEC。**两层小数位不同**：Hub（Cosmos）上按 umec 计，8 位小数（1 MEC = 10⁸ umec）；EVM 上和以太坊一样是 18 位（1 MEC = 10¹⁸）。12-03 实测：同样 2 MEC，Hub 显示 200000000 umec，`eth_getBalance` 显示 2×10¹⁸。合约、钱包、网页里一律按 18 位算 |
| Gas 价格 | 基础费 7 wei/gas，几乎免费：部署三个合约 + 15 次分账设置 + 4 笔示例交易，总共花了约 0.0000002 MEC |
| EVM 版本 | 链上已开到 Cancun；官方 SDK 示例用 Paris 字节码，我们也编译成 Paris，最稳 |
| 地址 | 同一把私钥有两种写法：`0x…`（EVM）和 `me1…`（bech32，前缀 me）。`chain/scripts/me.js` 能互转，已用官方 SDK 的测试数据核对过 |
| 水龙头 | https://www.mec.me/en-US/faucet |
| 浏览器 | https://www.explorer-testnet.me |
| 开发者群 | https://t.me/metaearthdevs |

注意：npm 上的 `meta-earth-js-sdk` 已在 2026-02-12 下架，装不上。EVM 合约直接用 ethers.js 就行（官方 SDK 内部也是这么做的）。

## 2. ME ID 怎么接

ME ID 不在 EVM 里，在 Hub 的 kyc 模块里。用户的 EVM 地址（"ETH 子账户"）绑定到主账户后，可以按地址查到 ME ID：

```
GET {Hub REST}/metaearth/kyc/QuerySubAccountDidResponse?sub_account=me1…
→ 绑定了：返回 DID 信息；没绑定：{"code":13,"message":"failed to get DID by sub-account"}
```

这和官方 SDK 的 `sdk.identity.getMeIdBySubAccount()` 是同一个接口。

我们的用法：访客连接钱包后，网页把 0x 地址转成 me1，通过本站 `/api/me-id` 查到 ME ID。查到了，就由服务器用 `mintFor` 铸造一张带 ME ID 的纪念卡；没查到，访客可以自己 `mint`（卡上不带 ME ID）。

## 3. 已经做好的（这次提交）

```
chain/
  contracts/ManorKeepsake.sol       纪念卡：不可转让的 ERC-721（ERC-5192），可以自己铸或服务器带 ME ID 代铸；链上只存卡面和手记的哈希
  contracts/PatronageSplitter.sol   打赏分账：每件作品设收款人和比例（万分比），付款当场分完；收不了款的人先记账，之后自己提取
  contracts/ProvenanceRegistry.sol  存证：愿望、AI 管家回答、纪念卡的哈希上链，带时间、作者；AI 回答记模型名
  test/manor.test.js                9 个测试，全部通过（npx hardhat test）
  scripts/me.js                     测试网参数、0x↔me1 转换、ME ID 查询
  scripts/check-network.js          只读检查：链 ID、区块、余额、ME ID，并在测试网上模拟部署三个合约（不花钱）
  scripts/new-deployer.js           生成部署钱包，私钥存 chain/.env（不进 git）
  scripts/deploy.js                 部署三个合约，写出 deployments/metestnet.json 和网页用的 js/chain-config.js
serve.mjs                           新增 /api/me-rpc（EVM RPC 中转，白名单方法）和 /api/me-id（ME ID 查询）
```

已验证：三个合约在 ME 测试网模拟部署通过（ManorKeepsake 约 131 万 gas，PatronageSplitter 约 113 万，ProvenanceRegistry 约 45 万）。

## 4. 已部署（2026-12-03，ME 测试网，Chain ID 400）

| 合约 | 地址 | 部署交易 |
|---|---|---|
| ManorKeepsake | `0x974fBF31a2F6c303c33C52Cd4e484Bae1F6e0007` | `0xbd57e14a426cd1f681b512ea8d8aad9851c7bde279a464255459d23bd3b3ed8f` |
| PatronageSplitter | `0xbe773f20BBAe226302c4342955309286A6308A2f` | `0x3876d767f21e2662e31c9ea956c8ae0f351dda68613234ca90100073f814e3b6` |
| ProvenanceRegistry | `0x4182fEDCa1a56d445a48D9cF42CA2F4Dd3d76C8A` | `0xa5aee06336df0a3d24dfe3dc3ba8c6e9c4699e1ff142cfbbd9bf3193d470d39e` |

- 部署钱包：`0x9D4b50f6B25fF4930a61777c0638CC4bc313D5A5`（`me1n494pa4jtl6fxznpwa7qvwxvf0p384d9dqsjr3`），私钥在 `chain/.env`
- 分账：创始人 15 件作品和手稿（`chain/splits.json`）都已设好 80/15/5，三方暂时都是部署钱包，以后用 `setSplit` 改成真实地址
- 示例交易（`chain/deployments/metestnet-samples.json`，`npx hardhat run scripts/smoke.js --network metestnet` 可再跑一遍）：
  - 纪念卡铸造 #1：`0x20bbd282d28727423e4443a326ba3bf4e52c1d019447923da623884d1a564fc6`
  - 分账 0.01 MEC → 0.008 + 0.0015 + 0.0005：`0x709bb80385946cb0e44325e9cd25969d3aa6b698066892f3bd11a097c94f418f`
  - 愿望存证：`0xf76ff75435baf97b2d098ae4d61a2329bd49a077695937a87be927bb3217823f`
  - AI 回答存证（记模型 Qwen/Qwen3-32B）：`0x70904bf21631912d14635723261d8f96404042615c2cd5cecb304d20569d262a`
- 浏览器：`https://www.explorer-testnet.me/tx/<交易哈希>`（页面能打开，但还没人工确认能显示 EVM 交易）

## 5. 接下来

1. ~~领测试币，部署~~（12-03 已完成，见第 4 节）。以后重新部署的步骤：
   ```bash
   cd chain
   node scripts/new-deployer.js        # 生成部署钱包，打印 me1 地址
   # 把 me1 地址贴到水龙头领测试 MEC（至少 0.3 MEC）
   npx hardhat run scripts/check-network.js --network metestnet   # 看余额到账没有
   npx hardhat run scripts/deploy.js --network metestnet          # 部署
   ```
2. **分账收款地址**：现在三方都是部署钱包；有了真实地址后改 `splits.json` 再对每件作品调 `setSplit`。
3. **接前端**：随身册里加"连接钱包 / ME ID"，纪念卡加"上链"按钮，二楼作品加"支持艺术家"，愿望和 AI 回答加存证；`app.py`（魔搭）也要加同样的 `/api/me-rpc`、`/api/me-id` 中转。
4. **提交材料里的"运行记录"**：部署完把合约地址、部署交易、示例铸造/分账/存证交易填进英文说明第 9 节。

## 6. 没确认的事

- 主网 EVM 的 RPC 和 Chain ID 官方没公开（SDK 里主网没配 EVM），比赛用测试网应该可以，最好在群里确认一句。
- 水龙头要不要先登录 ME ID、每次给多少，没试过。
- ME Pass / Meta Earth Wallet 插件钱包怎么添加自定义网络（Chain ID 400），要装上试。MetaMask 手动加网络（RPC 填上面那个 http 地址、Chain ID 400、币种 MEC、小数位 8）应该可以用。
