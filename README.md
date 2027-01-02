# amyhealy/packages

自用 OpenWrt / ImmortalWrt 定制软件包源（feed）。仓库中的包均为**完整包源码**，把原先散落在 `amyhealy/OpenWrt-CI-R7800-Acrh17` 里的插件定制集中过来；原 CI 项目保持原样，不做修改。

## 目录结构

每个顶层包目录都是标准 OpenWrt 包（含 `Makefile`），可直接作为 feed 使用，也可由构建脚本复制到 `./package/<包名>`。

| 目录 | 上游来源 | 定制内容 |
| --- | --- | --- |
| `luci-theme-argon/` | [jerrykuku/luci-theme-argon](https://github.com/jerrykuku/luci-theme-argon) `v2.4.8` | 原样保留（Argon 主题本体） |
| `luci-app-argon-config/` | [jerrykuku/luci-app-argon-config](https://github.com/jerrykuku/luci-app-argon-config) `v2.5.0-beta.1` | `root/etc/config/argon` 默认配置改为自用配色（primary/dark_primary `#31a1a1`、壁纸 `bing`、透明度 `0.5`、字体 `normal`）；新增 `root/etc/uci-defaults/99-argon-default-theme` 首启锁定默认主题 |
| `nlbwmon/` | [immortalwrt/packages](https://github.com/immortalwrt/packages) `net/nlbwmon`（上游 jow-/nlbwmon `2025.06.02~29236be6`） | 105 条自定义协议表 `files/protocols`；内置 `/usr/libexec/nlbwmon-lastseen`（最后一次连接采样：常驻后台每 30 秒采样一次并支持页面刷新即时采样，Wi-Fi 关联/邻居 REACHABLE 直接在线，STALE/DELAY/PROBE 邻居及 DHCP 租约、`uci dhcp` 静态租约主机并行 ping 探测，nlbwmon 计数只认主机发出方向 `tx_bytes` 增长；`show`/`refresh` 输出附 `online`（最近一次真实探测判为在线的主机 MAC 名单，不含流量增长误判）与 `onlineAt` 采样时刻，供页面显示在线/离线；失效锁（持锁进程已退出或锁过期）自动回收，服务停止时清理锁；状态节流备份到 `/etc/nlbwmon/last-seen.dat`（目录不存在时自动创建），重启自动恢复）、`/usr/libexec/nlbwmon-today`（今日流量零点基线守护，生成文件统一放在 `/etc/nlbwmon/`；另每小时记录今日累计快照 `hourly-<日期>.tsv`，`history` 输出附 `hours`，供首页「今日」折线按小时展示；新增 `clients` 子命令输出今日各主机流量明细 JSON（总流量/IPv4/IPv6/上传/下载/今日连接数），供客户端弹窗「今日」列与连接数排行「今日连接数」列使用）、对应 `init.d` 与 `uci-defaults`（含 `99-nlbwmon-rmem` 放大 netlink 缓冲区）；Makefile 安装以上全部文件 |
| `luci-app-nlbwmon/` | [immortalwrt/luci](https://github.com/immortalwrt/luci) `applications/luci-app-nlbwmon`（`d350e7c` 基线） | `display.js`：静态租约白名单过滤、总流量/今日流量列（当前周期减零点基线）、「最后一次连接」列（`YY/MM/DD HH:MM:SS`，常驻服务每 30 秒采样 + 页面打开/刷新时即时采样；始终显示具体时间，不再用 `-`：超过 3 天的记录照常显示真实时间，无采样记录的退回最近一次采样时间）、详情弹窗 10 条分页、Okabe-Ito 配色；`nlbwmon-action` 增加 `today-baseline` / `last-seen`（refresh）/ `reset-all` 子命令；rpc ACL 增加 `dhcp` 读取与上述 exec 授权；页头三点菜单「清除所有数据」（二次确认后清空 nlbwmon 数据库、每日历史、今日基线、接入记录、最后一次连接并重启服务从零重新计数）；菜单 `order=11`；高级设置「提交间隔」新增 `1h` / `3h` / `6h` 选项（中文说明同步翻译）；新增首页仪表盘 `dashboard.js`（AdGuard Home 风格，内置 Rubik 字体 400/500/600/700，文字样式对齐 AdGuard Home）：顶部 6 张指标卡（今日/周期总流量、上行、下行、IPv4、IPv6、在线客户端）+ 总流量、客户端排行、应用层协议排行、连接数排行、最近活跃客户端、客户端平均速率 6 张卡片，页头标题「带宽监控」（字体/字号/颜色同 Argon「vnStat 图表」标题：Google Sans/微软雅黑 20px 700 #32325d，深色主题 #e7eaf0）+ 三点菜单（仅「清除所有数据」），右侧为刷新方式下拉（默认「手动刷新」，可选「30秒自动刷新」「1分钟自动刷新」「5分钟自动刷新」，选中任一选项立即刷新一次，非手动模式按间隔自动刷新）与「今日 / 最近 3 天 / 最近 7 天 / 最近 30 天 / 历史周期」下拉，该下拉只控制顶部 6 张指标卡（含折线）；下方 6 张卡片（总流量汇总、客户端排行、协议排行、连接数、最近活跃、平均速率）始终展示全部历史汇总数据（当前实时库 + 更早历史周期库合并，不随周期变化）；指标卡迷你折线与所选周期联动（今日按小时、最近 N 天与历史周期按具体日期逐日，缺失日期补 0），鼠标移到曲线采样点上显示对应日期/小时与流量（或在线数）浮层；顶部指标卡数值与百分比统一显示两位小数（上行/下行、IPv4/IPv6 两组百分比按互补取整，各自合计恰为 100.00%；「在线客户端」保持整数台数），卡片字号随宽度自适应，窄屏下不挤压；折线提示里的流量同样保留两位小数；「在线客户端」折线取 `nlbwmon-lastseen` 记录的真实在线数趋势（`/etc/nlbwmon/online-hours.tsv`：今日按小时取该小时最后一次采样值、当前小时与卡片数值一致，最近 N 天与历史月按天取当天最大同时在线数并在浮层标明「最多 N 台」；无采样记录的时段留空不画、提示「无数据」，不按 0 处理）；客户端相关排行（客户端排行、连接数排行、最近活跃客户端、客户端平均速率）只统计 DHCP 静态地址分配（`/etc/config/dhcp` 的 `config host`）内的客户端，其他非静态客户端不收集（未配置任何静态分配时不过滤）；同一客户端的多块网卡 / IPv4 / IPv6 流量与连接数合并为一条，行内显示其 IPv4 地址（详情浮层列出全部 MAC），按「客户端」列排序时按 IPv4 数值顺序（升/降序），同级按 IPv4 排序，在线客户端按合并后的客户端计数；5 张排行卡片每张默认显示 5 条，排行列表与各「显示更多」弹窗及客户端弹窗的行背景按白色/淡灰隔行交替（悬停加深），列表区域可用鼠标滚轮上下滚动，最多列出 50 条；行内不再显示竖排三点图标，鼠标悬停在行上显示客户端/协议详情浮层（浮层与折线悬停提示字体同「详细统计」页）；客户端排行卡片流量列头（总流量/IPv4流量/IPv6流量）点击直接切换升序/降序（只显示一个方向箭头），流量类型切换在卡片标题右侧的下拉中选择（切换后按该列降序）；客户端排行「显示更多」弹窗列依次为客户端、流量、今日流量、IPv4流量、今日IPv4流量、IPv6流量、今日IPv6流量、上行流量、今日上行流量、下行流量、今日下行流量（今日列取 `nlbwmon-action today-clients`，即各主机今日累计减零点基线，与所选周期无关；弹窗加宽至 min(1320px, 96vw)，表头吸顶、窄屏可横向滚动）；应用层协议排行「显示更多」弹窗为 协议 / 流量 / 今日流量（今日流量取今日协议明细，详情浮层同步显示）；连接数排行列名改为「总连接数」，「显示更多」弹窗为 客户端 / 总连接数 / 今日连接数；计数类数值（连接数、次连接等）超过 1000 时以 K / M / B 单位缩写（如 76.44K）；下方数据卡片（总流量统计、客户端排行、应用层协议排行、连接数排行、最近活跃客户端、客户端平均速率）行内文字字号收紧：名称/数值 13px、副标题 11px、百分比 12px（排行列表头仍为 14px）；「总流量」卡片中「IPv4 流量」「IPv6 流量」行前图标分别使用紫色「4」、青色「6」圆形徽标（PNG 透明底内嵌脚本，18px）；页头标题「带宽监控」左边缘与选项卡「仪表盘」文字左边缘对齐，顶部指标卡下方标签（今日总流量 / 上行流量 / 下行流量 / IPv4 流量 / IPv6 流量 / 在线客户端）字号 16px，「在线客户端」指标卡不显示百分比、右上角显示「最多 N 台」；最近活跃客户端与客户端详情浮层的最后在线改为准确时间 `YYYY-MM-DD HH:MM:SS`，在线状态取 `last-seen` 的在线名单（Wi-Fi 关联 / REACHABLE 邻居 / ping 通即显示「在线」），在线主机排在离线主机之前，顶部指标卡「在线客户端」同步按该名单计数，并显示历史最多同时在线客户端数「最多 N 台」（峰值由 `nlbwmon-lastseen` 采样时记录并持久化到 `/etc/nlbwmon/lastseen-peak.dat`，清除所有数据时一并清空；同时按小时记录真实在线数趋势到 `/etc/nlbwmon/online-hours.tsv` 供折线使用）；5 张排行卡片支持点击列头（客户端、流量、协议、连接数、最后在线、平均速率）按该列排序，再次点击切换升/降序，当前排序列显示箭头，「显示更多」弹窗默认按卡片当前排序展示，弹窗内各列列头同样可点击排序（客户端弹窗 11 列、协议弹窗 3 列、连接数弹窗 3 列、最近活跃与平均速率弹窗 2 列，点击切换升/降序并显示箭头，弹窗内排序不影响卡片）；含显示更多弹窗与客户端详情浮层；页面全宽展示；菜单主入口改为 `nlbw/dashboard`，原 `display.js` 保留为「详细统计」；`nlbwmon-action` 增加 `status` / `start` / `stop` / `today-clients` 子命令，ACL 同步授权 |
| `luci-app-wifihistory/` | [immortalwrt/luci](https://github.com/immortalwrt/luci) `applications/luci-app-wifihistory`（`d350e7c` 基线） | `wifihistory.js` 已连接站点按无线接口 `phy0-ap0 → phy0-ap1 → phy1-ap0…`、同接口内按主机 IPv4 数值升序，未连接历史按最近发现时间倒序；菜单从状态页迁到 `admin/services/wifihistory`（`order=16`） |
| `vnstat2/` | [immortalwrt/packages](https://github.com/immortalwrt/packages) `net/vnstat2`（vnStat 2.14） | `files/vnstat.init` 按 `/etc/vnstat.conf` 的 `DatabaseDir` 解析数据库目录，且仅在 `vnstat.db` 不存在时才执行 `--initdb`（避免每次启动覆盖 btime 导致重启后计数器清零被误判回卷）；新增 `files/50-vnstat-wifi` hotplug：无线 AP 接口（`phyX-apY`）创建时自动写入 `vnstat` uci 并重启/重载 vnstatd，把无线接口纳入监控；新增 `files/99-vnstat-counters` uci-defaults：强制 `/etc/vnstat.conf` 的 `64bitInterfaceCounters 1`，并给 `/etc/init.d/vnstat` 启动命令补 `--sync`（首启只同步计数器基准、不记流量，sysupgrade 保留旧配置时也生效）；Makefile 安装上述文件 |
| `luci-app-vnstat2/` | [immortalwrt/luci](https://github.com/immortalwrt/luci) `applications/luci-app-vnstat2`（`d350e7c` 基线） | 菜单从 `admin/status/vnstat2` 迁到 `admin/services/vnstat2`（`order=12`，与侧边栏顺序一致）；仅修正独立包目录的 `luci.mk` include 路径 |
| `ddns-go/` | [sirpdboy/luci-app-ddns-go](https://github.com/sirpdboy/luci-app-ddns-go) `main`（ddns-go 6.17.8） | 原样保留（DDNS-GO 后端、`/etc/init.d/ddns-go` 与默认配置） |
| `luci-app-ddns-go/` | [sirpdboy/luci-app-ddns-go](https://github.com/sirpdboy/luci-app-ddns-go) `main`（luci-app-ddns-go 1.6.8） | 同步 `OpenWRT-CI-IPQ60XX/patches/ddns-go/luci-app-ddns-go.json` 的菜单定制：去掉「DDNS-GO Control panel」标签页，`Base Setting` 改名「基础设置」，`admin/services/ddns-go` 设为 `order=70` |
| `maofan-data/` | [huladabang/luci-theme-maofan](https://github.com/huladabang/luci-theme-maofan) `packages/maofan-data`（v1.3.6） | MaoFan 概览页后端（ucode）。`snapshot.uc`：nlbwmon 真实在线/离线（nlbwmon-lastseen）、PPE/NSS 卸载引擎状态、Wi-Fi 逐射频温度、离线列表按 IP 去重、只读 DHCP 租约、今日流量 IPv4/IPv6 拆分（基线 `base4/base6` 逐 MAC 相减）；`collector.uc`：1 秒采样，速率历史持久化到 `/etc/maofan/history.json`（60 秒节流，断电恢复）；实时速率支持 `maofan.main.rate_device` 显式指定（NSS/PPE 硬件卸载下 PPPoE 网络设备漏计，Athena 应设为 `wan`） |
| `luci-app-maofan/` | [huladabang/luci-theme-maofan](https://github.com/huladabang/luci-theme-maofan) `packages/luci-app-maofan`（v1.3.6） | MaoFan 概览页前端。实时流量 5 分钟/15 分钟视图 3 秒刷新，速率单位 KB/s-GB/s（字节口径）；流量视图 5 分钟/15 分钟/24 小时/7 天/30 天/180 天；今日总流量卡底部 2×2 四项按列排列（IPv4 流量/IPv6 流量 ‖ 上行流量/下行流量）；温度区单行动态列数（无 NSS/PPE）；物理接口内嵌路由器状态卡特性行下方；只读 DHCP 租约卡片；客户端表格自适应与按 IP 排序 |

## 使用方式

作为 OpenWrt feed 时，在 `feeds.conf` 中加入：

```
src-git amyhealy https://github.com/amyhealy/packages.git
```

也可以直接复制需要的包目录到构建树 `./package/<包名>`。包内的 `luci.mk` 已按顶层目录结构改为 `$(TOPDIR)/feeds/...` 的绝对引用，因此放在 `./package/` 或任意 feed 位置都能正常编译（需先执行过 `./scripts/feeds update -a && ./scripts/feeds install -a`）。

若构建树中已经通过上游 feeds 安装了同名包，复制前需删除 `./feeds/...` 下的同名目录及 `./package/feeds/...` 软链，避免同名包重复定义。

## 更新说明

- 仓库中的包是基于上述上游版本的快照并叠加定制修改；上游若有重要更新需手动同步后再提交。
- 所有脚本/JS 可做基础校验：`sh -n`、`bash -n`、`node --check`。
- 默认分支：`main`。
