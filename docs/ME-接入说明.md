# ME Network 接入说明（庄园云参观 × MetaEarth HARBOR）

2026-12-03 整理。依据是官方文档仓库 [openmetaearth/me-docs](https://github.com/openmetaearth/me-docs)（最近更新 2026-09-14）、官方 JS SDK 源码 [openmetaearth/meta-earth-js-sdk](https://github.com/openmetaearth/meta-earth-js-sdk)（`src/config/define.ts`、`src/api/identity.ts`），所有数值都在测试网上实测过。

## 1. 测试网参数（实测）

| 项目 | 值 |
|---|---|
| EVM JSON-RPC | `http://118.175.0.249:8545`（只有 http，没有 https） |
| EVM Chain ID | **400**（`0x190`） |
| Hub REST | `http://118.175.0.249:1317` |
| Cosmos 链 ID | `mechain_400-1` |
| 原生币 | MEC，最小单位 umec。**1 MEC = 10⁸ umec**（8 位小数，不是以太坊的 18 位）。EVM 里的 `msg.value` 和余额都按 umec 计 |
| Gas 价格 | 基础费 7 umec/gas。部署我们三个合约约 290 万 gas，约 0.2 MEC |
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

## 4. 接下来

1. **领测试币，部署**（需要你操作一步）：
   ```bash
   cd chain
   node scripts/new-deployer.js        # 生成部署钱包，打印 me1 地址
   # 把 me1 地址贴到水龙头领测试 MEC（至少 0.3 MEC）
   npx hardhat run scripts/check-network.js --network metestnet   # 看余额到账没有
   npx hardhat run scripts/deploy.js --network metestnet          # 部署
   ```
2. **确定分账比例和收款地址**：艺术家、庄园、策展人各用哪个地址，比例多少（默认建议 80/15/5）。
3. **接前端**：随身册里加"连接钱包 / ME ID"，纪念卡加"上链"按钮，二楼作品加"支持艺术家"，愿望和 AI 回答加存证；`app.py`（魔搭）也要加同样的 `/api/me-rpc`、`/api/me-id` 中转。
4. **提交材料里的"运行记录"**：部署完把合约地址、部署交易、示例铸造/分账/存证交易填进英文说明第 9 节。

## 5. 没确认的事

- 主网 EVM 的 RPC 和 Chain ID 官方没公开（SDK 里主网没配 EVM），比赛用测试网应该可以，最好在群里确认一句。
- 水龙头要不要先登录 ME ID、每次给多少，没试过。
- ME Pass / Meta Earth Wallet 插件钱包怎么添加自定义网络（Chain ID 400），要装上试。MetaMask 手动加网络（RPC 填上面那个 http 地址、Chain ID 400、币种 MEC、小数位 8）应该可以用。
