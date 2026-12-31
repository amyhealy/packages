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
.nd-kpi-wrap { min-width: 0; }
.nd-kpi { padding: 14px 16px 8px; height: 126px; display: flex; flex-direction: column; }
.nd-kpi-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
.nd-kpi-num { font-size: 28px; line-height: 1.4; font-weight: 400; color: var(--nd-text); letter-spacing: 0; white-space: nowrap; }
.nd-kpi-num small { font-size: 16px; font-weight: 400; color: var(--nd-sub); margin-left: 3px; letter-spacing: 0; }
.nd-kpi-pct { font-size: 16px; font-weight: 400; margin-top: 4px; white-space: nowrap; }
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

/* 覆盖主题（Argon 等）对 h2/button/select 的全局样式 */
#nd-root .nd-title { margin: 0 !important; padding: 0 !important; background: transparent !important; border: 0 !important; box-shadow: none !important; font-size: 20px !important; font-weight: 700 !important; color: #32325d !important; line-height: 22px !important; height: auto !important; letter-spacing: 0 !important; font-family: "Google Sans", "Microsoft Yahei", "WenQuanYi Micro Hei", sans-serif, "Helvetica Neue", Helvetica, "Hiragino Sans GB" !important; }
body.dark #nd-root .nd-title, [data-theme="dark"] #nd-root .nd-title { color: #e7eaf0 !important; }
#nd-root .nd-title::before, #nd-root .nd-title::after { content: none !important; }
#nd-root .nd-dots { width: 26px !important; height: 26px !important; min-width: 0 !important; min-height: 0 !important; padding: 0 !important; border: 0 !important; background: none !important; box-shadow: none !important; }
#nd-root .nd-linkbtn { background: none !important; border: 0 !important; padding: 0 !important; width: auto !important; height: auto !important; min-height: 0 !important; min-width: 0 !important; box-shadow: none !important; }
#nd-root .nd-dd-btn { background: var(--nd-pill-bg) !important; border: 0 !important; box-shadow: none !important; height: 34px !important; min-height: 0 !important; width: auto !important; min-width: 0 !important; padding: 0 10px 0 12px !important; font-size: 15px !important; line-height: 1 !important; }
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
const ICON_V6 = '<img class="nd-stat-logo" alt="" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAABCGlDQ1BJQ0MgUHJvZmlsZQAAeJxjYGA8wQAELAYMDLl5JUVB7k4KEZFRCuwPGBiBEAwSk4sLGHADoKpv1yBqL+viUYcLcKakFicD6Q9ArFIEtBxopAiQLZIOYWuA2EkQtg2IXV5SUAJkB4DYRSFBzkB2CpCtkY7ETkJiJxcUgdT3ANk2uTmlyQh3M/Ck5oUGA2kOIJZhKGYIYnBncAL5H6IkfxEDg8VXBgbmCQixpJkMDNtbGRgkbiHEVBYwMPC3MDBsO48QQ4RJQWJRIliIBYiZ0tIYGD4tZ2DgjWRgEL7AwMAVDQsIHG5TALvNnSEfCNMZchhSgSKeDHkMyQx6QJYRgwGDIYMZAKbWPz9HbOBQAAA7fUlEQVR42t19eZxcR3Xud07Vvd09PT2LZjTavcmLZGOMV+ENyWAbY0zMNgo7DkkwjwfkQUIg8IIk1hceS0JIXgyELUCMBrDxBgZjeYyRN/BuWZYsWbIkaxtpNFtv91ad90dV3XtbNiQsCXlP/ISs0Uz37apTZ/m+75wi/B5/iQitWLFajY5uEGDEhK9zBDx0/yOzfvyNbccd2p0sbUy1ltSnk2OaTbMgScxgam1PaqRihTRIAOZUaW5wxFOlcrQ/Kqunq93R1q6eaOOCI2uP/bf3rdgUl+hg0i6++7BavvxEuu221YaI5Pe1BvT7eNPh4bUKI8AIVrpFZ+B7X/nxwF3X7T1r4kD7BfXJ5Pmthj0hSexcMjFZI7AWsCIwEFiyEBAE4j4BM4QAEINYAUqBNIO1BUUpSpVoT6U72tjTV7577rzu21/2+iPuOfOsJWNiwxOtVcPDwMjISvP/8wbQ8PBaHhlZaQEIGPjuyM+G1n9160vGdjVfUZ9snydJPIBUwZgUiU0hJADDgkSICSAigZAwIMwQEAkEYBaBhSWCEImwiHsTIQExWIM5gtIRVCzQJXOw1hfdMTBUvubUs2s/+NM/vXCvP5M0PDySP+P/LxswPLxWBetSMfCBP/zm8r1PtK6YPpC+zDSigaSdIpU2wLBEsAIhITBABGJYWBABQuw2hQDLgBBgARARhNymgAALgTABBIj7NwHBipBYAQspVlEJOlbgKDlYqaobuGy+ct11b7xN5JnP/P/sBqxaJbxmDYlz96LeN/yt4d2bpt/ROkTnSkvBmDassoYIsAR2KwkICQRuAd3iCiwIROTcD/sFh8ACABPA5L4uAhBBlHNRlsjtIzGMwG+MiBCsAAArpaIuWG5DqLWeCZ9/0Yu+PrJmzWhaOBHm/6kNEBFaSSM8gpUmKhP+6pXf/sPtD0+8rzmOU9OmhZVESJEFgYVA4hcZIH/uJbNqEDmLJkaIF5YsrHNBgN8Qt9D+p4kBdpsjIIA5fx3ljoMQARyelq0lsFJlgiIItR6IS/aTt99yxb9KdhqGbfYG/5U3IDu6DHzmXdecv2H9+Eem99jl7ekUltqGmIiImYidNZN3Ff5RhNwGuK/BW7rbDGKGFQthQBRgQUDBysH+5PgTYgneDbmPaolc7AhfR77JQgRhsiARVmXFmmGp9dNKJf2f62664vb/KLf0u9wAWo5VahRr0keeemTWF//kvo/s29x4e3uSYKVlWDNBwM6Hk1u68MHhMhznYuBdj8BS8OXkXA0xrBhn0YogsDACQBU2kd1rGh83gvULAMsES+zyJ6J8A5Q/Ef55AB/4o4oSSqAic9Wxc8Y/+C//8s4DfhN+Z0Fa/W58/SoeHR3Fdh61f/POqy+94eNPXDO+yV7cajSFlLXMSkHcqhNztvdSCKCAc0Pk00m3YM7lOHfBELK5RVPuRogJBC64Im9aFE6Oix/CueUTuzgBYgiRey8fT4SJoJhFEiMQAtfOOFAvrVzyvJdvueE7r30cEFq1Cjw6Oiq/9xMQjqWIqPf+wTc/sevhmfc2DxlobVMi1tYHRQv3pwudAmIFS3BBk91C2uB6RPyieL/us5vMJRXdB/tNBMEqghHrkyfvnhDqBB+kff0g7De18JrutXwqRgD75zWElDjWKlIolZJPf/jUDe+/YM2a9Hfhkn6rDVi1fJVeM7omveOOO+Z/4/2bv3Fws1zQas/YKFIgATtDZBgSXzRR9oGzFNG/lmXxi0AQsc4VcbBmZ562+LP+ZEh2oNyiWf+piN2GuRPh/X5YcLhsiNjFkXCSirECDBDy5yUma4SgKr0cl5qjpx9n3/D3n3zVzuXL1+nR0QvS//QNCIv/1b+7+fQ7vr7zu4e2yZGCZkpMOntZAsSGBfGLTQRDLuRa8mlhIZ0Usn6hCeQzIwTL5WD9hQ0Im5Ztrjs12Ynzv52L4cwtCYurBumwQOxPQqgvEJIEH4tSUMpxty5X0h3HLUpf/fXPvvKe32YT6Ddb/HV6zegF6edX3XDJvdfsXju1I60pbVMCdPDtFiGbCRkKZdbnsh2XvQQ4IfPPJJkfL8YI8YvgUk/JFitYryVfXvsTEk5CFlyZfW1MbvGz76eOk0mq4Jb8KXCni/0zMoSQWlXS5TJmjllk/vDqv335jb/pJtBvuvifftc1r3rwh/uvntzT0lFMBoAi8vm2iFuksBrZ8faLIsgXAgWXwi5CkHJZTiriYgQKi+2tFYWMyZJkWFBYcHcCCq7HF27ZRrPf1RAfYH0WVai4mUDiU1d/yigEbRJjSKtKV2SOmmtfN/L3l639TTaBf323c0H6yf9+9ase+MHY2qm9LRWV2LrFpyw4gjr3lkAg8cE1AGjkFz9kOhBYH3zr9RQHDzSQGutcFwuy/zk0yAVoWFdceT9ui6elsEHhxDzD3LLn9EGD89oiO6kMXyTmJxckICKlyNh6I+Gte9XVr3jHDcOjoxeky5ev0/8hGxB8/qfe850XP3zz1NUz+9vQJRYCmHyuzeTCFnkIIXy+4JuJFQTKVbE+83GW71JC0oRWK8VJy+bgLe87E5WqRpJa54v99yNbaPEuw8fogr8P9QBRHjMAm2FHFuROYVhqoszfExGI2aXLzAipBJC7RcniFTGzlWYrlW379b9e/q7rL/11N4H/vanmmtE16VUfve60h2869J2Z/YnScXCiADk8wTtR97DO2sm7iBARvAVn/wuZhoCZ0WwYHPvcAXzuu6/EH//FOTjjnPmYmWyBFPJY4ZeAGCDNqDcSpFbAygVw50psId5Qh/XngZXd7sG5H1ccst9MZH9mG+vL9BATEOATImYyaLdS3rk/HnnNe288Y3T0gnR4eK36nWzAqlWreGRkpV13w7q5d6/de+30nrQ7isWnyTnOgpDVZGkd+y9nh9nl9CQev3FlYBZoAcQljd1PTWLDfbthjIW1NgvkoZgi/9+tlsXkVAtLT5mNSlVjfLwZ9j57Xzn8/ynflLDxUgjabkHDynOW/hIToNg9Q/Zlm+0LgZkplWZburbsUde+929+NH9kZKVZtWoV/5YbILRhzUkkIvztjz/57cmdWMTapAJS7pMUAiS7TxfgYofTIzvWkqWheX5PIbX07xaVFMb21LFj6yEoxTBifIDN8R0wwVpg7sIqPvCxF+Afv/py/MNXLsMFFx+BJDWZq3Kbhcw4yKeZxOxOC+c4kSAgsMUUN8QrzqCT7PvzD+LfQ1z6ZFumkZQW3P5YulZknV6z4SQqpB+//gasWr5ajdBK8+eX/csnxrfyCyy3UmLSFKADUBbXgl/0+GKH78/SvPCNEgqe/HvEuy1dYuhYwRgP1CnqqIKVZjSbbbz1nWfg5X94MtpNweJjZ+NvPvtizBsqI02Mrzmk4CpCXl/M+71FO9InizPCDoNCBtgd5jalUOD5NbA+fSallEmn0+m059xz/nj6kxhZaZYvv039RhsQ/P5n/ux7F+/Z0H5v0qqnrFgJESx8mteRL1DhcCOYCWyxKPIZTyh6bBYXcg7AWKDSFUEpho5dsAyFnFIK9UaKQxMNEANJ4lzZ9EyCeiNFvd7CzFQbSnnLFMlQ0RwBtS4+iY8WWeYmYAUw5wE5PJe1Nsu3wilEIYEqbjQxa9OeTqdMz7sveLsLyr8qHvAvw/NHRh4VkYO9j9w+9qX6eFs4IoYIWWt8mAtYvYVFCoGFlfCgnpXKYxfAAmKH71gOVEo49taloHAWvv7WJ3HbTY/jkfv3oVKNIQDqjRQHDjZwxOJefP7rl+P8CxcjihjV7hi13gi9/RV88KMvwlHH1rBv3zRSI2DNHkvybtBjQD6PzzZGSGAAjE+1MT7VKkSNHLEtxjopZq/Ivybe8BiGkySRAzPxF97/iRv6R04cFsizu6Jn3ZkNG05SGza+wx76xQl/u38jvYg4MSBRROw3m/PgSgXmCnCIJQTMBI44z6MLloaOokoAUhnzpWOFR3+xDz/63uNotxxtNTHZwPEnD+D9H12B9/z1+ajX61j9FzfhgXt34filgxj9ySZc9bnbccllS3HlO85GuYvw0EO7cWC8hVJXDNb0zCLOQwsOqAUSm+CSC47AkmN7sWX7OERcvMh/JsQTzv8O8ul0gNdd0WcJJDBGop6+3RPNgV2fPeG64Q0nqQ0bRuTfrIQDwvfZv7522Z3f2nNn81BqdUTKuUpnReSzg+DrkZEpLhUEA2liMFNPoEsa5Zr21THDeLYLHbCxclbofS4rAjOh3mzjqON7cMW7lmH5xcfi0Qefxj995g6M3rIFSpcAEHr7S5iYrKPRSNHVE+MNbzkd73rPeZipt/HpT63HdTduhYFCtVbKUlnLPtfXDGOA/eMz+Myqc/Gqly0BAFxz40Z84JN3o6vWlcUpIpWfBiqQR6wy9ymKC8kGwZIyUSlWC6rNc3/095esfzb09BknYHjDiXSb3IYv/NXta6d30yIdi8CnnHle7RedOdsQ8UAaKULSEvQMlfHC156AuMrYuXUScTkCKYJSnJ2CAAM4gC4P5MYAE4daOPfCI/Cpr1yOQ+N1/M2HbsFnPvxT7HhyBrMG+9DVXUa5WkaSEipdXajN6gFUhPU/24kbrtuIufNqeNt/W4YXvGARtm0/iD1761CRAisGK0YrEUxOJ2ANXH7JUXjHH52OZsNCBDjhmFm45oebMdG00JHOTox4N0Qh61PuBBgCoNizbQE6Z8c9qwo3W8nJey5f/OWVs/87MLpGfukGDA+vVf+44R2Wdyx91dMPmz9P0qZhYkU+XDBxBmQhVLMhuBJAimCNIO5mfGzk5bjkDSfjouEleOz+Xdj44D60E4tGvY0klQz4Yu2KH/bpY30mwRnnL0DfYIzHH96HxSf24bvffBA3f28Lhub3oVwt+czD/eZIQ4hhBWCt0N1TweS0wQ03PI57730KL7zgGFzxxufimms3Yqpu0GgbTNcTLJxfxRtXLsEn//p8vOIlx6FeT1DtjqA0YdOWMXztexuh47iDLXNZE2eKCyjKq2UOLouKpBEDxpiod9GXJ/sf2/PZ4x9Zvnyd3r79a/aXuKBVLLKa33jqPz0wtZNPZJ1aBqlQ/YXqFQX4NiRjQt5tTLWw9JwhfOr6lWhOp4jLGqyBrY/tx/bN49j86F488dgYdj05gQP76piZSt3iKUKlFqHZsli2YgFmJlq449Zt+OfrV6LdTvFnb7kRfYM1pNbnX4XTE5gs6+sK8qnr+MEZ1Lo1Fh3Zi4cePYByT4zTT5uD17zyRFz8wqMBEdz048346r8+hGYrxZVXnAGB4PNfeQDb97ZQ6ankhA6KvII7BSZALIHoR+CcKRcHEFkbVUgnUxvffc72U6688q2pX3bp2IDly1fp0dE16Qdf983hTXe01raaDaMVKy6Aa9b7aPL8rLCAxbNG4qzYWgtEFp+67pVY/Jw5EGtx/dfvQ29/N449eQhzF/VCRe7gTYzXsW3TQezbM43J8Qa+9Ol7MDNlcN6LF2J8rI6H7t2HUlWhlVpwFEGXI0gAzIgLkLWzSpMhlv7MasF0I8GCeVW8+pXHYfl5R+KYo/uxb980/vU7j+CaGzdj+64ZxF2Rd0sOkihXyqjUYljvGomVQ0gRijn4DXBsncO4AkTOBT1SQGHJcFxTPTT+2p//04uvLqKmGWg0OgorIvT6U/7PXyTNWJTiDoSRpECmw5HmIhY2w+BdWkeK0Zox+OvXXY+zLz0K2zcdwPofbAUphVJVo2eghLlH9OCoEwZw3HOGcMzS2bjochf8/vWqBzBxaAZp6gqdVmLwmasuw8xMgr98+83orURIfUJPmaIhB/wyWUpW+TKabYuXXno0/uiNz8M9v9iBT31+PX561y5MzRh017owOK8v29RKcCMgGF+9I2PFPHbl3U9W2AVgr0AKIWxEqIwcHC7TJvoLEfk2rV5tMVpwQSE6/9XKb5y7+Z76He2msUp5oI1UAYySDJIVz91mGU2AmV3ERquVYGayAY4Z3X0Vt5lWkKQpWq0UaSow1iI1KZaeNhddfSVsePAAKt0x2okBM6GVpHjb+5ahPt3Glz5/P7r7KxAJpEyeSnoJY17cUZ4epsai2sU4+uhu3Hnv00gsobe/ilIpggFg4CxaiLPXc2o8Kbg5Txh5lDWvB9zi2kwCwxnxlAF+ITCDLJcqPKtUX37np5ffHtbcnYAR99pPP9F4q7RiEDesEJhRWFifRmaVq38TYmcB1mdDBMAIoGON/jk9sAQY68gOUgStY0SVkrMKBsRa7Ng6jVSm0NUTQ4QQlTQsAXHE+NuP3gliRnd/JSv+UHA1GTTMOVEf3AAY0Epjupnirvv2o9bXDR1HMEJIkfPJlqkjpmSqCQqbQ7nbDakngngA2aYUpS2BvAlJijBZics8lTauBHD7SDgfIkJEJF/7+PcGbvzKvieSKe6DSiWLND7gEvJiLkcNveWJhbHicmsP6wa3ZASZnMRmRRtnpLl7DbcYVrzekwNdCSjlawTJOWDxSKv1JEqAGyi4zOAGOMDLAihyGqKsEkbmYp1b4QJk4X8u8BwZEOj+nlop4FxBiZfzEGAuaFY55JoiukxamcmjB8eP/eEHL90PEdIrVtymAKTrfzj+UmlX+iw3jCJWmbUVC/PADBXUaxbWW4AXVqWAtcYT4w5acCo2yehImxr3vRnrlGM2Vrk3UJo8xh+CLhWYrYBmUkZjOv/LOfqawdwehxL2Yq9gqZxpirKMrqgjUgQjhGZqkaQCY3NIu1qNoLXyMSHnoSko7wLv4A+Az44ISA3Ks3r2TtqXAfjy8tW3KT00ul9AwKFDyatMqoWYRIrKtRCGKK98ibiAobOvqRSMBaqzIkQBRGPC9GQL7bYFaYJYQbmqUe7SGS9M3qIDn2MZaKcWU9NtTE4mABFqPWW3IFYKaCayKjUnWCiDnSXwDz5oGiqio5TFjAzi9nwwa0arbTE9k6KrqnDU/AqOGOrC7L4yKiUNIsLNv9iNPRMGpVLkjSgYRYBaOP87chjcxSiRluhXAfjy6Ib9zqd84v3f7L97ZGKrbcR9YCPspGZ+wdmLZSUjtpEddxSYJmBqsoEPffFiLHvRMUhaBlFJYc3bbsD6m3eib6gLB/fX8fp3noor3n0W0sSClWPSLMQxah76TRNgfLyOzZvGcPtt23HbT7ajnQDVWgmpdRpQGwqi4Pc9myXciWQKPNfLuTt1CjrkZLsPnKQIB6faWDi7jOEXHYlLzp6P4xb1oBR3MoyvXbUOtz02jb6eioNYfP4PFdwvd7hVeIpTAEFUJkXp5In9h4659gMXHdAA8ODN48soqfYJtS2DvMTV+UbrLckCHbRe0N84E3Z/pmIQlzUqXTHikoVSDCYLsd7liIGKCJWuEsSKV689+6++WRUcvXgAF7/kBGx8bC8+/pHb8cgjh9DTW0Zqvf+VIHeRXKJeZLgKrsv5AzksS8q5aYBwcKqJ1168CH/5hpMxNKvrV6i/i/QrMrVdeJucOnVlbDghxEyWxNi4p2freONsADdoAGjXsYIkAnHLBqQtk2owMqCtyIB1MO6FuGCMw1NMasHMsNbmuDp7HYMAaWqgtEKz0cLURBOs3GuxYvT0VRBFGta611uydA7+8aqX4a1v+T4e3zKNrlrZqSyC0JdUpikC8gwIBdIdHBQVnElgfHYC1oRDU0186C0n4spXnggASNoWUcxI0xQPbRrD5h2TODDZRhQp7B1voRQrz5ZSoT7gXGZDBddADieyrFwBFZfRTkvL3QYQIJafD1j4HghvJdZvci71yOSdKBJt4gORl4qE5ClQgpwXMciUB4C1gogJP7l+Iz7y5z9G/5xuV1kqRk9vjPNfeDTe+q5z0FUtIWkZdNfK+OCHzseb33QjjEhmWVLQBuUpX1BKS7YGQX0BDv0G7r9VpDE22cB7Vi7Gla88EUlqwUSIYsbVP3wcV31vIzbumEbT+BijFPr6qyiX40JXDmectc36EwqxSak8ZScigYGo6PkEQK9602f7HvgploBSnx/m5AWzSx0pCzSSYfs5a0xe31QAqToAby4Iq3KONvxKU0G9BVSMhhGBGGDy6Rb+4bM/xxNbxvF3V10OpRkmFZx08nycfsZsrP/FGHoHqrDBCjxcaIFMECbsMhQRZxisOAPQ3EIxlGZM1Ns49+Q+vOd1pyAx1tuI4N3/+6f455u2obu3G92D/eiNdCZ3z/Wkubo6ZD5ZEhBSWQoBngFWIBK2pg3LasnlH//xAD++MTrBihqybEGsyAbZturEVVAs+8Ob+hcNQQfMz8D3AiFPKgepOnBAAnQ5gqrE0BVXpFV6u7DwuCH8ZN123H3XdrAiGGMgAjzveUNotxPUG23MzLQwXW9jaqbpcZlnCrOs/ywzrRQzzQTTzQQzzdTHJAKTwftff5J7TivQivGJf74XX7jxSSw8ajb6Z9egKyVAK4hSMKx8wA1uxccexZ7t82Cdh69tVpu402GZyYiBKD1wgAdO0K0ZOpGpTIYSa9nnlwXXnmUOkALOkWv4MySi6Ko6dBXwGUuBrOgIaDlnayXIRdyGcbmMxx4/gHPPOybEedRqZcybU8JnPn0hTOpQ1IMTDfz1J+9B01ooVgUWztUS0/UE73nTUpz+nCGkRqA14aNffgh3bprBJWcN4rSlQ0hSgzhSeGTzXvzT9ZsxtGgAB9tA2kw90guUYo2usocfAjbGXMCAcr6goz2KCTYYoPu7MXGXakp6ohZLS5zKpC0uCOQWFKRTVmzwTgW1QREIo4LSmTrI+iwTQYEFO5yT45DHC4z3m8wMaJ0hpyhoS7c/NYHenjIWHzOQvcz3b96CH97xNPoHumEkZ+7aRjBnMMYfvXIpSqUIALBz9yFseWoCzITLzp7vOGxfFX7puo3YOUM4+YgyzjuqB8fOq6ISK4xNJ3hg2xQe3DGNKC6hEjOs9boQrzOlTKnNOWxRND7OsSTRGu2Ul2pjcUwBu84xdvJ0uTi2p4N4zgKqFOi5oPUJGAcVlGjILIToMB1AliW4h+MANWvXEbPkhIHs2wDg6T1TmGkDX/vWg1jzwRei2UpQijUuf/Fi/OD2nYVTy+CIMTPRwvBFR6JUitBopiiXNL5yzQbsnUgwNLcbZ540GwQgjhQOTTRw2wN78KE3PQd//JLFOGKouzNeGYtbHtyL1SNP4MkDBr1dEdKMlaVs8S0XNyAX94bPSh4+aREdw9bQAoEFmCmDVEP5DJVVkkGuLYoKwdZLVDp2F8+ywFQgKZ7pgow4bN1YQWoEzcRg+85DOP+8+Tjz9IUwxtUU1hjc8/OnMTSnD7eu34WxA9OolCMQAeeetQhHL6yh3jKOQlIuWOpIcNnyIwEApZLCTL2Jm+7ahai7grmDFSyc3eVRXccN/+07n481bz7lGYtvjICJcMlp83DtX56OY4ciTCUWpL2FK4YllWlJg7uxSmVQtTNAgiUmgSAVXsBCPChcWBrCM9uBKO+/cq1DHlPxAS7HU7gzaBe6UfLe3s4YrGOFShejVALiMlDuVpi7oIw/ectS/O9PvAhKMdLUbcBP1j2BhzceQu/sbuw5kOKmW7cCANqJRVdXjItesAgz9TZIKUAxZloGJy7uw/OWDiE1Lr388Z3bsXV/G6oUYc6ssqs3vE7ouKMGsOKsIzE+2cA/XrsBV37mTrz97+7Gv/x4C4y1YAZaicHc/i783RVLIMbASiBeXH1hCqc5NI4HF0uc9UE4FavSA1pAPQHkoqzZOWQ7eRHlCJgCBdgBRYQU9ZkspxS61q3irEBSyinhLrr0eCw79wjXE0CAUoye7hLikoaIK8RKJY2dOw/iY59cj3JPNwwRStUyrvvxNrzhVSdBexf5sguPwVe//wQSY6HiCI2khYvOmQ+lGEnqwuK3f7wFuqsCA0JfLcoTAV/979gzgT/86E9x/44GKpUSiAhfGd2N636+B197z1koRxppanHGsQN44Um9+MGGGczqKReqbi70O+RyldDpT+TVE87L9DAxl0U5a7ah0yS0iIIyKs4i77EtZjQ2Gx9QjB2dli5UAL4O26Cuaglz5/dizpwa5gzVMDhQRVzSWfzQWuFn65/Em//kOoxNAuVaCQaEak8Jjzwxjp8/tAdKEVIjWHr8bJyydBamGwkMBLVujUvOWeh0p5rx2Jb9uOuxcdR6qzAAlO4oaMBEWP2VB/DA020cddQQZs/tx+DcPhxxxACuu+8AvnrLk2DO4eiLTx5AapwU0vouGgdvKIAVFDNIqQ6y3rkkr9zTqqxTksgXDJThGpxDuZKBfaoDA89HBHiROTEsOIOYi2moeC1Ohwvyv5rNBPWZdk6uwGmKDh5qYMNj+/Gjn2zB7Xfsgi5XUB3ohiH2agqFlDS++6OtWHbqAlhroZXCZS88Eus3PoR6y+Lc5/bj2EV9SFKLSDPW/mgrpm2E7jgCmhb1dh6HtCaMjc9g/eZDGBrqRQJVANUIPf3d+NFDY3j7S4+H8pZ97FAFMQNpAC1D3QHOCJ2sM5MAhG7drHmCI20L8sZQSTI4a5gr9vSi8PXQ3SJZ0kEwSp6h+BLKyfKsS90HNa0JN9+0ER/+8O3oHerJul0S6+DgmUYCHWn0zu4HIg3DClBe3ghCd28VP7l3D/YemMbQLBc0Lz73SPzd1ZuwayLBy85b5LgFBqamG7j+rt2o9nXDgKAjjX0Tbafi8880Pt1GQwgURa7Q8pmNZQVVKuFA08IY6yQ0ALpKCopzarKgV+/oxg/pofWEFYrCAVKcWAYMQUIu71xRIElyDY5VyNwUQlN0qPg4VzIXXZAN8EVBolj81W5bjE8bTLaBybbCVMJoSoS41o3BhQPom98PKZdgtfbVpoIll+FElRL2TRhcf9t2EAGttsHQYDeWPXcQPRXChcsWwoqTSf7wzqew7WCKSrUMC0KppPHUgSYOTracWAxAX3eMSjmGIYZVGlDauRTFSJVCpavk2DHPjddbBilClY+c6Cl064R+BtcvEVTXrolXiBJOCU1RjpUiRQV+tbAZ7JqgsxjhF59Ct0JWaPBhWumCEpo6/z2HighRV4y4WkLcFSOulhF1lcGlCJYVUoQS32ddXrkgysWmSlcF16zb4dBVjwldeOY8rHjuLPTWSq7AEsHVtz4F3V2BaPezUazw9KEU920ZhwiQpBaz+7uwZGEN9dRCxcrDDRoq0mhb4KQFVRC5eCMANu+to2kJpDWglTfAnLMOm2eVgzEyl+ZjAUiabMlOCisnLgp+mh01aJCTFzab1+BpON/kkCGP2QJ35vtErrsEYRGfpTEzO2Hs5CCW/AKHMp+CDJDzZhAmGABdtTIe2T6Dux7eC60cRLD8zPn4izedDGsFWhEefGI/7n5iErWeSl63KAWrIqy9c7dzvz71e8dlx6DVTjCTiFvUSGGiZVFmgyvOm+/cho8B6x49CI6jzPJd8C0oK4IaPJNd5l34ojRE8RQTy5gbG+C6p0OPb+gkB4VWKsksPcNuKFR+4WQUnX/gewsMFD17oSZcKOE5rzNsqD2CRUE6WkatB/mM1vj2Ldvd+1lBf28Xjj16ENZNBMK3b92GGaugdBBYucfr6y3juvsO4IEnx1GKFFqJwUXPm4cvvuV4zCqlmG62Md1MMKdi8MU3HYtTjupDOzWINWPTrgn86LEJ9NTKmXbKfd5szlROxGRQNAIuJGCGiBnTYNpFzDBWhIq6Rt+kTF6Am+t+qCO45HMW8qkm1kr2O2OffNFmvT4o/3e4wonZqy4K0AaTn9fgUl3JMPewIe4U9NQquPX+/di5Zwrz53S7ViUAihkTUw3cdO9udPd2wWQyEXeaFBOsivCuLz+CGz+wDLVKjFZi8LpzF+GyU+fgsd11AMBJ87vQ7f+tFClALN73rcdR5xIGIl0Yh+D5CHRKZ4JaI7w3MYvLiGQXGytb80YFdJTNtuB+nOU4nCM0MgvnfWAOvmaUYg1mQrns/mTNWSxJmaEjBWZCpRKBmRDF2uPkKh9L4PPo0BEn4WuFRmzKuF1CFEcYq1t876fbHZmiFSLt3ufmu3Zg+4EEla7YF46h2VrBEKO3VsEjT7ex8tM/x86xultgAD1dMZYt7sOyxX3orsQOyogUmu0Eb7vqQfxoUx2z+qtOQZdPWclkMdbjXll6XVxbN6kLRLxVC9mNRgyEmahDXFQYosTOsglUSFe5gyewAEhr7Nw1hS1bDyJJLOKYMdU0oFIEoxiqrDF2qIktTx5Eq2VRKjGe3lcHx9qpFpgLlpO/bz5Bq6hmoMy9GQKqtS5cc8duXHTmAmfZnib+xq07UK51uw30GUvQADlOABjor+Ge7TO4+OP34m0XLcLLTpuDI2dXHCLr33/foSbWPTqGz9+8A/fvTjE4pw9WKa8LhduIAEiqXKEBztV6+ea7xD4CNtKK069alnLpTmhNVGj3pwxs8xR9kZ6UQvdgoePFikWSJLBpmnEFSilwKc4yBJOkSJPEyVIUg7UGlyIgVhmeVOxmEfjTlVlRQYPPhYyDgHarBZMmyDrpmGGjCFG1AtEKSilXr5DT/JDX/rlWf8FMq43JmSaGujSOG6pgTm8MgWBsOsGTY008PZEirlRQ66u6xQ8LHBBQzn0/cy7SNZkOKfcUzCzdMnW+rrbNpoku2k8cDQlSCWZeDJgZL5BhGv6xyX+goMFRCkoRWLQnUCjDPjKFXSmGjiOPEXEBekZhHoMHr5AH+6KkpGPCSSHVjbrKYBN1KCK0VrDaBeBGAjRSgyhilEsq6HQAYqREiKuMOdUSkrbF/fss0qfrsBAorVCOK5g9L4Io7apxr5yG76inguyFOp43N2jHY4sgiohscqA3aW8kADj/7K/fRrp7eSpNA1aqiPd3TrOiTCZa7J2SjBT3VhBI76yRDx0PFV4vL+QKMkFwTnsiVy4UP1AAArPgxgWlXGFjJJDlinGwkeK0I6sYXjaEGx88iPXbmuguKT/yjHNtqK/7WREUwZM7BSlLwMYYPi6FiVy+Iu7oRWOIVgWsjF0zULVXUXPiZzveOv88DQCplbu1UsvFQpgdCZN1lGfQdPD53lcXwTZGx7yFnAljL1ks/N0P2RDK83z3mgpZ90HgVMOQJzqsyY4Ls4FCAVgYuBSQXSNAKwU0EZ6zqIov/+kJWDCrC39w6gDO+/jDaFmAdd4BWdR6tgBMNyxqZXbIbZHb8O6Fnu1ze5jCiY8LE31z2lY4jqGa5q6sTZW13GbF0drOvbP/XRgL5nWU2cL5CtmEIxgwccrzeQRlAqmMsA7qYhyWEubsEbL3pcLiFzkF61NX0gpJoY8YnixPQJhOgDjWWHZ8H1579hwsGerCjrEmAGDXwQZaxjrL9ykwsjEELrXtKxHedEYNtTIjlVwtnU1hYcqk+xnSq/JnkPC6yDlzYnbNdmkb2rZHswYNouguY+oTrONeT0JSlpKHHaUCw1WofkO0FaCTK/ZaIUF+csLoSZE85S3yC+TZpEZiEUVupACQa1GLNUcKwUwjxfyBEvZNtSHWbYiBYG5fF05cWMVQT4R94y3ccv9+bD/Qwp2bJ3H+0jGs3zKNBBplVdSRehehCK22xdGzND77ioV4+Ze24t49jrA3oTmE8kaOfCCVBzQpSBGloGnIeigEUaykPjGlk9b6MM9ZjYysNOec/63rOO6+LEXDEJG2CFiPZG8qHeMHJE+rgs/PwCZGaqwfTStQEeeMmSrKx6lDUxMa9+YNlrF3vIVm6vApKlqeL+aYgdecNw9vuXAR1j8+jo9f+yR0Kcbzju5FrAjb9tXxxJ46pluCOGZEpQiJBRoti66ya8YzjA7cxknRGQaESBmcNqRw99MJxtuESkmjq6w9BxzEt5JJ0G2Bjg3j2YIMn1l5YZsY6pnFND32w6f+dMGlWCuK9+2b7TynwnehXKORe+GCsKo4MYpzDbwE1DToKxUByllKb18XViw/Bs997jwnMbSucDO+XO8s8hzQ1rKEoVkVfPmvluH0E/owkzhVtfVcdKbNIcbfvHkpPrjyeFTLEV79/Hm49r3Pw6kLK3h42wRuum8fHtwxDcOMai0GlyIkxFBaobcWQ8UM43ljFFxocLsNIzhxTglffO1ROOeIEt59Xj/OWhBhbDrJJoAh66phr4+ijmyIOR8WEngVqwikFSnGdwEAs0F6dHSFAQAtcmMznZ6gKOoVEREOZUGh8Tg0WTP50QJF4Wlu+UOzq7hwxdEoxRqLFw+gf3YNt96+OZvDYNmlrBlq5wOfjgljk2184AsP4ZFtE4gjRmI9M+ePn7EOE1owWMFEw8BYwaF6iiMGKtgz3sDmfU0M9JWhPUySIpwYctWvh8gzYS4K7aceGKyWCA/ta+Pahw7iqlcfid5qjMQY/MP6MfyvOyYRlaKCFD4UVp2ulDq0oQQhEcQlhfrBqVqrcT0AYAUMAyTDw2vV6OjrxyzJ9awrECZDPpjYohiLC0M22Fk7dM4luy4UQXdVo7s7QqNtkBjBnNlVsFIOw1G5NiYD2gp8QkuA+3Y2gEoZg7Nr6B+oYWB2DbOHujE01I15c7sxNNSFOGL0VhSYCOVYQ2mG1uqwdiFn3Rzk4X7kcZhJF2IcBSm5cr69HGvsrhOmjEJvNUa9bRAphTefPgvdsQvSIfXMepxJ/DyhTPngZwxxQF8Nl2uANTc89PZj92GtOJ1iBzAp/AVXSbqoV8Q4sg8WpHcqp+ss51pJjhSmGgYCRm9fGbXeElIByt2lrBGCmAGRbF5QJqyF6w/r6dVoW0EjtWi2LBotg0bLYMb/OTmT4mPf2YxNT09jsEfDisFnb3gSlWoFJy3qwVTLFGYueUMqLHKoJbIWU+/7lWLMGGBvw+L4wQhnLipnTYcZxeqzm8BPWBQ+U9ZLXJjGGNZOMcO2QGn6hV8yK2IVA6vlzAvX3s1x9xlG2pYUVKb3pCLHSx3dgJLlxK56TVOLWf0VnH/2kTg01cQ99+0CRwpxV4ypmTaarcRZisqlLqwY1gLVWgwDg4mpBEqrwqzPvGADM6YbCfqrjA+8/Chcc9ce3LJhAvNnV/H8JbMx3ba468lDACtEkfID/gpVa0Feqf0iTrVdlva8+RFeelwF/THw4NMtvO60fpx1ZA0H6wk+t/4gvvBAEyouKN2QzyMlzmXq8BMaHWEPg2qNqT5x/66t/+dMYDWwhuxhjdquefjMF4+s5Lj27dQ0DGkoX0MXFjzXDIWCI1gwh9mcQmgnqTva1s2PYGZElRjVWgWpWEzOtJ1WRzkLDRB336wyJqebaCfIgLNiWxHYCZ20IkxMt3HZc/tw5+YJzFgXDBMjOO3oXszpL2P9lgnsr1t0VXRmjSGjYq2QCjDRFpQjwrlHxLjkmDLECn6ypYGf7Ugw1Rb0VwiXnlDFg/sSPHLAorc7KoxoIK/DCpqofKggcd4nYAmGevqVmhx7/c43z/0WVonGGkqfdVTB6afPVzI08ADHXUuttIWU01BIQd3WIdzqSL9UNvSR/GYUx8eLn1hY6iqhqxaj1U4xMd2CZYJWjHYqqPXEqNfbGXoZXIVwPj7GHWuFVtvgNWf1Yd3GKeyZMohjp9autyzm95dw6lE1bBlr4tF9TZRLUSa3N8xopISeMmHF0WWcvTDC+HSKHz3RxEN7U0ApVCsO10otMN0WlGOFOCak1MlX5AE375K0WQEqEIhFuZukObVpYOv+525YfVJSHKbXEQOWLwf/4hdXJpZltbAmSxDn4z3rFfjhoPYNaRzlIx7dMD6VVcnGd4ZYpSBag2ONZjvFwfEGmBkDg92IY43pluA5x87C8UfUMNnyNQQXYQjOYAAbJCCFFlOHyzj/XK3G2Fe3uHXjBAZrMc5Z3AMiQSKEBISuWOGlJ3ThA+fVML8MfPHuKXz8p1N4+KCgVovRXdUQ9r3EmlHr1oj84jvX6YrE4iBBkPggzzlX4TRBwnFMnKZrNqx5Thurb1N4pkCweAiEsQZyyuXX3snl7mU2bRlSpDqRR2RTZjt6iYkznaVkIFxhSHfonPElemIt4kqEUjnGxWcM4cWnDaIUMW5+cD++fssOh6iq0NhARXm3GwySCF53Vi9u3TiNPTNAFOcZEHvmrJUKjp1TwVBPhMfHWljQF2PJ7Ag7DraxYV8bu2cE1bJCKXYgm0Gh8TqDRLgw/5py6AMB25JMfBx+BopgBQbVHsWN8Z+/dfM/LFuzejVAZH/lyLLhDSMEkDCpd1uxTg2RQRAFi1dUkFwXhpwGMj07ET7fVgxSOhMnGcXuNCSCdtvgnBP7YQG0EotLTh3C7P4yEotcf89ckHxwpkKrVTS04kwKGNQX1mc/lUqELQda2LCvhcHuCFsOJrj6wSnc8VQb01ZhVk8EHbMnVHx6GShUJp/C5lkOqTzVLEIyRPnYmjAijTVD2RTaJO9es2aNxcgzDf4ZGzAystIMD69V91/7B3eapP5FFdeUMKW5xt3l0iikckENEbhaKaCLIV3LwDSVNysIEUg7d9WyQLmkUS5rtIz4YUmRA92KKKSbrIe2BQa7Fd52/hwsnV9Gw4gL6MEnM8MqhmGgVNGYMcDjYy2cfUQJS+bEQMRQkYMdss8Q6oMCGJmP0EemfM5AShTAxCzVzU54yrU+pRoTX97x5gV3YK0orCTz7xzeLYRVoFMeuLbHlMsPI4oXiCRCzJwFWMobE56hqs5UYoXrpIozOAs8KoiQGOC4hd3445cciUrM2LxzEnc9NoabH5nCrFoJWhPSgtwPhW70k+fFeOJAC+MJIYoKuTjnrVFMjLF6iveeXcOHLpyL/VNtXPS1XdjbJMRRmPOTEz1cUDkUQcKMLvVkkg0nX5Cht85DiUWpTGTau3umJk/esHPRIaz2zdb/vrGVJMMbRujB77/iECF5K5Qmy2SFOm+jcF2DHmALFuJdjPUBKas2vUg14OTIuFlH1G/YPo0Pf2sz/uprG/GlH27HhSf1Y/XlC8AsONAUcJCUFLAjw4SfPdXCoYQRRcpjM8q9r3YFUdM4JfaxgzGeM7cEABisMqqR60vIxpEVbuMILiWD5LObmHzDoT+FID+qhsKsaV/hK2VVFFHUmr5yw58ecRAngfBLrkv8pfMsN2wYkeXL1+l7brxk08BJK3tUZda5xjRTUsx0WLmftYAqzgdzhzkKnFeHwZ+Hwdi2MA4+Kim0U0FiXLby40cmMLcvxttfOIRG2+CBnS3EsUKkuYMKLJfYd0A6v8w+BjUsIY4YS4dKWDxLo9kyuGnDNCabKb547wTu3m1QLntJicoLtJBaojAjLowt7uAlwmdRhw0gBFLV26t5Yv/ntr1p/uewTjQuI/Mb3h/gLjIDgEcqs26jcvd5Np02zEpJAS2lwkStbHMEhVZOz5HT4QP/iiyWw1RClsFEOFg3OHIgxv+4cDYmGgafXjeG8YTQV9XehemsUBevF20YQTlmHD9YwrxuhT1TCTYfTNH0ly9NtQSRZnSVlZ+eWJgBROT/s3AZkJflU+Cmw/ejeJGQBxmtGK71KDUzcecxj/W+YPQkCIZh8SsuC/03ZkeTjJz4qIyMrLRdJllpTWuXxBWVQqz4ijS7wc4XH9mMHO3b9LmgjsuyooIr8b7UFlpALTMSYvT3lLCvCfyP7+3F4/va+Pvh+XjRcRXsn0kw0bZoJCkm2xYtS6inDuo+ZV4JFy/uQoUF67c18MDeBCkz4pKCjhQGe2PUqhqincSdipZPOUiYzZ0O0EUIyuhc/JAVGRKLalVRa3p3uTk5PLqGUjz67H7/179BY3itwshKc8JbbjwDce+oFakQjDB7lSQVgxB18L/5nNCCVM/DvqZ4R4vP3TMeifNZPkoxDkynWDxL430XDeKxPXXctb2Ov7xoPh7f38Knbj+IowcrWDIUY+dEiof3tHEocT1hzIBh6ri7DMFnU2f3ZTaENptyhY6GbGS3fhTclDvdFlFMTLZZnRhbsfmKI+75ZVnPb3yFScCKll5x06W20nedmxBnwMpH2qI+Es8ycbawAXlnTd7qRMVawy98UY6imNE2wGQjxScvm423njfkBD0MbNtfx0dv3Y+f7Ugx1hSUSgpa540RJruIAdmVWEzZPLAMYORMDFBAfw+TGUqhXvAjcyxp5wrjiQOXP/nmhTdgnWhcQOnv9AaN0dEL0uWr1unHvnrpTao98VooTVZFZESs5ZyMD+NhOm60EEEKcg1sWUDO40WmIOAC9kOFWyyIYQBUSgwVKWw6kMJY4FAjRaMlGOwu4e6dLRxoA91VBdYhvy/M/afgIvNN7ywi84EaAXLO3GP2+fwdaB4JMBCLSIMVs5459Ppfd/F/7TtkRte4Tdjwzy8ZQXP8NULKWl1iCzESfGmGDxUUFBmGzr6LUMGAfQe9T+mU8kgnd85hKxx36xS3UMp1vZQijUqJoFigYw0VcX4zksql4JnKo8BjU0E6TsyeVOHC8KV87o8tyGGQXaVlLaKYSRH05Njrtr9+3tW/7uL/RlcZbh/9ml2+ap2+77MXPTznea/6hY27LkdULsGmKbGbG+8CtK8HlMrkhCENzVI9v1Bho4KVgjuzi3weJ6OkGZsOJKi3Upy+sIRNexv4yx/sw4ZxiyhS2c9QoXGaPNmfgWecT7Eijyuh47mQQythOG1BPg+IoUpVAaZemTn06m1vmP/d32Txf6uL3JavWqdH11yQnviOH57VLA1+h3V1kbSnUyjSRUaos6U13MGCbO5n6HSRMDfJ881hoWxxsfyISWuBqabBkkGF/dMG+9uE3qrOx05mJJKrWJkIUD5JEHRMNbSqEJyZDps7SpkuNvMVJCl192hpzeyKJsZfvf2PFt31my7+b32VYdiEs9753YWHokXfNJX+F6StKUPk7hcKF+PYgktBx4fL8ZV89gTn9wpkgqm8bggWqZjQTAGtCFoBCaGgKy26LuTCYhwubc9H6NDhzF/xmVg5l8Mk3NOtaHr6jp4D21+/4crnPPXbLP5vfZvq9tGvWQyvVbu+MjzxjnjTNzYMndst5e5zhTWJNSmYWQrtSdkHVbnMhQslP4rDLpTvsUV+oyoV5N2WCTryqW42QobyWoS589KFQpocqvDQUlQcsJRNPckvWYIIUimVFEcR65mpvx265eo3PLTm0nGsFfWrqtz/vPuEV61irFktAMnJ77/jDxq69rkk6jnStCeFmC0FqgzF+7q8VUqRXxaIUp3Wh2KrT4472YISWQpQgHQo6fKbnIrDMjrnyxULK+Quxw9bFGai7ipTY+apqDH9rm1vmPt9EAEfshx43d//BoTXWiuMlWQuW3Xd4BN2wcca3PVWo8tAUjcuSWIW+KAXrg0saIMckFXI2aVzzBlxcTA28lkMdNgnoRyNRVEki4KEplg8Fq5bFCKIWCtMwuWaUqaNqF3/Ut+ebR944M9O2+8KLPzOrjf/3d8p76tmADj3I3euOEC9H2nq7vNSY0Bpy7iwEM544fIb4o5hgIfL2cHSORfUX5qAwoWgmVa1mD3BU6TZXnoQkG1htoO/+1JgRUEk7lKsIujW1Pqe5sT/fPQNi9YBwL+3uv39bkCY67gSjBEymoCz/tdDrz8o5fc2dfWUJLVAUreklBD7wcKc38kVRiRQoVIOV9+CizJvOmx8ZsisnIVz4TJPy8Xm6fzmbIftWBHAWgZRucqsFLgx9XAlaX/yidfN/oYNC/9vgGr/tTag4zQMW4BEfn5VdO7PXrDyUFu/o8Hl57d1BbZdB9nUKPbYAIiE0NmIR+Fa5QCISXaZDvkxlQ5JlY5b/LKZ1MWWp8J1N8KwAoJorbjSBW3biNPG3WXT+od33XLt1Vd+4coEIoSREcbKleY/aon+Yzcg2wdRI/7oRgRc9s/bXrgnoT+abNNLG1Gtv5kCJm1AJLFMbH3sZGImIeq4A5JJ8m7JArZEKPQpBzVyvvBCTNZCxAiR6EhxuYJIAXFr6lBVmRt7Teurd7567i3ZSv8HuJvf2waE9xpeKzyykk24BXTk59vmfe+p0kt2TdpXHEpx7oyq9s/YCO00hU1bUGLAJL4WY7C7SoicLMWpn0Kq6C+5gzCJJRYPspGAWXQELpWhNVASi0oyfagvlp/Nisy159emb3r/eUc+naGwa+3vNMj+V9qAwolYq0ZGhoERZ2EawEGZnP3pn6bLnhhvL9/bkGUTiZxQT3moqbvQFkZiAWNMNoUdIln6Gkh48niS0k5yGJNFbJroUrKvJ8Lj/RHdvagkt79mId+9/NjavrRg7cMARv4TLP6/xAYUb+xbsfo2Nbphv6Bwv1aFgLqVwe9snDz+kQP2xH0Ns+Rgyx4z1bILmuBBA66lgrIRRCCCZkkjxY2SkqkKY6yk8XQ1oq39Zdq4uF9teNsJ2FShnv3Nw/RPy1eAV9y22q5Zs8b+vtbg/wI4n1HHCG4LYQAAAABJRU5ErkJggg==">';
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
    { key: 'rx', label: '下载流量', type: 'num', dir: 'desc' },
    { key: 'tx', label: '上传流量', type: 'num', dir: 'desc' },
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

function fmtParts(bytes) {
  bytes = Math.max(0, Number(bytes) || 0);
  const units = [ 'B', 'KB', 'MB', 'GB', 'TB' ];
  let i = 0, v = bytes;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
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
  if (!name || name === '其他') return '#9aa1ab';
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
function loadAllData(periods, base) {
  const list = (Array.isArray(periods) ? periods.slice() : []).sort();
  const latest = list.length ? list[list.length - 1] : '';
  const older = list.filter(function(p) { return p && p !== latest; });
  if (!older.length) {
    H.allData = base;
    return Promise.resolve();
  }
  return Promise.all(older.map(function(p) {
    return getAction([ 'download', '-t', p, '-g', 'family,mac,ip,layer7', '-o', '-rx_bytes,-tx_bytes' ]).catch(function() { return null; });
  })).then(function(res) {
    const cols = base.columns || [];
    let rows = Array.isArray(base.data) ? base.data.slice() : [];
    for (const r of res) {
      if (r && Array.isArray(r.columns) && Array.isArray(r.data))
        rows = rows.concat(r.data);
    }
    H.allData = { columns: cols, data: rows };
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
          const name = (p[0] === 'other' || p[0] === '') ? '其他' : String(p[0]);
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
      const proto = (l7 === null || l7 === undefined || l7 === '' || l7 === 'other') ? '其他' : String(l7);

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
      const nm = (pp[0] === 'other' || pp[0] === '') ? '其他' : String(pp[0]);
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

function sortedList(card, list) {
  const st = sortState(card);
  if (!st || !Array.isArray(list))
    return list || [];
  const kd = sortKeyDef(card, st.key);
  const sign = st.dir === 'asc' ? 1 : -1;
  return list.slice().sort(function(a, b) {
    if (kd.type === 'str')
      return clientAddrCmp(a, b) * sign;
    const d = (sortValue(a, kd) - sortValue(b, kd)) * sign;
    return d !== 0 ? d : clientAddrCmp(a, b);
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
    const badge = it.name === '其他' ? '…' : esc(it.name.charAt(0).toUpperCase());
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
    const badge = it.name === '其他' ? '…' : esc(it.name.charAt(0).toUpperCase());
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
  const totalP = fmtParts(s.total);
  const items = [
    { key: 'total', label: m.totalLabel, num: totalP.num, unit: totalP.unit, pct: '',
      pctCls: '', color: '#6b7280', labelCls: 'nd-c-dark', vals: m.spark.total },
    { key: 'v4', label: 'IPv4 流量', num: fmtParts(s.v4).num, unit: fmtParts(s.v4).unit,
      pct: pctStr(s.total > 0 ? s.v4 / s.total : 0), pctCls: 'nd-c-blue', color: '#3b82f6', labelCls: 'nd-c-blue', vals: m.spark.v4 },
    { key: 'v6', label: 'IPv6 流量', num: fmtParts(s.v6).num, unit: fmtParts(s.v6).unit,
      pct: pctStr(s.total > 0 ? s.v6 / s.total : 0), pctCls: 'nd-c-purple', color: '#a870b2', labelCls: 'nd-c-purple', vals: m.spark.v6 },
    { key: 'down', label: '下载流量', num: fmtParts(s.down).num, unit: fmtParts(s.down).unit,
      pct: pctStr(s.total > 0 ? s.down / s.total : 0), pctCls: 'nd-c-green', color: '#67b279', labelCls: 'nd-c-green', vals: m.spark.down },
    { key: 'up', label: '上传流量', num: fmtParts(s.up).num, unit: fmtParts(s.up).unit,
      pct: pctStr(s.total > 0 ? s.up / s.total : 0), pctCls: 'nd-c-orange', color: '#e9653a', labelCls: 'nd-c-orange', vals: m.spark.up },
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
    row(ICON_DOWN, '下载流量', fmtBytes(s.down), '(' + p(s.down) + ')', bar(s.down), '#67b279') +
    row(ICON_UP, '上传流量', fmtBytes(s.up), '(' + p(s.up) + ')', bar(s.up), '#e9653a') +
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

function openMoreModal(card) {
  const m = H.model;
  const meta = MORE_CARDS[card];
  if (!m || !meta)
    return;
  let rows = '', total = 0, headHtml = '';
  if (card === 'clients') {
    const list = sortedList('clients', m.clientList);
    total = list.length;
    rows = clientModalRows(list.slice(0, MAX_ROWS), m);
    headHtml = '<div class="nd-rank-head nd-modal-head nd-mhead-grid">' +
      [ '客户端', '流量', '今日流量', 'IPv4流量', '今日IPv4流量', 'IPv6流量', '今日IPv6流量', '上行流量', '今日上行流量', '下行流量', '今日下行流量' ].map(function(h) {
        return '<span>' + esc(h) + '</span>';
      }).join('') + '</div>';
  } else if (card === 'proto') {
    const list = sortedList('proto', m.protoList);
    total = list.length;
    rows = protoModalRows(list.slice(0, MAX_ROWS), m);
    headHtml = '<div class="nd-rank-head nd-modal-head nd-n3head-grid">' +
      [ '协议', '流量', '今日流量' ].map(function(h) { return '<span>' + esc(h) + '</span>'; }).join('') + '</div>';
  } else if (card === 'conn') {
    const list = sortedList('conn', m.connList);
    total = list.length;
    rows = connModalRows(list.slice(0, MAX_ROWS), m);
    headHtml = '<div class="nd-rank-head nd-modal-head nd-n3head-grid">' +
      [ '客户端', '总连接数', '今日连接数' ].map(function(h) { return '<span>' + esc(h) + '</span>'; }).join('') + '</div>';
  } else if (card === 'active') {
    const list = sortedList('active', m.activeList);
    total = list.length;
    rows = activeRows(list.slice(0, MAX_ROWS), m);
  } else if (card === 'rate') {
    const list = sortedList('rate', m.rateList);
    total = list.length;
    rows = rateRows(list.slice(0, MAX_ROWS), m);
  }

  if (!headHtml)
    headHtml = '<div class="nd-rank-head nd-modal-head"><span>' + esc(meta.head[0]) + '</span><span>' + esc(meta.head[1]) + '</span></div>';

  const wrap = E('div', { 'class': 'nd-page nd-modal-page' + (card === 'clients' ? ' nd-modal-clients' : '') });
  const bodyHtml = rows || '<div class="nd-empty">暂无数据</div>';
  /* 客户端弹窗列较多：表头与行放入同一个滚动容器（表头吸顶、窄屏可横向滚动） */
  if (card === 'clients')
    wrap.innerHTML = '<div class="nd-modal-list nd-modal-list-wide">' + headHtml + bodyHtml + '</div>';
  else
    wrap.innerHTML = headHtml + '<div class="nd-modal-list">' + bodyHtml + '</div>';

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
        '<button type="button" class="nd-linkbtn" data-act="refresh">刷新统计数据' + ICON_REFRESH + '</button>' +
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

function selectPeriod(p) {
  closePopups();
  if (!p || p === H.period)
    return;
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
  tip.querySelector('.nd-st-val').textContent = isNil ? '无数据' : (key === 'hosts' ? (dayPoint ? '最多 ' : '') + fmtInt(curVal) + ' 台' : fmtBytes(curVal));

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
  if (act === 'refresh') {
    ev.preventDefault();
    reloadData();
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
        if (ev.target && ev.target.closest && ev.target.closest('#nd-dd, #nd-mdd, #nd-menu, .nd-sort'))
          return;
        closePopups();
      });
    }
    renderPage();
    return rootEl;
  },

  handleSaveApply: null,
  handleSave: null,
  handleReset: null
});
