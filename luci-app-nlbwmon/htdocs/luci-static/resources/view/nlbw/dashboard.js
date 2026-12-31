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
