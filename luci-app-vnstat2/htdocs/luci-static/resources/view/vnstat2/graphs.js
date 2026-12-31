// This is free software, licensed under the Apache License, Version 2.0

'use strict';
'require poll';
'require view';
'require fs';
'require ui';
'require uci';
'require rpc';

var RefreshIfaces = [];
var RefreshTabs = ['5', 'h', 'd', 'm', 'y'];
var ChartStates = {};
const ICON_DOTS = '<svg viewBox="0 0 14 14" fill="currentColor"><circle cx="7" cy="2.5" r="1.2"/><circle cx="7" cy="7" r="1.2"/><circle cx="7" cy="11.5" r="1.2"/></svg>';

/* ---------- 顶部表格按日期着色：黄金角 137.508° 分布 60 色，60 天循环 ---------- */
const ROW_COLOR_COUNT = 60;
const ROW_COLORS = (function() {
	const arr = [];

	for (let i = 0; i < ROW_COLOR_COUNT; i++)
		arr.push('hsl(' + Math.round((i * 137.508) % 360) + ', 82%, 68%)');

	return arr;
})();

/* vnstati 列表版式：数据行从 y=60 起，每行 12px 高（LineSpacingAdjustment=0） */
const ROW_TOP = 60;
const ROW_H = 12;

function rowColorByIndex(i) {
	return ROW_COLORS[((i % ROW_COLOR_COUNT) + ROW_COLOR_COUNT) % ROW_COLOR_COUNT];
}

function dayColorOf(d) {
	const n = Math.floor(Date.UTC(d.year, d.month - 1, d.day) / 86400000);
	return rowColorByIndex(n);
}

const COLOR_TABS = {
	't': { json: 't', key: 'top', color: dayColorOf }
};

function BuildColorRows(cfg, traffic) {
	const entries = (traffic && traffic[cfg.key]) || [];
	const rows = [];

	for (let i = 0; i < entries.length; i++)
		rows.push({ color: cfg.color(entries[i].date) });

	return rows;
}

function renderRowBands(bands, img, rows) {
	while (bands.firstChild)
		bands.removeChild(bands.firstChild);

	if (!img.naturalHeight || !rows.length)
		return;

	const h = img.naturalHeight;

	for (let i = 0; i < rows.length; i++) {
		const top = ROW_TOP + i * ROW_H;

		if (top + ROW_H > h)
			break;

		bands.appendChild(E('div', {
			'class': 'vnstat-row-band',
			'style': 'position:absolute;left:0;right:0;border-radius:2px;' +
				'top:' + (top * 100 / h).toFixed(3) + '%;' +
				'height:' + (ROW_H * 100 / h).toFixed(3) + '%;' +
				'background:' + rows[i].color + ';'
		}));
	}
}

function LoadColored(style, iface, img, bands) {
	const cfg = COLOR_TABS[style];

	return Promise.all([
		fs.exec_direct('/usr/bin/vnstati', [ '-' + style, '--transparent', '-i', iface, '-o', '-' ], 'blob'),
		L.resolveDefault(fs.exec_direct('/usr/bin/vnstat', [ '--json', cfg.json, '-i', iface ], 'text'), '').catch(function() { return ''; })
	]).then(function(res) {
		let traffic = null;

		try {
			traffic = JSON.parse(res[1]).interfaces[0].traffic;
		} catch (e) { }

		setBlobImage(img, res[0], function() {
			renderRowBands(bands, img, BuildColorRows(cfg, traffic));
		});
		img.alt = _('Could not load graph, no data available: ') + iface;
		img.align = 'middle';
		img.style.visibility = 'visible';
		img.id = 'graph_' + style + '_' + iface;
		var sec = img.closest('.cbi-section');
		if (sec && sec.firstElementChild)
			sec.firstElementChild.style.display = 'none';
	});
}

function setBlobImage(srcImg, blob, onload) {
	const prev = srcImg.src;
	const next = URL.createObjectURL(blob);

	srcImg.onload = function() {
		if (prev && prev.startsWith('blob:'))
			URL.revokeObjectURL(prev);
		srcImg.onload = null;
		if (onload)
			onload();
	};

	srcImg.src = next;
}

/* ---------- 5 分钟 / 每小时 / 每天 / 每月 / 按年：平滑折线图 ---------- */
const RX_COLOR = '#3ca73c'; /* 下行：绿色 */
const TX_COLOR = '#ff8f2e'; /* 上行：橙色 */
const UNITS = [ 'KB', 'MB', 'GB', 'TB' ];
const RATE_UNITS = [ 'KB/s', 'MB/s', 'GB/s', 'TB/s' ];
const RT_WINDOW = 60; /* 实时页签保留最近 60 秒 */
let RT_STATES = [];
let rtTimer = null, rtBusy = false;
const SVG_NS = 'http://www.w3.org/2000/svg';

const CHART_TABS = {
	'5': { json: 'f', key: 'fiveminute', limit: 60, interval: 300 },
	'h': { json: 'h', key: 'hour', limit: 60, interval: 3600 },
	'd': { json: 'd', key: 'day', limit: 60 },
	'm': { json: 'm', key: 'month', limit: 60 },
	'y': { json: 'y', key: 'year', limit: 60 }
};

const CHART_CSS = `
#view > p:empty{display:none}
#view > .cbi-tabmenu{padding-top:0}
.vnstat-chart-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:10px 0 4px}
.vnstat-chart-card{background:#fff;border:1px solid #e4e8ef;border-radius:10px;padding:10px 12px 4px;min-width:0;box-shadow:0 1px 2px rgba(20,30,50,.03)}
.vnstat-chart-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px}
.vnstat-chart-title{font-size:13px;font-weight:600;color:#0a0f17;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vnstat-chart-now{margin-left:auto;font-size:11px;font-weight:600;color:#1f2733;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vnstat-chart-legend{display:flex;gap:12px;font-size:11px;font-weight:500;color:#1b2330;flex:none}
.vnstat-chart-legend-item{display:inline-flex;align-items:center;gap:4px}
.vnstat-chart-legend-item i{display:inline-block;width:7px;height:7px;border-radius:50%}
.vnstat-chart-wrap{position:relative}
.vnstat-chart-canvas{position:relative;width:100%}
.vnstat-chart-scroll{overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;scrollbar-width:thin}
.vnstat-chart-scroll::-webkit-scrollbar{height:6px}
.vnstat-chart-scroll::-webkit-scrollbar-thumb{background:#cfd5de;border-radius:3px}
.vnstat-chart-scroll::-webkit-scrollbar-track{background:transparent}
.vnstat-chart-yaxis{position:absolute;left:0;top:0;z-index:2;background:#fff;pointer-events:none}
.vnstat-chart-yaxis svg{display:block}
.vnstat-chart-svg{width:max-content;min-width:100%}
.vnstat-chart-svg svg{display:block;max-width:none}
.vnstat-chart-tip{position:absolute;z-index:5;pointer-events:none;background:#fff;border-radius:7px;box-shadow:0 5px 18px rgba(20,30,50,.16);padding:8px 11px;font-size:12px;line-height:1.55;color:#10161f;font-weight:500;min-width:128px;white-space:nowrap}
.vnstat-tip-title{color:#1f2733;font-size:11px;margin-bottom:3px}
.vnstat-tip-row{display:flex;align-items:center;gap:6px}
.vnstat-tip-dot{display:inline-block;width:6px;height:6px;border-radius:50%;flex:none}
.vnstat-tip-lbl{color:#151c26}
.vnstat-tip-val{margin-left:auto;padding-left:14px;color:#000}
.vnstat-tip-rate{color:#2b3441;font-size:11px}
@media (max-width:520px){.vnstat-chart-grid{grid-template-columns:1fr}}
/* 页头：标题 + 三点菜单（样式与 nlbwmon 首页一致） */
#view .vs-head{display:flex;align-items:center;justify-content:space-between;margin:0 0 10px;gap:12px;flex-wrap:wrap}
#view .vs-head-left{display:flex;align-items:center;gap:10px;position:relative}
#view .vs-head .vs-title{margin:0 !important;padding:0 !important;background:transparent !important;border:0 !important;box-shadow:none !important;font-size:20px !important;font-weight:700 !important;color:#32325d !important;line-height:22px !important;height:auto !important;letter-spacing:0 !important;font-family:"Google Sans","Microsoft Yahei","WenQuanYi Micro Hei",sans-serif,"Helvetica Neue",Helvetica,"Hiragino Sans GB" !important}
#view .vs-head .vs-title::before,#view .vs-head .vs-title::after{content:none !important}
body.dark #view .vs-head .vs-title,[data-theme="dark"] #view .vs-head .vs-title{color:#e7eaf0 !important}
.vs-menu-wrap{position:relative;display:inline-flex;align-items:center}
#view .vs-dots{display:inline-flex !important;align-items:center !important;justify-content:center !important;width:26px !important;height:26px !important;min-width:0 !important;min-height:0 !important;padding:0 !important;margin:0 !important;background:none !important;border:0 !important;box-shadow:none !important;color:#767b84;cursor:pointer;border-radius:6px;line-height:1 !important}
#view .vs-dots:hover{background:#f1f2f5 !important}
body.dark #view .vs-dots:hover,[data-theme="dark"] #view .vs-dots:hover{background:#2b3038 !important}
#view .vs-dots svg{display:block;width:14px;height:14px}
.vs-menu{position:absolute;top:32px;left:0;z-index:100;min-width:150px;background:#fff;border:1px solid #e5e8ec;border-radius:8px;box-shadow:0 10px 28px rgba(16,24,40,.16),0 2px 6px rgba(16,24,40,.06);padding:6px;display:flex;flex-direction:column;gap:2px}
.vs-menu[hidden]{display:none}
#view .vs-menu-item{display:block !important;text-align:left !important;width:100% !important;padding:7px 10px !important;border:0 !important;border-radius:5px !important;background:none !important;color:#d14f2e !important;font-size:14px !important;font-family:inherit !important;cursor:pointer;text-decoration:none !important;line-height:1.4 !important;height:auto !important;min-height:0 !important;margin:0 !important;box-shadow:none !important;white-space:nowrap}
#view .vs-menu-item:hover{background:#f7f8fa !important}
body.dark .vs-menu,[data-theme="dark"] .vs-menu{background:#23272e;border-color:#363c45;box-shadow:0 10px 28px rgba(0,0,0,.5)}
body.dark #view .vs-menu-item:hover,[data-theme="dark"] #view .vs-menu-item:hover{background:#2b3038 !important}
@media (prefers-color-scheme:dark){
.vs-menu{background:#23272e;border-color:#363c45;box-shadow:0 10px 28px rgba(0,0,0,.5)}
#view .vs-menu-item:hover{background:#2b3038 !important}
#view .vs-dots:hover{background:#2b3038 !important}
}
`;

function pad2(n) {
	return (n < 10 ? '0' : '') + n;
}

function entryPoint(style, e) {
	const d = e.date || {};
	const t = e.time || {};
	const y = d.year, mo = d.month, da = d.day;
	const yy = pad2(y % 100);
	let ts, title, tick;

	if (style === '5' || style === 'h') {
		const hh = t.hour || 0, mi = t.minute || 0;
		ts = new Date(y, mo - 1, da, hh, mi).getTime();
		title = y + '-' + pad2(mo) + '-' + pad2(da) + ' ' + pad2(hh) + ':' + pad2(mi);
		tick = style === '5' || style === 'h'
			? pad2(hh) + ':' + pad2(mi)
			: yy + '/' + pad2(mo) + '/' + pad2(da) + ' ' + pad2(hh) + ':' + pad2(mi);
	} else if (style === 'd') {
		ts = new Date(y, mo - 1, da).getTime();
		title = y + '-' + pad2(mo) + '-' + pad2(da);
		tick = pad2(mo) + '/' + pad2(da);
	} else if (style === 'm') {
		ts = new Date(y, mo - 1, 1).getTime();
		title = y + '-' + pad2(mo);
		tick = yy + '/' + pad2(mo);
	} else {
		ts = new Date(y, 0, 1).getTime();
		title = String(y);
		tick = String(y);
	}

	return { ts: ts, rx: +e.rx || 0, tx: +e.tx || 0, title: title, tick: tick };
}

function NormalizePoints(style, cfg, entries) {
	let pts = entries.map(function(e) { return entryPoint(style, e); });

	pts.sort(function(a, b) { return a.ts - b.ts; });

	if (pts.length && cfg.span) {
		const last = pts[pts.length - 1].ts;
		pts = pts.filter(function(p) { return p.ts >= last - cfg.span; });
	}

	if (pts.length && cfg.limit && pts.length > cfg.limit)
		pts = pts.slice(-cfg.limit);

	return pts;
}

/* 单位统一为 KB / MB / GB / TB（最小单位 KB，输入均为字节） */
function formatUnits(v, units) {
	let u = 0, n = Math.max(0, v) / 1024;

	while (n >= 1024 && u < units.length - 1) {
		n /= 1024;
		u++;
	}

	const d = n < 10 ? 2 : (n < 100 ? 1 : 0);
	let s = n.toFixed(d);

	if (s.indexOf('.') >= 0)
		s = s.replace(/0+$/, '').replace(/\.$/, '');

	return s + ' ' + units[u];
}

function formatBytes(v) {
	return formatUnits(v, UNITS);
}

function formatRate(v, interval) {
	return formatUnits(v / interval, RATE_UNITS);
}

/* 实时速率（字节/秒） */
function formatBits(v) {
	return formatUnits(v, RATE_UNITS);
}

function niceScale(maxVal, units) {
	units = units || UNITS;
	let u = 0, div = 1024;
	const m = Math.max(0, maxVal);

	while (m / div >= 1024 && u < units.length - 1) {
		div *= 1024;
		u++;
	}

	const scaled = m / div;
	let step = 1;

	if (scaled > 0) {
		const raw = scaled / 4;
		const pow = Math.pow(10, Math.floor(Math.log10(raw)));
		const cands = [ 1, 2, 2.5, 5, 10 ];

		step = 10 * pow;

		for (let i = 0; i < cands.length; i++) {
			if (cands[i] * pow >= raw - 1e-9) {
				step = cands[i] * pow;
				break;
			}
		}
	}

	return { div: div, unit: units[u], steps: 4, step: step * div, top: step * 4 * div };
}

function axisLabel(v, sc) {
	if (v <= 0)
		return '0';

	const n = v / sc.div;
	let s = n.toFixed(n < 10 ? 2 : (n < 100 ? 1 : 0));

	if (s.indexOf('.') >= 0)
		s = s.replace(/0+$/, '').replace(/\.$/, '');

	return s + ' ' + sc.unit;
}

function svgEl(tag, attrs, text) {
	const el = document.createElementNS(SVG_NS, tag);

	if (attrs) {
		for (const k in attrs)
			el.setAttribute(k, attrs[k]);
	}

	if (text != null)
		el.textContent = text;

	return el;
}

/* Fritsch-Carlson 单调三次样条：曲线平滑且不过冲 */
function smoothPath(xs, ys) {
	const n = xs.length;

	if (!n)
		return '';

	let d = 'M' + xs[0].toFixed(2) + ',' + ys[0].toFixed(2);

	if (n === 1)
		return d;

	const dx = [], m = [];

	for (let i = 0; i < n - 1; i++) {
		dx[i] = xs[i + 1] - xs[i];
		m[i] = (ys[i + 1] - ys[i]) / (dx[i] || 1);
	}

	const t = new Array(n);

	t[0] = m[0];
	t[n - 1] = m[n - 2];

	for (let i = 1; i < n - 1; i++) {
		if (m[i - 1] * m[i] <= 0) {
			t[i] = 0;
		} else {
			const w1 = 2 * dx[i] + dx[i - 1], w2 = dx[i] + 2 * dx[i - 1];
			t[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]);
		}
	}

	for (let i = 0; i < n - 1; i++) {
		const h = dx[i] / 3;

		d += 'C' + (xs[i] + h).toFixed(2) + ',' + (ys[i] + t[i] * h).toFixed(2) + ' ' +
			(xs[i + 1] - h).toFixed(2) + ',' + (ys[i + 1] - t[i + 1] * h).toFixed(2) + ' ' +
			xs[i + 1].toFixed(2) + ',' + ys[i + 1].toFixed(2);
	}

	return d;
}

function areaPath(xs, ys, baseY) {
	if (xs.length < 2)
		return '';

	return smoothPath(xs, ys) +
		' L' + xs[xs.length - 1].toFixed(2) + ',' + baseY.toFixed(2) +
		' L' + xs[0].toFixed(2) + ',' + baseY.toFixed(2) + ' Z';
}

function hideTip(state, keepIndex) {
	if (state.tip)
		state.tip.style.display = 'none';

	if (state.hover) {
		state.hover.guide.setAttribute('visibility', 'hidden');
		state.hover.rx.setAttribute('visibility', 'hidden');
		state.hover.tx.setAttribute('visibility', 'hidden');
	}

	if (!keepIndex) {
		state.hoverIdx = null;
		state.hoverTs = null;
	}
}

function drawChart(state) {
	const width = Math.floor(state.canvas.clientWidth);

	if (!width || !state.loaded)
		return;

	state.width = width;

	const host = state.host, tip = state.tip;
	const pts = state.points || [];
	const rt = state.realtime === true;
	const L = 66, R = 14, T = 14;
	const plotW = Math.max(10, width - L - R);
	const plotH = 178;
	const baseY = T + plotH;

	while (host.firstChild)
		host.removeChild(host.firstChild);

	let keepHover = state.hoverIdx;

	if (rt && state.hoverTs != null) {
		keepHover = null;

		for (let i = 0; i < pts.length; i++) {
			if (pts[i].ts === state.hoverTs) {
				keepHover = i;
				break;
			}
		}
	}

	hideTip(state, true);
	state.hover = null;
	state.geom = null;

	if (!pts.length) {
		state.yaxis.style.display = 'none';
		const empty = svgEl('svg', { width: width, height: 220, viewBox: '0 0 ' + width + ' 220' });
		empty.appendChild(svgEl('text', {
			x: width / 2, y: 110, 'text-anchor': 'middle', fill: '#2f3845', 'font-size': 12, 'font-weight': 500
		}, _('No data available')));
		host.appendChild(empty);
		state.scrollOffset = 0;
		return;
	}

	const n = pts.length;
	let maxVal = 0;

	for (let i = 0; i < n; i++)
		maxVal = Math.max(maxVal, pts[i].rx, pts[i].tx);

	const sc = niceScale(rt ? Math.max(maxVal, 1024) : maxVal, rt ? RATE_UNITS : UNITS);

	/* 滑动式横轴：默认窗口显示 7 条，最多 60 条，可左右滑动查看更早数据 */
	const VISIBLE_POINTS = 10;
	const vis = Math.min(n, VISIBLE_POINTS);
	const slot = plotW / vis;
	const contentW = Math.ceil(L + n * slot + R);
	const xs = [], yrx = [], ytx = [];

	for (let i = 0; i < n; i++) {
		const x = L + (i + 0.5) * slot;

		xs.push(x);
		yrx.push(baseY - (Math.max(0, Math.min(sc.top, pts[i].rx)) / sc.top) * plotH);
		ytx.push(baseY - (Math.max(0, Math.min(sc.top, pts[i].tx)) / sc.top) * plotH);
	}

	/* 横轴时刻标签：字号 11px；每个数据点放得下就水平排，放不下则竖排 */
	const tickStr = [];

	for (let i = 0; i < n; i++) {
		if (rt) {
			const d = new Date(pts[i].ts);
			tickStr.push(pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()));
		} else {
			tickStr.push(String(pts[i].tick || ''));
		}
	}

	const estTextW = function(s, fs) {
		let w = 0;

		for (let i = 0; i < s.length; i++) {
			const c = s.charCodeAt(i);
			w += (c === 47 || c === 45 || c === 58 || c === 32) ? fs * 0.36 : fs * 0.6;
		}

		return w;
	};

	let maxLabelW = 0;

	for (let i = 0; i < n; i++)
		maxLabelW = Math.max(maxLabelW, estTextW(tickStr[i], 11));

	const horizontalTicks = n === 1 || (maxLabelW + 6) <= slot;
	const tickFs = 11;
	let H = 220;

	if (!horizontalTicks)
		H = T + plotH + 10 + Math.ceil(maxLabelW) + 6;

	const gid = state.gradId;
	const svg = svgEl('svg', { width: contentW, height: H, viewBox: '0 0 ' + contentW + ' ' + H });
	const defs = svgEl('defs');

	[ [ gid + '-rx', RX_COLOR ], [ gid + '-tx', TX_COLOR ] ].forEach(function(pair) {
		const g = svgEl('linearGradient', { id: pair[0], x1: 0, y1: 0, x2: 0, y2: 1 });
		g.appendChild(svgEl('stop', { offset: '0%', 'stop-color': pair[1], 'stop-opacity': '0.24' }));
		g.appendChild(svgEl('stop', { offset: '100%', 'stop-color': pair[1], 'stop-opacity': '0' }));
		defs.appendChild(g);
	});

	const clip = svgEl('clipPath', { id: gid + '-clip' });
	clip.appendChild(svgEl('rect', { x: L, y: T - 4, width: n * slot, height: plotH + 8 }));
	defs.appendChild(clip);
	svg.appendChild(defs);

	/* 固定在左侧的纵轴刻度层（不随内容横向滑动） */
	const yax = state.yaxis;

	while (yax.firstChild)
		yax.removeChild(yax.firstChild);

	yax.style.display = 'block';
	yax.style.width = L + 'px';
	yax.style.height = H + 'px';

	const ysvg = svgEl('svg', { width: L, height: H, viewBox: '0 0 ' + L + ' ' + H });

	/* 水平虚线网格 */
	for (let i = 0; i <= sc.steps; i++) {
		const v = sc.step * i;
		const y = baseY - (v / sc.top) * plotH;

		svg.appendChild(svgEl('line', {
			x1: L, x2: L + n * slot, y1: y, y2: y,
			stroke: i === 0 ? '#cfd5de' : '#e1e5ec',
			'stroke-width': 1,
			'stroke-dasharray': i === 0 ? '' : '3 3'
		}));
		ysvg.appendChild(svgEl('text', {
			x: L - 8, y: y, 'text-anchor': 'end', 'dominant-baseline': 'middle',
			fill: '#222a36', 'font-size': 11, 'font-weight': 500
		}, axisLabel(v, sc)));
	}

	yax.appendChild(ysvg);

	/* 分界虚线：实时/5 分钟/每小时按天分隔，每天/每月按年分隔；
	 * 虚线顶部标注分界后的日期（跨天为 YYYY-MM-DD，跨年/每天每月为 YYYY） */
	{
		const sepByYear = state.style === 'd' || state.style === 'm';
		const sepKey = function(ts) {
			const d = new Date(ts);

			return sepByYear
				? String(d.getFullYear())
				: d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
		};

		let prevKey = null;

		for (let i = 0; i < n; i++) {
			const ts = pts[i].ts;
			const key = sepKey(ts);

			if (i > 0 && key !== prevKey) {
				const bx = xs[i] - slot / 2;
				const d = new Date(ts);
				const label = sepByYear
					? String(d.getFullYear())
					: d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());

				svg.appendChild(svgEl('line', {
					x1: bx, x2: bx, y1: T, y2: baseY,
					stroke: '#aab3c0', 'stroke-width': 1,
					'stroke-dasharray': '4 8'
				}));
				svg.appendChild(svgEl('text', {
					x: bx, y: 12, 'text-anchor': 'middle',
					fill: '#222a36', 'font-size': 12, 'font-weight': 500
				}, label));
			}

			prevKey = key;
		}
	}

	/* 横轴：每个时刻都显示标签（位于各数据点正中） */
	for (let i = 0; i < n && i < tickStr.length; i++) {
		if (horizontalTicks) {
			svg.appendChild(svgEl('text', {
				x: xs[i], y: baseY + 18, 'text-anchor': 'middle',
				fill: '#222a36', 'font-size': tickFs, 'font-weight': 500
			}, tickStr[i]));
		} else {
			const ty = baseY + 10;

			svg.appendChild(svgEl('text', {
				x: xs[i], y: ty, 'text-anchor': 'end', 'dominant-baseline': 'middle',
				transform: 'rotate(-90 ' + xs[i].toFixed(1) + ' ' + ty + ')',
				fill: '#222a36', 'font-size': tickFs, 'font-weight': 500
			}, tickStr[i]));
		}
	}

	/* 面积与折线 */
	const gPlot = svgEl('g', { 'clip-path': 'url(#' + gid + '-clip)' });

	if (n > 1) {
		gPlot.appendChild(svgEl('path', { d: areaPath(xs, yrx, baseY), fill: 'url(#' + gid + '-rx)', stroke: 'none' }));
		gPlot.appendChild(svgEl('path', { d: areaPath(xs, ytx, baseY), fill: 'url(#' + gid + '-tx)', stroke: 'none' }));
		gPlot.appendChild(svgEl('path', {
			d: smoothPath(xs, yrx), fill: 'none', stroke: RX_COLOR,
			'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
		}));
		gPlot.appendChild(svgEl('path', {
			d: smoothPath(xs, ytx), fill: 'none', stroke: TX_COLOR,
			'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
		}));
	} else {
		gPlot.appendChild(svgEl('circle', { cx: xs[0], cy: yrx[0], r: 4, fill: RX_COLOR }));
		gPlot.appendChild(svgEl('circle', { cx: xs[0], cy: ytx[0], r: 4, fill: TX_COLOR }));
	}

	svg.appendChild(gPlot);

	/* 只有一个数据点（如首次使用的每月/按年）时标注数值 */
	if (n === 1) {
		const lx = Math.max(L + 6, Math.min(xs[0] + 12, L + plotW - 86));
		const fmt = rt ? formatBits : formatBytes;
		let ry = yrx[0], ty = ytx[0];

		if (Math.abs(ry - ty) < 14) {
			ry -= 7;
			ty += 7;
		}

		svg.appendChild(svgEl('text', {
			x: lx, y: ry, 'dominant-baseline': 'middle', fill: RX_COLOR, 'font-size': 11
		}, '下行 ' + fmt(pts[0].rx)));
		svg.appendChild(svgEl('text', {
			x: lx, y: ty, 'dominant-baseline': 'middle', fill: TX_COLOR, 'font-size': 11
		}, '上行 ' + fmt(pts[0].tx)));
	}

	/* 悬停指示线与圆点 */
	const guide = svgEl('line', {
		x1: 0, x2: 0, y1: T, y2: baseY, stroke: '#b9c0cc', 'stroke-width': 1, visibility: 'hidden'
	});
	const dotRx = svgEl('circle', {
		r: 4, fill: RX_COLOR, stroke: '#fff', 'stroke-width': 1.5, visibility: 'hidden'
	});
	const dotTx = svgEl('circle', {
		r: 4, fill: TX_COLOR, stroke: '#fff', 'stroke-width': 1.5, visibility: 'hidden'
	});

	svg.appendChild(guide);
	svg.appendChild(dotRx);
	svg.appendChild(dotTx);
	host.appendChild(svg);

	state.geom = { L: L, W: contentW, H: H, plotW: plotW, slot: slot, T: T, baseY: baseY, xs: xs, yrx: yrx, ytx: ytx };
	state.hover = { guide: guide, rx: dotRx, tx: dotTx };

	/* 恢复滑动位置：默认停在最右端，显示最近 10 条 */
	const maxScroll = Math.max(0, contentW - width);
	const off = Math.max(0, Math.min(state.scrollOffset || 0, maxScroll));
	state.restoringScroll = true;
	state.scroll.scrollLeft = maxScroll - off;
	window.setTimeout(function() { state.restoringScroll = false; }, 0);

	/* 重绘（尺寸变化/自动刷新）后保持悬停位置 */
	if (keepHover != null && keepHover < n)
		showTip(state, keepHover);
}

function showTip(state, idx) {
	if (!state.hover || !state.geom || !state.points.length)
		return;

	const g = state.geom, p = state.points[idx], cfg = CHART_TABS[state.style];
	const x = g.xs[idx];

	state.hover.guide.setAttribute('x1', x);
	state.hover.guide.setAttribute('x2', x);
	state.hover.guide.setAttribute('visibility', 'visible');
	state.hover.rx.setAttribute('cx', x);
	state.hover.rx.setAttribute('cy', g.yrx[idx]);
	state.hover.rx.setAttribute('visibility', 'visible');
	state.hover.tx.setAttribute('cx', x);
	state.hover.tx.setAttribute('cy', g.ytx[idx]);
	state.hover.tx.setAttribute('visibility', 'visible');
	state.hoverIdx = idx;

	if (state.realtime && p.ts != null)
		state.hoverTs = p.ts;

	const tip = state.tip;

	while (tip.firstChild)
		tip.removeChild(tip.firstChild);

	tip.appendChild(E('div', { 'class': 'vnstat-tip-title' }, p.title));

	const addRow = function(color, label, bytes) {
		const val = E('span', { 'class': 'vnstat-tip-val' }, state.realtime ? formatBits(bytes) : formatBytes(bytes));

		if (!state.realtime && cfg && cfg.interval)
			val.appendChild(E('span', { 'class': 'vnstat-tip-rate' }, ' (' + formatRate(bytes, cfg.interval) + ')'));

		tip.appendChild(E('div', { 'class': 'vnstat-tip-row' }, [
			E('i', { 'class': 'vnstat-tip-dot', 'style': 'background:' + color }),
			E('span', { 'class': 'vnstat-tip-lbl' }, label),
			val
		]));
	};

	addRow(RX_COLOR, '下行', p.rx);
	addRow(TX_COLOR, '上行', p.tx);

	tip.style.display = 'block';

	const tw = tip.offsetWidth, th = tip.offsetHeight;
	const vx = x - (state.scroll ? state.scroll.scrollLeft : 0);
	const viewW = state.width || g.W;
	let left = vx + 12;

	if (left + tw > viewW - 4)
		left = vx - 12 - tw;
	if (left < 4)
		left = 4;

	const cy = Math.min(g.yrx[idx], g.ytx[idx]);
	const top = Math.max(0, Math.min(g.H - th - 4, cy - th / 2));

	tip.style.left = Math.round(left) + 'px';
	tip.style.top = Math.round(top) + 'px';
}

function handleMove(state, ev) {
	if (!state.geom || !state.points || !state.points.length)
		return;

	const svg = state.host.querySelector('svg');

	if (!svg)
		return;

	const rect = svg.getBoundingClientRect();

	if (!rect.width)
		return;

	const px = (ev.clientX - rect.left) * (state.geom.W / rect.width);
	const n = state.points.length;
	const g = state.geom;
	let idx = 0;

	if (state.realtime) {
		let best = Infinity;

		for (let i = 0; i < n; i++) {
			const d = Math.abs(g.xs[i] - px);

			if (d < best) {
				best = d;
				idx = i;
			}
		}
	} else {
		idx = Math.round((px - g.L) / g.slot - 0.5);
		idx = Math.max(0, Math.min(n - 1, idx));
	}

	showTip(state, idx);
}

function CreateChartCard(style, iface, tab) {
	const gid = 'vs-' + style + '-' + String(iface).replace(/[^a-zA-Z0-9_-]/g, '_');
	const realtime = style === 's';
	const rtNow = realtime ? E('div', { 'class': 'vnstat-chart-now' }, '') : null;
	const head = E('div', { 'class': 'vnstat-chart-head' }, [
		E('div', { 'class': 'vnstat-chart-title' }, iface),
		rtNow || '',
		E('div', { 'class': 'vnstat-chart-legend' }, [
			E('span', { 'class': 'vnstat-chart-legend-item' }, [
				E('i', { 'style': 'background:' + RX_COLOR }), '下行'
			]),
			E('span', { 'class': 'vnstat-chart-legend-item' }, [
				E('i', { 'style': 'background:' + TX_COLOR }), '上行'
			])
		])
	]);
	const host = E('div', { 'class': 'vnstat-chart-svg' });
	const scroll = E('div', { 'class': 'vnstat-chart-scroll' }, [ host ]);
	const yaxis = E('div', { 'class': 'vnstat-chart-yaxis', 'style': 'display:none' });
	const canvas = E('div', { 'class': 'vnstat-chart-canvas' }, [ scroll ]);
	const tip = E('div', { 'class': 'vnstat-chart-tip', 'style': 'display:none' });
	const wrap = E('div', { 'class': 'vnstat-chart-wrap' }, [ canvas, yaxis, tip ]);
	const card = E('div', { 'class': 'vnstat-chart-card' }, [ head, wrap ]);

	const state = {
		style: style, iface: iface, tab: tab, card: card, wrap: wrap, canvas: canvas,
		scroll: scroll, yaxis: yaxis,
		host: host, tip: tip, points: [], loaded: false, width: 0, geom: null, hover: null, hoverIdx: null,
		gradId: gid, realtime: realtime, rtNow: rtNow, hoverTs: null, scrollOffset: 0
	};

	wrap.addEventListener('pointermove', function(ev) { handleMove(state, ev); });
	wrap.addEventListener('pointerleave', function() { hideTip(state); });

	/* 记住距右端的滚动距离（0 = 固定显示最新 10 条），重绘后恢复位置 */
	scroll.addEventListener('scroll', function() {
		if (state.restoringScroll)
			return;

		state.scrollOffset = Math.max(0, scroll.scrollWidth - scroll.clientWidth - scroll.scrollLeft);
		hideTip(state);
	});

	const onResize = function() {
		const w = Math.floor(canvas.clientWidth);

		if (w && w !== state.width)
			drawChart(state);
	};

	if (typeof ResizeObserver !== 'undefined') {
		try {
			state.ro = new ResizeObserver(onResize);
			state.ro.observe(canvas);
		} catch (e) {
			window.addEventListener('resize', onResize);
		}
	} else {
		window.addEventListener('resize', onResize);
	}

	return state;
}

function LoadChart(style, iface, state) {
	const cfg = CHART_TABS[style];

	return L.resolveDefault(
		fs.exec_direct('/usr/bin/vnstat', [ '--json', cfg.json, '-i', iface ], 'text'), ''
	).then(function(raw) {
		let traffic = null;

		try {
			traffic = JSON.parse(raw).interfaces[0].traffic;
		} catch (e) { }

		const entries = (traffic && traffic[cfg.key]) || [];

		state.points = NormalizePoints(style, cfg, entries);
		state.loaded = true;

		if (state.tab && state.tab.firstElementChild)
			state.tab.firstElementChild.style.display = 'none';

		drawChart(state);
	}).catch(function() {
		state.points = [];
		state.loaded = true;
		drawChart(state);
	});
}

/* ---------- 实时页签：后台 vnstat-rt 每秒采样，前端只读最近 60 秒曲线 ---------- */
function RtLabel(sec) {
	const d = new Date(sec * 1000);

	return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
		' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
}

function RtClear() {
	RT_STATES.forEach(function(st) {
		if (!st)
			return;

		st.points = [];
		st.loaded = true;

		if (st.rtNow)
			st.rtNow.textContent = '';

		drawChart(st);
	});
}

function RtApply(text) {
	const now = Date.now();
	const byIface = {};
	const lines = String(text || '').split('\n');

	for (let i = 0; i < lines.length; i++) {
		const p = lines[i].trim().split(/\s+/);

		if (p.length < 4)
			continue;

		const ts = +p[0], rx = +p[2], tx = +p[3];

		if (!ts || !isFinite(rx) || !isFinite(tx))
			continue;

		(byIface[p[1]] || (byIface[p[1]] = [])).push({ ts: ts, rx: rx, tx: tx });
	}

	let any = false;

	RT_STATES.forEach(function(st) {
		if (!st)
			return;

		const iface = st.iface;
		const arr = (byIface[iface] || []).sort(function(a, b) { return a.ts - b.ts; });
		let pts = [];

		for (let i = 1; i < arr.length; i++) {
			const a = arr[i - 1], b = arr[i];
			const dt = b.ts - a.ts;

			if (dt <= 0 || dt > 10)
				continue;

			const label = RtLabel(b.ts);

			pts.push({
				ts: b.ts * 1000,
				rx: Math.max(0, b.rx - a.rx) / dt,
				tx: Math.max(0, b.tx - a.tx) / dt,
				title: label,
				tick: label
			});
		}

		if (pts.length) {
			const lastTs = pts[pts.length - 1].ts;

			/* 后台采样已停止（数据过期）则视为无数据 */
			if (now - lastTs > 15000)
				pts = [];
			else
				pts = pts.filter(function(p) { return p.ts > lastTs - RT_WINDOW * 1000; });
		}

		st.points = pts;
		st.loaded = true;

		if (st.rtNow) {
			const last = pts.length ? pts[pts.length - 1] : null;

			st.rtNow.textContent = last
				? '↓ ' + formatBits(last.rx) + '  ↑ ' + formatBits(last.tx)
				: '';
		}

		if (pts.length)
			any = true;

		drawChart(st);
	});

	return any;
}

function RtTick() {
	if (rtBusy)
		return;

	const sec = document.querySelector('.cbi-section[data-tab="s"]');

	if (!sec || !RT_STATES.length || sec.offsetParent === null)
		return;

	rtBusy = true;

	fs.exec_direct('/bin/cat', [ '/tmp/vnstat-rt.data' ], 'text').then(function(text) {
		RtApply(text);
	}).catch(function() {
		RtClear();
	}).then(function() {
		rtBusy = false;
	});
}

function RtStart() {
	if (!rtTimer)
		rtTimer = window.setInterval(RtTick, 1000);

	RtTick();
}

const callServiceList = rpc.declare({
	object: 'service',
	method: 'list',
	params: [ 'name' ],
	expect: { '': {} }
});

var isReadonlyView = !L.hasViewPermission() || null;

function RefreshGraphs() {
	RefreshTabs.forEach(function (id) {
		RefreshIfaces.forEach(function (iface) {
			if (CHART_TABS[id]) {
				var state = ChartStates[id + '|' + iface];

				if (state)
					LoadChart(id, iface, state);

				return;
			}

			if (COLOR_TABS[id]) {
				var img = document.getElementById('graph_' + id + '_' + iface);
				if (img && img.parentNode) {
					var bands = img.parentNode.querySelector('.vnstat-row-bands');
					if (bands)
						LoadColored(id, iface, img, bands);
				}
				return;
			}

			fs.exec_direct('/usr/bin/vnstati', [ '-' + id, '-i', iface, '-o', '-' ], 'blob').then(function(res) {
				var img = document.getElementById('graph_' + id + '_' + iface);
				if (img)
					setBlobImage(img, res);
			});
		});
	});
}

function closeVsMenu() {
	var menu = document.getElementById('vs-menu');
	var btn = document.getElementById('vs-dots');

	if (menu)
		menu.hidden = true;

	if (btn)
		btn.setAttribute('aria-expanded', 'false');
}

function toggleVsMenu() {
	var menu = document.getElementById('vs-menu');
	var btn = document.getElementById('vs-dots');
	var show = menu && menu.hidden;

	if (!menu)
		return;

	menu.hidden = !show;

	if (btn)
		btn.setAttribute('aria-expanded', show ? 'true' : 'false');
}

document.addEventListener('click', function(ev) {
	if (ev.target && ev.target.closest && ev.target.closest('.vs-menu-wrap'))
		return;

	closeVsMenu();
});

document.addEventListener('keydown', function(ev) {
	if (ev.key === 'Escape')
		closeVsMenu();
});

function IfacesResetData(ev) {
	closeVsMenu();
	ui.showModal(_('Delete data for ALL interfaces'), [
		E('p', _('The data will be removed from the database permanently. This cannot be undone.')),
		E('div', { 'class': 'right' }, [
			E('div', {
				'class': 'btn',
				'click': ui.hideModal
			}, _('Cancel')),
			' ',
			E('div', {
				'class': 'btn cbi-button-negative',
				'click': function(ev) {
					ui.hideModal();

					var list = [];

					RefreshIfaces.forEach(function(iface) {
						if (list.indexOf(iface) < 0)
							list.push(iface);
					});

					Promise.all(list.map(function(iface) {
						return fs.exec_direct('/usr/bin/vnstat', [ '--remove', '-i', iface, '--force' ], 'blob').catch(function() {}).then(function() {
							return fs.exec_direct('/usr/bin/vnstat', [ '--add', '-i', iface ], 'blob').catch(function() {});
						});
					})).then(function() {
						RtClear();
						RefreshGraphs();
						ui.addNotification(null, E('p', '已删除所有接口的数据'));
					});
				}
			}, _('Delete'))
		])
	]);
}

return view.extend({
	renderTab: function(ifaces, style, title) {
		var tab = E('div', {
			'class': 'cbi-section',
			'data-tab': style,
			'data-tab-title': title
		}, [
			E('p', {}, E('em', { 'class': 'spinning' }, [ _('Loading graphs…') ]))
		]);

		if (style === 's') {
			var rtGrid = E('div', { 'class': 'vnstat-chart-grid' });

			RT_STATES = [];

			ifaces.forEach(function(iface) {
				var state = CreateChartCard(style, iface, tab);

				RT_STATES.push(state);
				rtGrid.appendChild(state.card);
				state.loaded = true;
				drawChart(state);
			});

			tab.appendChild(rtGrid);
			tab.firstElementChild.style.display = 'none';
			RtStart();
			return tab;
		}

		if (CHART_TABS[style]) {
			var grid = E('div', { 'class': 'vnstat-chart-grid' });

			ifaces.forEach(function(iface) {
				var state = CreateChartCard(style, iface, tab);

				ChartStates[style + '|' + iface] = state;
				grid.appendChild(state.card);
				LoadChart(style, iface, state);
			});

			tab.appendChild(grid);
			return tab;
		}

		ifaces.forEach(function(iface) {
			if (COLOR_TABS[style]) {
				var bands = E('div', {
					'class': 'vnstat-row-bands',
					'style': 'position:absolute;left:1.6%;right:1.6%;top:0;bottom:0;z-index:0;pointer-events:none'
				});
				var img = E('img', {
					'data-iface': iface,
					'style': 'position:relative;z-index:1;display:block;max-width:100%;height:auto;visibility:hidden'
				});
				tab.appendChild(E('div', {
					'class': 'vnstat-row-cell',
					'style': 'position:relative;display:inline-block;vertical-align:middle;margin:5px 10px;background:#fff;line-height:0;max-width:calc(100% - 20px)'
				}, [ bands, img ]));
				LoadColored(style, iface, img, bands);
				return;
			}
			fs.exec_direct('/usr/bin/vnstati', [ '-'+style, '-i', iface, '-o', '-' ], 'blob').then(function(res) {
				var img = tab.querySelector('img[data-iface="%s"]'.format(iface));
				setBlobImage(img, res);
				img.alt = _('Could not load graph, no data available: ') + iface;
				img.align = 'middle';
				img.style.visibility = 'visible';
				img.id = 'graph_' + style + '_' + iface;
				tab.firstElementChild.style.display = 'none';
			});
			tab.appendChild(E('span', {}, E('img', { 'data-iface': iface, 'style': 'visibility:hidden; margin:5px 10px' })));
		});

		return tab;
	},

	load: function() {
		return Promise.all([
			L.resolveDefault(callServiceList('vnstat'), {}),
			uci.load('vnstat'),
		]);
	},

	render: function(data) {
		var ifaces = uci.get_first('vnstat', 'vnstat', 'interface') || [];
		var isRunning = false;

		ChartStates = {};

		try {
			isRunning = data[0]['vnstat']['instances']['instance1']['running'];
		} catch (e) { }

		var dotsBtn = E('button', {
			'type': 'button',
			'class': 'vs-dots',
			'id': 'vs-dots',
			'title': '更多操作',
			'aria-label': '更多操作',
			'aria-haspopup': 'true',
			'aria-expanded': 'false',
			'click': function(ev) {
				ev.stopPropagation();
				toggleVsMenu();
			}
		});

		dotsBtn.innerHTML = ICON_DOTS;

		var view = E([], [
			E('style', {}, CHART_CSS),

			E('div', { 'class': 'vs-head' }, [
				E('div', { 'class': 'vs-head-left' }, [
					E('h2', { 'class': 'vs-title' }, [ _('vnStat Graphs') ]),
					(!isReadonlyView) ? E('span', { 'class': 'vs-menu-wrap' }, [
						dotsBtn,
						E('div', { 'class': 'vs-menu', 'id': 'vs-menu', 'hidden': true }, [
							E('button', {
								'type': 'button',
								'class': 'vs-menu-item',
								'click': function(ev) {
									ev.stopPropagation();
									IfacesResetData(ev);
								}
							}, [ '删除所有数据' ])
						])
					]) : ''
				])
			]),

			(isRunning == false) ? E('p', { 'class': 'alert-message warning' }, _('Warning: The service is not running, graphs will not be updated!')):E('p'),

			E('div', ifaces.length ? [
				this.renderTab(ifaces, 's', '实时'),
				this.renderTab(ifaces, '5', _('5 Minute')),
				this.renderTab(ifaces, 'h', _('Hourly')),
				this.renderTab(ifaces, 'd', _('Daily')),
				this.renderTab(ifaces, 'm', _('Monthly')),
				this.renderTab(ifaces, 'y', _('Yearly')),
			] : [ E('em', [_('No monitored interfaces have been found. Go to the configuration to enable monitoring for one or more interfaces.')]) ]),
		]);

		if (ifaces.length) {
			ui.tabs.initTabGroup(view.lastElementChild.childNodes);
		}

		// Preserve the interfaces for the poll/refresh function
		RefreshIfaces = ifaces;

		poll.add(RefreshGraphs, 60);

		return view;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
