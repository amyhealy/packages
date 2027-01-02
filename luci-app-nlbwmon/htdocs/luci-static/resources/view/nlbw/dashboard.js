'use strict';
'require view';
'require fs';
'require network';
'require ui';
'require dom';
'require uci';

/* nlbwmon 首页仪表盘（AdGuard Home 风格）
 * 数据来源：
 *   /usr/libexec/nlbwmon-action {periods|today-baseline|today-clients|last-seen|daily-history|download|status|start|stop|reset-all}
 * 页面包含：6 张指标卡（今日/周期总流量、IPv4、IPv6、下载、上传、在线客户端）、
 * 总流量、客户端排行、应用层协议排行、连接数排行、最近活跃客户端、客户端平均速率。 */

const ACTION = '/usr/libexec/nlbwmon-action';
const ONLINE_WINDOW = 300;   /* 5 分钟内活跃视为在线 */
const TOP_N = 5;
const MAX_ROWS = 50;
const RANGE_DAYS = { '3d': 3, '7d': 7, '30d': 30 };   /* 最近 N 天（含今天） */

const CSS = `
@font-face { font-family: 'Rubik'; src: url('/luci-static/resources/view/nlbw/rubik-400.woff2') format('woff2'); font-weight: 400; font-style: normal; font-display: swap; }
@font-face { font-family: 'Rubik'; src: url('/luci-static/resources/view/nlbw/rubik-500.woff2') format('woff2'); font-weight: 500; font-style: normal; font-display: swap; }
@font-face { font-family: 'Rubik'; src: url('/luci-static/resources/view/nlbw/rubik-600.woff2') format('woff2'); font-weight: 600; font-style: normal; font-display: swap; }
@font-face { font-family: 'Rubik'; src: url('/luci-static/resources/view/nlbw/rubik-700.woff2') format('woff2'); font-weight: 700; font-style: normal; font-display: swap; }
.nd-page {
  --nd-card-bg: #ffffff;
  --nd-border: #e5e8ec;
  --nd-text: #3d3d3d;
  --nd-text-2: #3d3d3d;
  --nd-muted: #5b5b5b;
  --nd-sub: #5b5b5b;
  --nd-bar-bg: #e8eaee;
  --nd-bar-fill: #8d949e;
  --nd-row-hover: #f7f8fa;
  --nd-zebra: #e8ecf1;
  --nd-row-hl: #dbe2ea;
  --nd-divider: #edeff2;
  --nd-menu-bg: #ffffff;
  --nd-menu-shadow: 0 10px 28px rgba(16,24,40,.16), 0 2px 6px rgba(16,24,40,.06);
  --nd-green: #67b279;
  --nd-orange: #e9653a;
  --nd-purple: #a870b2;
  --nd-blue: #3b82f6;
  --nd-gray: #5b5b5b;
  --nd-pill-bg: #e9ecf0;
  --nd-pill-bg-hover: #dfe3e9;
  --nd-item-on: #f6f6f6;
  max-width: none;
  margin: -4px 0 0;
  padding: 0 0 24px;
  color: var(--nd-text);
  font-family: 'Rubik', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  -webkit-font-smoothing: antialiased;
}
@media (prefers-color-scheme: dark) {
  .nd-page {
    --nd-card-bg: #23272e;
    --nd-border: #363c45;
    --nd-text: #e7eaf0;
    --nd-text-2: #c5cad3;
    --nd-muted: #9aa1ab;
    --nd-sub: #8a919c;
    --nd-bar-bg: #3a404a;
    --nd-bar-fill: #7f8792;
    --nd-row-hover: #2b3038;
    --nd-zebra: #2a2f37;
    --nd-row-hl: #343b45;
    --nd-divider: #343a43;
    --nd-menu-bg: #23272e;
    --nd-menu-shadow: 0 10px 28px rgba(0,0,0,.5);
    --nd-pill-bg: #2f343c;
    --nd-pill-bg-hover: #363c46;
    --nd-item-on: #2d323a;
  }
}
body.dark .nd-page, [data-theme="dark"] .nd-page {
  --nd-card-bg: #23272e;
  --nd-border: #363c45;
  --nd-text: #e7eaf0;
  --nd-text-2: #c5cad3;
  --nd-muted: #9aa1ab;
  --nd-sub: #8a919c;
  --nd-bar-bg: #3a404a;
  --nd-bar-fill: #7f8792;
  --nd-row-hover: #2b3038;
  --nd-zebra: #2a2f37;
  --nd-row-hl: #343b45;
  --nd-divider: #343a43;
  --nd-menu-bg: #23272e;
  --nd-menu-shadow: 0 10px 28px rgba(0,0,0,.5);
  --nd-pill-bg: #2f343c;
  --nd-pill-bg-hover: #363c46;
  --nd-item-on: #2d323a;
}
.nd-page * { box-sizing: border-box; }
.nd-page.nd-loading { opacity: .55; pointer-events: none; transition: opacity .15s; }

/* 页头 */
.nd-head { display: flex; align-items: center; justify-content: space-between; margin: 0 0 12px; gap: 12px; flex-wrap: wrap; }
.nd-head-left { display: flex; align-items: center; gap: 10px; position: relative; }
.nd-head-right { display: flex; align-items: center; gap: 16px; }
.nd-title {
  margin: 0; font-size: 20px; font-weight: 700; letter-spacing: 0;
  color: #32325d; line-height: 22px;
  font-family: "Google Sans", "Microsoft Yahei", "WenQuanYi Micro Hei", sans-serif, "Helvetica Neue", Helvetica, "Hiragino Sans GB";
}
.nd-menu-wrap { position: relative; display: inline-flex; align-items: center; }
.nd-dots {
  display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px;
  background: none; border: 0; padding: 0; color: var(--nd-sub); cursor: pointer; border-radius: 6px;
}
.nd-dots:hover { background: var(--nd-row-hover); }
.nd-menu {
  position: absolute; top: 32px; left: 0; z-index: 100; min-width: 150px;
  background: var(--nd-menu-bg); border: 1px solid var(--nd-border); border-radius: 8px;
  box-shadow: var(--nd-menu-shadow); padding: 6px; display: flex; flex-direction: column; gap: 2px;
}
.nd-menu[hidden] { display: none; }
.nd-menu-item {
  display: block; text-align: left; width: 100%; padding: 7px 10px; border: 0; border-radius: 5px;
  background: none; color: var(--nd-text); font-size: 14px; font-family: inherit; cursor: pointer;
  text-decoration: none; line-height: 1.4; white-space: nowrap;
}
.nd-menu-item:hover { background: var(--nd-row-hover); }
.nd-menu-item.nd-danger { color: #d14f2e; }
.nd-linkbtn {
  display: inline-flex; align-items: center; gap: 8px; background: none; border: 0;
  padding: 6px 4px; font-family: inherit; font-size: 16px; color: var(--nd-text); cursor: pointer;
}
.nd-linkbtn:hover { color: var(--nd-green); }
.nd-linkbtn svg { width: 17px; height: 17px; color: var(--nd-green); }

/* 周期下拉（AdGuard 风格） */
.nd-dd { position: relative; }
.nd-dd-btn {
  display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px 0 12px;
  border: 0; border-radius: 8px; background: var(--nd-pill-bg); color: var(--nd-text);
  font-family: inherit; font-size: 15px; cursor: pointer; white-space: nowrap;
}
.nd-dd-btn:hover { background: var(--nd-pill-bg-hover); }
.nd-dd-btn svg { width: 16px; height: 16px; color: var(--nd-text); transition: transform .15s; }
.nd-dd.open .nd-dd-btn svg { transform: rotate(180deg); }
.nd-dd-menu {
  position: absolute; right: 0; top: 40px; z-index: 130; min-width: 210px; padding: 6px 0;
  background: var(--nd-menu-bg); border-radius: 10px; box-shadow: var(--nd-menu-shadow);
}
.nd-dd-menu[hidden] { display: none; }
.nd-dd-item {
  display: flex; align-items: center; gap: 10px; width: 100%; height: 42px; padding: 0 16px;
  border: 0; background: none; color: var(--nd-text); font-family: inherit; font-size: 15px;
  text-align: left; cursor: pointer;
}
.nd-dd-item:hover { background: var(--nd-row-hover); }
.nd-dd-item.on { background: var(--nd-item-on); }
.nd-dd-mark { display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; flex: none; color: var(--nd-green); }
.nd-dd-mark svg { width: 16px; height: 16px; }
.nd-dd-dot { width: 4px; height: 4px; border-radius: 50%; background: #b4b9c0; display: block; }
.nd-dd-text { flex: 1; white-space: nowrap; }

/* 实时刷新按钮 */
.nd-live-btn {
  display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 13px 0 11px;
  border: 0; border-radius: 8px; background: var(--nd-pill-bg); color: var(--nd-text);
  font-family: inherit; font-size: 15px; line-height: 1; cursor: pointer; white-space: nowrap;
}
.nd-live-btn:hover { background: var(--nd-pill-bg-hover); }
.nd-live-btn .nd-live-dot { width: 7px; height: 7px; border-radius: 50%; background: #b4b9c0; flex: none; }
.nd-live-btn.on { background: rgba(103,178,121,.16); color: var(--nd-green); font-weight: 600; }
.nd-live-btn.on:hover { background: rgba(103,178,121,.24); }
.nd-live-btn.on .nd-live-dot { background: var(--nd-green); animation: nd-live-pulse 1.6s ease-out infinite; }
@keyframes nd-live-pulse {
  0% { box-shadow: 0 0 0 0 rgba(103,178,121,.55); }
  70% { box-shadow: 0 0 0 6px rgba(103,178,121,0); }
  100% { box-shadow: 0 0 0 0 rgba(103,178,121,0); }
}

/* 卡片 */
.nd-card {
  background: var(--nd-card-bg); border: 1px solid var(--nd-border); border-radius: 10px;
  padding: 16px 18px 12px; position: relative;
}
.nd-card-title { margin: 0 0 14px; font-size: 20px; font-weight: 700; color: var(--nd-text); line-height: 24px; }
.nd-card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 0 14px; }
.nd-card-head .nd-card-title { margin: 0; }

/* 卡片排序 */
.nd-sort { position: relative; flex: none; }
.nd-sort-btn {
  display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px 0 7px;
  border: 0; border-radius: 6px; background: var(--nd-pill-bg); color: var(--nd-text);
  font-family: inherit; font-size: 13px; line-height: 1; cursor: pointer; white-space: nowrap;
}
.nd-sort-btn:hover { background: var(--nd-pill-bg-hover); }
.nd-sort-btn svg { width: 14px; height: 14px; flex: none; color: var(--nd-muted); }
.nd-sort-btn .nd-sort-arrow { color: var(--nd-green); }
.nd-sort-menu {
  position: absolute; right: 0; top: 34px; z-index: 120; min-width: 156px; padding: 6px 0;
  background: var(--nd-menu-bg); border-radius: 10px; box-shadow: var(--nd-menu-shadow);
}
.nd-sort-menu[hidden] { display: none; }
.nd-sort-item {
  display: flex; align-items: center; gap: 10px; width: 100%; height: 36px; padding: 0 14px;
  border: 0; background: none; color: var(--nd-text); font-family: inherit; font-size: 14px;
  text-align: left; cursor: pointer; white-space: nowrap;
}
.nd-sort-item:hover { background: var(--nd-row-hover); }
.nd-sort-item.on { background: var(--nd-item-on); }
.nd-sort-div { height: 1px; background: var(--nd-divider); margin: 6px 0; }

/* 顶部指标卡 */
.nd-kpis { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
.nd-kpi-wrap { min-width: 0; container-type: inline-size; }
.nd-kpi { padding: 14px 16px 8px; height: 126px; display: flex; flex-direction: column; }
.nd-kpi-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
/* 数值与百分比保留两位小数，字号随卡片宽度收缩，窄屏下也不会挤压或溢出 */
.nd-kpi-num { font-size: clamp(14px, calc(15.5cqi - 6px), 28px); line-height: 1.4; font-weight: 400; color: var(--nd-text); letter-spacing: 0; white-space: nowrap; }
.nd-kpi-num small { font-size: 0.571em; font-weight: 400; color: var(--nd-sub); margin-left: 0.107em; letter-spacing: 0; }
.nd-kpi-pct { font-size: clamp(9px, calc(8.85cqi - 3.4px), 16px); font-weight: 400; margin-top: 4px; white-space: nowrap; }
.nd-kpi-note { font-size: 13px; font-weight: 400; line-height: 20px; margin-top: 4px; color: var(--nd-sub); white-space: nowrap; }
.nd-spark-wrap { position: relative; margin-top: auto; height: 36px; }
.nd-spark { width: 100%; height: 100%; display: block; overflow: visible; }
.nd-spark-dot {
  position: absolute; width: 7px; height: 7px; margin: -3.5px 0 0 -3.5px; border-radius: 50%;
  background: var(--nd-dot, #6b7280); box-shadow: 0 0 0 2px var(--nd-card-bg); pointer-events: none; display: none;
}
.nd-spark-tip {
  font-family: "Google Sans", "Microsoft Yahei", "WenQuanYi Micro Hei", sans-serif, "Helvetica Neue", Helvetica, "Hiragino Sans GB";
  position: absolute; z-index: 210; display: none; padding: 5px 9px 6px; border-radius: 7px;
  background: var(--nd-menu-bg); border: 1px solid var(--nd-border); box-shadow: var(--nd-menu-shadow);
  color: var(--nd-text); font-size: 12px; line-height: 1.45; white-space: nowrap; pointer-events: none;
  transform: translate(-50%, -100%);
}
.nd-spark-tip .nd-st-date { color: var(--nd-sub); font-size: 12px; margin-right: 6px; }
.nd-spark-tip .nd-st-val { font-size: 13px; font-weight: 600; color: var(--nd-text); }
.nd-kpi-label { margin-top: 8px; font-size: 16px; font-weight: 400; line-height: 22px; padding-left: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nd-c-dark { color: var(--nd-text); }
.nd-c-green { color: var(--nd-green); }
.nd-c-orange { color: var(--nd-orange); }
.nd-c-purple { color: var(--nd-purple); }
.nd-c-blue { color: var(--nd-blue); }

/* 下方卡片：3 列 */
.nd-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; align-items: stretch; }

/* 总流量统计行 */
.nd-stat-row { display: flex; align-items: center; gap: 9px; height: 38px; }
.nd-stat-ico { width: 18px; height: 18px; flex: none; }
.nd-stat-ico .nd-stat-logo { width: 100%; height: 100%; display: block; border-radius: 50%; object-fit: cover; }
.nd-stat-name { font-size: 13px; color: var(--nd-text); flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nd-stat-val { font-size: 13px; color: var(--nd-text); font-weight: 400; white-space: nowrap; }
.nd-stat-val em { font-style: normal; font-weight: 400; color: var(--nd-sub); margin-left: 3px; }
.nd-bar { width: 68px; height: 4px; border-radius: 2px; background: var(--nd-bar-bg); flex: none; overflow: hidden; }
.nd-bar > i { display: block; height: 100%; border-radius: 2px; background: var(--nd-bar-fill); }
.nd-divider { height: 1px; background: var(--nd-divider); margin: 8px 0 4px; }
.nd-stat-foot .nd-stat-name { color: var(--nd-muted); }
.nd-stat-foot .nd-stat-val { font-size: 13px; color: var(--nd-text); font-weight: 400; margin-left: auto; }

/* 排行列表 */
.nd-rank-head { display: flex; align-items: center; justify-content: space-between; padding: 0 2px 4px; font-size: 14px; font-weight: 600; color: var(--nd-text); line-height: 20px; }
.nd-sort-head {
  display: inline-flex; align-items: center; gap: 3px; background: none; border: 0; padding: 0; margin: 0;
  font-family: inherit; font-size: 14px; font-weight: 600; color: var(--nd-text); line-height: 20px; cursor: pointer;
}
.nd-sort-head:hover { color: var(--nd-green); }
.nd-sort-head .nd-sort-arrow { display: inline-flex; color: var(--nd-green); }
.nd-sort-head .nd-sort-arrow svg { width: 13px; height: 13px; }
.nd-row { display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 2px; position: relative; border-radius: 6px; }
.nd-row:hover { background: var(--nd-row-hover); z-index: 40; }
.nd-ico { width: 18px; height: 18px; flex: none; color: #7b8492; display: inline-flex; align-items: center; justify-content: center; }
.nd-ico svg { width: 18px; height: 18px; }
.nd-main { flex: 1; min-width: 0; }
.nd-rtitle { font-size: 13px; color: var(--nd-text); line-height: 19px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nd-rsub { font-size: 11px; color: var(--nd-sub); line-height: 15px; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nd-num { font-size: 13px; color: var(--nd-text); white-space: nowrap; text-align: right; }
.nd-num em { font-style: normal; font-size: 12px; color: var(--nd-sub); margin-left: 4px; }
.nd-row .nd-bar { width: 40px; }
.nd-proto-ico {
  width: 18px; height: 18px; border-radius: 5px; flex: none; display: inline-flex; align-items: center;
  justify-content: center; font-size: 9px; font-weight: 700; color: #fff; letter-spacing: -.2px;
}
.nd-tip {
  font-family: "Google Sans", "Microsoft Yahei", "WenQuanYi Micro Hei", sans-serif, "Helvetica Neue", Helvetica, "Hiragino Sans GB";
  position: absolute; z-index: 60; left: 12px; top: 44px; background: var(--nd-menu-bg);
  border-radius: 8px; padding: 10px 14px 11px; box-shadow: var(--nd-menu-shadow);
  min-width: 210px; display: none !important; pointer-events: none;
}
.nd-tip h4 { margin: 0 0 6px; font-size: 14px; font-weight: 600; color: var(--nd-text); }
.nd-tip p { margin: 0; font-size: 12px; color: var(--nd-sub); line-height: 1.65; white-space: nowrap; }

/* 排行卡片内部滚动：默认显示 5 条，滚轮最多查看 50 条 */
.nd-list { max-height: 240px; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #cfd4da transparent; }
.nd-list::-webkit-scrollbar { width: 6px; height: 6px; }
.nd-list::-webkit-scrollbar-thumb { background: #cfd4da; border-radius: 3px; }
.nd-list::-webkit-scrollbar-track { background: transparent; }
.nd-list::-webkit-scrollbar-button { display: none; }
.nd-modal-list::-webkit-scrollbar { width: 6px; }
.nd-modal-list::-webkit-scrollbar-thumb { background: #cfd4da; border-radius: 3px; }
.nd-modal-list::-webkit-scrollbar-track { background: transparent; }

/* 行悬停详情浮层（挂在 body 上，不被滚动容器裁剪） */
.nd-tip-float {
  position: fixed; z-index: 100000; display: none; pointer-events: none;
  background: #ffffff; color: #3d3d3d; border-radius: 8px; padding: 10px 14px 11px;
  box-shadow: 0 10px 28px rgba(16,24,40,.16), 0 2px 6px rgba(16,24,40,.06);
  font-family: "Google Sans", "Microsoft Yahei", "WenQuanYi Micro Hei", sans-serif, "Helvetica Neue", Helvetica, "Hiragino Sans GB";
}
.nd-tip-float h4 { margin: 0 0 6px; font-size: 14px; font-weight: 600; color: #3d3d3d; }
.nd-tip-float p { margin: 0; font-size: 12px; color: #5b5b5b; line-height: 1.65; white-space: nowrap; }
@media (prefers-color-scheme: dark) {
  .nd-tip-float { background: #23272e; color: #e7eaf0; box-shadow: 0 10px 28px rgba(0,0,0,.5); }
  .nd-tip-float h4 { color: #e7eaf0; }
  .nd-tip-float p { color: #8a919c; }
}
body.dark .nd-tip-float, [data-theme="dark"] .nd-tip-float { background: #23272e; color: #e7eaf0; box-shadow: 0 10px 28px rgba(0,0,0,.5); }
body.dark .nd-tip-float h4, [data-theme="dark"] .nd-tip-float h4 { color: #e7eaf0; }
body.dark .nd-tip-float p, [data-theme="dark"] .nd-tip-float p { color: #8a919c; }

/* 客户端排行弹窗：流量 / IPv4 / IPv6 / 上行 / 下行 各列后增加对应的今日列 */
.modal:has(.nd-modal-clients) { width: min(1320px, 96vw) !important; max-width: min(1320px, 96vw) !important; }
/* .modal 为 flex 容器：限制弹窗内容不被 11 列网格的 min-width 撑出弹窗 */
.nd-modal-clients { min-width: 0 !important; width: 100% !important; max-width: 100% !important; }
.nd-mhead-grid { display: grid !important; grid-template-columns: minmax(140px, 1.6fr) repeat(10, minmax(92px, 1fr)); gap: 8px; align-items: center; min-width: 1140px; }
.nd-mhead-grid > span { white-space: nowrap; }
.nd-mhead-grid > span:not(:first-child) { text-align: right; }
.nd-mrow {
  display: grid !important; grid-template-columns: minmax(140px, 1.6fr) repeat(10, minmax(92px, 1fr));
  gap: 8px; align-items: center; min-height: 48px; padding: 2px 4px; border-radius: 6px; min-width: 1140px;
}
.nd-mrow:hover { background: var(--nd-row-hover); }
.nd-mcell { font-size: 13px; color: var(--nd-text); text-align: right; white-space: nowrap; }
.nd-mcell.nd-mcell-main { text-align: left; min-width: 0; }
.nd-modal-list-wide { overflow: auto; padding-right: 0; }
/* 协议 / 连接数弹窗：3 列网格（名称 + 本期 + 今日） */
.nd-n3head-grid { display: grid !important; grid-template-columns: minmax(160px, 1.8fr) repeat(2, minmax(110px, 1fr)); gap: 10px; align-items: center; }
.nd-n3head-grid > span:not(:first-child) { text-align: right; white-space: nowrap; }
.nd-n3row { display: grid !important; grid-template-columns: minmax(160px, 1.8fr) repeat(2, minmax(110px, 1fr)); gap: 10px; align-items: center; min-height: 48px; padding: 2px 4px; border-radius: 6px; }
.nd-n3row:hover { background: var(--nd-row-hover); }
.nd-m3-main { display: flex; align-items: center; gap: 10px; min-width: 0; }
.nd-m3-main .nd-proto-ico { width: 20px; height: 20px; border-radius: 6px; font-size: 10px; }
/* 客户端排行流量列：列头直接点击切换升/降序；流量类型切换移到卡片标题右侧下拉 */
.nd-metric-head { display: inline-flex !important; align-items: center; gap: 3px !important; }
#nd-root .nd-mdd .nd-dd-btn { height: 28px !important; padding: 0 8px 0 10px !important; font-size: 13px !important; gap: 4px !important; border-radius: 7px !important; }
#nd-root .nd-mdd .nd-dd-btn svg { width: 15px !important; height: 15px !important; }
.nd-mdd .nd-dd-menu { min-width: 148px !important; top: 34px !important; padding: 4px 0 !important; }
#nd-root .nd-mdd .nd-dd-item { height: 36px !important; padding: 0 14px !important; font-size: 14px !important; }
.nd-modal-list-wide .nd-mhead-grid { position: sticky; top: 0; z-index: 60; background: var(--nd-card-bg); padding-top: 2px; padding-bottom: 8px; }

/* 排行列表与弹窗：行背景 白色 / 淡灰 循环交替（奇偶隔行） */
.nd-list > .nd-row:nth-child(even),
.nd-modal-list:not(.nd-modal-list-wide) > .nd-row:nth-child(even),
.nd-modal-list-wide > .nd-mrow:nth-child(even) { background: var(--nd-zebra); }
.nd-list > .nd-row:hover,
.nd-modal-list:not(.nd-modal-list-wide) > .nd-row:hover,
.nd-modal-list-wide > .nd-mrow:hover { background: var(--nd-row-hl); }

.nd-more { margin: 6px 0 0 2px; font-size: 14px; line-height: 20px; color: var(--nd-green); background: none; border: 0; padding: 0; cursor: pointer; font-family: inherit; }
.nd-more:hover { text-decoration: underline; }
.nd-empty { padding: 18px 0 12px; font-size: 14px; color: var(--nd-sub); text-align: center; }

/* 活跃客户端 / 平均速率 */
.nd-online { color: var(--nd-green); }
.nd-offline { color: var(--nd-sub); }

/* 显示更多弹窗 */
.nd-modal-page { max-width: none; margin: 0; padding: 0; }
.nd-modal-head { padding: 0 2px 8px; }
.nd-modal-list { max-height: 60vh; overflow-y: auto; padding-right: 4px; }
/* 弹窗表格列头可点击排序：清除主题对 button 的全局样式，列头外观与卡片一致 */
.nd-modal-page .nd-sort-head {
  display: inline-flex !important; align-items: center; gap: 3px;
  background: none !important; border: 0 !important; box-shadow: none !important; border-radius: 0 !important;
  width: auto !important; height: auto !important; min-width: 0 !important; min-height: 0 !important;
  margin: 0 !important; padding: 0 !important; font-family: inherit !important;
  font-size: 14px !important; font-weight: 600 !important; line-height: 20px !important;
  color: var(--nd-text) !important; cursor: pointer !important; white-space: nowrap;
}
.nd-modal-page .nd-sort-head:hover { color: var(--nd-green) !important; }
.nd-modal-page .nd-sort-head .nd-sort-arrow { display: inline-flex; color: var(--nd-green) !important; }
.nd-modal-page .nd-sort-head .nd-sort-arrow svg { width: 13px !important; height: 13px !important; }
.nd-mhead-grid > .nd-sort-head,
.nd-n3head-grid > .nd-sort-head { justify-content: flex-end; }
.nd-mhead-grid > .nd-sort-head:first-child,
.nd-n3head-grid > .nd-sort-head:first-child { justify-content: flex-start; }

/* 覆盖主题（Argon 等）对 h2/button/select 的全局样式 */
#nd-root .nd-title { margin: 0 !important; padding: 0 !important; background: transparent !important; border: 0 !important; box-shadow: none !important; font-size: 20px !important; font-weight: 700 !important; color: #32325d !important; line-height: 22px !important; height: auto !important; letter-spacing: 0 !important; font-family: "Google Sans", "Microsoft Yahei", "WenQuanYi Micro Hei", sans-serif, "Helvetica Neue", Helvetica, "Hiragino Sans GB" !important; }
body.dark #nd-root .nd-title, [data-theme="dark"] #nd-root .nd-title { color: #e7eaf0 !important; }
#nd-root .nd-title::before, #nd-root .nd-title::after { content: none !important; }
#nd-root .nd-dots { width: 26px !important; height: 26px !important; min-width: 0 !important; min-height: 0 !important; padding: 0 !important; border: 0 !important; background: none !important; box-shadow: none !important; }
#nd-root .nd-linkbtn { background: none !important; border: 0 !important; padding: 0 !important; width: auto !important; height: auto !important; min-height: 0 !important; min-width: 0 !important; box-shadow: none !important; }
#nd-root .nd-dd-btn { background: var(--nd-pill-bg) !important; border: 0 !important; box-shadow: none !important; height: 34px !important; min-height: 0 !important; width: auto !important; min-width: 0 !important; padding: 0 10px 0 12px !important; font-size: 15px !important; line-height: 1 !important; }
#nd-root .nd-live-btn { background: var(--nd-pill-bg) !important; color: var(--nd-text) !important; border: 0 !important; box-shadow: none !important; height: 34px !important; min-height: 0 !important; width: auto !important; min-width: 0 !important; padding: 0 13px 0 11px !important; font-size: 15px !important; line-height: 1 !important; margin: 0 !important; }
#nd-root .nd-live-btn:hover { background: var(--nd-pill-bg-hover) !important; }
#nd-root .nd-live-btn.on { background: rgba(103,178,121,.16) !important; color: var(--nd-green) !important; font-weight: 600 !important; }
#nd-root .nd-live-btn.on:hover { background: rgba(103,178,121,.24) !important; }
#nd-root .nd-dd-item { background: none !important; border: 0 !important; box-shadow: none !important; width: 100% !important; height: 42px !important; min-height: 0 !important; margin: 0 !important; padding: 0 16px !important; font-size: 15px !important; }
#nd-root .nd-dd-item:hover { background: var(--nd-row-hover) !important; }
#nd-root .nd-dd-item.on { background: var(--nd-item-on) !important; }
#nd-root .nd-menu-item { background: none !important; border: 0 !important; box-shadow: none !important; width: 100% !important; height: auto !important; min-height: 0 !important; margin: 0 !important; }
#nd-root .nd-more { background: none !important; border: 0 !important; box-shadow: none !important; width: auto !important; height: auto !important; min-height: 0 !important; padding: 0 !important; }
#nd-root .nd-card-title { margin: 0 0 14px !important; padding: 0 !important; background: transparent !important; border: 0 !important; font-size: 20px !important; font-weight: 700 !important; color: var(--nd-text) !important; line-height: 24px !important; }
#nd-root .nd-card-head .nd-card-title { margin: 0 !important; }
#nd-root .nd-sort-btn { background: var(--nd-pill-bg) !important; border: 0 !important; box-shadow: none !important; width: auto !important; min-width: 0 !important; height: 28px !important; min-height: 0 !important; padding: 0 8px 0 7px !important; font-size: 13px !important; line-height: 1 !important; }
#nd-root .nd-sort-btn:hover { background: var(--nd-pill-bg-hover) !important; }
#nd-root .nd-sort-head { background: none !important; border: 0 !important; box-shadow: none !important; width: auto !important; height: auto !important; min-height: 0 !important; min-width: 0 !important; padding: 0 !important; margin: 0 !important; font-size: 14px !important; font-weight: 600 !important; line-height: 20px !important; color: var(--nd-text) !important; }
#nd-root .nd-sort-head:hover { color: var(--nd-green) !important; }
#nd-root .nd-sort-item { background: none !important; border: 0 !important; box-shadow: none !important; width: 100% !important; height: 36px !important; min-height: 0 !important; margin: 0 !important; padding: 0 14px !important; font-size: 14px !important; }
#nd-root .nd-sort-item:hover { background: var(--nd-row-hover) !important; }
#nd-root .nd-sort-item.on { background: var(--nd-item-on) !important; }
#nd-root { display: block !important; gap: 0 !important; }
#nd-root .nd-head { background: transparent !important; border: 0 !important; box-shadow: none !important; padding: 0 !important; margin: 0 0 12px !important; }
#nd-root .nd-head-left { padding-left: 28.8px !important; }
#nd-root .nd-head::before, #nd-root .nd-head::after { content: none !important; display: none !important; }

@media (max-width: 1100px) {
  .nd-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .nd-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 720px) {
  .nd-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .nd-grid { grid-template-columns: minmax(0, 1fr); }
}
`;

const ICON_DOTS = '<svg viewBox="0 0 14 14" fill="currentColor"><circle cx="7" cy="2.5" r="1.2"/><circle cx="7" cy="7" r="1.2"/><circle cx="7" cy="11.5" r="1.2"/></svg>';
const ICON_CHEVRON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7.5 10 12.5l5-5"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 10.5 8 14l7.5-8"/></svg>';
const ICON_REFRESH = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16.2 8.2A6.6 6.6 0 1 0 16.4 12"/><path d="M16.6 3.8v4.6h-4.6"/></svg>';
const ICON_CLIENT = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3" y="5.5" width="14" height="9" rx="1.5"/><path d="M6.5 14.5V17M10 14.5V17M13.5 14.5V17"/></svg>';
const ICON_LINK = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M8.5 11.5a3.2 3.2 0 0 0 4.5 0l2.4-2.4a3.2 3.2 0 0 0-4.5-4.5L9.7 5.8"/><path d="M11.5 8.5a3.2 3.2 0 0 0-4.5 0L4.6 10.9a3.2 3.2 0 0 0 4.5 4.5l1.2-1.2"/></svg>';
const ICON_SWAP = '<svg viewBox="0 0 20 20" fill="none" stroke="#3b82f6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h12l-2.6-2.6M17 13H5l2.6 2.6"/></svg>';
const ICON_DOWN = '<svg viewBox="0 0 20 20" fill="none" stroke="#67b279" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3v11M6 10l4 4 4-4M4 17h12"/></svg>';
const ICON_UP = '<svg viewBox="0 0 20 20" fill="none" stroke="#e9653a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14V3M6 7l4-4 4 4M4 17h12"/></svg>';
const ICON_V4 = '<img class="nd-stat-logo" alt="" src="data:image/png;base64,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">';
const ICON_V6 = '<img class="nd-stat-logo" alt="" src="data:image/png;base64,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">';
const ICON_CONN = '<svg viewBox="0 0 20 20" fill="none" stroke="#7f7f7f" stroke-width="1.6" stroke-linecap="round"><path d="M8.5 11.5a3.2 3.2 0 0 0 4.5 0l2.4-2.4a3.2 3.2 0 0 0-4.5-4.5L9.7 5.8"/><path d="M11.5 8.5a3.2 3.2 0 0 0-4.5 0L4.6 10.9a3.2 3.2 0 0 0 4.5 4.5l1.2-1.2"/></svg>';
const ICON_CLOCK = '<svg viewBox="0 0 20 20" fill="none" stroke="#6b7280" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="M10 5.8V10l2.8 1.8"/></svg>';
const ICON_SORT = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4.5v11M3.5 12.5l3 3 3-3M13.5 15.5v-11M10.5 7.5l3-3 3 3"/></svg>';
const ICON_ARROW_UP = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 15.5V4.5M5 9.5 10 4.5l5 5"/></svg>';
const ICON_ARROW_DOWN = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4.5v11M5 10.5l5 5 5-5"/></svg>';

/* 各排行卡片排序定义：type 'num' 数值 / 'str' 文本；dir 为选中该项时的默认方向 */
const SORT_DEFS = {
  clients: { def: { key: 'total', dir: 'desc' }, keys: [
    { key: 'total', label: '总流量', type: 'num', dir: 'desc' },
    { key: 'v4', label: 'IPv4流量', type: 'num', dir: 'desc' },
    { key: 'v6', label: 'IPv6流量', type: 'num', dir: 'desc' },
    { key: 'conns', label: '连接数', type: 'num', dir: 'desc' },
    { key: 'rx', label: '下行流量', type: 'num', dir: 'desc' },
    { key: 'tx', label: '上行流量', type: 'num', dir: 'desc' },
    { key: 'name', label: '客户端名称', type: 'str', dir: 'asc' }
  ] },
  proto: { def: { key: 'bytes', dir: 'desc' }, keys: [
    { key: 'bytes', label: '流量', type: 'num', dir: 'desc' },
    { key: 'conns', label: '连接数', type: 'num', dir: 'desc' },
    { key: 'name', label: '协议名称', type: 'str', dir: 'asc' }
  ] },
  conn: { def: { key: 'conns', dir: 'desc' }, keys: [
    { key: 'conns', label: '连接数', type: 'num', dir: 'desc' },
    { key: 'total', label: '流量', type: 'num', dir: 'desc' },
    { key: 'name', label: '客户端名称', type: 'str', dir: 'asc' }
  ] },
  active: { def: { key: 'lastSeen', dir: 'desc' }, keys: [
    { key: 'lastSeen', label: '最后在线', type: 'num', dir: 'desc' },
    { key: 'name', label: '客户端名称', type: 'str', dir: 'asc' }
  ] },
  rate: { def: { key: 'rate', dir: 'desc' }, keys: [
    { key: 'rate', label: '平均速率', type: 'num', dir: 'desc' },
    { key: 'total', label: '流量', type: 'num', dir: 'desc' },
    { key: 'name', label: '客户端名称', type: 'str', dir: 'asc' }
  ] }
};

const PROTO_COLORS = [ '#3b82f6', '#67b279', '#a870b2', '#e9653a', '#d58500', '#0e9aa7', '#c026d3', '#7f7f7f' ];

let H = {
  periods: [],
  period: 'today',
  data: null,
  allData: null,
  baseline: null,
  todayClients: null,
  lastSeen: null,
  daily: null,
  running: true,
  hosts: {},
  staticLeases: null,
  model: null,
  kpi: null,
  downRatio: 0.9,
  v4Ratio: 0.97,
  ipMap: {},
  refreshing: false,
  refreshMode: 'manual',
  refreshTimer: null,
  realtime: false,
  realtimeTimer: null,
  liveTick: 0,
  olderRows: null,
  olderSig: '',
  sort: {},
  clientMetric: 'total'   /* 客户端排行卡片展示列：total 总流量 / v4 IPv4流量 / v6 IPv6流量 */
};

const CLIENT_METRICS = {
  total: { key: 'total', label: '总流量', stat: 'total' },
  v4:    { key: 'v4', label: 'IPv4流量', stat: 'v4' },
  v6:    { key: 'v6', label: 'IPv6流量', stat: 'v6' }
};

let rootEl = null;
let menuBound = false;

/* ---------- 工具函数 ---------- */

function esc(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function pad2(n) { return (n < 10 ? '0' : '') + n; }

function ymd(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function todayStr() {
  return ymd(new Date());
}

function isRangePeriod(p) {
  return Object.prototype.hasOwnProperty.call(RANGE_DAYS, p);
}

function periodLabel(p) {
  if (p === 'today') return '今日';
  if (RANGE_DAYS[p]) return '最近 ' + RANGE_DAYS[p] + ' 天';
  return p + ' 起';
}

function periodOptions() {
  const opts = [
    { value: 'today', label: '今日' },
    { value: '3d', label: '最近 3 天' },
    { value: '7d', label: '最近 7 天' },
    { value: '30d', label: '最近 30 天' }
  ];
  for (const p of H.periods)
    opts.push({ value: p, label: p + ' 起' });
  return opts;
}

/* 刷新方式：默认手动刷新，可选定时自动刷新（毫秒） */
const REFRESH_MODES = [
  { value: 'manual', label: '手动刷新', ms: 0 },
  { value: '30s', label: '30秒自动刷新', ms: 30000 },
  { value: '60s', label: '1分钟自动刷新', ms: 60000 },
  { value: '300s', label: '5分钟自动刷新', ms: 300000 }
];

/* 实时刷新间隔（毫秒） */
const LIVE_REFRESH_MS = 2000;

function refreshModeDef(v) {
  for (const m of REFRESH_MODES)
    if (m.value === v) return m;
  return REFRESH_MODES[0];
}

function fmtParts(bytes, fixed2) {
  bytes = Math.max(0, Number(bytes) || 0);
  const units = [ 'B', 'KB', 'MB', 'GB', 'TB' ];
  let i = 0, v = bytes;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  /* fixed2：顶部指标卡使用，固定保留两位小数（进位到 1024 时自动升一级单位） */
  if (fixed2) {
    let num = v.toFixed(2);
    while (Number(num) >= 1024 && i < units.length - 1) {
      v /= 1024; i++;
      num = v.toFixed(2);
    }
    return { num: num, unit: units[i] };
  }
  let num;
  if (i === 0) num = String(Math.round(v));
  else if (v >= 100) num = v.toFixed(0);
  else if (v >= 10) num = v.toFixed(2).replace(/\.?0+$/, '');
  else num = v.toFixed(2);
  return { num: num, unit: units[i] };
}

function fmtBytes(b) {
  const p = fmtParts(b);
  return p.num + ' ' + p.unit;
}

/* 固定两位小数的流量文本（顶部指标卡迷你折线提示用） */
function fmtBytes2(b) {
  const p = fmtParts(b, true);
  return p.num + ' ' + p.unit;
}

function fmtRate(bytesPerSec) {
  bytesPerSec = Math.max(0, Number(bytesPerSec) || 0);
  if (bytesPerSec < 1024) return Math.round(bytesPerSec) + ' B/s';
  const p = fmtParts(bytesPerSec);
  return p.num + ' ' + p.unit + '/s';
}

/* 大数字以 K / M / B（千 / 百万 / 十亿）为单位缩写，小于 1000 时显示整数 */
function fmtInt(n) {
  n = Math.max(0, Number(n) || 0);
  const units = [ '', 'K', 'M', 'B', 'T' ];
  let i = 0, v = n;
  while (v >= 1000 && i < units.length - 1) { v /= 1000; i++; }
  if (i === 0) return String(Math.round(v));
  let num;
  if (v >= 100) num = v.toFixed(0);
  else if (v >= 10) num = v.toFixed(2).replace(/\.?0+$/, '');
  else num = v.toFixed(2);
  return num + units[i];
}

function pctStr(ratio) {
  ratio = Math.max(0, Math.min(1, Number(ratio) || 0));
  const v = ratio * 100;
  if (v >= 10 || v === 0) return Math.round(v) + '%';
  return v.toFixed(1).replace(/\.0$/, '') + '%';
}

/* 顶部指标卡百分比：统一保留两位小数，成对项目按互补取整保证合计恰为 100.00% */
function pctHundredthsStr(hundredths) {
  hundredths = Math.max(0, Math.min(10000, Math.round(Number(hundredths) || 0)));
  return (hundredths / 100).toFixed(2) + '%';
}

function splitPctHundredths(part, total) {
  if (!(total > 0)) return [ 0, 0 ];
  const first = Math.max(0, Math.min(10000, Math.round(part / total * 10000)));
  return [ first, 10000 - first ];
}

function fmtAgo(ts, now) {
  if (!ts) return '—';
  const d = Math.max(0, now - Number(ts));
  if (d < 60) return '刚刚';
  if (d < 3600) return Math.floor(d / 60) + ' 分钟前';
  if (d < 86400) return Math.floor(d / 3600) + ' 小时前';
  if (d < 86400 * 30) return Math.floor(d / 86400) + ' 天前';
  const dt = new Date(Number(ts) * 1000);
  return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
}

function fmtDateTime(ts) {
  if (!ts) return '—';
  const d = new Date(Number(ts) * 1000);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' +
    pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
}

function protoColor(name) {
  if (!name || name === '未知') return '#9aa1ab';
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return PROTO_COLORS[h % PROTO_COLORS.length];
}

function sparkSvg(vals, color, gid, key) {
  const w = 240, h = 40, padT = 4, padB = 2;
  const n = vals ? vals.length : 0;
  /* null 表示该采样点无数据（例如在线客户端曲线升级前的小时/天），跳过不画，也不按 0 处理 */
  const valid = [];
  for (let i = 0; i < n; i++) {
    const v = vals[i];
    if (v !== null && v !== undefined && isFinite(Number(v))) valid.push(i);
  }
  let body;
  if (n >= 2 && valid.length === 1) {
    /* 只有一个有效采样点（例如今日首个有在线数据的时段）：只画一个圆点，不连成线 */
    const x = valid[0] * w / (n - 1);
    body = '<circle cx="' + x.toFixed(1) + '" cy="' + (h / 2).toFixed(1) + '" r="2.2" fill="' + color + '"/>';
  } else if (n < 2 || valid.length < 2) {
    const y = h - padB;
    body = '<path d="M0,' + y + ' L' + w + ',' + y + '" fill="none" stroke="' + color + '" stroke-width="1.4" stroke-opacity=".45"/>';
  } else {
    let min = Infinity, max = -Infinity;
    for (const i of valid) {
      const v = Number(vals[i]);
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const span = (max - min) || 1;
    const px = function(i) { return i * w / (n - 1); };
    const py = function(v) { return h - padB - (Number(v) - min) / span * (h - padT - padB); };
    let d = '', open = false;
    for (let i = 0; i < n; i++) {
      const v = vals[i];
      if (v === null || v === undefined || !isFinite(Number(v))) { open = false; continue; }
      d += (open ? 'L' : 'M') + px(i).toFixed(1) + ',' + py(v).toFixed(1) + ' ';
      open = true;
    }
    d = d.trim();
    const x0 = px(valid[0]), x1 = px(valid[valid.length - 1]);
    const area = d + ' L' + x1.toFixed(1) + ',' + h + ' L' + x0.toFixed(1) + ',' + h + ' Z';
    body = '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + color + '" stop-opacity=".18"/>' +
      '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
      '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.6" ' +
      'stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';
  }
  return '<div class="nd-spark-wrap" data-spark="' + esc(key || '') + '" style="--nd-dot:' + color + '">' +
    '<svg class="nd-spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' + body + '</svg>' +
    '<span class="nd-spark-dot"></span>' +
  '</div>';
}

/* ---------- 数据加载 ---------- */

function getAction(args) {
  return L.resolveDefault(fs.exec_direct(ACTION, args, 'json'), null);
}

/* ---------- 静态地址分配（/etc/config/dhcp config host） ----------
 * 只统计静态分配了地址的客户端，未分配静态地址的客户端不收集。
 * 未配置任何静态分配时不做过滤（与「详细统计」页面口径一致）。 */
function parseStaticLeaseList(text) {
  const out = [];
  let cur = null;
  for (let raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line || line.charAt(0) === '#') continue;
    if (/^config\s+host\b/.test(line)) {
      cur = { name: '', ips: [], macs: [] };
      out.push(cur);
      continue;
    }
    if (/^config\s+/.test(line)) { cur = null; continue; }
    if (!cur) continue;
    const m = line.match(/^(?:option|list)\s+(name|ip|mac)\s+(.*)$/);
    if (!m) continue;
    for (const tok of (m[2].match(/'[^']*'|"[^"]*"|\S+/g) || [])) {
      const v = tok.replace(/^['"]|['"]$/g, '').trim();
      if (!v) continue;
      if (m[1] === 'name') cur.name = v;
      else if (m[1] === 'ip') cur.ips.push(v.toLowerCase());
      else cur.macs.push(v.toUpperCase());
    }
  }
  return out.filter(function(e) { return e.ips.length || e.macs.length; });
}

function loadStaticLeases() {
  return L.resolveDefault(uci.load('dhcp'), null).then(function() {
    let list = [];
    try {
      for (const sec of (uci.sections('dhcp', 'host') || [])) {
        const e = { name: sec.name || '', ips: [], macs: [] };
        for (const ip of [].concat(sec.ip || []).join(' ').toLowerCase().split(/\s+/))
          if (ip) e.ips.push(ip);
        for (const mac of [].concat(sec.mac || []).join(' ').toLowerCase().split(/\s+/))
          if (mac) e.macs.push(mac.toUpperCase());
        if (e.ips.length || e.macs.length) list.push(e);
      }
    } catch (e) { list = []; }
    if (list.length) return list;
    return L.resolveDefault(fs.read('/etc/config/dhcp'), '').then(parseStaticLeaseList);
  }).then(function(list) {
    if (!list || !list.length) { H.staticLeases = null; return; }
    list.forEach(function(e, i) {
      e.id = 'lease:' + i;
      e.ipv4 = '';
      for (const ip of e.ips) {
        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) { e.ipv4 = ip; break; }
      }
    });
    H.staticLeases = list;
  }).catch(function() { H.staticLeases = null; });
}

/* 静态租约作用域：以租约里的 IP / MAC 为种子，把同一台设备的多块网卡、
 * IPv4 与 IPv6 地址按「流量记录 / 主机提示里的 IP↔MAC 关联」连通扩散，
 * 返回 MAC→租约、IP→租约 的映射；不在白名单里的记录直接跳过。 */
function buildStaticScope(leases, hostMap, scopeRows) {
  const macEntry = {}, ipEntry = {};
  for (const e of leases) {
    for (const mac of e.macs) if (!macEntry[mac]) macEntry[mac] = e;
    for (const ip of e.ips) if (!ipEntry[ip]) ipEntry[ip] = e;
  }
  const bind = function(mac, ip) {
    const mk = String(mac || '').toUpperCase();
    const ik = String(ip || '').toLowerCase();
    if (!mk || !ik) return false;
    const e = macEntry[mk] || ipEntry[ik];
    if (!e) return false;
    let changed = false;
    if (!macEntry[mk]) { macEntry[mk] = e; changed = true; }
    if (!ipEntry[ik]) { ipEntry[ik] = e; changed = true; }
    return changed;
  };
  for (let round = 0; round < 16; round++) {
    let changed = false;
    for (const row of scopeRows) {
      if (bind(row.mac, row.ip)) changed = true;
    }
    for (const mac in hostMap) {
      const h = hostMap[mac] || {};
      for (const ip of [].concat(h.ipv4 || [], h.ipv6 || []))
        if (bind(mac, ip)) changed = true;
    }
    if (!changed) break;
  }
  return {
    macEntry: macEntry,
    ipEntry: ipEntry,
    entryOf: function(mac, ip) {
      return macEntry[String(mac || '').toUpperCase()] || ipEntry[String(ip || '').toLowerCase()] || null;
    }
  };
}

function loadHosts() {
  return L.resolveDefault(network.getHostHints(), null).then(function(res) {
    const hosts = {};
    if (res && typeof res.getMACHints === 'function') {
      try {
        for (const hint of res.getMACHints()) {
          const mac = String(hint[0] || '').toUpperCase();
          if (!mac) continue;
          hosts[mac] = {
            name: (res.getHostnameByMACAddr ? res.getHostnameByMACAddr(hint[0]) : '') || '',
            ipv4: (res.getIPAddrByMACAddr ? res.getIPAddrByMACAddr(hint[0]) : '') || '',
            ipv6: (res.getIP6AddrByMACAddr ? res.getIP6AddrByMACAddr(hint[0]) : '') || ''
          };
        }
      } catch (e) { /* ignore */ }
    }
    H.hosts = hosts;
  });
}

/* 全部历史汇总数据：当前实时库（download 不带 -t，含最新周期全部实时数据）+ 更早的历史周期库 */
function mergeOlderRows(base) {
  const cols = (base && base.columns) || [];
  const rows = Array.isArray(base && base.data) ? base.data.slice() : [];
  if (Array.isArray(H.olderRows) && H.olderRows.length)
    return { columns: cols, data: rows.concat(H.olderRows) };
  return { columns: cols, data: rows };
}

function loadAllData(periods, base) {
  const list = (Array.isArray(periods) ? periods.slice() : []).sort();
  const latest = list.length ? list[list.length - 1] : '';
  const older = list.filter(function(p) { return p && p !== latest; });
  if (!older.length) {
    H.allData = base;
    H.olderRows = [];
    H.olderSig = '';
    return Promise.resolve();
  }
  /* 更早的历史周期不会再变化：周期列表不变时复用已缓存的历史行，避免实时刷新反复读取 */
  const sig = older.join(',');
  if (H.olderSig === sig && Array.isArray(H.olderRows)) {
    H.allData = mergeOlderRows(base);
    return Promise.resolve();
  }
  return Promise.all(older.map(function(p) {
    return getAction([ 'download', '-t', p, '-g', 'family,mac,ip,layer7', '-o', '-rx_bytes,-tx_bytes' ]).catch(function() { return null; });
  })).then(function(res) {
    const cols = base.columns || [];
    const olderRows = [];
    for (const r of res) {
      if (r && Array.isArray(r.columns) && Array.isArray(r.data))
        olderRows.push.apply(olderRows, r.data);
    }
    H.olderRows = olderRows;
    H.olderSig = sig;
    H.allData = { columns: cols, data: (Array.isArray(base.data) ? base.data.slice() : []).concat(olderRows) };
  });
}

/* 实时刷新：只拉取会实时变化的数据（流量明细 / 今日基线 / 状态 / 今日客户端），
 * 较慢的 last-seen 与 daily-history 降低频率；历史周期数据沿用缓存 */
function loadLive() {
  const tick = (H.liveTick = (H.liveTick || 0) + 1);
  const wantSeen = tick === 1 || tick % 5 === 1;
  const wantDaily = tick === 1 || tick % 15 === 1;
  return Promise.all([
    getAction([ 'today-baseline' ]),
    getAction([ 'download', '-g', 'family,mac,ip,layer7', '-o', '-rx_bytes,-tx_bytes' ]),
    getAction([ 'status' ]),
    getAction([ 'today-clients' ]),
    wantSeen ? getAction([ 'last-seen' ]) : Promise.resolve(null),
    wantDaily ? getAction([ 'daily-history' ]) : Promise.resolve(null)
  ]).then(function(v) {
    H.baseline = v[0];
    H.data = (v[1] && Array.isArray(v[1].columns)) ? v[1] : { columns: [], data: [] };
    computeRatios(H.data);
    H.running = v[2] ? !!v[2].running : true;
    if (L.isObject(v[3]) && L.isObject(v[3].clients))
      H.todayClients = v[3];
    if (v[4])
      H.lastSeen = v[4];
    if (v[5])
      H.daily = v[5];
    H.allData = mergeOlderRows(H.data);
    return wantSeen ? loadHosts() : null;
  });
}

function loadAll() {
  return Promise.all([
    getAction([ 'periods' ]),
    getAction([ 'today-baseline' ]),
    getAction([ 'last-seen' ]),
    getAction([ 'daily-history' ]),
    getAction([ 'download', '-g', 'family,mac,ip,layer7', '-o', '-rx_bytes,-tx_bytes' ]),
    getAction([ 'status' ]),
    loadHosts(),
    getAction([ 'today-clients' ]),
    loadStaticLeases()
  ]).then(function(v) {
    H.periods = (v[0] && Array.isArray(v[0].periods)) ? v[0].periods : [];
    H.baseline = v[1];
    H.lastSeen = v[2];
    H.daily = v[3];
    H.data = (v[4] && Array.isArray(v[4].columns)) ? v[4] : { columns: [], data: [] };
    computeRatios(H.data);
    H.allData = H.data;
    H.running = v[5] ? !!v[5].running : true;
    if (L.isObject(v[7]) && L.isObject(v[7].clients))
      H.todayClients = v[7];
    if (H.period !== 'today' && !isRangePeriod(H.period) && H.periods.indexOf(H.period) < 0)
      H.period = 'today';
    return loadAllData(H.periods, H.data);
  });
}

/* 今日各主机明细（客户端弹窗「今日」列用） */
function loadTodayClients() {
  return getAction([ 'today-clients' ]).then(function(res) {
    if (L.isObject(res) && L.isObject(res.clients))
      H.todayClients = res;
  });
}

/* 从当前下载明细里提取 下载/上传 占比、IPv4/IPv6 占比与 MAC→IP 映射，供多日区间估算 */
function computeRatios(src) {
  const col = {};
  (src.columns || []).forEach(function(c, i) { col[c] = i; });
  let rx = 0, tx = 0, v4 = 0, v6 = 0;
  const ipMap = {};
  for (const row of (src.data || [])) {
    const r = Number(row[col.rx_bytes]) || 0;
    const t = Number(row[col.tx_bytes]) || 0;
    rx += r; tx += t;
    if ((Number(row[col.family]) || 4) === 6) v6 += r + t; else v4 += r + t;
    const mac = String(row[col.mac] || '').toUpperCase();
    const ip = String(row[col.ip] || '');
    if (mac && ip && ip.indexOf(':') < 0) {
      if (!ipMap[mac] || ipMap[mac].indexOf(':') >= 0) ipMap[mac] = ip;
    } else if (mac && ip && !ipMap[mac]) {
      ipMap[mac] = ip;
    }
  }
  H.downRatio = (rx + tx) > 0 ? rx / (rx + tx) : 0.9;
  H.v4Ratio = (v4 + v6) > 0 ? v4 / (v4 + v6) : 0.97;
  H.ipMap = ipMap;
}

function loadPeriodData(period) {
  const args = [ 'download', '-g', 'family,mac,ip,layer7', '-o', '-rx_bytes,-tx_bytes' ];
  if (period !== 'today')
    args.push('-t', period);
  return getAction(args).then(function(res) {
    H.data = (res && Array.isArray(res.columns)) ? res : { columns: [], data: [] };
  });
}

/* 每日历史 + 今日按小时快照（折线图与多日区间聚合用） */
function loadDaily() {
  return getAction([ 'daily-history' ]).then(function(res) {
    if (res && Array.isArray(res.days))
      H.daily = res;
  });
}

/* ---------- 数据计算 ---------- */

function computeModel(period) {
  const P = period || P;
  const isAll = P === 'all';
  const isToday = P === 'today';
  const isRange = isRangePeriod(P);
  const src = (isAll ? H.allData : H.data) || { columns: [], data: [] };
  const col = {};
  (src.columns || []).forEach(function(c, i) { col[c] = i; });
  const now = Math.floor(Date.now() / 1000);
  const today = todayStr();

  /* 今日基线：仅当基线日期为今天且不是月初（周期已清零）时生效 */
  let base = {}, baseConns = {}, base4 = {}, base6 = {};
  const bl = H.baseline;
  if (isToday && L.isObject(bl) && bl.date === today && String(bl.date).substr(8, 2) !== '01') {
    base = bl.base || {};
    baseConns = bl.conns || {};
    base4 = bl.base4 || {};
    base6 = bl.base6 || {};
  }

  /* 今日各主机明细：今日总流量 / IPv4 / IPv6 / 上行 / 下行（不随所选周期变化） */
  const todayMap = {};
  let hasTodayMap = false;
  if (L.isObject(H.todayClients) && H.todayClients.date === today && L.isObject(H.todayClients.clients)) {
    hasTodayMap = true;
    for (const mac in H.todayClients.clients) {
      const x = H.todayClients.clients[mac];
      if (!x) continue;
      todayMap[String(mac).toUpperCase()] = {
        t: Number(x.t) || 0,
        v4: Number(x.v4) || 0,
        v6: Number(x.v6) || 0,
        rx: Number(x.rx) || 0,
        tx: Number(x.tx) || 0,
        c: Number(x.c) || 0
      };
    }
  }

  function scaled(raw, b) {
    raw = Math.max(0, Number(raw) || 0);
    b = Number(b) || 0;
    return (b > 0 && raw < b) ? raw : Math.max(0, raw - b);
  }

  const macs = {};
  const protos = {};
  const rows = Array.isArray(src.data) ? src.data : [];
  let rangeConns = 0, rangeHasFamily = false;

  /* 静态分配白名单：配置了静态租约时只统计租约内的客户端（未分配静态地址的不收集；
   * 同一设备的多块网卡 / IPv4 / IPv6 按租约合并），未配置时不过滤 */
  const leaseFilterOn = !!(H.staticLeases && H.staticLeases.length);
  let leaseScope = null;
  if (leaseFilterOn) {
    const scopeRows = [];
    for (const srcObj of [ H.data, H.allData ]) {
      if (!srcObj || !Array.isArray(srcObj.columns) || !Array.isArray(srcObj.data)) continue;
      const sc = {};
      srcObj.columns.forEach(function(c, i) { sc[c] = i; });
      for (const r of srcObj.data) {
        if (r[sc.mac] && r[sc.ip]) scopeRows.push({ mac: r[sc.mac], ip: r[sc.ip] });
      }
    }
    for (const mac in todayMap) scopeRows.push({ mac: mac, ip: H.ipMap[mac] || '' });
    leaseScope = buildStaticScope(H.staticLeases, H.hosts, scopeRows);
  }

  if (isRange) {
    /* 最近 N 天：由 daily-history 逐日明细聚合
     * breakdown: [mac, bytes, conns, v4, v6]；protocols: [name, bytes, conns] */
    const n = RANGE_DAYS[P];
    const startD = new Date();
    startD.setHours(0, 0, 0, 0);
    startD.setDate(startD.getDate() - (n - 1));
    const startStr = ymd(startD);
    const allDays = (L.isObject(H.daily) && Array.isArray(H.daily.days)) ? H.daily.days : [];
    for (const d of allDays) {
      if (!d || !d.date || d.date < startStr || d.date > today)
        continue;
      if (d.conns !== null && d.conns !== undefined)
        rangeConns += Number(d.conns) || 0;
      if (Array.isArray(d.breakdown)) {
        for (const x of d.breakdown) {
          if (!Array.isArray(x)) continue;
          const mac = String(x[0] || '').toUpperCase();
          if (!mac || mac === '00:00:00:00:00:00') continue;
          if (leaseFilterOn && !leaseScope.entryOf(mac, H.ipMap[mac] || '')) continue;
          const bytes = Number(x[1]) || 0;
          const cn = Number(x[2]) || 0;
          const b4 = x.length > 3 ? Number(x[3]) || 0 : 0;
          const b6 = x.length > 4 ? Number(x[4]) || 0 : 0;
          if (x.length > 3) rangeHasFamily = true;
          if (!macs[mac])
            macs[mac] = { mac: mac, rx: 0, tx: 0, conns: 0, v4: 0, v6: 0, ip: '', ip4: '', ipBytes: 0 };
          const m = macs[mac];
          m.rx += bytes;
          m.conns += cn;
          m.v4 += b4;
          m.v6 += b6;
          const ipm = H.ipMap[mac] || '';
          if (ipm && ipm.indexOf(':') < 0 && !m.ip4) m.ip4 = ipm;
          if (bytes > m.ipBytes) { m.ipBytes = bytes; m.ip = ipm; }
        }
      }
      if (Array.isArray(d.protocols)) {
        for (const p of d.protocols) {
          if (!Array.isArray(p) || !p[0]) continue;
          const name = (p[0] === 'other' || p[0] === '') ? '未知' : String(p[0]);
          if (!protos[name])
            protos[name] = { name: name, bytes: 0, conns: 0 };
          protos[name].bytes += Number(p[1]) || 0;
          protos[name].conns += Number(p[2]) || 0;
        }
      }
    }
  } else {
    for (const row of rows) {
      const mac = String(row[col.mac] || '').toUpperCase();
      if (!mac || mac === '00:00:00:00:00:00')
        continue;
      const fam = Number(row[col.family]) || 4;
      const rx = Number(row[col.rx_bytes]) || 0;
      const tx = Number(row[col.tx_bytes]) || 0;
      const conns = Number(row[col.conns]) || 0;
      const ip = String(row[col.ip] || '');
      if (leaseFilterOn) {
        const ent = leaseScope.entryOf(mac, ip);
        if (!ent) continue;
      }
      const l7 = row[col.layer7];
      const proto = (l7 === null || l7 === undefined || l7 === '' || l7 === 'other') ? '未知' : String(l7);

      if (!macs[mac])
        macs[mac] = { mac: mac, rx: 0, tx: 0, conns: 0, v4: 0, v6: 0, ip: '', ip4: '', ipBytes: 0 };
      const m = macs[mac];
      m.rx += rx;
      m.tx += tx;
      m.conns += conns;
      if (fam === 6) {
        m.v6 += rx + tx;
      } else {
        m.v4 += rx + tx;
        if (ip && ip.indexOf(':') < 0 && !m.ip4) m.ip4 = ip;
      }
      if (rx + tx > m.ipBytes) { m.ipBytes = rx + tx; m.ip = ip; }

      if (!protos[proto])
        protos[proto] = { name: proto, bytes: 0, conns: 0 };
      protos[proto].bytes += rx + tx;
      protos[proto].conns += conns;
    }
  }

  let totalRaw = 0, totalToday = 0;
  let down = 0, up = 0, v4 = 0, v6 = 0, conns = 0;

  for (const mac in macs) {
    const m = macs[mac];
    m.raw = m.rx + m.tx;
    totalRaw += m.raw;

    if (isToday) {
      const b = Number(base[mac]) || 0;
      m.total = (b > 0 && m.raw < b) ? m.raw : Math.max(0, m.raw - b);
      const f = m.raw > 0 ? m.total / m.raw : 0;
      m.rxT = m.rx * f;
      m.txT = m.tx * f;
      if (base4[mac] !== undefined || base6[mac] !== undefined) {
        m.v4T = scaled(m.v4, base4[mac]);
        m.v6T = scaled(m.v6, base6[mac]);
      } else {
        m.v4T = m.v4 * f;
        m.v6T = m.v6 * f;
      }
      m.connsT = scaled(m.conns, baseConns[mac]);
    } else if (isRange) {
      m.total = m.raw;
      const dr = H.downRatio >= 0 && H.downRatio <= 1 ? H.downRatio : 0.9;
      m.rxT = m.raw * dr;
      m.txT = m.raw * (1 - dr);
      if (rangeHasFamily) {
        m.v4T = m.v4;
        m.v6T = m.v6;
      } else {
        const vr = H.v4Ratio >= 0 && H.v4Ratio <= 1 ? H.v4Ratio : 0.97;
        m.v4T = m.raw * vr;
        m.v6T = m.raw * (1 - vr);
      }
      m.connsT = m.conns;
    } else {
      m.total = m.raw;
      m.rxT = m.rx;
      m.txT = m.tx;
      m.v4T = m.v4;
      m.v6T = m.v6;
      m.connsT = m.conns;
    }
    totalToday += m.total;
    down += m.rxT;
    up += m.txT;
    v4 += m.v4T;
    v6 += m.v6T;
    conns += m.connsT;
  }
  if (isRange && conns <= 0 && rangeConns > 0)
    conns = rangeConns;

  /* 协议排行：今日按整体今日/原始比例缩放流量 */
  const factor = totalRaw > 0 ? totalToday / totalRaw : 0;
  const protoList = [];
  for (const name in protos) {
    const p = protos[name];
    const bytes = isToday ? p.bytes * factor : p.bytes;
    if (bytes > 0)
      protoList.push({ name: p.name, bytes: bytes, conns: p.conns });
  }
  protoList.sort(function(a, b) { return b.bytes - a.bytes; });

  /* 各协议今日流量：取 daily-history 今日行的 protocols（与首页今日口径一致），缺失时今日周期用当前值兜底 */
  const todayProto = {};
  const dailyDays = (L.isObject(H.daily) && Array.isArray(H.daily.days)) ? H.daily.days : [];
  for (const d of dailyDays) {
    if (!d || d.date !== today || !Array.isArray(d.protocols))
      continue;
    for (const pp of d.protocols) {
      if (!Array.isArray(pp) || !pp[0])
        continue;
      const nm = (pp[0] === 'other' || pp[0] === '') ? '未知' : String(pp[0]);
      todayProto[nm] = (todayProto[nm] || 0) + (Number(pp[1]) || 0);
    }
    break;
  }
  const hasTodayProto = Object.keys(todayProto).length > 0;
  for (const p of protoList) {
    /* 今日周期当前列表本身就是今日流量，直接取当前值保证两列一致；其他周期取今日协议明细 */
    p.today = isToday ? p.bytes : (hasTodayProto ? (todayProto[p.name] || 0) : 0);
  }

  /* 在线状态：优先使用 last-seen 采样得到的在线主机名单（online / onlineAt），
   * 旧版后端没有该字段时退回「5 分钟内活跃」判断 */
  const lastSeenHosts = (L.isObject(H.lastSeen) && L.isObject(H.lastSeen.hosts)) ? H.lastSeen.hosts : {};
  const updated = (L.isObject(H.lastSeen) && Number(H.lastSeen.updated)) ? Number(H.lastSeen.updated) : now;
  const onlineAt = (L.isObject(H.lastSeen) && Number(H.lastSeen.onlineAt)) ? Number(H.lastSeen.onlineAt) : 0;
  const onlineArr = (L.isObject(H.lastSeen) && Array.isArray(H.lastSeen.online)) ? H.lastSeen.online : null;
  const onlineSet = {};
  let useOnlineSet = false;
  if (onlineArr && onlineAt > 0 && updated >= onlineAt && (updated - onlineAt) <= 180) {
    useOnlineSet = true;
    for (const om of onlineArr) {
      const mac = String(om || '').toUpperCase();
      if (mac) onlineSet[mac] = true;
    }
  }
  function macOnline(mac) {
    if (useOnlineSet)
      return !!onlineSet[String(mac || '').toUpperCase()];
    return (seenMacs[mac] || 0) > 0 && (seenMacs[mac] || 0) >= updated - ONLINE_WINDOW;
  }
  let online = 0;
  let hostCount = 0;
  const seenMacs = {};
  for (const k in lastSeenHosts) {
    const mac = String(k).toUpperCase();
    const ts = Number(lastSeenHosts[k]) || 0;
    seenMacs[mac] = ts;
  }
  if (useOnlineSet) {
    for (const mac in onlineSet) {
      if (!(mac in seenMacs)) seenMacs[mac] = 0;
    }
  }
  hostCount = Object.keys(seenMacs).length;
  /* 历史同时在线客户端数峰值（由 last-seen 后端记录并持久化），至少不小于当前在线数 */
  const peakRaw = (L.isObject(H.lastSeen) && Number(H.lastSeen.peak)) ? Number(H.lastSeen.peak) : 0;
  let peakOnline = peakRaw > online ? peakRaw : online;

  /* 周期时长 */
  let periodStart;
  if (isAll) {
    /* 全部汇总：起始时间取最早的历史周期与每日历史中最早一天 */
    let st = now;
    const ps = (Array.isArray(H.periods) ? H.periods.slice().sort() : []);
    if (ps.length) {
      const t = new Date(ps[0] + 'T00:00:00').getTime() / 1000;
      if (isFinite(t)) st = Math.min(st, t);
    }
    const dd = (L.isObject(H.daily) && Array.isArray(H.daily.days)) ? H.daily.days : [];
    for (const d of dd) {
      if (!d || !d.date) continue;
      const t = new Date(d.date + 'T00:00:00').getTime() / 1000;
      if (isFinite(t) && t < st) st = t;
    }
    periodStart = st;
  } else if (isToday) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    periodStart = d.getTime() / 1000;
  } else if (isRange) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (RANGE_DAYS[P] - 1));
    periodStart = d.getTime() / 1000;
  } else {
    periodStart = new Date(P + 'T00:00:00').getTime() / 1000;
  }
  const periodSecs = Math.max(60, now - periodStart);

  /* 主机信息 */
  function hostInfo(mac, fallbackIp) {
    const h = H.hosts[mac] || {};
    const fb = String(fallbackIp || '');
    return {
      name: h.name || '',
      ip: h.ipv4 || (fb.indexOf(':') < 0 ? fb : '') || '',
      ipv6: h.ipv6 || ''
    };
  }

  /* 客户端列表：
   * - 配置了静态地址分配时只统计静态租约内的客户端，其他非静态客户端不收集；
   *   同一静态租约的多块网卡 / IPv4 / IPv6 合并为一个客户端，显示与排序以 IPv4 为准；
   * - 未配置静态租约时按 IPv4（无 IPv4 时按 MAC）合并同一客户端的 IPv4/IPv6 流量。 */
  function hostNameOf(mac, entry) {
    const h = H.hosts[mac] || {};
    return h.name || (entry && entry.name) || '';
  }
  function clientIpOf(mac, m, entry) {
    const h = H.hosts[mac] || {};
    const mi = m ? (m.ip4 || (m.ip && m.ip.indexOf(':') < 0 ? m.ip : '')) : '';
    if (entry && entry.ipv4) return entry.ipv4;
    if (h.ipv4) return h.ipv4;
    if (mi) return mi;
    if (entry && entry.ips.length) return entry.ips[0];
    return (m && m.ip) || '';
  }
  const clientMap = {};
  const clients = [];
  for (const mac in macs) {
    const m = macs[mac];
    if (m.total <= 0 && m.connsT <= 0)
      continue;
    const entry = leaseFilterOn ? leaseScope.entryOf(mac, m.ip4 || m.ip) : null;
    if (leaseFilterOn && !entry)
      continue;
    const hi = hostInfo(mac, m.ip);
    const ip = clientIpOf(mac, m, entry);
    const key = entry ? entry.id : (ip && ip.indexOf(':') < 0 ? 'ip:' + ip : 'mac:' + mac);
    let c = clientMap[key];
    if (!c) {
      c = clientMap[key] = {
        key: key,
        mac: mac,
        macs: [],
        ip: ip,
        name: '',
        nameBytes: -1,
        entryName: entry ? entry.name : '',
        total: 0,
        rx: 0,
        tx: 0,
        v4: 0,
        v6: 0,
        tTotal: 0,
        tV4: 0,
        tV6: 0,
        tTx: 0,
        tRx: 0,
        tConns: 0,
        conns: 0,
        lastSeen: 0,
        online: false
      };
      clients.push(c);
    }
    if (mac && c.macs.indexOf(mac) < 0)
      c.macs.push(mac);
    const nm = hostNameOf(mac, entry);
    if (nm && m.total > c.nameBytes) {
      c.name = nm;
      c.nameBytes = m.total;
    }
    const ts = seenMacs[mac] || 0;
    c.total += m.total;
    c.rx += m.rxT;
    c.tx += m.txT;
    c.v4 += m.v4T;
    c.v6 += m.v6T;
    c.conns += m.connsT;
    const tm = todayMap[mac];
    if (tm) {
      c.tTotal += tm.t;
      c.tV4 += tm.v4;
      c.tV6 += tm.v6;
      c.tTx += tm.tx;
      c.tRx += tm.rx;
      c.tConns += tm.c;
    }
    if (ts > c.lastSeen)
      c.lastSeen = ts;
    if (macOnline(mac))
      c.online = true;
  }
  for (const c of clients) {
    if (!c.name && c.entryName) c.name = c.entryName;
  }

  /* 仅今日有流量、当前周期无记录的同客户端：今日明细并入同一客户端 */
  if (hasTodayMap) {
    const byKey = {};
    for (const c of clients) byKey[c.key] = c;
    for (const mac in todayMap) {
      const tm = todayMap[mac];
      const entry = leaseFilterOn ? leaseScope.entryOf(mac, H.ipMap[mac] || '') : null;
      if (leaseFilterOn && !entry)
        continue;
      const h = H.hosts[mac] || {};
      const ip = entry && entry.ipv4 ? entry.ipv4 : (h.ipv4 || H.ipMap[mac] || '');
      const key = entry ? entry.id : (ip && ip.indexOf(':') < 0 ? 'ip:' + ip : 'mac:' + mac);
      const c = byKey[key];
      if (!c) continue;
      if (c.macs.indexOf(mac) >= 0) continue;
      c.macs.push(mac);
      c.tTotal += tm.t;
      c.tV4 += tm.v4;
      c.tV6 += tm.v6;
      c.tTx += tm.tx;
      c.tRx += tm.rx;
      c.tConns += tm.c;
    }
  }

  /* 今日周期下若未取到今日明细接口，直接用当前周期数据兜底 */
  if (!hasTodayMap && isToday) {
    for (const c of clients) {
      c.tTotal = c.total;
      c.tV4 = c.v4;
      c.tV6 = c.v6;
      c.tTx = c.tx;
      c.tRx = c.rx;
      c.tConns = c.conns;
    }
  }

  const clientList = clients.filter(function(c) { return c.total > 0; })
    .sort(function(a, b) { return b.total - a.total; });
  const connList = clients.filter(function(c) { return c.conns > 0; })
    .sort(function(a, b) { return b.conns - a.conns; });
  const rateList = clients.filter(function(c) { return c.total > 0; })
    .map(function(c) {
      return Object.assign({}, c, { rate: c.total / periodSecs });
    })
    .sort(function(a, b) { return b.rate - a.rate; });

  /* 最近活跃客户端：来自 last-seen 全部主机；配置静态租约时只保留静态租约内的客户端，
   * 同一客户端的多块网卡 / IPv4 / IPv6 合并为一条并显示其 IPv4 地址 */
  const activeMap = {};
  const activeList = [];
  for (const mac in seenMacs) {
    const m = macs[mac];
    const entry = leaseFilterOn ? leaseScope.entryOf(mac, H.ipMap[mac] || (m ? (m.ip4 || m.ip) : '')) : null;
    if (leaseFilterOn && !entry)
      continue;
    const h = H.hosts[mac] || {};
    const rawIp = m ? (m.ip4 || m.ip) : (H.ipMap[mac] || h.ipv4 || h.ipv6 || '');
    const ip = entry && entry.ipv4 ? entry.ipv4 : (h.ipv4 || (m && m.ip4) || rawIp || '');
    const ts = seenMacs[mac];
    const key = entry ? entry.id : (ip && ip.indexOf(':') < 0 ? 'ip:' + ip : 'mac:' + mac);
    let c = activeMap[key];
    if (!c) {
      c = activeMap[key] = {
        key: key,
        mac: mac,
        macs: [],
        ip: ip,
        name: '',
        lastSeen: 0,
        online: false
      };
      activeList.push(c);
    }
    if (mac && c.macs.indexOf(mac) < 0)
      c.macs.push(mac);
    if (!c.name && (h.name || (entry && entry.name))) c.name = h.name || entry.name;
    if (ts > c.lastSeen)
      c.lastSeen = ts;
    if (macOnline(mac))
      c.online = true;
  }
  activeList.sort(function(a, b) {
    /* 在线主机始终排在离线主机之前，同为在线/离线时按最后在线时间倒序，时间相同按 IPv4 顺序 */
    if (!!a.online !== !!b.online) return a.online ? -1 : 1;
    const dt = (b.lastSeen || 0) - (a.lastSeen || 0);
    if (dt !== 0) return dt;
    return clientAddrCmp(a, b);
  });
  /* 在线客户端按「客户端」计数：静态租约模式下只统计租约内的客户端，同一客户端多网卡合并计 1 */
  online = activeList.filter(function(c) { return c.online; }).length;
  hostCount = activeList.length;
  if (online > peakOnline) peakOnline = online;

  /* 迷你折线：与所选周期联动，按「具体日期/小时」取数
   * - 今日：daily-history.hours（nlbwmon-today 每小时记录的今日累计快照），相邻相减得每小时增量
   * - 最近 N 天：按日期逐日取 daily-history，无数据的日期补 0
   * - 历史周期（月）：该月逐日取 daily-history，无数据的日期补 0 */
  const spark = { total: [], v4: [], v6: [], down: [], up: [], hosts: [], labels: [], tips: [] };
  const downRatio = totalToday > 0 ? down / totalToday : 0.9;
  const v4Ratio = totalToday > 0 ? v4 / totalToday : 0.97;
  const zeroV = { total: 0, v4: 0, v6: 0, down: 0, up: 0, hosts: 0 };
  const dayMap = {};
  const histDays = (L.isObject(H.daily) && Array.isArray(H.daily.days)) ? H.daily.days : [];
  for (const d of histDays) {
    if (d && d.date)
      dayMap[d.date] = d;
  }
  /* 在线客户端曲线：取后端 nlbwmon-lastseen 记录的真实同时在线数
   * （今日每小时最后一个采样值 hours —— 当前小时即最新采样值，与卡片数值一致；
   *   最近 N 天 / 历史月按天峰值 days；无采样记录的点为 null，不绘制也不按 0 处理）。
   * 旧版后端没有趋势字段时返回 undefined，退回到原 daily-history 活跃主机数 */
  const hasOnlineTrend = L.isObject(H.lastSeen) && (Array.isArray(H.lastSeen.hours) || L.isObject(H.lastSeen.days));
  const trendHours = (L.isObject(H.lastSeen) && Array.isArray(H.lastSeen.hours)) ? H.lastSeen.hours : null;
  const trendDays = (L.isObject(H.lastSeen) && L.isObject(H.lastSeen.days)) ? H.lastSeen.days : {};
  const onlineHour = function(h) {
    if (!hasOnlineTrend) return undefined;
    if (!trendHours || h < 0 || h >= trendHours.length) return null;
    const v = trendHours[h];
    if (v === null || v === undefined) return null;
    const n = Number(v);
    return isFinite(n) ? n : null;
  };
  const onlineDay = function(ds) {
    if (!hasOnlineTrend) return undefined;
    if (!(ds in trendDays)) return null;
    const v = trendDays[ds];
    if (v === null || v === undefined) return null;
    const n = Number(v);
    return isFinite(n) ? n : null;
  };
  const pushSpark = function(v, label, tip, hostVal) {
    spark.total.push(v.total);
    spark.v4.push(v.v4);
    spark.v6.push(v.v6);
    spark.down.push(v.down);
    spark.up.push(v.up);
    spark.hosts.push(hostVal === undefined ? v.hosts : hostVal);
    spark.labels.push(label || '');
    spark.tips.push(tip || label || '');
  };
  const dayVals = function(d) {
    const b = Number(d.bytes) || 0;
    let d4 = 0, d6 = 0, hasFam = false, hcount = 0;
    if (Array.isArray(d.breakdown)) {
      for (const x of d.breakdown) {
        if (!Array.isArray(x)) continue;
        if (Number(x[1]) > 0) hcount++;
        if (x.length >= 4 && x[3] !== null && x[3] !== undefined) { d4 += Number(x[3]) || 0; hasFam = true; }
        if (x.length >= 5 && x[4] !== null && x[4] !== undefined) { d6 += Number(x[4]) || 0; hasFam = true; }
      }
    }
    if (!hasFam) {
      d4 = b * v4Ratio;
      d6 = b * (1 - v4Ratio);
    }
    return {
      total: b, v4: d4, v6: d6,
      down: b * downRatio, up: b * (1 - downRatio),
      hosts: Number(d.hosts) || hcount
    };
  };

  if (isToday) {
    const snaps = {};
    const hours = (L.isObject(H.daily) && Array.isArray(H.daily.hours)) ? H.daily.hours : [];
    for (const h of hours) {
      if (h && h.h !== null && h.h !== undefined)
        snaps[Number(h.h)] = h;
    }
    const snapOf = function(h) {
      const s = snaps[h];
      if (!s) return null;
      return {
        total: Number(s.bytes) || 0,
        v4: Number(s.v4) || 0,
        v6: Number(s.v6) || 0,
        rx: Number(s.rx) || 0,
        tx: Number(s.tx) || 0,
        hosts: Number(s.hosts) || 0
      };
    };
    const curHour = new Date().getHours();
    const live = { total: totalToday, v4: v4, v6: v6, rx: down, tx: up, hosts: clientList.length };
    let prev = null;
    for (let h = 0; h <= curHour; h++) {
      const at = snapOf(h);
      if (at) prev = at;
      const end = (h === curHour) ? live : snapOf(h + 1);
      const label = pad2(h) + ':00';
      const tip = todayStr() + ' ' + label;
      if (!end) {
        pushSpark(zeroV, label, tip, onlineHour(h));
        continue;
      }
      if (!prev) {
        /* 当天首个快照之前的时段没有采样，不把之前累计误记到该小时 */
        pushSpark(zeroV, label, tip, onlineHour(h));
      } else {
        pushSpark({
          total: Math.max(0, end.total - prev.total),
          v4: Math.max(0, end.v4 - prev.v4),
          v6: Math.max(0, end.v6 - prev.v6),
          down: Math.max(0, end.rx - prev.rx),
          up: Math.max(0, end.tx - prev.tx),
          hosts: end.hosts
        }, label, tip, onlineHour(h));
      }
      if (h < curHour) prev = end;
    }
  } else if (isRange) {
    const n = RANGE_DAYS[P];
    const d0 = new Date();
    d0.setHours(0, 0, 0, 0);
    d0.setDate(d0.getDate() - (n - 1));
    for (let i = 0; i < n; i++) {
      const dt = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i);
      const ds = ymd(dt);
      const rec = dayMap[ds];
      pushSpark(rec ? dayVals(rec) : zeroV, ds.substr(5), ds, onlineDay(ds));
    }
  } else {
    const parts = String(P || '').split('-');
    const py = Number(parts[0]) || 0, pm = Number(parts[1]) || 0;
    if (py > 0 && pm > 0) {
      const nowD = new Date();
      const lastDay = new Date(py, pm, 0).getDate();
      const sameMonth = (nowD.getFullYear() === py && nowD.getMonth() + 1 === pm);
      const endDay = sameMonth ? nowD.getDate() : lastDay;
      for (let dd = 1; dd <= endDay; dd++) {
        const ds = py + '-' + pad2(pm) + '-' + pad2(dd);
        const rec = dayMap[ds];
        pushSpark(rec ? dayVals(rec) : zeroV, ds.substr(5), ds, onlineDay(ds));
      }
    }
  }

  return {
    isToday: isToday,
    isRange: isRange,
    period: P,
    isAll: isAll,
    periodLabel: isAll ? '全部' : periodLabel(P),
    totalLabel: isAll ? '累计总流量' : (isToday ? '今日总流量' : (isRange ? periodLabel(P) + '总流量' : '周期总流量')),
    now: now,
    updated: updated,
    periodSecs: periodSecs,
    stats: {
      total: totalToday,
      down: down,
      up: up,
      v4: v4,
      v6: v6,
      conns: conns,
      online: online,
      peakOnline: peakOnline,
      hostCount: hostCount
    },
    clientList: clientList,
    protoList: protoList,
    connList: connList,
    rateList: rateList,
    activeList: activeList,
    spark: spark
  };
}

/* ---------- 渲染 ---------- */

function clientTip(it, m) {
  const lastTxt = it.lastSeen
    ? fmtDateTime(it.lastSeen) + (it.online ? ' · 在线' : ' · 离线')
    : '未知';
  const macTxt = (it.macs && it.macs.length ? it.macs : [ it.mac ]).join('、');
  return '<h4>客户端详情</h4>' +
    '<p>地址：' + esc(it.ip || '—') + '</p>' +
    '<p>主机名：' + esc(it.name || '未知设备') + '</p>' +
    '<p style="white-space:normal;max-width:260px">MAC：' + esc(macTxt) + '</p>' +
    '<p>流量：' + fmtBytes(it.total) + '（下载 ' + fmtBytes(it.rx) + ' / 上传 ' + fmtBytes(it.tx) + '）</p>' +
    '<p>总连接数：' + fmtInt(it.conns) + '</p>' +
    '<p>今日连接数：' + fmtInt(it.tConns || 0) + '</p>' +
    '<p>最后在线：' + esc(lastTxt) + '</p>';
}

function rankRow(o) {
  return '<div class="nd-row">' +
    '<span class="nd-ico">' + o.icon + '</span>' +
    '<div class="nd-main">' +
      '<div class="nd-rtitle">' + esc(o.title) + '</div>' +
      (o.sub ? '<div class="nd-rsub">' + esc(o.sub) + '</div>' : '') +
    '</div>' +
    '<span class="nd-num">' + o.num + '<em>(' + o.pct + ')</em></span>' +
    '<span class="nd-bar"><i style="width:' + Math.max(0, Math.min(100, o.bar)).toFixed(1) + '%"></i></span>' +
    (o.tip ? '<div class="nd-tip">' + o.tip + '</div>' : '') +
  '</div>';
}

function moreBtn(card, list) {
  if (list.length <= TOP_N)
    return '';
  return '<button type="button" class="nd-more" data-act="more" data-card="' + card + '">显示更多</button>';
}

/* ---------- 排序 ---------- */

function sortState(card) {
  const def = SORT_DEFS[card];
  if (!def)
    return null;
  if (!H.sort[card])
    H.sort[card] = { key: def.def.key, dir: def.def.dir };
  return H.sort[card];
}

function sortKeyDef(card, key) {
  const def = SORT_DEFS[card];
  if (!def)
    return null;
  for (const k of def.keys) {
    if (k.key === key)
      return k;
  }
  return def.keys[0];
}

function ipv4Num(ip) {
  const m = String(ip || '').match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return -1;
  const a = +m[1], b = +m[2], c = +m[3], d = +m[4];
  if (a > 255 || b > 255 || c > 255 || d > 255) return -1;
  return a * 16777216 + b * 65536 + c * 256 + d;
}

/* 客户端排序依据：有 IPv4 的按 IPv4 数值升序，IPv4 排在无 IPv4 的记录之前；其余按地址字符串比较 */
function clientAddrCmp(a, b) {
  const na = ipv4Num(a && a.ip), nb = ipv4Num(b && b.ip);
  if (na >= 0 && nb >= 0) return na - nb;
  if (na >= 0) return -1;
  if (nb >= 0) return 1;
  const sa = String((a && (a.ip || a.mac)) || '');
  const sb = String((b && (b.ip || b.mac)) || '');
  return sa.localeCompare(sb, 'zh-CN');
}

function sortValue(item, kd) {
  if (kd.type === 'str')
    return String(item.ip || item.name || item.mac || '');
  return Number(item[kd.key]) || 0;
}

/* 文本排序：客户端类按 IPv4 数值/地址比较；协议按名称比较 */
function strCmp(card, a, b) {
  if (card === 'proto')
    return String((a && a.name) || '').localeCompare(String((b && b.name) || ''), 'zh-CN');
  return clientAddrCmp(a, b);
}

function sortedList(card, list) {
  const st = sortState(card);
  if (!st || !Array.isArray(list))
    return list || [];
  const kd = sortKeyDef(card, st.key);
  const sign = st.dir === 'asc' ? 1 : -1;
  return list.slice().sort(function(a, b) {
    if (kd.type === 'str')
      return strCmp(card, a, b) * sign;
    const d = (sortValue(a, kd) - sortValue(b, kd)) * sign;
    return d !== 0 ? d : strCmp(card, a, b);
  });
}

/* 列头排序：点击列头切换升/降序（数值列默认降序，名称列默认升序，再次点击反转） */
function sortHead(card, key, label) {
  const st = sortState(card);
  const cur = sortKeyDef(card, st.key);
  const on = cur.key === key;
  const arrow = on ? '<span class="nd-sort-arrow">' + (st.dir === 'asc' ? ICON_ARROW_UP : ICON_ARROW_DOWN) + '</span>' : '';
  return '<button type="button" class="nd-sort-head' + (on ? ' on' : '') + '" data-act="sort-key" data-card="' + card + '" data-key="' + esc(key) + '" title="点击按' + esc(label) + '排序">' +
    esc(label) + arrow +
  '</button>';
}

function rankHead(card, leftKey, leftLabel, rightKey, rightLabel) {
  return '<div class="nd-rank-head">' +
    sortHead(card, leftKey, leftLabel) +
    sortHead(card, rightKey, rightLabel) +
  '</div>';
}

function cardHead(card, title, extra) {
  return '<div class="nd-card-head">' +
    '<h3 class="nd-card-title">' + title + '</h3>' +
    (extra || '') +
  '</div>';
}

function clientRows(list, m) {
  const metric = CLIENT_METRICS[H.clientMetric] || CLIENT_METRICS.total;
  const statTotal = Number(m.stats[metric.stat]) || 0;
  let html = '';
  for (const it of list) {
    const val = Number(it[metric.key]) || 0;
    const ratio = statTotal > 0 ? val / statTotal : 0;
    html += rankRow({
      icon: ICON_CLIENT,
      title: it.ip || it.mac,
      sub: it.name || '未知设备',
      num: fmtBytes(val),
      pct: pctStr(ratio),
      bar: ratio * 100,
      tip: clientTip(it, m)
    });
  }
  return html;
}

function clientModalRows(list, m) {
  let html = '';
  for (const it of list) {
    html += '<div class="nd-row nd-mrow">' +
      '<div class="nd-main">' +
        '<div class="nd-rtitle">' + esc(it.ip || it.mac) + '</div>' +
        '<div class="nd-rsub">' + esc(it.name || '未知设备') + '</div>' +
      '</div>' +
      '<span class="nd-mcell">' + fmtBytes(it.total) + '</span>' +
      '<span class="nd-mcell">' + fmtBytes(it.tTotal || 0) + '</span>' +
      '<span class="nd-mcell">' + fmtBytes(it.v4 || 0) + '</span>' +
      '<span class="nd-mcell">' + fmtBytes(it.tV4 || 0) + '</span>' +
      '<span class="nd-mcell">' + fmtBytes(it.v6 || 0) + '</span>' +
      '<span class="nd-mcell">' + fmtBytes(it.tV6 || 0) + '</span>' +
      '<span class="nd-mcell">' + fmtBytes(it.tx || 0) + '</span>' +
      '<span class="nd-mcell">' + fmtBytes(it.tTx || 0) + '</span>' +
      '<span class="nd-mcell">' + fmtBytes(it.rx || 0) + '</span>' +
      '<span class="nd-mcell">' + fmtBytes(it.tRx || 0) + '</span>' +
      '<div class="nd-tip">' + clientTip(it, m) + '</div>' +
    '</div>';
  }
  return html;
}

function protoRows(list, m) {
  const totalProto = m.protoList.reduce(function(n, p) { return n + p.bytes; }, 0);
  let html = '';
  for (const it of list) {
    const ratio = totalProto > 0 ? it.bytes / totalProto : 0;
    const badge = it.name === '未知' ? '…' : esc(it.name.charAt(0).toUpperCase());
    const tip = '<h4>协议详情</h4>' +
      '<p>协议：' + esc(it.name) + '</p>' +
      '<p>流量：' + fmtBytes(it.bytes) + '（' + pctStr(ratio) + '）</p>' +
      '<p>今日流量：' + fmtBytes(it.today || 0) + '</p>' +
      '<p>连接数：' + fmtInt(it.conns) + '</p>';
    html += '<div class="nd-row">' +
      '<span class="nd-proto-ico" style="background:' + protoColor(it.name) + '">' + badge + '</span>' +
      '<div class="nd-main">' +
        '<div class="nd-rtitle">' + esc(it.name) + '</div>' +
        '<div class="nd-rsub">' + fmtInt(it.conns) + ' 次连接</div>' +
      '</div>' +
      '<span class="nd-num">' + fmtBytes(it.bytes) + '<em>(' + pctStr(ratio) + ')</em></span>' +
      '<span class="nd-bar"><i style="width:' + (ratio * 100).toFixed(1) + '%"></i></span>' +
      '<div class="nd-tip">' + tip + '</div>' +
    '</div>';
  }
  return html;
}

function protoModalRows(list, m) {
  const totalProto = m.protoList.reduce(function(n, p) { return n + p.bytes; }, 0);
  let html = '';
  for (const it of list) {
    const ratio = totalProto > 0 ? it.bytes / totalProto : 0;
    const badge = it.name === '未知' ? '…' : esc(it.name.charAt(0).toUpperCase());
    const tip = '<h4>协议详情</h4>' +
      '<p>协议：' + esc(it.name) + '</p>' +
      '<p>流量：' + fmtBytes(it.bytes) + '（' + pctStr(ratio) + '）</p>' +
      '<p>今日流量：' + fmtBytes(it.today || 0) + '</p>' +
      '<p>连接数：' + fmtInt(it.conns) + '</p>';
    html += '<div class="nd-row nd-n3row">' +
      '<div class="nd-m3-main">' +
        '<span class="nd-proto-ico" style="background:' + protoColor(it.name) + '">' + badge + '</span>' +
        '<div class="nd-main">' +
          '<div class="nd-rtitle">' + esc(it.name) + '</div>' +
          '<div class="nd-rsub">' + fmtInt(it.conns) + ' 次连接</div>' +
        '</div>' +
      '</div>' +
      '<span class="nd-mcell">' + fmtBytes(it.bytes) + '</span>' +
      '<span class="nd-mcell">' + fmtBytes(it.today || 0) + '</span>' +
      '<div class="nd-tip">' + tip + '</div>' +
    '</div>';
  }
  return html;
}

function connModalRows(list, m) {
  let html = '';
  for (const it of list) {
    html += '<div class="nd-row nd-n3row">' +
      '<div class="nd-m3-main">' +
        '<span class="nd-ico">' + ICON_LINK + '</span>' +
        '<div class="nd-main">' +
          '<div class="nd-rtitle">' + esc(it.ip || it.mac) + '</div>' +
          '<div class="nd-rsub">' + esc(it.name || '未知设备') + '</div>' +
        '</div>' +
      '</div>' +
      '<span class="nd-mcell">' + fmtInt(it.conns) + '</span>' +
      '<span class="nd-mcell">' + fmtInt(it.tConns || 0) + '</span>' +
      '<div class="nd-tip">' + clientTip(it, m) + '</div>' +
    '</div>';
  }
  return html;
}

function connRows(list, m) {
  const totalConns = m.connList.reduce(function(n, c) { return n + c.conns; }, 0);
  let html = '';
  for (const it of list) {
    const ratio = totalConns > 0 ? it.conns / totalConns : 0;
    html += rankRow({
      icon: ICON_LINK,
      title: it.ip || it.mac,
      sub: it.name || '未知设备',
      num: fmtInt(it.conns),
      pct: pctStr(ratio),
      bar: ratio * 100,
      tip: clientTip(it, m)
    });
  }
  return html;
}

function activeRows(list, m) {
  let html = '';
  for (const it of list) {
    const title = it.name || it.ip || it.mac;
    const sub = it.name ? (it.ip || it.mac) : '';
    html += '<div class="nd-row">' +
      '<span class="nd-ico">' + ICON_CLIENT + '</span>' +
      '<div class="nd-main">' +
        '<div class="nd-rtitle">' + esc(title) + '</div>' +
        (sub ? '<div class="nd-rsub">' + esc(sub) + '</div>' : '') +
      '</div>' +
      '<span class="nd-num">' + esc(fmtDateTime(it.lastSeen)) +
        '<em class="' + (it.online ? 'nd-online' : 'nd-offline') + '">' + (it.online ? '在线' : '离线') + '</em></span>' +
    '</div>';
  }
  return html;
}

function rateRows(list, m) {
  let html = '';
  for (const it of list) {
    const title = it.name || it.ip || it.mac;
    const sub = it.name ? (it.ip || it.mac) : '';
    html += '<div class="nd-row">' +
      '<span class="nd-ico">' + ICON_CLIENT + '</span>' +
      '<div class="nd-main">' +
        '<div class="nd-rtitle">' + esc(title) + '</div>' +
        (sub ? '<div class="nd-rsub">' + esc(sub) + '</div>' : '') +
      '</div>' +
      '<span class="nd-num">' + esc(fmtRate(it.rate)) + '</span>' +
    '</div>';
  }
  return html;
}

function renderKpis(m) {
  const s = m.stats;
  const totalP = fmtParts(s.total, true);
  const upP = fmtParts(s.up, true);
  const downP = fmtParts(s.down, true);
  const v4P = fmtParts(s.v4, true);
  const v6P = fmtParts(s.v6, true);
  const downPct = splitPctHundredths(s.down, s.total);
  const famPct = splitPctHundredths(s.v4, s.total);
  const items = [
    { key: 'total', label: m.totalLabel, num: totalP.num, unit: totalP.unit, pct: '',
      pctCls: '', color: '#6b7280', labelCls: 'nd-c-dark', vals: m.spark.total },
    { key: 'up', label: '上行流量', num: upP.num, unit: upP.unit,
      pct: pctHundredthsStr(downPct[1]), pctCls: 'nd-c-orange', color: '#e9653a', labelCls: 'nd-c-orange', vals: m.spark.up },
    { key: 'down', label: '下行流量', num: downP.num, unit: downP.unit,
      pct: pctHundredthsStr(downPct[0]), pctCls: 'nd-c-green', color: '#67b279', labelCls: 'nd-c-green', vals: m.spark.down },
    { key: 'v4', label: 'IPv4 流量', num: v4P.num, unit: v4P.unit,
      pct: pctHundredthsStr(famPct[0]), pctCls: 'nd-c-blue', color: '#3b82f6', labelCls: 'nd-c-blue', vals: m.spark.v4 },
    { key: 'v6', label: 'IPv6 流量', num: v6P.num, unit: v6P.unit,
      pct: pctHundredthsStr(famPct[1]), pctCls: 'nd-c-purple', color: '#a870b2', labelCls: 'nd-c-purple', vals: m.spark.v6 },
    { key: 'hosts', label: '在线客户端', num: String(s.online), unit: '台',
      pct: '', pctCls: '', note: '最多 ' + s.peakOnline + ' 台', color: '#a870b2', labelCls: 'nd-c-purple', vals: m.spark.hosts }
  ];
  let html = '<section class="nd-kpis">';
  for (const it of items) {
    html += '<div class="nd-kpi-wrap">' +
      '<div class="nd-card nd-kpi" data-kpi="' + it.key + '">' +
        '<div class="nd-kpi-top">' +
          '<span class="nd-kpi-num">' + esc(it.num) + '<small>' + esc(it.unit) + '</small></span>' +
          (it.pct ? '<span class="nd-kpi-pct ' + it.pctCls + '">' + esc(it.pct) + '</span>' : '') +
          (it.note ? '<span class="nd-kpi-note">' + esc(it.note) + '</span>' : '') +
        '</div>' +
        sparkSvg(it.vals, it.color, 'nd-g-' + it.key, it.key) +
        '<div class="nd-spark-tip"><span class="nd-st-date"></span><span class="nd-st-val"></span></div>' +
      '</div>' +
      '<div class="nd-kpi-label ' + it.labelCls + '">' + esc(it.label) + '</div>' +
    '</div>';
  }
  html += '</section>';
  return html;
}

function renderTotalCard(m) {
  const s = m.stats;
  const p = function(v) { return pctStr(s.total > 0 ? v / s.total : 0); };
  const bar = function(v) { return s.total > 0 ? Math.min(100, v / s.total * 100) : 0; };
  const row = function(icon, name, val, em, width, color) {
    return '<div class="nd-stat-row">' +
      '<span class="nd-stat-ico">' + icon + '</span>' +
      '<span class="nd-stat-name">' + esc(name) + '</span>' +
      '<span class="nd-stat-val">' + val + (em ? '<em>' + esc(em) + '</em>' : '') + '</span>' +
      '<span class="nd-bar"><i style="width:' + width.toFixed(1) + '%' + (color ? ';background:' + color : '') + '"></i></span>' +
    '</div>';
  };
  let html = '<div class="nd-card">' +
    '<h3 class="nd-card-title">总流量</h3>' +
    row(ICON_SWAP, '总流量', fmtBytes(s.total), '(合计)', 100, '#5b7fb8') +
    row(ICON_DOWN, '下行流量', fmtBytes(s.down), '(' + p(s.down) + ')', bar(s.down), '#67b279') +
    row(ICON_UP, '上行流量', fmtBytes(s.up), '(' + p(s.up) + ')', bar(s.up), '#e9653a') +
    row(ICON_V4, 'IPv4 流量', fmtBytes(s.v4), '(' + p(s.v4) + ')', bar(s.v4), '') +
    row(ICON_V6, 'IPv6 流量', fmtBytes(s.v6), '(' + p(s.v6) + ')', bar(s.v6), '') +
    row(ICON_CONN, '连接数', fmtInt(s.conns), '', 100, '') +
    '<div class="nd-divider"></div>' +
    '<div class="nd-stat-row nd-stat-foot">' +
      '<span class="nd-stat-ico">' + ICON_CLOCK + '</span>' +
      '<span class="nd-stat-name">平均速率</span>' +
      '<span class="nd-stat-val">' + fmtRate(s.total / m.periodSecs) + '</span>' +
    '</div>' +
  '</div>';
  return html;
}

/* 客户端排行流量列头：点击直接切换升序/降序，只显示一个方向箭头 */
function clientMetricHead() {
  const cur = CLIENT_METRICS[H.clientMetric] || CLIENT_METRICS.total;
  const st = sortState('clients');
  const on = st.key === cur.key;
  const arrow = on ? '<span class="nd-sort-arrow">' + (st.dir === 'asc' ? ICON_ARROW_UP : ICON_ARROW_DOWN) + '</span>' : '';
  return '<button type="button" class="nd-sort-head nd-metric-head' + (on ? ' on' : '') + '" data-act="sort-key" data-card="clients" data-key="' + esc(cur.key) + '" title="点击按' + esc(cur.label) + '升序/降序排序">' +
    esc(cur.label) + arrow +
  '</button>';
}

/* 客户端排行流量类型切换（卡片标题右侧下拉）：总流量 / IPv4流量 / IPv6流量 */
function clientMetricDd() {
  const cur = CLIENT_METRICS[H.clientMetric] || CLIENT_METRICS.total;
  let items = '';
  for (const k in CLIENT_METRICS) {
    const mm = CLIENT_METRICS[k];
    const on = k === cur.key;
    items += '<button type="button" class="nd-dd-item' + (on ? ' on' : '') + '" data-act="client-metric-pick" data-metric="' + k + '" role="option" aria-selected="' + (on ? 'true' : 'false') + '">' +
      '<span class="nd-dd-mark">' + (on ? ICON_CHECK : '<i class="nd-dd-dot"></i>') + '</span>' +
      '<span class="nd-dd-text">' + esc(mm.label) + '</span>' +
    '</button>';
  }
  return '<div class="nd-dd nd-mdd" id="nd-mdd">' +
    '<button type="button" class="nd-dd-btn" data-act="mdd-toggle" aria-haspopup="listbox" aria-expanded="false" title="切换显示流量类型">' +
      '<span>' + esc(cur.label) + '</span>' + ICON_CHEVRON +
    '</button>' +
    '<div class="nd-dd-menu" id="nd-mdd-menu" role="listbox" hidden>' + items + '</div>' +
  '</div>';
}

function renderClientsCard(m) {
  const all = sortedList('clients', m.clientList);
  const list = all.slice(0, MAX_ROWS);
  let html = '<div class="nd-card">' +
    cardHead('clients', '客户端排行', clientMetricDd()) +
    '<div class="nd-rank-head">' +
      sortHead('clients', 'name', '客户端') +
      clientMetricHead() +
    '</div>';
  html += list.length ? '<div class="nd-list" data-list="clients">' + clientRows(list, m) + '</div>'
    : '<div class="nd-empty">暂无客户端流量数据</div>';
  html += moreBtn('clients', all) + '</div>';
  return html;
}

function renderProtoCard(m) {
  const all = sortedList('proto', m.protoList);
  const list = all.slice(0, MAX_ROWS);
  let html = '<div class="nd-card">' +
    cardHead('proto', '应用层协议排行') +
    rankHead('proto', 'name', '协议', 'bytes', '流量');
  html += list.length ? '<div class="nd-list" data-list="proto">' + protoRows(list, m) + '</div>'
    : '<div class="nd-empty">暂无协议统计数据</div>';
  html += moreBtn('proto', all) + '</div>';
  return html;
}

function renderConnCard(m) {
  const all = sortedList('conn', m.connList);
  const list = all.slice(0, MAX_ROWS);
  let html = '<div class="nd-card">' +
    cardHead('conn', '连接数排行') +
    rankHead('conn', 'name', '客户端', 'conns', '总连接数');
  html += list.length ? '<div class="nd-list" data-list="conn">' + connRows(list, m) + '</div>'
    : '<div class="nd-empty">暂无连接数据</div>';
  html += moreBtn('conn', all) + '</div>';
  return html;
}

function renderActiveCard(m) {
  const all = sortedList('active', m.activeList);
  const list = all.slice(0, MAX_ROWS);
  let html = '<div class="nd-card">' +
    cardHead('active', '最近活跃客户端') +
    rankHead('active', 'name', '客户端', 'lastSeen', '最后在线');
  html += list.length ? '<div class="nd-list" data-list="active">' + activeRows(list, m) + '</div>'
    : '<div class="nd-empty">暂无活跃记录</div>';
  html += moreBtn('active', all) + '</div>';
  return html;
}

function renderRateCard(m) {
  const all = sortedList('rate', m.rateList);
  const list = all.slice(0, MAX_ROWS);
  let html = '<div class="nd-card">' +
    cardHead('rate', '客户端平均速率') +
    rankHead('rate', 'name', '客户端', 'rate', '平均速率');
  html += list.length ? '<div class="nd-list" data-list="rate">' + rateRows(list, m) + '</div>'
    : '<div class="nd-empty">暂无速率数据</div>';
  html += moreBtn('rate', all) + '</div>';
  return html;
}

/* ---------- 显示更多：弹窗 ---------- */

const MORE_CARDS = {
  clients: { title: '客户端排行', head: [ '客户端', '流量' ] },
  proto:   { title: '应用层协议排行', head: [ '协议', '流量' ] },
  conn:    { title: '连接数排行', head: [ '客户端', '连接数' ] },
  active:  { title: '最近活跃客户端', head: [ '客户端', '最后在线' ] },
  rate:    { title: '客户端平均速率', head: [ '客户端', '平均速率' ] }
};

/* 显示更多弹窗各列排序定义（与卡片排序独立）：点击列头升/降序切换 */
const MODAL_SORT_DEFS = {
  clients: { def: { key: 'total', dir: 'desc' }, keys: [
    { key: 'name', label: '客户端', type: 'str', dir: 'asc' },
    { key: 'total', label: '流量', type: 'num', dir: 'desc' },
    { key: 'tTotal', label: '今日流量', type: 'num', dir: 'desc' },
    { key: 'v4', label: 'IPv4流量', type: 'num', dir: 'desc' },
    { key: 'tV4', label: '今日IPv4流量', type: 'num', dir: 'desc' },
    { key: 'v6', label: 'IPv6流量', type: 'num', dir: 'desc' },
    { key: 'tV6', label: '今日IPv6流量', type: 'num', dir: 'desc' },
    { key: 'tx', label: '上行流量', type: 'num', dir: 'desc' },
    { key: 'tTx', label: '今日上行流量', type: 'num', dir: 'desc' },
    { key: 'rx', label: '下行流量', type: 'num', dir: 'desc' },
    { key: 'tRx', label: '今日下行流量', type: 'num', dir: 'desc' }
  ] },
  proto: { def: { key: 'bytes', dir: 'desc' }, keys: [
    { key: 'name', label: '协议', type: 'str', dir: 'asc' },
    { key: 'bytes', label: '流量', type: 'num', dir: 'desc' },
    { key: 'today', label: '今日流量', type: 'num', dir: 'desc' }
  ] },
  conn: { def: { key: 'conns', dir: 'desc' }, keys: [
    { key: 'name', label: '客户端', type: 'str', dir: 'asc' },
    { key: 'conns', label: '总连接数', type: 'num', dir: 'desc' },
    { key: 'tConns', label: '今日连接数', type: 'num', dir: 'desc' }
  ] },
  active: { def: { key: 'lastSeen', dir: 'desc' }, keys: [
    { key: 'name', label: '客户端', type: 'str', dir: 'asc' },
    { key: 'lastSeen', label: '最后在线', type: 'num', dir: 'desc' }
  ] },
  rate: { def: { key: 'rate', dir: 'desc' }, keys: [
    { key: 'name', label: '客户端', type: 'str', dir: 'asc' },
    { key: 'rate', label: '平均速率', type: 'num', dir: 'desc' }
  ] }
};

function modalSortKeyDef(card, key) {
  const def = MODAL_SORT_DEFS[card];
  if (!def)
    return null;
  for (const k of def.keys) {
    if (k.key === key)
      return k;
  }
  return def.keys[0];
}

/* 弹窗初始排序继承卡片当前排序（列名一致时），否则用弹窗默认排序 */
function initialModalSort(card) {
  const def = MODAL_SORT_DEFS[card];
  const st = sortState(card);
  if (def && st) {
    for (const k of def.keys) {
      if (k.key === st.key)
        return { key: st.key, dir: st.dir };
    }
  }
  return { key: def.def.key, dir: def.def.dir };
}

function sortedModalList(card, list, st) {
  if (!Array.isArray(list) || !MODAL_SORT_DEFS[card])
    return list || [];
  const kd = modalSortKeyDef(card, st.key);
  const sign = st.dir === 'asc' ? 1 : -1;
  return list.slice().sort(function(a, b) {
    if (kd.type === 'str')
      return strCmp(card, a, b) * sign;
    const d = ((Number(a && a[kd.key]) || 0) - (Number(b && b[kd.key]) || 0)) * sign;
    return d !== 0 ? d : strCmp(card, a, b);
  });
}

function modalSortHead(card, key, label, st) {
  const on = st.key === key;
  const arrow = on ? '<span class="nd-sort-arrow">' + (st.dir === 'asc' ? ICON_ARROW_UP : ICON_ARROW_DOWN) + '</span>' : '';
  return '<button type="button" class="nd-sort-head' + (on ? ' on' : '') + '" data-modal-sort="' + esc(key) + '" title="点击按' + esc(label) + '排序">' +
    esc(label) + arrow +
  '</button>';
}

function openMoreModal(card) {
  const m = H.model;
  const meta = MORE_CARDS[card];
  const def = MODAL_SORT_DEFS[card];
  if (!m || !meta || !def)
    return;
  const st = initialModalSort(card);
  let total = 0;
  const wrap = E('div', { 'class': 'nd-page nd-modal-page' + (card === 'clients' ? ' nd-modal-clients' : '') });

  const sortableHead = function(cls) {
    return '<div class="nd-rank-head nd-modal-head' + (cls ? ' ' + cls : '') + '">' +
      def.keys.map(function(k) { return modalSortHead(card, k.key, k.label, st); }).join('') +
    '</div>';
  };

  const renderModal = function() {
    let rows = '', headHtml = '';
    if (card === 'clients') {
      const list = sortedModalList(card, m.clientList, st);
      total = list.length;
      rows = clientModalRows(list.slice(0, MAX_ROWS), m);
      headHtml = sortableHead('nd-mhead-grid');
    } else if (card === 'proto') {
      const list = sortedModalList(card, m.protoList, st);
      total = list.length;
      rows = protoModalRows(list.slice(0, MAX_ROWS), m);
      headHtml = sortableHead('nd-n3head-grid');
    } else if (card === 'conn') {
      const list = sortedModalList(card, m.connList, st);
      total = list.length;
      rows = connModalRows(list.slice(0, MAX_ROWS), m);
      headHtml = sortableHead('nd-n3head-grid');
    } else if (card === 'active') {
      const list = sortedModalList(card, m.activeList, st);
      total = list.length;
      rows = activeRows(list.slice(0, MAX_ROWS), m);
      headHtml = sortableHead('');
    } else if (card === 'rate') {
      const list = sortedModalList(card, m.rateList, st);
      total = list.length;
      rows = rateRows(list.slice(0, MAX_ROWS), m);
      headHtml = sortableHead('');
    }
    const bodyHtml = rows || '<div class="nd-empty">暂无数据</div>';
    /* 客户端弹窗列较多：表头与行放入同一个滚动容器（表头吸顶、窄屏可横向滚动） */
    if (card === 'clients')
      wrap.innerHTML = '<div class="nd-modal-list nd-modal-list-wide">' + headHtml + bodyHtml + '</div>';
    else
      wrap.innerHTML = headHtml + '<div class="nd-modal-list">' + bodyHtml + '</div>';
  };

  wrap.addEventListener('click', function(ev) {
    const btn = ev.target && ev.target.closest ? ev.target.closest('[data-modal-sort]') : null;
    if (!btn || !wrap.contains(btn))
      return;
    ev.preventDefault();
    ev.stopPropagation();
    const key = btn.getAttribute('data-modal-sort');
    if (st.key === key) {
      st.dir = st.dir === 'asc' ? 'desc' : 'asc';
    } else {
      const kd = modalSortKeyDef(card, key);
      st.key = kd.key;
      st.dir = kd.dir;
    }
    hideRowTip();
    renderModal();
  });

  renderModal();

  ui.showModal(meta.title + '（共 ' + total + ' 项）', [
    wrap,
    E('div', { 'class': 'right', 'style': 'margin-top:14px' }, [
      E('button', { 'class': 'btn', 'data-modal-cancel': true, 'click': ui.hideModal }, '关闭')
    ])
  ]);
}

/* 行悬停详情浮层：挂在 body 上，避免被卡片/弹窗滚动容器裁剪 */
let tipEl = null;
let tipBound = false;

function ensureTipEl() {
  if (!tipEl || !document.body.contains(tipEl)) {
    tipEl = document.createElement('div');
    tipEl.className = 'nd-tip-float';
    document.body.appendChild(tipEl);
  }
  return tipEl;
}

function hideRowTip() {
  if (tipEl)
    tipEl.style.display = 'none';
}

function showRowTip(row) {
  const src = row.querySelector('.nd-tip');
  if (!src) {
    hideRowTip();
    return;
  }
  const el = ensureTipEl();
  el.innerHTML = src.innerHTML;
  el.style.display = 'block';
  const r = row.getBoundingClientRect();
  const w = el.offsetWidth || 220;
  const h = el.offsetHeight || 120;
  let left = r.left + 12;
  let top = r.bottom + 4;
  if (top + h > window.innerHeight - 8)
    top = Math.max(8, r.top - h - 4);
  if (left + w > window.innerWidth - 8)
    left = Math.max(8, window.innerWidth - w - 8);
  el.style.left = left + 'px';
  el.style.top = top + 'px';
}

function bindRowTips() {
  if (tipBound)
    return;
  tipBound = true;
  document.addEventListener('mouseover', function(ev) {
    const row = ev.target && ev.target.closest ? ev.target.closest('.nd-row') : null;
    if (row && row.querySelector('.nd-tip'))
      showRowTip(row);
    else
      hideRowTip();
  });
  document.addEventListener('mouseout', function(ev) {
    const row = ev.target && ev.target.closest ? ev.target.closest('.nd-row') : null;
    if (!row)
      return;
    if (!ev.relatedTarget || !row.contains(ev.relatedTarget))
      hideRowTip();
  });
  document.addEventListener('mousemove', function(ev) {
    if (tipEl && tipEl.style.display === 'block')
      return;
    const row = ev.target && ev.target.closest ? ev.target.closest('.nd-row') : null;
    if (row && row.querySelector('.nd-tip'))
      showRowTip(row);
  });
  window.addEventListener('scroll', hideRowTip, true);
  window.addEventListener('resize', hideRowTip);
}

function renderPage() {
  if (!rootEl)
    return;
  const kpi = computeModel(H.period);
  const m = computeModel('all');
  H.model = m;
  H.kpi = kpi;

  let ddItems = '';
  for (const o of periodOptions()) {
    const on = H.period === o.value;
    ddItems += '<button type="button" class="nd-dd-item' + (on ? ' on' : '') + '" data-act="period" data-period="' + esc(o.value) + '" role="option" aria-selected="' + (on ? 'true' : 'false') + '">' +
      '<span class="nd-dd-mark">' + (on ? ICON_CHECK : '<i class="nd-dd-dot"></i>') + '</span>' +
      '<span class="nd-dd-text">' + esc(o.label) + '</span>' +
    '</button>';
  }

  let rItems = '';
  for (const o of REFRESH_MODES) {
    const on = H.refreshMode === o.value;
    rItems += '<button type="button" class="nd-dd-item' + (on ? ' on' : '') + '" data-act="refresh-mode" data-mode="' + esc(o.value) + '" role="option" aria-selected="' + (on ? 'true' : 'false') + '">' +
      '<span class="nd-dd-mark">' + (on ? ICON_CHECK : '<i class="nd-dd-dot"></i>') + '</span>' +
      '<span class="nd-dd-text">' + esc(o.label) + '</span>' +
    '</button>';
  }

  const html =
    '<div class="nd-head">' +
      '<div class="nd-head-left">' +
        '<h2 class="nd-title">带宽监控</h2>' +
        '<span class="nd-menu-wrap">' +
          '<button type="button" class="nd-dots" data-act="menu" title="更多操作">' + ICON_DOTS + '</button>' +
          '<div class="nd-menu" id="nd-menu" hidden>' +
            '<button type="button" class="nd-menu-item nd-danger" data-act="reset">清除所有数据</button>' +
          '</div>' +
        '</span>' +
      '</div>' +
      '<div class="nd-head-right">' +
        '<button type="button" class="nd-live-btn' + (H.realtime ? ' on' : '') + '" data-act="live-toggle" aria-pressed="' + (H.realtime ? 'true' : 'false') + '" title="' + (H.realtime ? '实时刷新中（每 2 秒自动刷新），点击关闭' : '实时刷新（每 2 秒自动刷新一次）') + '">' +
          '<i class="nd-live-dot"></i>实时' +
        '</button>' +
        '<div class="nd-dd nd-rdd" id="nd-rdd">' +
          '<button type="button" class="nd-dd-btn" data-act="rdd-toggle" aria-haspopup="listbox" aria-expanded="false" title="刷新方式">' +
            '<span>' + esc(refreshModeDef(H.refreshMode).label) + '</span>' + ICON_CHEVRON +
          '</button>' +
          '<div class="nd-dd-menu" id="nd-rdd-menu" role="listbox" hidden>' + rItems + '</div>' +
        '</div>' +
        '<div class="nd-dd" id="nd-dd">' +
          '<button type="button" class="nd-dd-btn" data-act="dd-toggle" aria-haspopup="listbox" aria-expanded="false">' +
            '<span>' + esc(periodLabel(H.period)) + '</span>' + ICON_CHEVRON +
          '</button>' +
          '<div class="nd-dd-menu" id="nd-dd-menu" role="listbox" hidden>' + ddItems + '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    renderKpis(kpi) +
    '<section class="nd-grid">' +
      renderTotalCard(m) +
      renderClientsCard(m) +
      renderProtoCard(m) +
      renderConnCard(m) +
      renderActiveCard(m) +
      renderRateCard(m) +
    '</section>';

  rootEl.innerHTML = html;
}

/* ---------- 交互 ---------- */

function setLoading(on) {
  if (rootEl)
    rootEl.classList.toggle('nd-loading', !!on);
}

function reloadData() {
  if (H.refreshing)
    return Promise.resolve();
  H.refreshing = true;
  setLoading(true);
  return loadAll().then(function() {
    if (H.period !== 'today' && !isRangePeriod(H.period))
      return loadPeriodData(H.period);
  }).then(function() {
    H.refreshing = false;
    setLoading(false);
    renderPage();
  }).catch(function(err) {
    H.refreshing = false;
    setLoading(false);
    ui.addNotification(null, E('p', '刷新统计数据失败：' + esc(err && err.message || err)));
  });
}

function toggleService() {
  closePopups();
  const wasRunning = H.running;
  const cmd = wasRunning ? 'stop' : 'start';
  const title = wasRunning ? '停用流量统计' : '启用流量统计';
  ui.showModal(title, [
    E('p', wasRunning ? '停用后将暂停流量统计，已有统计数据会保留。' : '启用后将恢复流量统计。'),
    E('div', { 'class': 'right', 'style': 'margin-top:12px' }, [
      E('button', { 'class': 'btn', 'click': ui.hideModal }, '取消'),
      E('button', { 'class': 'cbi-button cbi-button-action', 'click': function() {
        ui.hideModal();
        fs.exec(ACTION, [ cmd ]).then(function(res) {
          if (!res || res.code != 0)
            throw new Error((res && (res.stderr || res.stdout)) || '操作失败');
          H.running = !wasRunning;
          renderPage();
          ui.addNotification(null, E('p', H.running ? '已启用流量统计' : '已停用流量统计'));
        }).catch(function(err) {
          ui.addNotification(null, E('p', '操作失败：' + esc(err && err.message || err)));
        });
      } }, wasRunning ? '停用' : '启用')
    ])
  ]);
}

function doReset() {
  const menu = document.getElementById('nd-menu');
  if (menu) menu.hidden = true;
  if (!window.confirm('确定清除所有流量统计数据并重新计数吗？此操作不可恢复。'))
    return;
  fs.exec(ACTION, [ 'reset-all' ]).then(function(res) {
    if (!res || res.code != 0)
      throw new Error((res && (res.stderr || res.stdout)) || '清除失败');
    window.location.reload(true);
  }).catch(function(err) {
    ui.addNotification(null, E('p', '清除所有数据失败：' + esc(err && err.message || err)));
  });
}

function closePopups() {
  const menu = document.getElementById('nd-menu');
  if (menu) menu.hidden = true;
  const mdd = document.getElementById('nd-mdd');
  if (mdd) {
    mdd.classList.remove('open');
    const mm = document.getElementById('nd-mdd-menu');
    if (mm) mm.hidden = true;
    const mb = mdd.querySelector('.nd-dd-btn');
    if (mb) mb.setAttribute('aria-expanded', 'false');
  }
  const dd = document.getElementById('nd-dd');
  if (dd) {
    dd.classList.remove('open');
    const dm = document.getElementById('nd-dd-menu');
    if (dm) dm.hidden = true;
    const btn = dd.querySelector('.nd-dd-btn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  const rdd = document.getElementById('nd-rdd');
  if (rdd) {
    rdd.classList.remove('open');
    const rm = document.getElementById('nd-rdd-menu');
    if (rm) rm.hidden = true;
    const rb = rdd.querySelector('.nd-dd-btn');
    if (rb) rb.setAttribute('aria-expanded', 'false');
  }
}

function applySortKey(card, key) {
  const def = SORT_DEFS[card];
  if (!def)
    return;
  const st = sortState(card);
  if (st.key === key) {
    st.dir = st.dir === 'asc' ? 'desc' : 'asc';
  } else {
    const kd = sortKeyDef(card, key);
    st.key = kd.key;
    st.dir = kd.dir;
  }
  renderPage();
}

function clearRefreshTimer() {
  if (H.refreshTimer) {
    clearInterval(H.refreshTimer);
    H.refreshTimer = null;
  }
}

function clearRealtimeTimer() {
  if (H.realtimeTimer) {
    clearInterval(H.realtimeTimer);
    H.realtimeTimer = null;
  }
}

function scheduleRefreshTimer() {
  clearRefreshTimer();
  if (H.realtime)
    return;
  const def = refreshModeDef(H.refreshMode);
  if (!def.ms)
    return;
  H.refreshTimer = setInterval(function() {
    /* 离开页面后移除定时器；标签页不可见或上次刷新未完成时跳过本次 */
    if (!document.getElementById('nd-root')) {
      clearRefreshTimer();
      return;
    }
    if (document.hidden || H.refreshing || H.realtime)
      return;
    reloadData();
  }, def.ms);
}

function scheduleRealtimeTimer() {
  clearRealtimeTimer();
  if (!H.realtime)
    return;
  H.realtimeTimer = setInterval(function() {
    if (!document.getElementById('nd-root')) {
      clearRealtimeTimer();
      H.realtime = false;
      return;
    }
    if (document.hidden || H.refreshing)
      return;
    reloadLive();
  }, LIVE_REFRESH_MS);
}

/* 记录/恢复排行列表滚动位置，避免实时刷新每 2 秒把列表滚回顶部 */
function captureListScroll() {
  const out = {};
  if (!rootEl)
    return out;
  for (const el of rootEl.querySelectorAll('.nd-list[data-list]'))
    out[el.getAttribute('data-list')] = el.scrollTop;
  return out;
}

function restoreListScroll(map) {
  if (!rootEl || !map)
    return;
  for (const el of rootEl.querySelectorAll('.nd-list[data-list]')) {
    const k = el.getAttribute('data-list');
    if (k in map && map[k])
      el.scrollTop = map[k];
  }
}

function reloadLive() {
  if (H.refreshing || !rootEl)
    return Promise.resolve();
  H.refreshing = true;
  const scrolls = captureListScroll();
  return loadLive().then(function() {
    H.refreshing = false;
    /* 关闭实时后丢弃在途的刷新结果，避免停止后页面又跳一次 */
    if (!H.realtime)
      return;
    renderPage();
    restoreListScroll(scrolls);
  }).catch(function() {
    H.refreshing = false;
  });
}

function toggleRealtime() {
  closePopups();
  H.realtime = !H.realtime;
  if (H.realtime) {
    /* 实时模式只对当前周期有意义：若选中了历史周期则切回今日 */
    if (H.period !== 'today' && !isRangePeriod(H.period))
      H.period = 'today';
    H.liveTick = 0;
    scheduleRealtimeTimer();
    reloadLive();
  } else {
    clearRealtimeTimer();
    scheduleRefreshTimer();
  }
  const scrolls = captureListScroll();
  renderPage();
  restoreListScroll(scrolls);
}

function selectRefreshMode(v) {
  const def = refreshModeDef(v);
  closePopups();
  if (H.realtime) {
    H.realtime = false;
    clearRealtimeTimer();
  }
  H.refreshMode = def.value;
  scheduleRefreshTimer();
  renderPage();
  reloadData();
}

function selectPeriod(p) {
  closePopups();
  if (!p || p === H.period)
    return;
  if (H.realtime && p !== 'today' && !isRangePeriod(p)) {
    H.realtime = false;
    clearRealtimeTimer();
  }
  H.period = p;
  /* 多日区间使用 daily-history 聚合，无需重新请求下载明细；顺便刷新 daily-history（今日按小时快照） */
  if (isRangePeriod(p)) {
    setLoading(true);
    Promise.all([ loadDaily(), loadTodayClients() ]).then(function() {
      setLoading(false);
      renderPage();
    }).catch(function() {
      setLoading(false);
      renderPage();
    });
    return;
  }
  setLoading(true);
  loadPeriodData(p).then(function() {
    if (p === 'today') {
      computeRatios(H.data);
      return Promise.all([ loadDaily(), loadTodayClients() ]);
    }
    return loadTodayClients();
  }).then(function() {
    setLoading(false);
    renderPage();
  }).catch(function(err) {
    setLoading(false);
    ui.addNotification(null, E('p', '切换统计周期失败：' + esc(err && err.message || err)));
  });
}

function sparkPointY(vals, idx) {
  const h = 40, padT = 4, padB = 2;
  if (!vals || vals.length < 2) return h - padB;
  const cur = vals[idx];
  if (cur === null || cur === undefined || !isFinite(Number(cur))) return h - padB;
  let min = Infinity, max = -Infinity;
  for (const v of vals) {
    if (v === null || v === undefined || !isFinite(Number(v))) continue;
    const n = Number(v);
    if (n < min) min = n;
    if (n > max) max = n;
  }
  if (min === Infinity) return h - padB;
  const span = (max - min) || 1;
  return h - padB - (Number(cur) - min) / span * (h - padT - padB);
}

function hideSparkTips() {
  if (!rootEl)
    return;
  for (const el of rootEl.querySelectorAll('.nd-spark-dot')) el.style.display = 'none';
  for (const el of rootEl.querySelectorAll('.nd-spark-tip')) el.style.display = 'none';
}

/* 鼠标移到指标卡折线上：按最近的采样点显示日期与流量/数值 */
function onSparkMove(ev) {
  if (!rootEl)
    return;
  const wrap = ev.target && ev.target.closest ? ev.target.closest('.nd-spark-wrap') : null;
  if (!wrap) {
    hideSparkTips();
    return;
  }
  const key = wrap.getAttribute('data-spark');
  const m = H.kpi;
  const vals = m && m.spark && m.spark[key];
  if (!vals || !vals.length) {
    hideSparkTips();
    return;
  }
  const card = wrap.closest('.nd-kpi');
  const tip = card ? card.querySelector('.nd-spark-tip') : null;
  const dot = wrap.querySelector('.nd-spark-dot');
  if (!card || !tip || !dot)
    return;
  for (const el of rootEl.querySelectorAll('.nd-spark-tip')) if (el !== tip) el.style.display = 'none';
  for (const el of rootEl.querySelectorAll('.nd-spark-dot')) if (el !== dot) el.style.display = 'none';

  const rect = wrap.getBoundingClientRect();
  const n = vals.length;
  let frac = (ev.clientX - rect.left) / (rect.width || 1);
  frac = Math.max(0, Math.min(1, frac));
  const idx = n > 1 ? Math.round(frac * (n - 1)) : 0;
  const px = n > 1 ? idx / (n - 1) : 0.5;

  const curVal = vals[idx];
  const isNil = curVal === null || curVal === undefined || !isFinite(Number(curVal));
  if (isNil) {
    dot.style.display = 'none';
  } else {
    dot.style.left = (px * 100) + '%';
    dot.style.top = (sparkPointY(vals, idx) / 40 * 100) + '%';
    dot.style.display = 'block';
  }

  const tips = m.spark.tips || [];
  const labels = m.spark.labels || [];
  const tipDate = tips[idx] || labels[idx] || '';
  tip.querySelector('.nd-st-date').textContent = tipDate;
  /* 在线客户端曲线：日粒度取当天最大同时在线数，提示里标明「最多」以区别于当前在线数 */
  const dayPoint = key === 'hosts' && !/[0-9][0-9]:[0-9][0-9]$/.test(tipDate);
  tip.querySelector('.nd-st-val').textContent = isNil ? '无数据' : (key === 'hosts' ? (dayPoint ? '最多 ' : '') + fmtInt(curVal) + ' 台' : fmtBytes2(curVal));

  tip.style.display = 'block';
  const cardRect = card.getBoundingClientRect();
  const dotX = rect.left - cardRect.left + px * rect.width;
  const half = (tip.offsetWidth || 110) / 2 + 6;
  const maxX = Math.max(half, cardRect.width - half);
  tip.style.left = Math.max(half, Math.min(maxX, dotX)) + 'px';
  tip.style.top = (rect.top - cardRect.top - 6) + 'px';
}

function onRootClick(ev) {
  const t = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
  if (!t)
    return;
  const act = t.getAttribute('data-act');
  if (act === 'rdd-toggle') {
    ev.preventDefault();
    ev.stopPropagation();
    const rdd = document.getElementById('nd-rdd');
    const rm = document.getElementById('nd-rdd-menu');
    if (!rdd || !rm)
      return;
    const willOpen = rm.hidden;
    closePopups();
    if (willOpen) {
      rdd.classList.add('open');
      rm.hidden = false;
      const btn = rdd.querySelector('.nd-dd-btn');
      if (btn) btn.setAttribute('aria-expanded', 'true');
    }
  } else if (act === 'refresh-mode') {
    ev.preventDefault();
    ev.stopPropagation();
    selectRefreshMode(t.getAttribute('data-mode'));
  } else if (act === 'live-toggle') {
    ev.preventDefault();
    ev.stopPropagation();
    toggleRealtime();
  } else if (act === 'toggle') {
    ev.preventDefault();
    toggleService();
  } else if (act === 'menu') {
    ev.preventDefault();
    ev.stopPropagation();
    const menu = document.getElementById('nd-menu');
    const willOpen = menu && menu.hidden;
    closePopups();
    if (menu && willOpen) menu.hidden = false;
  } else if (act === 'reset') {
    ev.preventDefault();
    ev.stopPropagation();
    doReset();
  } else if (act === 'more') {
    ev.preventDefault();
    openMoreModal(t.getAttribute('data-card'));
  } else if (act === 'dd-toggle') {
    ev.preventDefault();
    ev.stopPropagation();
    const dd = document.getElementById('nd-dd');
    const dm = document.getElementById('nd-dd-menu');
    if (!dd || !dm)
      return;
    const willOpen = dm.hidden;
    closePopups();
    if (willOpen) {
      dd.classList.add('open');
      dm.hidden = false;
      const btn = dd.querySelector('.nd-dd-btn');
      if (btn) btn.setAttribute('aria-expanded', 'true');
    }
  } else if (act === 'period') {
    ev.preventDefault();
    ev.stopPropagation();
    selectPeriod(t.getAttribute('data-period'));
  } else if (act === 'sort-key') {
    ev.preventDefault();
    ev.stopPropagation();
    applySortKey(t.getAttribute('data-card'), t.getAttribute('data-key'));
  } else if (act === 'mdd-toggle') {
    ev.preventDefault();
    ev.stopPropagation();
    const dd = document.getElementById('nd-mdd');
    const dm = document.getElementById('nd-mdd-menu');
    if (!dd || !dm)
      return;
    const willOpen = dm.hidden;
    closePopups();
    if (willOpen) {
      dd.classList.add('open');
      dm.hidden = false;
      const btn = dd.querySelector('.nd-dd-btn');
      if (btn) btn.setAttribute('aria-expanded', 'true');
    }
  } else if (act === 'client-metric-pick') {
    ev.preventDefault();
    ev.stopPropagation();
    const k = t.getAttribute('data-metric');
    if (CLIENT_METRICS[k]) {
      H.clientMetric = k;
      H.sort.clients = { key: k, dir: 'desc' };
    }
    closePopups();
    renderPage();
  }
}

return view.extend({
  load: function() {
    return loadAll();
  },

  render: function() {
    if (!document.getElementById('nd-style')) {
      const st = document.createElement('style');
      st.id = 'nd-style';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    rootEl = E('div', { 'class': 'nd-page', 'id': 'nd-root' });
    rootEl.addEventListener('click', onRootClick);
    rootEl.addEventListener('mousemove', onSparkMove);
    rootEl.addEventListener('mouseleave', hideSparkTips);
    bindRowTips();
    if (!menuBound) {
      menuBound = true;
      document.addEventListener('click', function(ev) {
        if (ev.target && ev.target.closest && ev.target.closest('#nd-dd, #nd-rdd, #nd-mdd, #nd-menu, .nd-sort'))
          return;
        closePopups();
      });
    }
    scheduleRefreshTimer();
    renderPage();
    return rootEl;
  },

  handleSaveApply: null,
  handleSave: null,
  handleReset: null
});
