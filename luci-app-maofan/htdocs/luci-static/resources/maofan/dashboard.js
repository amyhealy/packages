'use strict';
'require baseclass';
'require maofan.core as core';
'require maofan.overlays as overlays';

var VERSION = '1.3.6';
var SVG_NS = 'http://www.w3.org/2000/svg';
var DEFAULT_VISIBLE_DEVICES = 7;

var ICONS = {
	down: 'M12 5v14M6 13l6 6 6-6',
	up: 'M12 19V5M6 11l6-6 6 6',
	link: 'M10 13a5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 0 0-7.07-7.07L10.7 5.2M14 11a5 5 0 0 0-7.07 0L4.8 13.12a5 5 0 0 0 7.07 7.07l1.4-1.4',
	nat: 'M12 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM5 16a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM19 16a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM10.5 7.5L6.5 16M13.5 7.5l4 8.5',
	refresh: 'M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16M16 16h5v5',
	reboot: 'M12 3v7M6.8 6.2a8 8 0 1 0 10.4 0',
	chart: 'M4 19V11M9.5 19V6M15 19v-8M20.5 19V4',
	globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18',
	devices: 'M3 5.5A1.5 1.5 0 0 1 4.5 4h15A1.5 1.5 0 0 1 21 5.5v9A1.5 1.5 0 0 1 19.5 16h-15A1.5 1.5 0 0 1 3 14.5v-9zM8 20h8M12 16v4',
	router: 'M4 14h16a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2zM7 17h.01M11 17h.01M16 14V6M12 14V9M8 14v-3',
	clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
	wifi: 'M5 12.5a10 10 0 0 1 14 0M8.2 15.8a5.5 5.5 0 0 1 7.6 0M12 19h.01',
	wired: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
	tv: 'M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v9A1.5 1.5 0 0 1 19.5 17h-15A1.5 1.5 0 0 1 3 15.5v-9zM8 20h8',
	laptop: 'M4 6a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 6v9H4V6zM2 18h20',
	phone: 'M7.5 3h9A1.5 1.5 0 0 1 18 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5v-15A1.5 1.5 0 0 1 7.5 3zM12 17.5h.01',
	tablet: 'M5.5 3.5h13A1.5 1.5 0 0 1 20 5v14a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19V5a1.5 1.5 0 0 1 1.5-1.5zM12 17.5h.01',
	nas: 'M4 4h16v6H4zM4 14h16v6H4zM7.5 7h.01M7.5 17h.01',
	speaker: 'M7 3h10a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 17 21H7a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 7 3zM12 7.5h.01M12 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
	thermometer: 'M14 14.8V5a2 2 0 0 0-4 0v9.8a3.5 3.5 0 1 0 4 0z',
	disk: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zM4 15h16M8 17.5h.01',
	check: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 12.5l2.3 2.3 4.7-4.8',
	alert: 'M12 3L2.5 19.5h19L12 3zM12 9.5v4.5M12 17h.01',
	info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
	exclaim: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v5M12 16.3h.01',
	sort: 'M7 4v16M7 4l-3 3M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3',
	chevDown: 'M6 9l6 6 6-6',
	settings: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
};

function el(tag, cls, text) {
	var n = document.createElement(tag);
	if (cls)
		n.className = cls;
	if (text != null)
		n.textContent = String(text);
	return n;
}

function add(parent, children) {
	children.forEach(function(n) {
		if (n)
			parent.appendChild(n);
	});
	return parent;
}

function setText(node, value) {
	var text = value == null ? '—' : String(value);
	if (node.textContent !== text)
		node.textContent = text;
}

function svgNode(tag, attrs) {
	var n = document.createElementNS(SVG_NS, tag);
	Object.keys(attrs || {}).forEach(function(k) {
		n.setAttribute(k, attrs[k]);
	});
	return n;
}

function icon(name, cls) {
	var svg = svgNode('svg', {
		viewBox: '0 0 24 24',
		'aria-hidden': 'true',
		class: 'mf-ico' + (cls ? ' ' + cls : '')
	});
	var d = ICONS[name] || (overlays.EXTRA_ICONS && overlays.EXTRA_ICONS[name]) || ICONS.info;
	svg.appendChild(svgNode('path', { d: d }));
	return svg;
}

function button(text, fn, cls, iconName) {
	var b = el('button', cls || 'mf-btn');
	b.type = 'button';
	if (iconName)
		b.appendChild(icon(iconName, 'mf-btn-ico'));
	b.appendChild(el('span', '', text));
	b.onclick = fn;
	return b;
}

function cardHeader(iconName, title, iconCls, extra) {
	var left = add(el('div', 'mf-card-title-left'), [
		iconName ? icon(iconName, 'mf-card-ico ' + (iconCls || '')) : null,
		el('h3', '', title)
	]);
	var head = add(el('div', 'mf-card-head'), [left]);
	if (extra)
		head.appendChild(extra);
	return head;
}

function formatUptime(v) {
	if (v == null)
		return '—';
	var d = Math.floor(v / 86400);
	var h = Math.floor((v % 86400) / 3600);
	var m = Math.floor((v % 3600) / 60);
	if (d > 0)
		return d + ' 天 ' + h + ' 小时';
	return h + ' 小时 ' + m + ' 分钟';
}

function formatLeaseExpiry(v) {
	if (v === false || v == null)
		return '无限';
	var s = Math.floor(+v || 0);
	if (s <= 0)
		return '已过期';
	var d = Math.floor(s / 86400);
	var h = Math.floor((s % 86400) / 3600);
	var m = Math.floor((s % 3600) / 60);
	var sec = s % 60;
	var parts = [];
	if (d > 0) {
		parts.push(d + 'd');
		if (h > 0)
			parts.push(h + 'h');
	} else if (h > 0) {
		parts.push(h + 'h');
		if (m > 0)
			parts.push(m + 'm');
	} else if (m > 0) {
		parts.push(m + 'm');
		if (sec > 0)
			parts.push(sec + 's');
	} else {
		parts.push(sec + 's');
	}
	return parts.join(' ');
}

function formatTrafficParts(v) {
	if (v == null || !Number.isFinite(v))
		return { num: '—', unit: '' };
	var units = ['B', 'KB', 'MB', 'GB', 'TB'];
	var n = Math.max(0, v);
	var i = 0;
	while (n >= 1024 && i < units.length - 1) {
		n /= 1024;
		i++;
	}
	return { num: i <= 1 ? String(Math.round(n)) : n.toFixed(2), unit: units[i] };
}

function formatClock(unixSec, withSeconds) {
	var d = new Date(unixSec * 1000);
	var hh = String(d.getHours()).padStart(2, '0');
	var mm = String(d.getMinutes()).padStart(2, '0');
	if (!withSeconds)
		return hh + ':' + mm;
	var ss = String(d.getSeconds()).padStart(2, '0');
	return hh + ':' + mm + ':' + ss;
}

function formatLastSeen(ts, nowSec) {
	if (!ts || !Number.isFinite(ts))
		return '近期曾在线';
	var diff = Math.max(0, (nowSec || Math.floor(Date.now() / 1000)) - ts);
	var d = new Date(ts * 1000);
	var hh = String(d.getHours()).padStart(2, '0');
	var mm = String(d.getMinutes()).padStart(2, '0');
	if (diff < 120)
		return '刚刚离线';
	if (diff < 3600)
		return Math.floor(diff / 60) + ' 分钟前 · ' + hh + ':' + mm;
	if (diff < 86400)
		return Math.floor(diff / 3600) + ' 小时前 · ' + hh + ':' + mm;
	var days = Math.floor(diff / 86400);
	if (days === 1)
		return '昨天 ' + hh + ':' + mm;
	return days + ' 天前 · ' + (d.getMonth() + 1) + '-' + d.getDate();
}

function guessDeviceIcon(name) {
	var s = String(name || '').toLowerCase();
	if (/tv|appletv|mitv|sony|lg|bravia|roku|firetv|chromecast/.test(s))
		return 'tv';
	if (/ps5|ps4|playstation|xbox|switch|nintendo|steamdeck/.test(s))
		return 'game';
	if (/camera|ipc|ezviz|tapo|imou|hikvision|dahua|cam\b/.test(s))
		return 'camera';
	if (/printer|epson|canon|brother|hp-?laser|hp-?desk|hp-?envy/.test(s))
		return 'printer';
	if (/gree|midea|haier|daikin|aircon|washer|fridge|hisense-?ac/.test(s))
		return 'ac';
	if (/docker|proxmox|pve|qemu|esxi|lxc|k8s|ubuntu|debian|centos|alpine|vm-/.test(s))
		return 'docker';
	if (/ipad|tablet|pad/.test(s))
		return 'tablet';
	if (/iphone|xiaomi|redmi|huawei|honor|oppo|vivo|oneplus|pixel|galaxy|phone|android/.test(s))
		return 'phone';
	if (/nas|synology|qnap|fnos|truenas|unraid|ds\d+/.test(s))
		return 'nas';
	if (/soundbox|homepod|echo|speaker|xiaoai|mi?ai/.test(s))
		return 'speaker';
	if (/router|openwrt|immortalwrt|mesh|ap-|ax\d+|be\d+/.test(s))
		return 'router';
	if (/lumi|aqara|mijia|yeelight|plug|sensor|esp|tuya|iot|smart/.test(s))
		return 'iot';
	if (/desktop|imac|workstation|win-|pc\b/.test(s))
		return 'desktop';
	if (/mac|macbook|laptop|thinkpad|surface|book/.test(s))
		return 'laptop';
	return 'devices';
}

function formatCores(n) {
	if (!n)
		return '';
	var zh = { 1: '单核', 2: '双核', 4: '四核', 6: '六核', 8: '八核', 12: '十二核', 16: '十六核' };
	return zh[n] || (n + ' 核');
}

function formatWanProto(proto) {
	var p = String(proto || '').toLowerCase();
	if (p === 'pppoe')
		return 'PPPoE 拨号';
	if (p === 'dhcp')
		return 'DHCP 动态';
	if (p === 'static')
		return '静态 IP';
	if (p === 'dhcpv6')
		return 'DHCPv6';
	return p ? p.toUpperCase() : '未知协议';
}

function formatHtmode(mode) {
	var s = String(mode || '').trim().toUpperCase();
	if (!s)
		return '';
	if (s === 'NOHT')
		return '基础模式 · 20 MHz';
	var m = s.match(/^(EHT|HE|VHT|HT)(\d+)/);
	if (m) {
		var genMap = { EHT: 'Wi-Fi 7', HE: 'Wi-Fi 6', VHT: 'Wi-Fi 5', HT: 'Wi-Fi 4' };
		return genMap[m[1]] + ' · ' + m[2] + ' MHz';
	}
	return mode;
}

function formatPortSpeed(speed, up) {
	if (!up)
		return '未连接';
	if (speed == null || speed <= 0)
		return '已连接';
	if (speed >= 10000)
		return (speed / 1000).toFixed(0) + 'G';
	if (speed >= 1000)
		return (speed % 1000 === 0 ? (speed / 1000).toFixed(0) : (speed / 1000).toFixed(1)) + 'G';
	return speed + 'M';
}

function createPortSvg(media) {
	var svg = svgNode('svg', { viewBox: '0 0 28 24', 'aria-hidden': 'true', class: 'mf-port-svg' });
	if (media === 'usb') {
		svg.appendChild(svgNode('line', { x1: 14, y1: 19.5, x2: 14, y2: 5.5, stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' }));
		svg.appendChild(svgNode('path', { d: 'M11.5 7.5L14 4.5l2.5 3', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
		svg.appendChild(svgNode('path', { d: 'M14 15.5l-5-3.2V9.8', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
		svg.appendChild(svgNode('circle', { cx: 9, cy: 9, r: 1.6, fill: 'currentColor' }));
		svg.appendChild(svgNode('path', { d: 'M14 13.5l5-2.6V9.2', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
		svg.appendChild(svgNode('rect', { x: 17.5, y: 7.4, width: 3, height: 3, rx: 0.6, fill: 'currentColor' }));
		svg.appendChild(svgNode('circle', { cx: 14, cy: 19.5, r: 2, fill: 'currentColor' }));
	} else if (media === 'sfp') {
		svg.appendChild(svgNode('rect', { x: 2, y: 4, width: 24, height: 16, rx: 2.5, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8 }));
		svg.appendChild(svgNode('rect', { x: 6, y: 8, width: 6, height: 8, rx: 1, fill: 'currentColor', opacity: '0.85' }));
		svg.appendChild(svgNode('rect', { x: 16, y: 8, width: 6, height: 8, rx: 1, fill: 'currentColor', opacity: '0.85' }));
		svg.appendChild(svgNode('line', { x1: 14, y1: 5, x2: 14, y2: 19, stroke: 'currentColor', 'stroke-width': 1.3, opacity: '0.5' }));
	} else {
		svg.appendChild(svgNode('path', {
			d: 'M4 5.5C4 4.4 4.9 3.5 6 3.5h16c1.1 0 2 .9 2 2v10c0 1.1-.9 2-2 2h-3.5l-1.5 2.5h-6L9.5 17.5H6c-1.1 0-2-.9-2-2v-10z',
			fill: 'none',
			stroke: 'currentColor',
			'stroke-width': 1.8,
			'stroke-linejoin': 'round'
		}));
		[8.5, 11.5, 14.5, 17.5, 19.5].forEach(function(px) {
			svg.appendChild(svgNode('line', { x1: px, y1: 6.5, x2: px, y2: 11, stroke: 'currentColor', 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
		});
	}
	return svg;
}

function createSparkline(values, colorVar) {
	var w = 60, h = 17;
	var svg = svgNode('svg', { viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true', class: 'mf-spark' });
	var pts = (values || []).filter(function(v) { return v != null && Number.isFinite(v); });
	if (pts.length < 2) {
		svg.appendChild(svgNode('line', {
			x1: 2,
			x2: w - 2,
			y1: h - 3,
			y2: h - 3,
			stroke: 'var(--mf-border)',
			'stroke-width': 1.4,
			'stroke-linecap': 'round'
		}));
		return svg;
	}
	var max = Math.max.apply(null, pts);
	if (max <= 0)
		max = 1;
	var d = '';
	pts.forEach(function(v, idx) {
		var x = 2 + (idx / (pts.length - 1)) * (w - 4);
		var y = (h - 2.5) - (v / max) * (h - 5);
		d += (idx === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
	});
	svg.appendChild(svgNode('path', {
		d: d,
		fill: 'none',
		stroke: colorVar,
		'stroke-width': 1.6,
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round'
	}));
	return svg;
}

function buildDetailText(client) {
	var parts = ['MAC ' + client.mac, '状态 ' + client.state];
	if (client.ipv6 && client.ipv6 !== client.ip)
		parts.push('IPv6 ' + client.ipv6);
	if (client.signal != null)
		parts.push('无线信号 ' + client.signal + ' dBm');
	parts.push('速率按 30 秒周期估算，受硬件加速影响');
	return parts.join('　·　');
}

function createTrafficChart(container) {
	var state = { mode: 'line', samples: [], seconds: 300, start: 0, end: 0, max: 10, hoverX: null, barSig: null };
	var svg = svgNode('svg', { viewBox: '0 0 720 218', role: 'img', class: 'mf-chart-svg' });
	var tooltip = el('div', 'mf-chart-tip');
	tooltip.style.display = 'none';
	add(container, [svg, tooltip]);

	var X0 = 58, X1 = 706, W = X1 - X0, Y0 = 18, Y1 = 178, H = Y1 - Y0;
	function setAxisLeft(val) {
		X0 = val;
		W = X1 - X0;
	}

	// Build reusable defs & layers
	var defs = svgNode('defs');
	var gDown = svgNode('linearGradient', { id: 'mf-grad-down', x1: '0', y1: '0', x2: '0', y2: '1' });
	gDown.appendChild(svgNode('stop', { offset: '0%', 'stop-color': 'var(--mf-down)', 'stop-opacity': '0.26' }));
	gDown.appendChild(svgNode('stop', { offset: '100%', 'stop-color': 'var(--mf-down)', 'stop-opacity': '0.01' }));
	var gUp = svgNode('linearGradient', { id: 'mf-grad-up', x1: '0', y1: '0', x2: '0', y2: '1' });
	gUp.appendChild(svgNode('stop', { offset: '0%', 'stop-color': 'var(--mf-up)', 'stop-opacity': '0.16' }));
	gUp.appendChild(svgNode('stop', { offset: '100%', 'stop-color': 'var(--mf-up)', 'stop-opacity': '0.01' }));
	defs.appendChild(gDown);
	defs.appendChild(gUp);

	var gridLayer = svgNode('g');
	var areaLayer = svgNode('g');
	var lineLayer = svgNode('g');
	var axisLayer = svgNode('g');
	var hoverLayer = svgNode('g');

	var hoverLine = svgNode('line', { y1: Y0, y2: Y1, stroke: 'var(--mf-muted)', 'stroke-width': 1, 'stroke-dasharray': '3,3', opacity: '0.65' });
	var dotDown = svgNode('circle', { r: 4, fill: 'var(--mf-down)', stroke: 'var(--mf-card)', 'stroke-width': 2 });
	var dotUp = svgNode('circle', { r: 4, fill: 'var(--mf-up)', stroke: 'var(--mf-card)', 'stroke-width': 2 });
	hoverLayer.style.display = 'none';
	hoverLayer.appendChild(hoverLine);
	hoverLayer.appendChild(dotDown);
	hoverLayer.appendChild(dotUp);

	svg.appendChild(defs);
	svg.appendChild(gridLayer);
	svg.appendChild(areaLayer);
	svg.appendChild(lineLayer);
	svg.appendChild(axisLayer);
	svg.appendChild(hoverLayer);

	function calcY(bytesPerSec) {
		var bps = Math.min(state.max, Math.max(0, bytesPerSec || 0));
		return Y1 - (bps / state.max) * H;
	}

	function updateHover(clientX) {
		if (state.mode !== 'line')
			return;
		var rect = svg.getBoundingClientRect();
		if (!rect.width)
			return;
		var svgX = ((clientX - rect.left) / rect.width) * 720;
		if (svgX < X0 || svgX > X1 || !state.samples.length) {
			hideHover();
			return;
		}
		var targetTime = state.start + ((svgX - X0) / W) * state.seconds;
		var best = null;
		var bestDist = Infinity;
		state.samples.forEach(function(s) {
			if (s.time < state.start || s.rx == null)
				return;
			var dist = Math.abs(s.time - targetTime);
			if (dist < bestDist) {
				bestDist = dist;
				best = s;
			}
		});
		if (!best || bestDist > Math.max(15, state.seconds / 25)) {
			hideHover();
			return;
		}
		var px = X0 + ((best.time - state.start) / state.seconds) * W;
		var yDown = calcY(best.rx);
		var yUp = calcY(best.tx);

		hoverLine.setAttribute('x1', px.toFixed(1));
		hoverLine.setAttribute('x2', px.toFixed(1));
		dotDown.setAttribute('cx', px.toFixed(1));
		dotDown.setAttribute('cy', yDown.toFixed(1));
		dotUp.setAttribute('cx', px.toFixed(1));
		dotUp.setAttribute('cy', yUp.toFixed(1));
		hoverLayer.style.display = '';

		tooltip.replaceChildren(
			el('div', 'mf-tip-time', formatClock(best.time, true)),
			add(el('div', 'mf-tip-row'), [el('i', 'mf-tip-dot down'), el('span', '', '下载'), el('strong', '', core.rate(best.rx))]),
			add(el('div', 'mf-tip-row'), [el('i', 'mf-tip-dot up'), el('span', '', '上传'), el('strong', '', core.rate(best.tx))])
		);
		tooltip.style.display = '';
		var leftPct = (px / 720) * 100;
		tooltip.style.left = leftPct > 72 ? '' : (leftPct + '%');
		tooltip.style.right = leftPct > 72 ? ((100 - leftPct) + '%') : '';
		tooltip.classList.toggle('is-right', leftPct > 72);
	}

	function hideHover() {
		state.hoverX = null;
		hoverLayer.style.display = 'none';
		tooltip.style.display = 'none';
	}

	svg.addEventListener('mousemove', function(e) {
		if (state.mode !== 'line')
			return;
		state.hoverX = e.clientX;
		updateHover(e.clientX);
	});
	svg.addEventListener('mouseleave', hideHover);

	function niceByteCeiling(peakBytes) {
		if (peakBytes <= 0)
			return 8 * 1048576;
		// Leave ~12% headroom above peak and pick 4-divisible nice ticks so charts stay full & readable
		var targetMb = (peakBytes * 1.12) / 1048576;
		var steps = [
			4, 8, 12, 20, 40, 80, 120, 200, 400, 600, 800,
			1024, 2048, 4096, 6144, 8192, 10240, 12288, 16384, 20480,
			28672, 32768, 40960, 49152, 61440, 81920, 102400,
			122880, 163840, 204800, 286720, 409600, 614400, 819200, 1024000
		];
		for (var i = 0; i < steps.length; i++) {
			if (targetMb <= steps[i])
				return steps[i] * 1048576;
		}
		return Math.ceil(targetMb / 204800) * 204800 * 1048576;
	}

	function formatAxisBytes(b) {
		if (b <= 0)
			return '0 MB';
		if (b >= 1073741824) {
			var g = b / 1073741824;
			var gs = (g >= 10 || Math.abs(g - Math.round(g)) < 0.05) ? String(Math.round(g)) : g.toFixed(1);
			return gs + ' GB';
		}
		var m = b / 1048576;
		var ms = (m >= 10 || Math.abs(m - Math.round(m)) < 0.05) ? String(Math.round(m)) : m.toFixed(1);
		return ms + ' MB';
	}

	function updateBars(mode, stats) {
		var rows = [];
		var labels = [];
		var tipTitles = [];
		var curIdx = -1;
		if (mode === '24h') {
			var h24 = (stats && stats.hourly_24h) || {};
			var hours24 = Array.isArray(h24.hours) ? h24.hours : [];
			var lbl24 = Array.isArray(h24.labels) ? h24.labels : [];
			var tips24 = Array.isArray(h24.tips) ? h24.tips : [];
			var nh = hours24.length;
			curIdx = nh - 1;
			for (var h = 0; h < nh; h++) {
				var pair = hours24[h] || [0, 0];
				rows.push([pair[0] || 0, pair[1] || 0]);
				labels.push(h % 3 === 0 || h === nh - 1 ? (lbl24[h] || '') : '');
				tipTitles.push(tips24[h] || ('第 ' + (h + 1) + ' 小时'));
			}
		} else {
			var dates = (stats && Array.isArray(stats.dates)) ? stats.dates : [];
			var daily = (stats && Array.isArray(stats.daily)) ? stats.daily : [];
			if (mode === '30d' || mode === '180d') {
				var lng = (stats && stats.daily_long) || {};
				dates = Array.isArray(lng.dates) ? lng.dates : [];
				daily = Array.isArray(lng.daily) ? lng.daily : [];
				var take = mode === '30d' ? 30 : 180;
				if (daily.length > take) {
					dates = dates.slice(dates.length - take);
					daily = daily.slice(daily.length - take);
				}
			}
			var labelStep = mode === '30d' ? 5 : (mode === '180d' ? 30 : 0);
			var nd = daily.length;
			curIdx = nd - 1;
			for (var d = 0; d < nd; d++) {
				var dp = daily[d] || [0, 0];
				var ds = dates[d] || '';
				rows.push([dp[0] || 0, dp[1] || 0]);
				if (mode === '7d')
					labels.push(d === nd - 1 ? '今日' : (ds.length >= 10 ? ds.slice(5) : ds));
				else
					labels.push((d === nd - 1 || d % labelStep === 0) && ds.length >= 10 ? ds.slice(5) : '');
				tipTitles.push(ds ? (ds.slice(5) + (d === nd - 1 ? ' · 今日' : '')) : ('第 ' + (d + 1) + ' 天'));
			}
		}

		var sig = mode + '|' + curIdx + '|' + JSON.stringify(rows) + '|' + JSON.stringify(labels);
		if (state.mode === mode && state.barSig === sig)
			return;
		state.mode = mode;
		state.barSig = sig;
		hideHover();

		svg.setAttribute('aria-label', mode === '24h' ? '最近 24 小时全家庭每小时上下行流量' : ('最近 ' + (mode === '30d' ? '30' : (mode === '180d' ? '180' : '7')) + ' 天全家庭每日上下行流量'));
		gridLayer.replaceChildren();
		areaLayer.replaceChildren();
		lineLayer.replaceChildren();
		axisLayer.replaceChildren();

		var peak = 0;
		rows.forEach(function(r) {
			if (r[0] > peak) peak = r[0];
			if (r[1] > peak) peak = r[1];
		});
		var maxBytes = niceByteCeiling(peak);
		setAxisLeft(formatAxisBytes(maxBytes).length >= 7 ? 62 : 58);

		for (var i = 0; i < 5; i++) {
			var y = Y0 + (i / 4) * H;
			gridLayer.appendChild(svgNode('line', {
				x1: X0, x2: X1, y1: y.toFixed(1), y2: y.toFixed(1),
				stroke: 'var(--mf-border)', 'stroke-dasharray': i === 4 ? '' : '3,3', 'stroke-width': 1
			}));
			var val = maxBytes * (1 - i / 4);
			var yt = svgNode('text', { x: X0 - 8, y: (y + 4).toFixed(1), 'font-size': 11, 'text-anchor': 'end', fill: 'var(--mf-muted)' });
			yt.textContent = formatAxisBytes(val);
			axisLayer.appendChild(yt);
		}

		var n = rows.length;
		var slotW = W / n;

		function showTipAt(idx, cx, rx, tx) {
			tooltip.replaceChildren(
				el('div', 'mf-tip-time', tipTitles[idx]),
				add(el('div', 'mf-tip-row'), [el('i', 'mf-tip-dot down'), el('span', '', '下载'), el('strong', '', core.bytes(rx))]),
				add(el('div', 'mf-tip-row'), [el('i', 'mf-tip-dot up'), el('span', '', '上传'), el('strong', '', core.bytes(tx))]),
				add(el('div', 'mf-tip-row mf-tip-total'), [el('span', '', '全家合计'), el('strong', '', core.bytes(rx + tx))])
			);
			tooltip.style.display = '';
			var leftPct = (cx / 720) * 100;
			tooltip.style.left = leftPct > 68 ? '' : (leftPct + '%');
			tooltip.style.right = leftPct > 68 ? ((100 - leftPct) + '%') : '';
			tooltip.classList.toggle('is-right', leftPct > 68);
		}

		// Monotone cubic Hermite spline (Fritsch-Carlson): silky smooth and never overshoots below 0
		function buildSmoothPath(pts) {
			if (!pts.length) return '';
			if (pts.length === 1) return 'M' + pts[0].x.toFixed(1) + ',' + pts[0].y.toFixed(1);
			var m = [];
			var d = [];
			for (var i = 0; i < pts.length - 1; i++) {
				var dx = pts[i + 1].x - pts[i].x || 1;
				d.push((pts[i + 1].y - pts[i].y) / dx);
			}
			m.push(d[0]);
			for (var j = 1; j < pts.length - 1; j++) {
				if (d[j - 1] * d[j] <= 0)
					m.push(0);
				else
					m.push((d[j - 1] + d[j]) / 2);
			}
			m.push(d[d.length - 1]);
			for (var k = 0; k < d.length; k++) {
				if (d[k] === 0) {
					m[k] = 0;
					m[k + 1] = 0;
				} else {
					var a = m[k] / d[k], b = m[k + 1] / d[k];
					var s = a * a + b * b;
					if (s > 9) {
						var t = 3 / Math.sqrt(s);
						m[k] = t * a * d[k];
						m[k + 1] = t * b * d[k];
					}
				}
			}
			var path = 'M' + pts[0].x.toFixed(1) + ',' + pts[0].y.toFixed(1);
			for (var p = 0; p < pts.length - 1; p++) {
				var step = (pts[p + 1].x - pts[p].x) / 3;
				var cp1x = pts[p].x + step;
				var cp1y = Math.max(Y0, Math.min(Y1, pts[p].y + m[p] * step));
				var cp2x = pts[p + 1].x - step;
				var cp2y = Math.max(Y0, Math.min(Y1, pts[p + 1].y - m[p + 1] * step));
				path += 'C' + cp1x.toFixed(1) + ',' + cp1y.toFixed(1) +
					' ' + cp2x.toFixed(1) + ',' + cp2y.toFixed(1) +
					' ' + pts[p + 1].x.toFixed(1) + ',' + pts[p + 1].y.toFixed(1);
			}
			return path;
		}

		var is24h = mode === '24h';
		var lastActive = n - 1;
		var rxPts = [], txPts = [];
		for (var idx = 0; idx <= lastActive; idx++) {
			var cx = X0 + slotW * (idx + 0.5);
			var ry = Y1 - (rows[idx][0] / maxBytes) * H;
			var ty = Y1 - (rows[idx][1] / maxBytes) * H;
			rxPts.push({ x: cx, y: Math.max(Y0, Math.min(Y1, ry)) });
			txPts.push({ x: cx, y: Math.max(Y0, Math.min(Y1, ty)) });
		}

		var guideLine = svgNode('line', {
			y1: Y0, y2: Y1, stroke: 'var(--mf-muted)', 'stroke-dasharray': '3,3', 'stroke-width': 1, opacity: '0.6'
		});
		guideLine.style.display = 'none';
		var hoverR = is24h ? 4 : 5.2;
		var dotRx = svgNode('circle', { r: hoverR, fill: 'var(--mf-down)', stroke: 'var(--mf-card)', 'stroke-width': 2 });
		var dotTx = svgNode('circle', { r: hoverR, fill: 'var(--mf-up)', stroke: 'var(--mf-card)', 'stroke-width': 2 });
		dotRx.style.display = 'none';
		dotTx.style.display = 'none';

		[[rxPts, 'url(#mf-grad-down)', 'var(--mf-down)'], [txPts, 'url(#mf-grad-up)', 'var(--mf-up)']].forEach(function(series) {
			var pts = series[0];
			if (!pts.length) return;
			var lineD = buildSmoothPath(pts);
			if (pts.length >= 2) {
				var areaD = lineD + 'L' + pts[pts.length - 1].x.toFixed(1) + ',' + Y1 + 'L' + pts[0].x.toFixed(1) + ',' + Y1 + 'Z';
				areaLayer.appendChild(svgNode('path', { d: areaD, fill: series[1] }));
			}
			lineLayer.appendChild(svgNode('path', {
				d: lineD,
				fill: 'none',
				stroke: series[2],
				'stroke-width': 2.2,
				'stroke-linejoin': 'round',
				'stroke-linecap': 'round'
			}));
			if (mode === '7d') {
				// 7-day curve: show crisp anchor dots on every day for effortless date alignment
				pts.forEach(function(pt) {
					lineLayer.appendChild(svgNode('circle', {
						cx: pt.x.toFixed(1),
						cy: pt.y.toFixed(1),
						r: 3.6,
						fill: series[2],
						stroke: 'var(--mf-card)',
						'stroke-width': 2
					}));
				});
			} else if (pts.length === 1) {
				lineLayer.appendChild(svgNode('circle', { cx: pts[0].x.toFixed(1), cy: pts[0].y.toFixed(1), r: 3.2, fill: series[2] }));
			}
		});
		lineLayer.appendChild(guideLine);
		lineLayer.appendChild(dotRx);
		lineLayer.appendChild(dotTx);

		rows.forEach(function(pair, i) {
			var cx = X0 + slotW * (i + 0.5);
			if (labels[i]) {
				var xl = svgNode('text', {
					x: cx.toFixed(1),
					y: 204,
					'font-size': 11,
					'text-anchor': 'middle',
					fill: i === curIdx ? 'var(--mf-ink)' : 'var(--mf-muted)',
					'font-weight': i === curIdx ? '650' : '400'
				});
				xl.textContent = labels[i];
				axisLayer.appendChild(xl);
			}
			var hit = svgNode('rect', {
				x: (X0 + slotW * i).toFixed(1),
				y: Y0 - 4,
				width: slotW.toFixed(1),
				height: H + 30,
				fill: 'transparent',
				class: 'mf-bar-hover-slot'
			});
			function focusSlot() {
				guideLine.setAttribute('x1', cx.toFixed(1));
				guideLine.setAttribute('x2', cx.toFixed(1));
				guideLine.style.display = '';
				if (i <= lastActive) {
					dotRx.setAttribute('cx', cx.toFixed(1));
					dotRx.setAttribute('cy', rxPts[i].y.toFixed(1));
					dotTx.setAttribute('cx', cx.toFixed(1));
					dotTx.setAttribute('cy', txPts[i].y.toFixed(1));
					dotRx.style.display = '';
					dotTx.style.display = '';
				} else {
					dotRx.style.display = 'none';
					dotTx.style.display = 'none';
				}
				showTipAt(i, cx, pair[0], pair[1]);
			}
			hit.addEventListener('mouseenter', focusSlot);
			hit.addEventListener('click', focusSlot);
			lineLayer.appendChild(hit);
		});

		if (peak <= 0) {
			var emptyNote = svgNode('text', { x: 380, y: 102, 'font-size': 12, 'text-anchor': 'middle', fill: 'var(--mf-muted)' });
			emptyNote.textContent = is24h ? '最近 24 小时按小时统计已启动，随家庭流量自动累积' : '每日统计已启动，随家庭流量自动累积';
			axisLayer.appendChild(emptyNote);
		}

		svg.onmouseleave = function() {
			guideLine.style.display = 'none';
			dotRx.style.display = 'none';
			dotTx.style.display = 'none';
			tooltip.style.display = 'none';
		};
	}

	function update(samples, seconds) {
		state.mode = 'line';
		state.barSig = null;
		svg.onmouseleave = null;
		state.samples = samples;
		state.seconds = seconds;
		svg.setAttribute('aria-label', '最近 ' + (seconds / 60) + ' 分钟上下行流量曲线');

		gridLayer.replaceChildren();
		areaLayer.replaceChildren();
		lineLayer.replaceChildren();
		axisLayer.replaceChildren();

		var valid = samples.filter(function(s) { return s.rx != null; });
		if (!valid.length) {
			var emptyText = svgNode('text', { x: 360, y: 108, 'font-size': 13, 'text-anchor': 'middle', fill: 'var(--mf-muted)' });
			emptyText.textContent = '正在采集真实流量…';
			axisLayer.appendChild(emptyText);
			hideHover();
			return;
		}

		var end = samples[samples.length - 1].time;
		var start = end - seconds;
		var inWindow = valid.filter(function(s) { return s.time >= start; });
		var peakBytes = inWindow.length
			? Math.max.apply(null, inWindow.map(function(s) { return Math.max(s.rx || 0, s.tx || 0); }))
			: 0;
		// Byte-based rate scale (KB/s / MB/s), 4-divisible nice ceilings
		var max = peakBytes <= 0 ? 16384
			: peakBytes <= 16384 ? 16384
			: peakBytes <= 32768 ? 32768
			: peakBytes <= 65536 ? 65536
			: peakBytes <= 131072 ? 131072
			: peakBytes <= 262144 ? 262144
			: peakBytes <= 524288 ? 524288
			: peakBytes <= 1048576 ? 1048576
			: peakBytes <= 2097152 ? 2097152
			: peakBytes <= 5242880 ? 5242880
			: peakBytes <= 10485760 ? 10485760
			: peakBytes <= 20971520 ? 20971520
			: peakBytes <= 52428800 ? 52428800
			: Math.ceil(peakBytes / 104857600) * 104857600;

		state.start = start;
		state.end = end;
		state.max = max;
		var axisText = max >= 1048576 ? (max / 1048576 >= 10 ? '10 MB/s' : '1.0 MB/s') : '512 KB/s';
		setAxisLeft(axisText.length >= 7 ? 65 : 58);

		// Horizontal dashed grid + Y labels
		for (var i = 0; i < 5; i++) {
			var y = Y0 + (i / 4) * H;
			gridLayer.appendChild(svgNode('line', {
				x1: X0,
				x2: X1,
				y1: y.toFixed(1),
				y2: y.toFixed(1),
				stroke: 'var(--mf-border)',
				'stroke-dasharray': i === 4 ? '' : '3,3',
				'stroke-width': 1
			}));
			var labelVal = max * (1 - i / 4);
			var labelText;
			if (labelVal >= 1048576) {
				var mbps = labelVal / 1048576;
				labelText = (mbps >= 10 || Math.abs(mbps - Math.round(mbps)) < 0.05 ? String(Math.round(mbps)) : mbps.toFixed(1)) + ' MB/s';
			} else if (labelVal >= 1024) {
				var kbps = labelVal / 1024;
				labelText = (kbps >= 10 || Math.abs(kbps - Math.round(kbps)) < 0.05 ? String(Math.round(kbps)) : kbps.toFixed(1)) + ' KB/s';
			} else {
				labelText = Math.round(labelVal) + ' B/s';
			}
			var t = svgNode('text', { x: X0 - 8, y: (y + 4).toFixed(1), 'font-size': 11, 'text-anchor': 'end', fill: 'var(--mf-muted)' });
			t.textContent = labelText;
			axisLayer.appendChild(t);
		}

		// Split into continuous segments and render area + stroke
		var gapLimit = Math.max(15, seconds / 20);
		['rx', 'tx'].forEach(function(key) {
			var segments = [];
			var seg = [];
			samples.forEach(function(s) {
				if (s.time < start || s[key] == null) {
					if (seg.length) {
						segments.push(seg);
						seg = [];
					}
					return;
				}
				if (seg.length && (s.time - seg[seg.length - 1].time) > gapLimit) {
					segments.push(seg);
					seg = [];
				}
				seg.push(s);
			});
			if (seg.length)
				segments.push(seg);

			segments.forEach(function(pts) {
				var lineD = '';
				var firstX = 0, lastX = 0;
				pts.forEach(function(s, idx) {
					var x = X0 + ((s.time - start) / seconds) * W;
					var y = calcY(s[key]);
					if (idx === 0)
						firstX = x;
					lastX = x;
					lineD += (idx === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
				});
				if (pts.length >= 2) {
					var areaD = lineD + 'L' + lastX.toFixed(1) + ',' + Y1 + 'L' + firstX.toFixed(1) + ',' + Y1 + 'Z';
					areaLayer.appendChild(svgNode('path', {
						d: areaD,
						fill: key === 'rx' ? 'url(#mf-grad-down)' : 'url(#mf-grad-up)'
					}));
				}
				lineLayer.appendChild(svgNode('path', {
					d: lineD,
					fill: 'none',
					stroke: key === 'rx' ? 'var(--mf-down)' : 'var(--mf-up)',
					'stroke-width': 2.2,
					'stroke-linejoin': 'round',
					'stroke-linecap': 'round'
				}));
			});
		});

		// X-axis clock labels
		var ticks = 5;
		for (var k = 0; k <= ticks; k++) {
			var txPos = X0 + (k / ticks) * W;
			var ts = Math.round(start + (k / ticks) * seconds);
			var anchor = k === 0 ? 'start' : (k === ticks ? 'end' : 'middle');
			var xLabel = svgNode('text', {
				x: txPos.toFixed(1),
				y: 204,
				'font-size': 11,
				'text-anchor': anchor,
				fill: 'var(--mf-muted)'
			});
			xLabel.textContent = formatClock(ts, false);
			axisLayer.appendChild(xLabel);
		}

		if (state.hoverX != null)
			updateHover(state.hoverX);
	}

	return { update: update, updateBars: updateBars };
}

function mount(root, api) {
	var deviceBase = null;
	var fallbackDeviceRates = {};
	var last = null;
	var selectedWanName = null;
	var samples = [];
	var trafficView = '5m'; // '5m' | '15m' | '24h' | '7d' | '30d' | '180d'
	var clientTabMode = 'online'; // 'online' | 'offline'
	var clientSortMode = 'rate'; // 'rate' | 'traffic' | 'name' | 'ip' (#36)
	try {
		var savedSort = localStorage.getItem('maofan.clientSort');
		if (savedSort === 'rate' || savedSort === 'traffic' || savedSort === 'name' || savedSort === 'ip')
			clientSortMode = savedSort;
	} catch (e) {}
	var wifiFilter = null; // { device, ssid, band } (#31)
	var trafficPeriodMode = 'today'; // 'today' | 'period' (month)
	var stopped = false;
	var busy = false;
	var first = true;
	var needHistory = true;
	var lastTickTime = 0;
	var timer = null;
	var latest = null;
	var errorText = '';
	var ui = null;
	var rowMap = new Map();
	var latestDeviceList = [];
	var allDeviceList = [];
	var selectedMac = null;
	var connModal = null;
	var deviceDrawer = null;
	var updateChecked = false;
	var updateModal = null;
	var settingsModal = null;
	var settingsEpoch = 0;
	var latestUpdateInfo = null;

	var css = document.createElement('link');
	css.rel = 'stylesheet';
	css.href = (typeof L !== 'undefined' ? L.resource() : '/resources') + '/maofan/dashboard.css?v=' + VERSION + '-1';
	document.head.appendChild(css);
	root.classList.add('mf-dashboard');

	var observer = new MutationObserver(function() {
		if (!root.isConnected && !first)
			cleanup();
	});
	observer.observe(document.body, { childList: true, subtree: true });

	function closeSortMenu() {
		if (ui && ui.sortWrap)
			ui.sortWrap.classList.remove('is-open');
	}

	function onDocClick(ev) {
		if (ui && ui.sortWrap && ui.sortWrap.classList.contains('is-open') && !ui.sortWrap.contains(ev.target))
			closeSortMenu();
	}
	document.addEventListener('click', onDocClick);

	function onKeyDown(ev) {
		if (ev.key === 'Escape') {
			closeSortMenu();
			if (settingsModal && settingsModal.isOpen())
				(settingsModal.handleEscape ? settingsModal.handleEscape() : settingsModal.close());
			else if (updateModal && updateModal.isOpen())
				updateModal.close();
			else if (connModal && connModal.isOpen())
				(connModal.handleEscape ? connModal.handleEscape() : connModal.close());
			else if (deviceDrawer && deviceDrawer.isOpen())
				deviceDrawer.close();
		}
	}
	document.addEventListener('keydown', onKeyDown);

	function onVisibilityChange() {
		if (stopped || document.hidden)
			return;
		var nowSec = Math.floor(Date.now() / 1000);
		if (lastTickTime && (nowSec - lastTickTime) > 15)
			needHistory = true;
		schedule(100);
	}
	document.addEventListener('visibilitychange', onVisibilityChange);

	function onOpenSettingsEvent(ev) {
		if (ev && typeof ev.preventDefault === 'function')
			ev.preventDefault();
		if (settingsModal)
			settingsModal.open();
	}
	window.addEventListener('maofan-open-settings', onOpenSettingsEvent);

	function cleanup() {
		stopped = true;
		clearTimeout(timer);
		observer.disconnect();
		document.removeEventListener('visibilitychange', onVisibilityChange);
		document.removeEventListener('keydown', onKeyDown);
		document.removeEventListener('click', onDocClick);
		window.removeEventListener('maofan-open-settings', onOpenSettingsEvent);
		if (settingsModal)
			settingsModal.close();
		document.documentElement.classList.remove('mf-modal-open');
		if (updateModal)
			updateModal.close();
		if (connModal && connModal.destroy)
			connModal.destroy();
		else if (connModal)
			connModal.close();
		if (deviceDrawer)
			deviceDrawer.close();
	}

	function normalizeUpdatePayload(raw) {
		if (!raw || typeof raw !== 'object')
			return null;
		var ver = String(raw.version || raw.tag_name || '').trim().replace(/^v/i, '');
		if (!ver)
			return null;
		var notes = [];
		if (Array.isArray(raw.notes)) {
			notes = raw.notes.filter(Boolean).map(String);
		} else if (typeof raw.body === 'string' && raw.body.trim()) {
			notes = raw.body.split(/\r?\n/).map(function(line) {
				return line.replace(/^\s*[-*•]\s*/, '').trim();
			}).filter(Boolean).slice(0, 8);
		}
		var date = String(raw.date || (raw.published_at ? String(raw.published_at).slice(0, 10) : '') || '').trim();
		var releaseUrl = String(raw.release_url || raw.html_url || '').trim();
		var installCmd = String(raw.install_cmd || '').trim();
		return {
			version: ver,
			date: date,
			notes: notes,
			release_url: /^https?:\/\//i.test(releaseUrl) ? releaseUrl : '',
			install_cmd: installCmd
		};
	}

	function copyText(text) {
		var str = String(text || '');
		if (!str)
			return Promise.resolve(false);
		function fallbackCopy() {
			try {
				var ta = document.createElement('textarea');
				ta.value = str;
				ta.setAttribute('readonly', '');
				ta.style.position = 'fixed';
				ta.style.top = '0';
				ta.style.left = '-9999px';
				ta.style.fontSize = '16px';
				ta.style.opacity = '0';
				document.body.appendChild(ta);
				ta.focus({ preventScroll: true });
				ta.select();
				ta.setSelectionRange(0, str.length);
				var ok = false;
				try {
					ok = document.execCommand('copy');
				} catch (e) {
					ok = false;
				}
				document.body.removeChild(ta);
				return ok;
			} catch (e) {
				return false;
			}
		}
		if (window.isSecureContext && navigator.clipboard && navigator.clipboard.writeText) {
			return navigator.clipboard.writeText(str).then(function() {
				return true;
			}).catch(function() {
				return fallbackCopy();
			});
		}
		return Promise.resolve(fallbackCopy());
	}

	function selectElementText(node) {
		try {
			var range = document.createRange();
			range.selectNodeContents(node);
			var sel = window.getSelection();
			if (sel) {
				sel.removeAllRanges();
				sel.addRange(range);
			}
		} catch (e) {}
	}

	function createUpdateModal() {
		var openState = false;
		var currentInfo = null;
		var upgrading = false;
		var pollTimer = null;
		var reloadTimer = null;
		var backdrop = el('div', 'mf-overlay-backdrop mf-modal-backdrop');
		backdrop.style.display = 'none';

		var modal = el('div', 'mf-modal mf-update-modal');
		modal.setAttribute('role', 'dialog');
		modal.setAttribute('aria-modal', 'true');
		modal.setAttribute('aria-label', '发现新版本');

		var titleEl = el('h3', '', '发现新版本');
		var closeBtn = el('button', 'mf-icon-btn');
		closeBtn.type = 'button';
		closeBtn.setAttribute('aria-label', '关闭');
		closeBtn.appendChild(icon('close', 'mf-ico'));
		var head = add(el('div', 'mf-modal-head'), [
			add(el('div', 'mf-modal-title-wrap'), [titleEl]),
			closeBtn
		]);

		var verBadge = el('span', 'mf-badge-sm ok', '');
		var dateEl = el('span', 'mf-note', '');
		var notesList = el('ol', 'mf-upd-notes');

		// Web online upgrade controls & live progress panel
		var mirrorCheck = document.createElement('input');
		mirrorCheck.type = 'checkbox';
		mirrorCheck.className = 'mf-set-checkbox';
		mirrorCheck.checked = true;
		var mirrorRow = add(el('label', 'mf-set-check-row mf-upg-mirror'), [
			mirrorCheck,
			el('span', '', '使用官网 CDN 国内加速（mao.fan，失败自动切换直连）')
		]);

		var upgStageEl = el('span', 'mf-upg-stage', '');
		var upgPctEl = el('strong', 'mf-upg-pct', '0%');
		var upgFillEl = el('div', 'mf-bar-fill mf-bar-down');
		var upgLogEl = el('pre', 'mf-upg-log', '');
		var upgBox = add(el('div', 'mf-upg-box'), [
			add(el('div', 'mf-upg-head'), [upgStageEl, upgPctEl]),
			add(el('div', 'mf-bar-track mf-upg-bar'), [upgFillEl]),
			upgLogEl
		]);
		upgBox.style.display = 'none';

		var cmdLabel = el('div', 'mf-upg-cmd-label', '或通过 SSH 手动升级：');
		var cmdBox = el('div', 'mf-upd-cmd-box');
		var cmdCode = el('code', 'mf-upd-cmd-code', '');
		var copyCmdBtn = el('button', 'mf-btn mf-btn-xs', '复制');
		copyCmdBtn.type = 'button';
		add(cmdBox, [cmdCode, copyCmdBtn]);
		var cmdWrap = add(el('div', 'mf-upg-cmd-wrap'), [cmdLabel, cmdBox]);
		cmdWrap.style.display = 'none';

		var body = add(el('div', 'mf-upd-body'), [
			add(el('div', 'mf-upd-meta'), [verBadge, dateEl]),
			notesList,
			mirrorRow,
			upgBox,
			cmdWrap
		]);

		var ignoreBtn = el('button', 'mf-btn mf-btn-sm', '忽略此版本');
		ignoreBtn.type = 'button';
		var goLink = el('a', 'mf-btn mf-btn-sm mf-upd-go', '发布页 ↗');
		goLink.target = '_blank';
		goLink.rel = 'noreferrer';
		var upgBtn = el('button', 'mf-btn mf-btn-sm mf-primary', '立即在线升级');
		upgBtn.type = 'button';
		var foot = add(el('div', 'mf-upd-foot mf-upg-foot'), [
			add(el('div', 'mf-upg-foot-left'), [ignoreBtn, goLink]),
			upgBtn
		]);

		add(modal, [head, body, foot]);
		backdrop.appendChild(modal);
		root.appendChild(backdrop);

		function stopPolling() {
			clearTimeout(pollTimer);
			pollTimer = null;
		}

		function setUpgradingUI(active) {
			upgrading = !!active;
			mirrorCheck.disabled = upgrading;
			ignoreBtn.disabled = upgrading;
			upgBtn.disabled = upgrading;
		}

		function renderUpgradeState(st) {
			if (!st || st.state === 'idle')
				return;
			upgBox.style.display = '';
			var pct = Math.max(0, Math.min(100, Number(st.percent) || 0));
			setText(upgStageEl, st.message || (st.state === 'running' ? '正在执行在线升级…' : ''));
			setText(upgPctEl, pct + '%');
			upgFillEl.style.width = pct + '%';
			if (st.log) {
				upgLogEl.textContent = st.log;
				upgLogEl.style.display = '';
				upgLogEl.scrollTop = upgLogEl.scrollHeight;
			} else {
				upgLogEl.style.display = 'none';
			}

			if (st.state === 'running') {
				setUpgradingUI(true);
				upgBox.className = 'mf-upg-box is-running';
				upgFillEl.className = 'mf-bar-fill mf-bar-down';
				setText(upgBtn, '升级中…');
				clearTimeout(pollTimer);
				pollTimer = setTimeout(pollUpgradeStatus, 1000);
			} else if (st.state === 'done') {
				stopPolling();
				setUpgradingUI(false);
				upgBox.className = 'mf-upg-box is-done';
				upgFillEl.className = 'mf-bar-fill mf-bar-ok';
				upgFillEl.style.width = '100%';
				setText(upgPctEl, '100%');
				setText(upgBtn, '立即刷新页面');
				upgBtn.onclick = function() {
					clearTimeout(reloadTimer);
					window.location.reload();
				};
				try {
					localStorage.removeItem('maofan-update-cache');
					localStorage.removeItem('maofan-update-dismissed');
				} catch (e) {}
				clearTimeout(reloadTimer);
				reloadTimer = setTimeout(function() {
					window.location.reload();
				}, 3200);
			} else if (st.state === 'error') {
				stopPolling();
				setUpgradingUI(false);
				upgBox.className = 'mf-upg-box is-err';
				upgFillEl.className = 'mf-bar-fill mf-bar-danger';
				setText(upgBtn, '重试在线升级');
				upgBtn.onclick = startOnlineUpgrade;
			}
		}

		async function pollUpgradeStatus() {
			if (!openState || !api.upgradeStatus)
				return;
			try {
				var st = await api.upgradeStatus();
				if (!openState)
					return;
				if (st && st.ok !== false)
					renderUpgradeState(st);
			} catch (e) {
				if (upgrading && openState) {
					// During rpcd reload right at completion, keep polling gently
					clearTimeout(pollTimer);
					pollTimer = setTimeout(pollUpgradeStatus, 1500);
				}
			}
		}

		async function startOnlineUpgrade() {
			if (upgrading || !api.upgradeStart)
				return;
			clearTimeout(reloadTimer);
			setUpgradingUI(true);
			upgBox.style.display = '';
			upgBox.className = 'mf-upg-box is-running';
			upgFillEl.className = 'mf-bar-fill mf-bar-down';
			upgFillEl.style.width = '8%';
			setText(upgPctEl, '8%');
			setText(upgStageEl, '正在启动后台升级任务…');
			upgLogEl.textContent = '';
			upgLogEl.style.display = 'none';
			setText(upgBtn, '升级中…');
			try {
				var res = await api.upgradeStart({
					use_mirror: !!mirrorCheck.checked,
					target: (currentInfo && currentInfo.version) ? currentInfo.version : ''
				});
				if (!res || res.ok === false)
					throw Error((res && res.error) || '无法启动在线升级');
				clearTimeout(pollTimer);
				pollTimer = setTimeout(pollUpgradeStatus, 700);
			} catch (e) {
				renderUpgradeState({
					state: 'error',
					percent: 0,
					message: '启动失败：' + (e.message || e),
					log: ''
				});
			}
		}

		upgBtn.onclick = startOnlineUpgrade;

		function close() {
			if (!openState)
				return;
			openState = false;
			stopPolling();
			backdrop.classList.remove('is-open');
			if (!document.querySelector('.mf-overlay-backdrop.is-open'))
				document.documentElement.classList.remove('mf-modal-open');
			setTimeout(function() {
				if (!openState)
					backdrop.style.display = 'none';
			}, 180);
		}

		closeBtn.onclick = close;
		backdrop.onclick = function(ev) {
			if (ev.target === backdrop && !upgrading)
				close();
		};

		copyCmdBtn.onclick = function() {
			var txt = cmdCode.textContent || '';
			if (!txt)
				return;
			copyText(txt).then(function(ok) {
				if (ok) {
					setText(copyCmdBtn, '已复制 ✓');
				} else {
					selectElementText(cmdCode);
					setText(copyCmdBtn, '请手动复制');
				}
				setTimeout(function() { setText(copyCmdBtn, '复制'); }, 1800);
			});
		};

		ignoreBtn.onclick = function() {
			if (latestUpdateInfo && latestUpdateInfo.version) {
				try { localStorage.setItem('maofan-update-dismissed', latestUpdateInfo.version); } catch (e) {}
			}
			if (ui && ui.updatePill)
				ui.updatePill.style.display = 'none';
			close();
		};

		return {
			open: function(info) {
				if (!info)
					return;
				currentInfo = info;
				var canOnline = !!(api.upgradeStart && api.upgradeStatus);
				mirrorRow.style.display = canOnline ? '' : 'none';
				upgBtn.style.display = canOnline ? '' : 'none';
				if (!upgrading) {
					upgBox.style.display = 'none';
					setText(upgBtn, '立即在线升级');
					upgBtn.onclick = startOnlineUpgrade;
				}
				setText(verBadge, 'v' + VERSION + ' → v' + info.version);
				setText(dateEl, info.date ? ('发布于 ' + info.date) : '');
				var lis = (info.notes && info.notes.length ? info.notes : ['包含界面优化与问题修复，建议升级到最新版本。']).map(function(item) {
					return el('li', '', item);
				});
				notesList.replaceChildren.apply(notesList, lis);
				if (info.install_cmd) {
					setText(cmdCode, info.install_cmd);
					cmdWrap.style.display = '';
				} else {
					cmdWrap.style.display = 'none';
				}
				if (info.release_url) {
					goLink.href = info.release_url;
					goLink.style.display = '';
				} else {
					goLink.style.display = 'none';
				}
				openState = true;
				backdrop.style.display = 'flex';
				requestAnimationFrame(function() {
					backdrop.classList.add('is-open');
					document.documentElement.classList.add('mf-modal-open');
				});
				if (canOnline) {
					api.upgradeStatus().then(function(st) {
						if (openState && st && st.state === 'running')
							renderUpgradeState(st);
					}).catch(function() {});
				}
			},
			close: close,
			isOpen: function() { return openState; }
		};
	}

	function createSettingsModal() {
		var openState = false;
		var saving = false;
		var importing = false;
		var backdrop = el('div', 'mf-overlay-backdrop mf-modal-backdrop');
		backdrop.style.display = 'none';
		var modal = el('div', 'mf-modal mf-update-modal mf-set-modal');
		modal.setAttribute('role', 'dialog');
		modal.setAttribute('aria-modal', 'true');
		modal.setAttribute('aria-label', 'MaoFan 主题与仪表盘设置');

		var closeBtn = el('button', 'mf-icon-btn');
		closeBtn.type = 'button';
		closeBtn.setAttribute('aria-label', '关闭');
		closeBtn.appendChild(icon('close', 'mf-ico'));
		var head = add(el('div', 'mf-modal-head'), [
			add(el('div', 'mf-modal-title-wrap'), [
				icon('settings', 'mf-ico'),
				el('h3', '', 'MaoFan 主题与仪表盘设置')
			]),
			closeBtn
		]);

		var wanSelect = el('select', 'mf-set-input');
		var wanCustomInput = el('input', 'mf-set-input mf-set-sub-input');
		wanCustomInput.type = 'text';
		wanCustomInput.placeholder = '例如：wan1,wan2 或 eth0 对应接口名';
		wanCustomInput.style.display = 'none';
		var wanHint = el('p', 'mf-set-hint', '自动识别单/多 WAN，旁路由自动回退到 LAN，也可手动指定接口。');

		wanSelect.onchange = function() {
			wanCustomInput.style.display = wanSelect.value === '__custom__' ? '' : 'none';
		};

		var navSelect = el('select', 'mf-set-input');
		[
			['side', '左侧边栏（默认，支持 68px 折叠图标栏）'],
			['top', '顶部导航栏（桌面端横排菜单，正文全宽展示）']
		].forEach(function(opt) {
			var o = document.createElement('option');
			o.value = opt[0];
			o.textContent = opt[1];
			navSelect.appendChild(o);
		});

		var tempSelect = el('select', 'mf-set-input');
		[
			['grid', '双列并排（默认，紧凑单行）'],
			['stack', '纵向对齐（与 CPU / 内存 / 存储等宽对齐）']
		].forEach(function(opt) {
			var o = document.createElement('option');
			o.value = opt[0];
			o.textContent = opt[1];
			tempSelect.appendChild(o);
		});

		var brandInput = el('input', 'mf-set-input');
		brandInput.type = 'text';
		brandInput.maxLength = 48;
		brandInput.placeholder = '留空自动读取系统固件名（如 OpenWrt / ImmortalWrt）';

		var wpSelect = el('select', 'mf-set-input');
		[
			['bing', '必应每日 4K 风景（默认）'],
			['local', '本地目录轮播（/www/luci-static/maofan/background/）'],
			['gradient', '内置纯流体渐变（零网络请求）']
		].forEach(function(opt) {
			var o = document.createElement('option');
			o.value = opt[0];
			o.textContent = opt[1];
			wpSelect.appendChild(o);
		});

		var updCheck = document.createElement('input');
		updCheck.type = 'checkbox';
		updCheck.className = 'mf-set-checkbox';
		var updLabel = add(el('label', 'mf-set-check-row'), [
			updCheck,
			el('span', '', '开启静默版本更新提醒（每 24 小时检查一次）')
		]);

		/* Optional GL-VB7200BE 1.47" Screen controls (only visible when V7 172x320 hardware is detected) */
		var hasScreenFeature = false;
		var scInstalling = false;
		var scPollTimer = null;
		var scEnableCheck = document.createElement('input');
		scEnableCheck.type = 'checkbox';
		scEnableCheck.className = 'mf-set-checkbox';
		var scStatusBadge = el('span', 'mf-set-screen-badge', '运行中');
		var scEnableLabel = add(el('label', 'mf-set-check-row mf-set-screen-toggle'), [
			scEnableCheck,
			el('span', 'mf-set-label', '启用 MaoFan 副屏接管')
		]);
		var scHead = add(el('div', 'mf-set-screen-head'), [scEnableLabel, scStatusBadge]);

		var scPageSelect = el('select', 'mf-set-input mf-set-screen-select');
		[
			['0', '实时流量'],
			['1', '网络状态'],
			['2', '硬件状态'],
			['3', '云帆 V7 时钟']
		].forEach(function(opt) {
			var o = document.createElement('option');
			o.value = opt[0];
			o.textContent = opt[1];
			scPageSelect.appendChild(o);
		});

		var scBrightSelect = el('select', 'mf-set-input mf-set-screen-select');
		[
			['120', '高 (100%)'],
			['72', '中 (60%)'],
			['30', '低 (25%)']
		].forEach(function(opt) {
			var o = document.createElement('option');
			o.value = opt[0];
			o.textContent = opt[1];
			scBrightSelect.appendChild(o);
		});

		var scSleepSelect = el('select', 'mf-set-input mf-set-screen-select');
		[
			['0', '常亮'],
			['60', '1 分钟'],
			['300', '5 分钟'],
			['600', '10 分钟'],
			['1800', '30 分钟']
		].forEach(function(opt) {
			var o = document.createElement('option');
			o.value = opt[0];
			o.textContent = opt[1];
			scSleepSelect.appendChild(o);
		});

		function makeMiniField(title, ctrl) {
			var d = el('div', 'mf-set-screen-item');
			d.appendChild(el('span', 'mf-set-screen-lbl', title));
			d.appendChild(ctrl);
			return d;
		}

		var scGrid = add(el('div', 'mf-set-screen-grid'), [
			makeMiniField('默认首页', scPageSelect),
			makeMiniField('屏幕亮度', scBrightSelect),
			makeMiniField('自动息屏', scSleepSelect)
		]);
		var scQrCheck = document.createElement('input');
		scQrCheck.type = 'checkbox';
		scQrCheck.className = 'mf-set-checkbox';
		var scQrLabel = add(el('label', 'mf-set-check-row'), [
			scQrCheck,
			el('span', '', '允许副屏时钟页显示主 Wi-Fi 扫码入网')
		]);
		var scHint = el('p', 'mf-set-hint', '关闭接管后自动恢复原厂屏幕；息屏后轻点屏幕任意位置唤醒。');

		/* One-click V7 screen companion installer shown when hardware is detected but maofan-screen is not yet installed */
		var scInstallTitle = el('span', 'mf-set-label', '检测到云帆 V7 1.47 寸副屏');
		var scInstallBadge = el('span', 'mf-set-screen-badge is-off', '未安装');
		var scInstallHead = add(el('div', 'mf-set-screen-head'), [scInstallTitle, scInstallBadge]);
		var scInstallHint = el('p', 'mf-set-hint', '原生零依赖 C 渲染引擎（约 155 KB，内存 < 500 KB），安装后自动接管副屏并支持随时切回原厂屏。');
		var scInstallBtn = el('button', 'mf-set-screen-install-btn', '一键安装并开启副屏');
		scInstallBtn.type = 'button';
		var scInstallRow = add(el('div', 'mf-set-screen-install-row'), [scInstallBtn]);
		var scInstallWrap = add(el('div', 'mf-set-screen-box'), [scInstallHead, scInstallHint, scInstallRow]);
		scInstallWrap.style.display = 'none';

		var scBox = add(el('div', 'mf-set-screen-box'), [scHead, scGrid, scQrLabel, scHint]);
		scBox.style.display = 'none';

		function stopScreenInstallPoll() {
			if (scPollTimer) {
				clearTimeout(scPollTimer);
				scPollTimer = null;
			}
		}

		async function pollScreenInstall() {
			if (!scInstalling || !api.upgradeStatus)
				return;
			try {
				var st = await api.upgradeStatus();
				if (!scInstalling)
					return;
				if (st && st.state === 'running') {
					setText(scInstallBtn, st.message ? ('安装中：' + st.message) : '正在安装副屏组件…');
					scPollTimer = setTimeout(pollScreenInstall, 800);
				} else if (st && st.state === 'done') {
					scInstalling = false;
					scInstallBtn.disabled = false;
					setText(scInstallBtn, '一键安装并开启副屏');
					setMsg('云帆 V7 副屏组件已安装并启动！', false);
					try {
						var snap = await api.snapshot(false);
						if (snap && snap.settings) {
							if (latest) latest.settings = snap.settings;
							populateForm(snap.settings);
						}
					} catch (e) {}
					schedule(300);
				} else if (st && st.state === 'error') {
					scInstalling = false;
					scInstallBtn.disabled = false;
					setText(scInstallBtn, '重试安装副屏');
					setMsg('副屏安装失败：' + (st.message || '请检查网络连接'), true);
				} else {
					scPollTimer = setTimeout(pollScreenInstall, 800);
				}
			} catch (e) {
				if (scInstalling)
					scPollTimer = setTimeout(pollScreenInstall, 1200);
			}
		}

		scInstallBtn.onclick = async function() {
			if (scInstalling || !api.upgradeStart || !api.upgradeStatus)
				return;
			scInstalling = true;
			scInstallBtn.disabled = true;
			setText(scInstallBtn, '正在下载副屏组件…');
			setMsg('', false);
			try {
				var res = await api.upgradeStart({ use_mirror: true, target: VERSION, screen_only: true });
				if (!res || res.ok === false)
					throw Error((res && res.error) || '无法启动副屏安装');
				stopScreenInstallPoll();
				scPollTimer = setTimeout(pollScreenInstall, 700);
			} catch (e) {
				scInstalling = false;
				scInstallBtn.disabled = false;
				setText(scInstallBtn, '重试安装副屏');
				setMsg('副屏安装失败：' + (e.message || e), true);
			}
		};

		function syncScreenControlsState() {
			var on = !!scEnableCheck.checked;
			scPageSelect.disabled = !on;
			scBrightSelect.disabled = !on;
			scSleepSelect.disabled = !on;
			scQrCheck.disabled = !on;
			scGrid.classList.toggle('is-disabled', !on);
			scQrLabel.classList.toggle('is-disabled', !on);
		}
		scEnableCheck.onchange = syncScreenControlsState;

		var exportBtn = el('button', 'mf-set-link-btn', '下载备份');
		exportBtn.type = 'button';
		var importBtn = el('button', 'mf-set-link-btn', '从备份恢复');
		importBtn.type = 'button';
		var importInput = document.createElement('input');
		importInput.type = 'file';
		importInput.accept = '.json,application/json';
		importInput.style.display = 'none';

		var backupInfoBtn = el('button', 'mf-set-help-btn');
		backupInfoBtn.type = 'button';
		backupInfoBtn.setAttribute('aria-label', '查看配置备份说明');
		backupInfoBtn.setAttribute('aria-expanded', 'false');
		backupInfoBtn.setAttribute('aria-controls', 'mf-set-backup-pop');
		backupInfoBtn.title = '查看备份说明';
		backupInfoBtn.appendChild(icon('exclaim', 'mf-set-help-ico'));

		var backupPop = el('div', 'mf-set-help-pop', '备份自定义设备名称、图标、接入方式，以及已保存的主题和仪表盘设置。重装或换路由器后，可用此 JSON 文件恢复。');
		backupPop.id = 'mf-set-backup-pop';
		backupPop.setAttribute('role', 'note');
		backupPop.hidden = true;

		function setBackupPop(show) {
			var next = !!show;
			backupPop.hidden = !next;
			backupInfoBtn.setAttribute('aria-expanded', String(next));
			backupInfoBtn.classList.toggle('is-active', next);
		}

		backupInfoBtn.onclick = function(ev) {
			ev.stopPropagation();
			setBackupPop(backupPop.hidden);
		};
		backupPop.onclick = function(ev) {
			ev.stopPropagation();
		};
		modal.addEventListener('click', function() {
			if (!backupPop.hidden)
				setBackupPop(false);
		});

		var backupRow = add(el('div', 'mf-set-backup-row'), [
			add(el('span', 'mf-set-backup-title'), [
				el('span', 'mf-set-label', '配置备份与恢复'),
				backupInfoBtn
			]),
			exportBtn,
			el('span', 'mf-set-sep', '·'),
			importBtn,
			importInput,
			backupPop
		]);

		var msgEl = el('div', 'mf-set-msg', '');
		msgEl.style.display = 'none';
		msgEl.setAttribute('role', 'status');

		exportBtn.onclick = async function() {
			if (!api.configExport) {
				setMsg('当前后端暂不支持导出', true);
				return;
			}
			exportBtn.disabled = true;
			try {
				var res = await api.configExport();
				if (!res || !res.ok)
					throw Error((res && res.error) || '导出失败');
				var payload = {
					schema: res.schema || 'maofan-backup-v1',
					exported_at: res.exported_at || Math.floor(Date.now() / 1000),
					settings: res.settings || {},
					devices: res.devices || []
				};
				var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
				var url = URL.createObjectURL(blob);
				var a = document.createElement('a');
				var dt = new Date();
				var stamp = dt.getFullYear() + String(dt.getMonth() + 1).padStart(2, '0') + String(dt.getDate()).padStart(2, '0');
				a.href = url;
				a.download = 'maofan-backup-' + stamp + '.json';
				document.body.appendChild(a);
				a.click();
				document.body.removeChild(a);
				setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
				setMsg('已导出主题配置与 ' + payload.devices.length + ' 条自定义设备记录', false);
			} catch (e) {
				setMsg('导出失败：' + (e.message || e), true);
			} finally {
				exportBtn.disabled = false;
			}
		};

		importBtn.onclick = function() {
			if (saving || importing)
				return;
			importInput.value = '';
			importInput.click();
		};
		importInput.onchange = async function() {
			var file = importInput.files && importInput.files[0];
			if (!file || saving || importing)
				return;
			if (file.size > 65536) {
				setMsg('备份文件过大（上限 64 KB）', true);
				return;
			}
			if (!api.configImport) {
				setMsg('当前后端暂不支持导入', true);
				return;
			}
			importing = true;
			importBtn.disabled = true;
			var canSave = !saveBtn.disabled;
			saveBtn.disabled = true;
			setMsg('', false);
			try {
				var parsed = JSON.parse(await file.text());
				if (!parsed || (!Array.isArray(parsed.devices) &&
					(!parsed.settings || typeof parsed.settings !== 'object' || Array.isArray(parsed.settings))))
					throw Error('JSON 缺少 devices 或 settings 字段');
				var res = await api.configImport(JSON.stringify(parsed));
				if (!res || !res.ok)
					throw Error((res && res.error) || '导入失败');
				settingsEpoch++;
				needHistory = true;
				schedule(120);
				var note = '导入成功：已恢复 ' + (res.imported_devices || 0) + ' 条自定义设备记录';
				if (res.updated_settings) {
					canSave = false;
					var st = res.settings;
					if (!st && api.configExport) {
						try {
							var exported = await api.configExport();
							st = exported && exported.ok && exported.settings;
						} catch (e) {}
					}
					note += '及主题配置';
					if (st) {
						applySettings(st);
						populateForm(Object.assign({}, latest && latest.settings, st));
						canSave = true;
					} else {
						note += '。请重新打开设置查看已恢复的值';
					}
				}
				setMsg(note, false);
			} catch (e) {
				setMsg('导入失败：' + (e.message || e), true);
			} finally {
				importing = false;
				importBtn.disabled = false;
				saveBtn.disabled = !canSave;
			}
		};

		function makeField(title, nodes) {
			var f = el('div', 'mf-set-field');
			f.appendChild(el('label', 'mf-set-label', title));
			nodes.forEach(function(n) { f.appendChild(n); });
			return f;
		}

		var body = add(el('div', 'mf-upd-body mf-set-body'), [
			makeField('监控上联接口', [wanSelect, wanCustomInput, wanHint]),
			makeField('导航栏位置', [navSelect]),
			makeField('温度显示方式', [tempSelect]),
			makeField('自定义品牌标题', [brandInput]),
			makeField('登录页壁纸模式', [wpSelect]),
			scInstallWrap,
			scBox,
			updLabel,
			backupRow,
			msgEl
		]);

		var verMeta = el('span', 'mf-set-ver', 'v' + VERSION);
		var ghSvg = svgNode('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', class: 'mf-gh-ico' });
		ghSvg.appendChild(svgNode('path', {
			fill: 'currentColor',
			d: 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z'
		}));
		var ghLink = el('a', 'mf-set-link mf-set-gh');
		ghLink.href = 'https://github.com/huladabang/luci-theme-maofan';
		ghLink.target = '_blank';
		ghLink.rel = 'noreferrer';
		ghLink.title = '查看 MaoFan 主题 GitHub 项目主页';
		ghLink.setAttribute('aria-label', 'GitHub 项目主页');
		ghLink.appendChild(ghSvg);

		var heartSvg = svgNode('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', class: 'mf-heart-ico' });
		heartSvg.appendChild(svgNode('path', {
			fill: 'none',
			stroke: 'currentColor',
			'stroke-width': '1.5',
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
			d: 'M8 13.7S2 9.8 2 5.4A3.2 3.2 0 0 1 8 3.6a3.2 3.2 0 0 1 6 1.8c0 4.4-6 8.3-6 8.3z'
		}));
		var sponsorLink = el('a', 'mf-set-link mf-set-sponsor');
		sponsorLink.href = 'https://mao.fan/fadian';
		sponsorLink.target = '_blank';
		sponsorLink.rel = 'noreferrer';
		sponsorLink.title = '为爱发电 · 请作者喝杯咖啡';
		sponsorLink.setAttribute('aria-label', '赞赏支持');
		sponsorLink.appendChild(heartSvg);

		var checkUpdBtn = el('button', 'mf-set-link-btn', '检查更新');
		checkUpdBtn.type = 'button';
		var footMeta = add(el('div', 'mf-set-foot-meta'), [
			add(el('span', 'mf-set-ver-group'), [ghLink, verMeta]),
			el('span', 'mf-set-sep', '·'),
			checkUpdBtn,
			el('span', 'mf-set-sep', '·'),
			sponsorLink
		]);

		var cancelBtn = el('button', 'mf-btn mf-btn-sm', '取消');
		cancelBtn.type = 'button';
		var saveBtn = el('button', 'mf-btn mf-btn-sm mf-primary', '保存并应用');
		saveBtn.type = 'button';
		var foot = add(el('div', 'mf-upd-foot mf-set-foot'), [
			footMeta,
			add(el('div', 'mf-set-foot-actions'), [cancelBtn, saveBtn])
		]);

		checkUpdBtn.onclick = async function() {
			if (checkUpdBtn.disabled)
				return;
			checkUpdBtn.disabled = true;
			setText(checkUpdBtn, '检查中…');
			setMsg('', false);
			try {
				var updUrl = (latest && latest.update && latest.update.url) || 'https://mao.fan/openwrt/theme/latest.json';
				var info = await fetchUpdateInfo(updUrl);
				if (!info)
					throw Error('未能解析版本信息');
				if (core.compareVersion(info.version, VERSION) > 0) {
					try { localStorage.removeItem('maofan-update-dismissed'); } catch (e) {}
					applyUpdateInfo(info);
					close();
					if (updateModal)
						updateModal.open(info);
				} else {
					setMsg('当前已是最新版本 v' + VERSION, false);
				}
			} catch (e) {
				setMsg('检查更新失败，请确认外网连接后重试', true);
			} finally {
				checkUpdBtn.disabled = false;
				setText(checkUpdBtn, '检查更新');
			}
		};

		add(modal, [head, body, foot]);
		backdrop.appendChild(modal);
		root.appendChild(backdrop);

		function close() {
			setBackupPop(false);
			stopScreenInstallPoll();
			scInstalling = false;
			if (!openState)
				return;
			openState = false;
			backdrop.classList.remove('is-open');
			if (!document.querySelector('.mf-overlay-backdrop.is-open'))
				document.documentElement.classList.remove('mf-modal-open');
			setTimeout(function() {
				if (!openState)
					backdrop.style.display = 'none';
			}, 180);
		}

		function populateWanOptions(curWan, ifaces) {
			wanSelect.replaceChildren();
			var known = {};
			function addOpt(val, label) {
				if (known[val])
					return;
				known[val] = true;
				var o = document.createElement('option');
				o.value = val;
				o.textContent = label;
				wanSelect.appendChild(o);
			}
			addOpt('auto', '自动识别（推荐：支持单/多 WAN 与旁路由）');
			(ifaces || []).forEach(function(it) {
				if (!it || !it.name)
					return;
				var meta = [];
				if (it.proto) meta.push(formatWanProto(it.proto));
				meta.push(it.up ? '在线' : '未连接');
				var suffix = it.name === 'lan' ? '（旁路由模式 · ' + meta.join(' / ') + '）' : ('（' + meta.join(' / ') + '）');
				addOpt(it.name, it.name + ' ' + suffix);
			});
			addOpt('lan', 'lan（强制旁路由模式）');
			addOpt('__custom__', '自定义多接口列表（如 wan1,wan2）…');

			var val = String(curWan || 'auto').trim() || 'auto';
			if (known[val] && val !== '__custom__') {
				wanSelect.value = val;
				wanCustomInput.value = '';
				wanCustomInput.style.display = 'none';
			} else {
				wanSelect.value = '__custom__';
				wanCustomInput.value = val;
				wanCustomInput.style.display = '';
			}
		}

		function setMsg(text, isErr) {
			if (!text) {
				msgEl.style.display = 'none';
				return;
			}
			msgEl.className = 'mf-set-msg ' + (isErr ? 'is-err' : 'is-ok');
			setText(msgEl, text);
			msgEl.style.display = '';
		}

		function populateForm(st) {
			populateWanOptions(st.wan || 'auto', st.interfaces || []);
			navSelect.value = st.nav_layout === 'top' ? 'top' : 'side';
			tempSelect.value = st.temp_layout === 'stack' ? 'stack' : 'grid';
			brandInput.value = st.brand_title || '';
			var wm = st.wallpaper_mode || 'bing';
			wpSelect.value = (wm === 'local' || wm === 'gradient') ? wm : 'bing';
			updCheck.checked = st.update_check !== false;

			var sc = st.screen;
			hasScreenFeature = !!(sc && sc.installed);
			if (sc && sc.supported && sc.installed) {
				scInstallWrap.style.display = 'none';
				scBox.style.display = '';
				scEnableCheck.checked = sc.enabled !== false;
				scStatusBadge.className = 'mf-set-screen-badge ' + (sc.running ? 'is-on' : 'is-off');
				setText(scStatusBadge, sc.running ? '副屏运行中' : '原厂屏幕');
				var pg = String(sc.default_page != null ? sc.default_page : 0);
				scPageSelect.value = (pg === '1' || pg === '2' || pg === '3') ? pg : '0';
				var br = Number(sc.brightness != null ? sc.brightness : 120);
				scBrightSelect.value = br <= 45 ? '30' : (br <= 90 ? '72' : '120');
				var sl = String(sc.sleep_sec != null ? sc.sleep_sec : 0);
				scSleepSelect.value = (['0', '60', '300', '600', '1800'].indexOf(sl) >= 0) ? sl : '0';
				scQrCheck.checked = sc.wifi_qr !== false;
				syncScreenControlsState();
			} else if (sc && sc.supported && !sc.installed) {
				scBox.style.display = 'none';
				scInstallWrap.style.display = '';
				scInstallBtn.disabled = scInstalling;
				if (!scInstalling)
					setText(scInstallBtn, '一键安装并开启副屏');
			} else {
				scBox.style.display = 'none';
				scInstallWrap.style.display = 'none';
			}
		}

		function applySettings(st) {
			if (latest)
				latest.settings = Object.assign({}, latest.settings || {}, st);
			if (st.nav_layout === 'top') {
				document.documentElement.setAttribute('data-nav', 'top');
				document.querySelectorAll('#topmenu li.mf-branch.mf-open').forEach(function(b) {
					b.classList.remove('mf-open');
				});
			} else {
				document.documentElement.removeAttribute('data-nav');
			}
			if (typeof st.brand_title === 'string') {
				var nextBrand = st.brand_title || (latest && latest.board && latest.board.release && latest.board.release.distribution) || 'OpenWrt';
				document.querySelectorAll('.mf-brand-name').forEach(function(n) {
					setText(n, nextBrand);
				});
			}
			if (latest)
				updateView(latest);
		}

		closeBtn.onclick = close;
		cancelBtn.onclick = close;
		backdrop.onclick = function(ev) {
			if (ev.target === backdrop)
				close();
		};

		saveBtn.onclick = async function() {
			if (saving || importing || saveBtn.disabled || !api.settingsSave)
				return;
			var wanVal = wanSelect.value === '__custom__'
				? String(wanCustomInput.value || '').trim()
				: wanSelect.value;
			if (!wanVal)
				wanVal = 'auto';
			saving = true;
			saveBtn.disabled = true;
			setText(saveBtn, '保存中…');
			setMsg('', false);
			try {
				var payload = {
					wan: wanVal,
					nav_layout: navSelect.value === 'top' ? 'top' : 'side',
					temp_layout: tempSelect.value === 'stack' ? 'stack' : 'grid',
					brand_title: String(brandInput.value || '').trim(),
					wallpaper_mode: wpSelect.value || 'bing',
					update_check: !!updCheck.checked
				};
				if (hasScreenFeature) {
					payload.screen_enabled = !!scEnableCheck.checked;
					payload.screen_brightness = Number(scBrightSelect.value || 120);
					payload.screen_sleep_sec = Number(scSleepSelect.value || 0);
					payload.screen_default_page = Number(scPageSelect.value || 0);
					payload.screen_wifi_qr = !!scQrCheck.checked;
				}
				var res = await api.settingsSave(payload);
				if (!res || res.ok === false)
					throw Error((res && res.error) || '保存失败');
				settingsEpoch++;
				setMsg('已保存并生效' + (res.restarted ? '，正在重新采集上联数据…' : ''), false);
				if (res.settings)
					applySettings(res.settings);
				selectedWanName = null;
				needHistory = true;
				samples = [];
				schedule(300);
				setTimeout(close, 700);
			} catch (e) {
				setMsg('保存失败：' + (e.message || e), true);
			} finally {
				saving = false;
				saveBtn.disabled = false;
				setText(saveBtn, '保存并应用');
			}
		};

		return {
			open: function() {
				populateForm((latest && latest.settings) || {});
				saveBtn.disabled = saving || importing;
				setBackupPop(false);
				setMsg('', false);
				openState = true;
				backdrop.style.display = 'flex';
				requestAnimationFrame(function() {
					backdrop.classList.add('is-open');
					document.documentElement.classList.add('mf-modal-open');
				});
			},
			close: close,
			handleEscape: function() {
				if (!backupPop.hidden) {
					setBackupPop(false);
					return;
				}
				close();
			},
			isOpen: function() { return openState; }
		};
	}

	function applyUpdateInfo(info) {
		if (!info || !ui || !ui.updatePill)
			return;
		if (core.compareVersion(info.version, VERSION) <= 0) {
			ui.updatePill.style.display = 'none';
			return;
		}
		var dismissed = '';
		try { dismissed = localStorage.getItem('maofan-update-dismissed') || ''; } catch (e) {}
		if (dismissed === info.version) {
			ui.updatePill.style.display = 'none';
			return;
		}
		latestUpdateInfo = info;
		setText(ui.updatePill, '新版本 v' + info.version + ' ↑');
		ui.updatePill.style.display = '';
	}

	function fetchUpdateInfo(url) {
		if (typeof fetch !== 'function' || !/^https?:\/\//i.test(String(url || '').trim()))
			return Promise.reject(Error('无法请求更新源'));
		var cleanUrl = String(url).trim();
		var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
		var tId = ctrl ? setTimeout(function() { ctrl.abort(); }, 4500) : null;
		return fetch(cleanUrl, {
			method: 'GET',
			cache: 'no-store',
			signal: ctrl ? ctrl.signal : undefined
		}).then(function(resp) {
			if (!resp.ok)
				throw Error('HTTP ' + resp.status);
			return resp.json();
		}).then(function(data) {
			var info = normalizeUpdatePayload(data);
			try {
				localStorage.setItem('maofan-update-cache', JSON.stringify({
					url: cleanUrl,
					ts: Date.now(),
					info: info
				}));
			} catch (e) {}
			return info;
		}).finally(function() {
			if (tId)
				clearTimeout(tId);
		});
	}

	function maybeCheckUpdate(cfgObj) {
		if (updateChecked || !cfgObj || cfgObj.enabled === false || !cfgObj.url)
			return;
		updateChecked = true;
		var url = String(cfgObj.url).trim();
		if (!/^https?:\/\//i.test(url))
			return;

		var nowMs = Date.now();
		try {
			var cachedRaw = localStorage.getItem('maofan-update-cache');
			if (cachedRaw) {
				var cached = JSON.parse(cachedRaw);
				if (cached && cached.url === url && (nowMs - (cached.ts || 0)) < 86400000) {
					if (cached.info)
						applyUpdateInfo(cached.info);
					return;
				}
			}
		} catch (e) {}

		if (typeof fetch !== 'function')
			return;

		setTimeout(function() {
			if (stopped)
				return;
			fetchUpdateInfo(url).then(function(info) {
				if (info && !stopped)
					applyUpdateInfo(info);
			}).catch(function() {
				// Quietly ignore offline / 404 / timeout without disturbing the user
			});
		}, 1500);
	}

	function ensureSkeleton() {
		if (ui)
			return ui;

		root.replaceChildren();

		// Top bar: Model + optional Update Pill + Reboot
		var modelEl = el('strong', 'mf-model', 'OpenWrt');
		var updatePill = el('button', 'mf-update-pill', '');
		updatePill.type = 'button';
		updatePill.style.display = 'none';
		updatePill.title = '查看新版本更新说明';
		updatePill.onclick = function() {
			if (latestUpdateInfo && updateModal)
				updateModal.open(latestUpdateInfo);
		};
		var topLeft = add(el('div', 'mf-top-left'), [modelEl, updatePill]);
		var rebootBtn = button('重启路由器', async function() {
			try {
				await api.reboot();
			} catch (e) {
				errorText = '重启失败：' + (e.message || e);
				if (latest)
					updateView(latest);
			}
		}, 'mf-btn mf-primary mf-reboot-btn', 'reboot');
		var top = add(el('div', 'mf-top'), [topLeft, rebootBtn]);

		// Status banner
		var statusDot = el('span', 'mf-pulse-dot');
		var statusWanText = el('strong', '', '网络检测中');
		var statusDevText = el('span', '', '0 台已发现设备');
		var statusUptimeText = el('span', '', '已运行 —');
		var statusIpv4Text = el('span', '', '');
		var statusIpv6Text = el('span', '', '');
		var statusIpv4Item = add(el('span', 'mf-status-item mf-status-addr'), [statusIpv4Text]);
		var statusIpv6Item = add(el('span', 'mf-status-item mf-status-addr'), [statusIpv6Text]);
		var statusSepIpv4 = el('span', 'mf-status-sep', '');
		var statusSepIpv6 = el('span', 'mf-status-sep', '');
		statusIpv4Item.style.display = 'none';
		statusIpv6Item.style.display = 'none';
		statusSepIpv4.style.display = 'none';
		statusSepIpv6.style.display = 'none';
		var statusEl = add(el('div', 'mf-status'), [
			add(el('span', 'mf-status-item'), [statusDot, statusWanText]),
			statusSepIpv4,
			statusIpv4Item,
			statusSepIpv6,
			statusIpv6Item,
			el('span', 'mf-status-sep', ''),
			add(el('span', 'mf-status-item'), [icon('devices', 'mf-status-ico'), statusDevText]),
			el('span', 'mf-status-sep', ''),
			add(el('span', 'mf-status-item'), [icon('clock', 'mf-status-ico'), statusUptimeText])
		]);

		var errorEl = el('div', 'mf-notice warn', '');
		errorEl.style.display = 'none';

		// 4 KPI metric cards
		function makeRateCard(title, iconName, colorCls, noteText) {
			var c = el('section', 'mf-card mf-kpi');
			var head = add(el('div', 'mf-kpi-head'), [
				icon(iconName, 'mf-kpi-ico ' + colorCls),
				el('span', 'mf-kpi-title', title)
			]);
			var numEl = el('span', 'mf-kpi-num ' + colorCls, '—');
			var unitEl = el('span', 'mf-kpi-unit', '');
			var valWrap = add(el('div', 'mf-kpi-val'), [numEl, unitEl]);
			var noteEl = el('div', 'mf-note', noteText);
			add(c, [head, valWrap, noteEl]);
			return { card: c, numEl: numEl, unitEl: unitEl, noteEl: noteEl };
		}

		// First-paint placeholders only; every render overwrites the notes with
		// uplink.rxNote/txNote ("CPE/WAN 实际接收速率") following the active uplink role.
		var downCard = makeRateCard('下载速率', 'down', 'mf-down', '实际接收速率');
		var upCard = makeRateCard('上传速率', 'up', 'mf-up', '实际发送速率');

		// Connections KPI card (clickable to open live connections monitor)
		var connCard = el('section', 'mf-card mf-kpi mf-kpi-clickable');
		connCard.setAttribute('role', 'button');
		connCard.setAttribute('tabindex', '0');
		connCard.title = '点击查看实时连接明细';
		var connHead = add(el('div', 'mf-kpi-head'), [
			icon('link', 'mf-kpi-ico'),
			el('span', 'mf-kpi-title', '连接数'),
			el('span', 'mf-kpi-link', '查看明细 ›')
		]);
		var connNumEl = el('span', 'mf-kpi-num', '—');
		var connMaxEl = el('span', 'mf-kpi-max', '');
		var connValWrap = add(el('div', 'mf-kpi-val'), [connNumEl, connMaxEl]);
		var connFill = el('div', 'mf-bar-fill mf-bar-down');
		var connPctEl = el('span', 'mf-bar-pct', '0%');
		var connBarWrap = add(el('div', 'mf-bar-row'), [
			add(el('div', 'mf-bar-track'), [connFill]),
			connPctEl
		]);
		add(connCard, [connHead, connValWrap, connBarWrap]);
		connCard.onclick = function() {
			if (connModal)
				connModal.open('');
		};
		connCard.onkeydown = function(ev) {
			if (ev.key === 'Enter' || ev.key === ' ') {
				ev.preventDefault();
				if (connModal)
					connModal.open('');
			}
		};

		// Today total traffic KPI card
		var todayCard = el('section', 'mf-card mf-kpi');
		var todayHead = add(el('div', 'mf-kpi-head'), [
			icon('chart', 'mf-kpi-ico'),
			el('span', 'mf-kpi-title', '今日总流量')
		]);
		var todayNumEl = el('span', 'mf-kpi-num', '—');
		var todayUnitEl = el('span', 'mf-kpi-unit', '');
		var todayValWrap = add(el('div', 'mf-kpi-val'), [todayNumEl, todayUnitEl]);
		var todayNoteEl = el('div', 'mf-note mf-today-split');
		var todayV4El = el('span', 'mf-today-item', 'IPv4流量：—');
		var todayV6El = el('span', 'mf-today-item', 'IPv6流量：—');
		var todayUpEl = el('span', 'mf-today-item', '上行流量：—');
		var todayDownEl = el('span', 'mf-today-item', '下行流量：—');
		add(todayNoteEl, [todayV4El, todayV6El, todayUpEl, todayDownEl]);
		add(todayCard, [todayHead, todayValWrap, todayNoteEl]);

		var metrics = add(el('div', 'mf-metrics'), [
			downCard.card,
			upCard.card,
			connCard,
			todayCard
		]);

		// Physical interfaces block (moved under temperature inside the router status card; USB removed)
		var portsActivePill = el('span', 'mf-pill-muted', '');
		var ethStripEl = el('div', 'mf-eth-strip');
		var portsBlock = add(el('div', 'mf-hw-ports-block'), [
			add(el('div', 'mf-hw-ports-head'), [
				icon('wired', 'mf-card-ico'),
				el('span', 'mf-hw-ports-title', '物理接口'),
				portsActivePill
			]),
			ethStripEl
		]);

		// Traffic chart card (5m / 15m real-time rate + Today 24h / 7-day whole-home totals)
		var trafficCard = el('section', 'mf-card mf-equal-card');
		var trafficSubEl = el('span', 'mf-title-sub', '');
		trafficSubEl.style.display = 'none';
		var trafficHeadLeft = add(el('div', 'mf-card-title-left'), [
			icon('chart', 'mf-card-ico mf-down'),
			el('h3', '', '实时流量'),
			trafficSubEl
		]);
		var trafficViewBtns = {};
		function makeTrafficBtn(key, label) {
			var b = el('button', 'mf-seg-btn' + (key === trafficView ? ' is-active' : ''), label);
			b.type = 'button';
			b.onclick = function() {
				trafficView = key;
				renderTrafficChart();
			};
			trafficViewBtns[key] = b;
			return b;
		}
		var trafficTools = add(el('div', 'mf-traffic-tools'), [
			add(el('span', 'mf-legend-pair'), [
				add(el('span', 'mf-legend-chip'), [el('i', 'mf-line-mark down'), document.createTextNode('下载')]),
				add(el('span', 'mf-legend-chip'), [el('i', 'mf-line-mark up'), document.createTextNode('上传')])
			]),
			add(el('div', 'mf-seg'), [
				makeTrafficBtn('5m', '5 分钟'),
				makeTrafficBtn('15m', '15 分钟'),
				makeTrafficBtn('24h', '24 小时'),
				makeTrafficBtn('7d', '7 天'),
				makeTrafficBtn('30d', '30 天'),
				makeTrafficBtn('180d', '180 天')
			])
		]);
		var chartWrap = el('div', 'mf-chart-wrap');
		var chartCtrl = createTrafficChart(chartWrap);
		add(trafficCard, [add(el('div', 'mf-card-head'), [trafficHeadLeft, trafficTools]), chartWrap]);

		// Device info card: router hardware / platform / software version / kernel version
		var internetCard = el('section', 'mf-card mf-equal-card mf-internet-card');
		var devDistDot = el('i', 'mf-proto-dot is-up');
		var devDistText = el('span', '', '');
		var devDistPill = add(el('span', 'mf-inet-pill'), [devDistDot, devDistText]);
		devDistPill.style.display = 'none';
		var internetHeadExtra = add(el('div', 'mf-inet-head-extra'), [devDistPill]);

		function makeInfoRow(label) {
			var labelEl = el('span', 'mf-row-label', label);
			var valEl = el('strong', 'mf-row-val', '—');
			var rowEl = add(el('div', 'mf-row'), [labelEl, valEl]);
			return { row: rowEl, labelEl: labelEl, valEl: valEl };
		}
		var devHostRow = makeInfoRow('主机名');
		var devModelRow = makeInfoRow('型号');
		var devArchRow = makeInfoRow('架构');
		var devTargetRow = makeInfoRow('目标平台');
		var devFirmwareRow = makeInfoRow('固件版本');
		var devKernelRow = makeInfoRow('内核版本');
		var internetRows = add(el('div', 'mf-internet-rows'), [
			devHostRow.row,
			devModelRow.row,
			devArchRow.row,
			devTargetRow.row,
			devFirmwareRow.row,
			devKernelRow.row
		]);

		add(internetCard, [
			cardHeader('router', '设备信息', '', internetHeadExtra),
			internetRows
		]);

		// Clients card (Online / Offline tabs + Month / Today traffic period switch)
		var devicesCard = el('section', 'mf-card mf-devices-card');
		var tabOnlineBtn = el('button', 'mf-seg-btn is-active', '在线 0');
		tabOnlineBtn.type = 'button';
		tabOnlineBtn.onclick = function() {
			clientTabMode = 'online';
			if (latest) updateView(latest);
		};
		var tabOfflineBtn = el('button', 'mf-seg-btn', '离线 0');
		tabOfflineBtn.type = 'button';
		tabOfflineBtn.onclick = function() {
			clientTabMode = 'offline';
			wifiFilter = null;
			if (latest) updateView(latest);
		};
		// #36: Compact sort dropdown button (replaces bulky 3-segment strip)
		var SORT_OPTS = [
			['rate', '按速率', '按实时速率', '活跃优先 · 待机防跳动'],
			['traffic', '按流量', '按累计流量', '按今日 / 本月总流量降序'],
			['name', '按名称', '按设备名称', '字母顺序固定不变'],
			['ip', '按 IP', '按 IP 地址', '按 IPv4 地址升序排列']
		];
		var sortLabelEl = el('span', '', '按速率');
		var sortTrigger = add(el('button', 'mf-sort-trigger'), [
			icon('sort', 'mf-sort-ico'),
			sortLabelEl,
			icon('chevDown', 'mf-sort-chev')
		]);
		sortTrigger.type = 'button';
		sortTrigger.title = '切换客户端排序方式';
		var sortMenu = el('div', 'mf-sort-menu');
		var sortWrap = add(el('div', 'mf-sort-wrap'), [sortTrigger, sortMenu]);
		var sortBtns = {};
		SORT_OPTS.forEach(function(item) {
			var checkMark = el('span', 'mf-sort-check', '✓');
			var optBtn = add(el('button', 'mf-sort-opt' + (clientSortMode === item[0] ? ' is-active' : '')), [
				add(el('span', 'mf-sort-opt-main'), [
					el('strong', '', item[2]),
					el('span', 'mf-sort-opt-sub', item[3])
				]),
				checkMark
			]);
			optBtn.type = 'button';
			optBtn.onclick = function(ev) {
				ev.stopPropagation();
				clientSortMode = item[0];
				try { localStorage.setItem('maofan.clientSort', clientSortMode); } catch (e) {}
				sortWrap.classList.remove('is-open');
				if (latest) updateView(latest);
			};
			sortBtns[item[0]] = { btn: optBtn, shortLabel: item[1] };
			sortMenu.appendChild(optBtn);
		});
		sortTrigger.onclick = function(ev) {
			ev.stopPropagation();
			sortWrap.classList.toggle('is-open');
		};

		var periodBtnToday = el('button', 'mf-seg-btn is-active', '今日');
		periodBtnToday.type = 'button';
		periodBtnToday.onclick = function() {
			trafficPeriodMode = 'today';
			if (latest) updateView(latest);
		};
		var periodBtnMonth = el('button', 'mf-seg-btn', '本月');
		periodBtnMonth.type = 'button';
		periodBtnMonth.onclick = function() {
			trafficPeriodMode = 'period';
			if (latest) updateView(latest);
		};
		var devHeadRight = add(el('div', 'mf-dev-head-right'), [
			sortWrap,
			add(el('div', 'mf-seg mf-seg-xs'), [periodBtnToday, periodBtnMonth])
		]);
		var wifiFilterText = el('span', '', '');
		var wifiFilterClear = el('button', 'mf-wf-filter-clear', '清除筛选 ×');
		wifiFilterClear.type = 'button';
		wifiFilterClear.onclick = function() {
			wifiFilter = null;
			if (latest) updateView(latest);
		};
		var wifiFilterBar = add(el('div', 'mf-wf-filter-bar'), [
			icon('wifi', 'mf-wf-filter-ico'),
			wifiFilterText,
			wifiFilterClear
		]);
		wifiFilterBar.style.display = 'none';
		var devHeaderLeft = add(el('div', 'mf-card-title-left'), [
			icon('devices', 'mf-card-ico'),
			el('h3', '', '客户端'),
			add(el('div', 'mf-seg mf-seg-xs mf-client-tabs'), [tabOnlineBtn, tabOfflineBtn])
		]);
		var devHead = add(el('div', 'mf-card-head'), [devHeaderLeft, devHeadRight]);

		var tableWrap = el('div', 'mf-table-wrap');
		var table = el('table', 'mf-table');
		var headRow = el('tr');
		var colAccessTh = el('th', '', '接入方式');
		var colDownTh = el('th', '', '下载');
		var colUpTh = el('th', '', '上传');
		var colLastSeenTh = el('th', '', '最后在线');
		colLastSeenTh.style.display = 'none';
		var totalColTh = el('th', 'is-right', '今日流量');
		add(headRow, [el('th', '', '设备'), colAccessTh, colDownTh, colUpTh, colLastSeenTh, totalColTh]);
		var tableHead = add(el('thead'), [headRow]);
		table.appendChild(tableHead);
		var tableBody = el('tbody');
		table.appendChild(tableBody);
		tableWrap.appendChild(table);

		var emptyClientsEl = el('p', 'mf-note mf-empty', '暂无已发现设备');
		emptyClientsEl.style.display = 'none';
		var nlbwNoticeEl = add(el('div', 'mf-notice warn'), [
			icon('alert', 'mf-notice-svg'),
			el('span', '', '暂未检测到 nlbwmon 或内核 conntrack 流量计数，单设备流量暂不可用。')
		]);
		nlbwNoticeEl.style.display = 'none';

		add(devicesCard, [devHead, wifiFilterBar, tableWrap, emptyClientsEl, nlbwNoticeEl]);

		// Router hardware status card (strict 4-column alignment for bar metrics)
		var hwCard = el('section', 'mf-card mf-hw-card');

		var cpuPctEl = el('strong', 'mf-hw-pct', '—');
		var cpuSegs = [];
		var cpuSegBox = el('div', 'mf-cpu-segs');
		for (var ci = 0; ci < 6; ci++) {
			var seg = el('span', 'mf-cpu-seg');
			cpuSegs.push(seg);
			cpuSegBox.appendChild(seg);
		}
		var cpuSpecEl = el('span', 'mf-note mf-hw-right', '');
		var hwCpuRow = add(el('div', 'mf-hw-row mf-hw-metric-grid'), [
			el('span', 'mf-hw-label', 'CPU'),
			cpuPctEl,
			cpuSegBox,
			cpuSpecEl
		]);

		var memPctEl = el('strong', 'mf-hw-pct', '—');
		var memBarFill = el('div', 'mf-bar-fill mf-bar-down');
		var memDetailEl = el('span', 'mf-note mf-hw-right', '');
		var hwMemRow = add(el('div', 'mf-hw-row mf-hw-metric-grid'), [
			el('span', 'mf-hw-label', '内存'),
			memPctEl,
			add(el('div', 'mf-bar-track mf-hw-bar'), [memBarFill]),
			memDetailEl
		]);

		var storagePctEl = el('strong', 'mf-hw-pct', '—');
		var storageFill = el('div', 'mf-bar-fill mf-bar-down');
		var storageValEl = el('span', 'mf-note mf-hw-right', '—');
		var hwStorageRow = add(el('div', 'mf-hw-row mf-hw-metric-grid'), [
			el('span', 'mf-hw-label', '存储'),
			storagePctEl,
			add(el('div', 'mf-bar-track mf-hw-bar'), [storageFill]),
			storageValEl
		]);

		// Extended storage partition (reported by snapshot only when mounted)
		var storage2PctEl = el('strong', 'mf-hw-pct', '—');
		var storage2Fill = el('div', 'mf-bar-fill mf-bar-down');
		var storage2ValEl = el('span', 'mf-note mf-hw-right', '—');
		var hwStorage2Row = add(el('div', 'mf-hw-row mf-hw-metric-grid'), [
			el('span', 'mf-hw-label', 'eMMC'),
			storage2PctEl,
			add(el('div', 'mf-bar-track mf-hw-bar'), [storage2Fill]),
			storage2ValEl
		]);
		hwStorage2Row.style.display = 'none';

		var tempGrid = el('div', 'mf-temp-grid');
		var hwTempBlock = add(el('div', 'mf-hw-row mf-hw-temp-grid'), [
			el('span', 'mf-hw-label', '温度'),
			tempGrid
		]);

		// PPE (hardware flowtable) & NSS (Wi-Fi co-processor) engine status rows
		var ppeStateEl = el('strong', 'mf-hw-pct', '—');
		var ppeBarFill = el('div', 'mf-bar-fill mf-bar-down');
		var ppeDetailEl = el('span', 'mf-note mf-hw-right', '—');
		var hwPpeRow = add(el('div', 'mf-hw-row mf-hw-metric-grid mf-hw-engine-grid'), [
			el('span', 'mf-hw-label', 'PPE'),
			ppeStateEl,
			add(el('div', 'mf-bar-track mf-hw-bar'), [ppeBarFill]),
			ppeDetailEl
		]);
		var nssStateEl = el('strong', 'mf-hw-pct', '—');
		var nssBarFill = el('div', 'mf-bar-fill mf-bar-down');
		var nssDetailEl = el('span', 'mf-note mf-hw-right', '—');
		var hwNssRow = add(el('div', 'mf-hw-row mf-hw-metric-grid mf-hw-engine-grid'), [
			el('span', 'mf-hw-label', 'NSS'),
			nssStateEl,
			add(el('div', 'mf-bar-track mf-hw-bar'), [nssBarFill]),
			nssDetailEl
		]);
		// Hidden by default; shown only on devices that actually have the engine
		hwPpeRow.style.display = 'none';
		hwNssRow.style.display = 'none';

		var featuresWrap = el('div', 'mf-features-row');

		add(hwCard, [
			cardHeader('router', '路由器状态', ''),
			hwCpuRow,
			hwMemRow,
			hwStorageRow,
			hwStorage2Row,
			hwTempBlock,
			hwPpeRow,
			hwNssRow,
			featuresWrap,
			portsBlock
		]);

		// Wireless Summary Card (auto falls back to Quick Links on wired/x86 routers)
		var urls = api.urls || {};
		var wifiCard = el('section', 'mf-card mf-wifi-card');
		var wifiManageLink = el('a', 'mf-card-link', '管理 ›');
		wifiManageLink.href = urls.wireless || '/cgi-bin/luci/admin/network/wireless';
		var wifiCardHead = cardHeader('wifi', '无线网络', 'mf-down', wifiManageLink);
		var wifiListEl = el('div', 'mf-wifi-list');
		add(wifiCard, [wifiCardHead, wifiListEl]);

		var quickCard = el('section', 'mf-card mf-quick-card');
		var quickGrid = add(el('div', 'mf-quick-grid'), [
			add(el('a', 'mf-quick-item'), [icon('wired', 'mf-ico'), el('span', '', '网络接口')]),
			add(el('a', 'mf-quick-item'), [icon('alert', 'mf-ico'), el('span', '', '防火墙')]),
			add(el('a', 'mf-quick-item'), [icon('clock', 'mf-ico'), el('span', '', '系统日志')]),
			add(el('a', 'mf-quick-item'), [icon('disk', 'mf-ico'), el('span', '', '软件包')])
		]);
		quickGrid.children[0].href = urls.network || '/cgi-bin/luci/admin/network/network';
		quickGrid.children[1].href = urls.firewall || '/cgi-bin/luci/admin/network/firewall';
		quickGrid.children[2].href = urls.syslog || '/cgi-bin/luci/admin/status/syslog';
		quickGrid.children[3].href = urls.software || '/cgi-bin/luci/admin/system/package-manager';
		add(quickCard, [cardHeader('devices', '常用入口', ''), quickGrid]);
		quickCard.style.display = 'none';

		// DHCP Leases card (read-only, modeled after Argon's DHCP leases table)
		var dhcpCard = el('section', 'mf-card mf-dhcp-card');
		var dhcpPill = el('span', 'mf-pill-muted', '');
		var dhcpManageLink = el('a', 'mf-card-link', '管理 ›');
		dhcpManageLink.href = '/cgi-bin/luci/admin/network/dhcp';
		var dhcpHeadLeft = add(el('div', 'mf-card-title-left'), [
			icon('wired', 'mf-card-ico'),
			el('h3', '', 'DHCP 租约'),
			dhcpPill
		]);
		var dhcpHead = add(el('div', 'mf-card-head'), [dhcpHeadLeft, dhcpManageLink]);
		var dhcpTable = el('table', 'mf-table mf-dhcp-table');
		var dhcpTableHead = add(el('thead'), [add(el('tr'), [
			el('th', '', '主机名'),
			el('th', '', 'MAC 地址'),
			el('th', '', 'IPv4 地址'),
			el('th', 'is-right', '租约时间')
		])]);
		var dhcpTableBody = el('tbody');
		add(dhcpTable, [dhcpTableHead, dhcpTableBody]);
		var dhcpWrap = add(el('div', 'mf-table-wrap'), [dhcpTable]);
		var dhcpEmpty = el('div', 'mf-dhcp-empty', '暂无 DHCP 租约');
		dhcpEmpty.style.display = 'none';
		add(dhcpCard, [dhcpHead, dhcpWrap, dhcpEmpty]);

		var rightBottomCol = add(el('div', 'mf-col-right-bottom'), [
			hwCard,
			wifiCard,
			quickCard
		]);

		var rowMid = add(el('div', 'mf-row-mid'), [
			trafficCard,
			internetCard
		]);
		var rowBottom = add(el('div', 'mf-row-bottom is-aligned'), [
			devicesCard,
			rightBottomCol
		]);

		add(root, [top, statusEl, errorEl, metrics, rowMid, rowBottom, dhcpCard]);

		var overlayHelpers = {
			icon: icon,
			guessIcon: guessDeviceIcon
		};
		updateModal = createUpdateModal();
		settingsModal = createSettingsModal();
		connModal = overlays.createConnectionsModal(root, api, overlayHelpers);
		deviceDrawer = overlays.createDeviceDrawer(root, api, overlayHelpers, {
			onViewConnections: function(target) {
				if (connModal)
					connModal.open(target);
			},
			onSaved: function() {
				schedule(80);
			},
			onChange: function(mac) {
				selectedMac = mac;
				rowMap.forEach(function(entry, key) {
					entry.tr.classList.toggle('is-selected', key === selectedMac);
				});
			}
		});

		ui = {
			modelEl: modelEl,
			updatePill: updatePill,
			statusEl: statusEl,
			statusDot: statusDot,
			statusWanText: statusWanText,
			statusIpv4Text: statusIpv4Text,
			statusIpv6Text: statusIpv6Text,
			statusIpv4Item: statusIpv4Item,
			statusIpv6Item: statusIpv6Item,
			statusSepIpv4: statusSepIpv4,
			statusSepIpv6: statusSepIpv6,
			statusDevText: statusDevText,
			statusUptimeText: statusUptimeText,
			errorEl: errorEl,
			downNum: downCard.numEl,
			downUnit: downCard.unitEl,
			downNote: downCard.noteEl,
			upNum: upCard.numEl,
			upUnit: upCard.unitEl,
			upNote: upCard.noteEl,
			connNum: connNumEl,
			connMax: connMaxEl,
			connFill: connFill,
			connPct: connPctEl,
			todayNum: todayNumEl,
			todayUnit: todayUnitEl,
			todayNote: todayNoteEl,
			todayV4: todayV4El,
			todayV6: todayV6El,
			todayUp: todayUpEl,
			todayDown: todayDownEl,
			todayCard: todayCard,
			hwPpeRow: hwPpeRow,
			ppeStateEl: ppeStateEl,
			ppeBarFill: ppeBarFill,
			ppeDetailEl: ppeDetailEl,
			hwNssRow: hwNssRow,
			nssStateEl: nssStateEl,
			nssBarFill: nssBarFill,
			nssDetailEl: nssDetailEl,
			portsBlock: portsBlock,
			portsActivePill: portsActivePill,
			ethStripEl: ethStripEl,
			trafficSubEl: trafficSubEl,
			trafficViewBtns: trafficViewBtns,
			chart: chartCtrl,
			devDistPill: devDistPill,
			devDistText: devDistText,
			devHostEl: devHostRow.valEl,
			devModelEl: devModelRow.valEl,
			devArchEl: devArchRow.valEl,
			devTargetEl: devTargetRow.valEl,
			devFirmwareEl: devFirmwareRow.valEl,
			devKernelEl: devKernelRow.valEl,
			devicesCard: devicesCard,
			tabOnlineBtn: tabOnlineBtn,
			tabOfflineBtn: tabOfflineBtn,
			sortWrap: sortWrap,
			sortLabelEl: sortLabelEl,
			sortBtns: sortBtns,
			wifiFilterBar: wifiFilterBar,
			wifiFilterText: wifiFilterText,
			periodBtnMonth: periodBtnMonth,
			periodBtnToday: periodBtnToday,
			colAccessTh: colAccessTh,
			colDownTh: colDownTh,
			colUpTh: colUpTh,
			colLastSeenTh: colLastSeenTh,
			totalColTh: totalColTh,
			tableWrap: tableWrap,
			tableHead: tableHead,
			tableBody: tableBody,
			emptyClientsEl: emptyClientsEl,
			nlbwNoticeEl: nlbwNoticeEl,
			rowBottom: rowBottom,
			hwCard: hwCard,
			cpuPctEl: cpuPctEl,
			cpuSegs: cpuSegs,
			cpuSpecEl: cpuSpecEl,
			memPctEl: memPctEl,
			memBarFill: memBarFill,
			memDetailEl: memDetailEl,
			storagePctEl: storagePctEl,
			storageValEl: storageValEl,
			storageFill: storageFill,
			hwStorage2Row: hwStorage2Row,
			storage2PctEl: storage2PctEl,
			storage2ValEl: storage2ValEl,
			storage2Fill: storage2Fill,
			tempGrid: tempGrid,
			featuresWrap: featuresWrap,
			wifiCard: wifiCard,
			wifiListEl: wifiListEl,
			quickCard: quickCard,
			dhcpCard: dhcpCard,
			dhcpPill: dhcpPill,
			dhcpTable: dhcpTable,
			dhcpTableBody: dhcpTableBody,
			dhcpEmpty: dhcpEmpty
		};
		return ui;
	}

	function renderTrafficChart() {
		if (!ui)
			return;
		Object.keys(ui.trafficViewBtns).forEach(function(k) {
			ui.trafficViewBtns[k].classList.toggle('is-active', trafficView === k);
		});
		var stats = latest && latest.traffic_stats;
		if (trafficView === '24h' || trafficView === '7d' || trafficView === '30d' || trafficView === '180d') {
			var arr;
			var labelTxt;
			if (trafficView === '24h') {
				arr = (stats && stats.hourly_24h && stats.hourly_24h.hours) || [];
				labelTxt = '24 小时共 ';
			} else if (trafficView === '7d') {
				arr = (stats && stats.daily) || [];
				labelTxt = '7 天共 ';
			} else {
				var lng = (stats && stats.daily_long) || {};
				var dl = Array.isArray(lng.daily) ? lng.daily : [];
				var take = trafficView === '30d' ? 30 : 180;
				arr = dl.length > take ? dl.slice(dl.length - take) : dl;
				labelTxt = trafficView === '30d' ? '30 天共 ' : '180 天共 ';
			}
			var sumAll = 0;
			arr.forEach(function(p) { sumAll += (p[0] || 0) + (p[1] || 0); });
			setText(ui.trafficSubEl, labelTxt + core.bytes(sumAll));
			ui.trafficSubEl.style.display = '';
			ui.chart.updateBars(trafficView, stats);
		} else {
			ui.trafficSubEl.style.display = 'none';
			ui.chart.update(samples, trafficView === '5m' ? 300 : 900);
		}
	}

	function createDeviceRow(mac, initialIconKey) {
		var tr = el('tr');

		var devIcoBox = add(el('span', 'mf-dev-ico-box'), [icon(initialIconKey, 'mf-dev-ico')]);
		var nameStrong = el('strong', 'mf-dev-name', '');
		var ipSmall = el('small', 'mf-note', '');
		var nameTd = el('td');
		nameTd.appendChild(add(el('div', 'mf-dev-cell'), [
			devIcoBox,
			add(el('div', 'mf-dev-meta'), [nameStrong, ipSmall])
		]));

		var accessIcoWrap = el('span', 'mf-access-ico');
		var accessText = el('span', '', '');
		var accessTd = el('td');
		accessTd.appendChild(add(el('div', 'mf-access-cell'), [accessIcoWrap, accessText]));

		var downSpark = el('span', 'mf-spark-wrap');
		var downText = el('span', 'mf-rate-num mf-down', '—');
		var downTd = el('td');
		downTd.appendChild(add(el('div', 'mf-rate-cell'), [downSpark, downText]));

		var upSpark = el('span', 'mf-spark-wrap');
		var upText = el('span', 'mf-rate-num mf-up', '—');
		var upTd = el('td');
		upTd.appendChild(add(el('div', 'mf-rate-cell'), [upSpark, upText]));

		var lastSeenTd = el('td', 'mf-lastseen-cell', '—');
		lastSeenTd.style.display = 'none';

		var totalTd = el('td', 'is-right mf-total-cell', '—');

		add(tr, [nameTd, accessTd, downTd, upTd, lastSeenTd, totalTd]);

		tr.onclick = function() {
			var found = allDeviceList.find(function(item) { return item.client.mac === mac; });
			if (found && deviceDrawer)
				deviceDrawer.open(found);
		};

		return {
			tr: tr,
			iconKey: initialIconKey,
			devIcoBox: devIcoBox,
			nameStrong: nameStrong,
			ipSmall: ipSmall,
			accessType: null,
			accessIcoWrap: accessIcoWrap,
			accessText: accessText,
			downTd: downTd,
			downSpark: downSpark,
			downText: downText,
			upTd: upTd,
			upSpark: upSpark,
			upText: upText,
			lastSeenTd: lastSeenTd,
			totalTd: totalTd
		};
	}

	function updateDevicesTable(list, isOfflineTab, nowSec, accountingAvailable) {
		latestDeviceList = list;
		var tbody = ui.tableBody;
		var visible = list;
		var activeMacs = new Set();
		var desiredNodes = [];

		setText(ui.colAccessTh, isOfflineTab ? '上次接入' : '接入方式');
		ui.colDownTh.style.display = isOfflineTab ? 'none' : '';
		ui.colUpTh.style.display = isOfflineTab ? 'none' : '';
		ui.colLastSeenTh.style.display = isOfflineTab ? '' : 'none';

		visible.forEach(function(d) {
			var mac = d.client.mac;
			activeMacs.add(mac);
			var newIconKey = d.client.icon || guessDeviceIcon(d.client.name);
			var entry = rowMap.get(mac);
			if (!entry) {
				entry = createDeviceRow(mac, newIconKey);
				rowMap.set(mac, entry);
			}

			if (entry.iconKey !== newIconKey) {
				entry.iconKey = newIconKey;
				entry.devIcoBox.replaceChildren(icon(newIconKey, 'mf-dev-ico'));
			}

			entry.tr.classList.toggle('is-selected', mac === selectedMac);
			entry.tr.classList.toggle('mf-row-offline', isOfflineTab);
			setText(entry.nameStrong, d.client.name);
			setText(entry.ipSmall, d.client.ip || d.client.mac);

			var rawAccess = d.client.access || d.client.device || '';
			var isWifi = rawAccess.indexOf('Wi-Fi') !== -1;
			var isHist = rawAccess === '历史记录';
			var accessKind = isWifi ? 'wifi' : (isHist ? 'clock' : 'wired');
			if (entry.accessType !== accessKind) {
				entry.accessType = accessKind;
				entry.accessIcoWrap.replaceChildren(icon(accessKind, 'mf-acc-svg'));
			}
			var accessLabel = isWifi ? (rawAccess.replace(/^Wi-Fi\s*·?\s*/i, '') || 'Wi-Fi') : (isHist ? '历史记录' : '有线');
			setText(entry.accessText, accessLabel);
			entry.accessText.parentNode.title = d.client.signal != null
				? (rawAccess + ' · 信号 ' + d.client.signal + ' dBm')
				: rawAccess;

			entry.downTd.style.display = isOfflineTab ? 'none' : '';
			entry.upTd.style.display = isOfflineTab ? 'none' : '';
			entry.lastSeenTd.style.display = isOfflineTab ? '' : 'none';

			if (isOfflineTab) {
				setText(entry.lastSeenTd, formatLastSeen(d.client.last_seen, nowSec));
			} else {
				var hist = d.history || [];
				var rxHist = hist.map(function(pt) { return pt[0]; });
				var txHist = hist.map(function(pt) { return pt[1]; });
				entry.downSpark.replaceChildren(createSparkline(rxHist, 'var(--mf-down)'));
				entry.upSpark.replaceChildren(createSparkline(txHist, 'var(--mf-up)'));
				setText(entry.downText, core.rate(d.rx));
				setText(entry.upText, core.rate(d.tx));
			}

			var showT = trafficPeriodMode === 'today' ? d.todayT : d.t;
			var hasTraffic = showT && (accountingAvailable || (showT.rx + showT.tx) > 0);
			setText(entry.totalTd, hasTraffic ? core.bytes(showT.rx + showT.tx) : '—');

			desiredNodes.push(entry.tr);
		});

		Array.from(rowMap.keys()).forEach(function(mac) {
			if (!activeMacs.has(mac)) {
				var old = rowMap.get(mac);
				if (old.tr.parentNode)
					old.tr.remove();
				rowMap.delete(mac);
			}
		});

		var cursor = tbody.firstChild;
		desiredNodes.forEach(function(node) {
			if (cursor === node) {
				cursor = cursor.nextSibling;
			} else {
				tbody.insertBefore(node, cursor);
			}
		});
		while (cursor) {
			var next = cursor.nextSibling;
			tbody.removeChild(cursor);
			cursor = next;
		}

		// Adaptive window: keep 7 hosts visible at minimum; when the card is
		// stretched taller by the layout, grow the scroll window to fill that
		// height (showing more hosts) without growing the card itself.
		if (list.length > DEFAULT_VISIBLE_DEVICES) {
			var headH = ui.tableHead ? ui.tableHead.getBoundingClientRect().height : 0;
			var sumH = 0;
			for (var vi = 0; vi < DEFAULT_VISIBLE_DEVICES && vi < desiredNodes.length; vi++)
				sumH += desiredNodes[vi].getBoundingClientRect().height;
			var minH = Math.ceil(headH + sumH) + 1;
			var avail = 0;
			try {
				var dCard = ui.tableWrap.parentElement;
				if (dCard) {
					// Reset to the 7-row baseline first, measure the height the
					// layout gives the card, then expand into that space only.
					ui.tableWrap.style.maxHeight = minH + 'px';
					var dBase = dCard.clientHeight;
					var dStyle = getComputedStyle(dCard);
					var dInner = dBase - (parseFloat(dStyle.paddingTop) || 0) - (parseFloat(dStyle.paddingBottom) || 0);
					var dWrapTop = ui.tableWrap.getBoundingClientRect().top - dCard.getBoundingClientRect().top;
					avail = dInner - dWrapTop;
					var dSib = ui.tableWrap.nextElementSibling;
					while (dSib) {
						if (dSib.offsetHeight)
							avail -= dSib.offsetHeight + (parseFloat(getComputedStyle(dSib).marginTop) || 0);
						dSib = dSib.nextElementSibling;
					}
				}
			} catch (e) { avail = 0; }
			var maxH = avail > minH ? Math.floor(avail) : minH;
			ui.tableWrap.style.maxHeight = maxH + 'px';
			if (ui.tableWrap.scrollHeight > maxH + 1)
				ui.tableWrap.classList.add('is-scroll');
			else
				ui.tableWrap.classList.remove('is-scroll');
		} else {
			ui.tableWrap.style.maxHeight = '';
			ui.tableWrap.classList.remove('is-scroll');
		}

		if (deviceDrawer)
			deviceDrawer.sync(allDeviceList);
	}

	function makePortNode(p) {
		var up = !!p.up;
		var isUsb = p.media === 'usb';
		var slow = !isUsb && up && p.speed > 0 && p.speed <= 100;
		var item = el('div', 'mf-port-item ' + (up ? 'is-up' : 'is-down') + (slow ? ' is-slow' : ''));
		var iconBox = el('div', 'mf-port-icon');
		iconBox.appendChild(createPortSvg(p.media));
		if (p.role === 'wan')
			iconBox.appendChild(el('span', 'mf-port-wan-badge', 'W'));
		var label = p.label || p.name;
		var duplexText = p.duplex === 'full' ? '全双工' : (p.duplex === 'half' ? '半双工' : '');
		var speedText = isUsb
			? (up ? (p.usb_gen || '已连接') : '未连接')
			: (!(p.speed > 0) && p.speed_text ? (up ? p.speed_text : '未连接') : formatPortSpeed(p.speed, up));
		if (isUsb) {
			item.title = label + ' · ' + (up ? ('已连接 · ' + (p.product || 'USB 设备')) : '未插入设备');
		} else {
			item.title = label + ' (' + p.name + ') · ' + (up ? '已连接' : '未连接') +
				(p.speed > 0 ? (' · ' + p.speed + ' Mbps') : (p.speed_text ? (' · ' + p.speed_text) : '')) +
				(duplexText ? (' · ' + duplexText) : '') +
				(p.pon_rx != null ? (' · 收光 ' + p.pon_rx.toFixed(1) + ' dBm') : '');
		}
		add(item, [
			iconBox,
			el('span', 'mf-port-name', label),
			el('span', 'mf-port-speed', speedText)
		]);
		return item;
	}

	function updatePorts(ports) {
		var ethList = ports || [];
		if (!ethList.length) {
			ui.portsBlock.style.display = 'none';
			return;
		}
		ui.portsBlock.style.display = '';
		var upCnt = ethList.filter(function(p) { return p.up; }).length;
		setText(ui.portsActivePill, '已连接 ' + upCnt + ' / ' + ethList.length);
		ui.ethStripEl.replaceChildren.apply(ui.ethStripEl, ethList.map(makePortNode));
		ui.ethStripEl.style.setProperty('--mf-port-cnt', String(Math.max(1, ethList.length)));
	}

	function updateDhcpLeases(leases) {
		var list = leases || [];
		if (!list.length) {
			ui.dhcpTable.style.display = 'none';
			ui.dhcpEmpty.style.display = '';
			setText(ui.dhcpPill, '0 条');
			return;
		}
		ui.dhcpTable.style.display = '';
		ui.dhcpEmpty.style.display = 'none';
		setText(ui.dhcpPill, list.length + ' 条');
		var rows = list.map(function(lease) {
			var name = lease.hostname && lease.hostname !== '*' ? lease.hostname : (lease.macaddr || '—');
			var tr = el('tr');
			add(tr, [
				el('td', 'mf-dhcp-name', name),
				el('td', 'mf-dhcp-mac', lease.macaddr || '—'),
				el('td', 'mf-dhcp-ip', lease.ipaddr || '—'),
				el('td', 'is-right mf-dhcp-exp', formatLeaseExpiry(lease.expires))
			]);
			return tr;
		});
		ui.dhcpTableBody.replaceChildren.apply(ui.dhcpTableBody, rows);
	}

	function updateRadios(radios) {
		var list = (radios || []).filter(function(r) {
			// #31: hide empty backhaul/mesh virtual radios so primary SSIDs stay clean
			return !(r.is_backhaul && !(r.clients > 0));
		});
		if (!list.length) {
			ui.wifiCard.style.display = 'none';
			ui.quickCard.style.display = '';
			return;
		}
		ui.wifiCard.style.display = '';
		ui.quickCard.style.display = 'none';
		var rows = list.map(function(r) {
			var is6g = r.band === '6 GHz';
			var is5g = r.band === '5 GHz';
			var bandLabel = is6g ? '6G' : (is5g ? '5G' : '2.4G');
			var badgeCls = is6g ? 'warn' : (is5g ? 'info' : 'ok');
			var badge = el('span', 'mf-badge-sm ' + badgeCls, bandLabel);
			var subParts = [];
			if (r.channel != null) subParts.push('信道 ' + r.channel);
			if (r.htmode) subParts.push(formatHtmode(r.htmode));
			var ssidLine = add(el('div', 'mf-wifi-ssid-row'), [
				el('strong', 'mf-wifi-ssid', r.ssid),
				r.encryption ? el('span', 'mf-wifi-enc' + (r.encryption === '无加密' ? ' is-open' : ''), r.encryption) : null
			]);
			var mid = add(el('div', 'mf-wifi-mid'), [
				ssidLine,
				el('span', 'mf-note', subParts.join(' · ') || r.band)
			]);
			var cntVal = r.clients || 0;
			var isFiltered = wifiFilter && (
				(r.device && wifiFilter.device === r.device) ||
				(!r.device && wifiFilter.ssid === r.ssid && wifiFilter.band === r.band)
			);
			var cnt;
			if (cntVal > 0) {
				cnt = el('button', 'mf-wifi-cnt is-clickable' + (isFiltered ? ' is-active' : ''), cntVal + ' 台 ›');
				cnt.type = 'button';
				cnt.title = isFiltered ? '点击取消筛选，显示全部在线设备' : ('点击查看连接在 ' + r.ssid + ' (' + bandLabel + ') 下的设备');
				cnt.onclick = function() {
					if (isFiltered) {
						wifiFilter = null;
					} else {
						clientTabMode = 'online';
						wifiFilter = { device: r.device || '', ssid: r.ssid || '', band: r.band || '' };
						if (ui.devicesCard && ui.devicesCard.scrollIntoView)
							ui.devicesCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
					}
					if (latest) updateView(latest);
				};
			} else {
				cnt = el('span', 'mf-wifi-cnt', '0 台');
			}
			return add(el('div', 'mf-wifi-row'), [badge, mid, cnt]);
		});
		ui.wifiListEl.replaceChildren.apply(ui.wifiListEl, rows);
	}

	function ingestSamples(s) {
		var prev = s._previous || null;
		var curKey = core.wanRateKey(s);
		var prevKey = prev ? core.wanRateKey(prev) : null;
		if (prev && curKey != null && prevKey != null && curKey !== prevKey) {
			samples = [];
			needHistory = true;
			prev = null;
		}

		if (s.history && Array.isArray(s.history.wan)) {
			samples = core.mergeHistory(samples, s.history.wan, s.time, 900);
			needHistory = false;
		}

		var dt = prev ? s.uptime - prev.uptime : 0;
		var rx = core.delta(s.counters && s.counters.rx, prev && prev.counters && prev.counters.rx, dt);
		var tx = core.delta(s.counters && s.counters.tx, prev && prev.counters && prev.counters.tx, dt);

		var pointTime = s.time;
		// Prefer the collector's reconciled deltas while its current sample is fresh.
		// Raw counters can refer to different underlying devices across snapshots.
		var point = s.latest_rate;
		var collector = s.collector;
		if (collector && collector.running && point &&
		    Number.isFinite(point.rx) && Number.isFinite(point.tx) &&
		    Number.isFinite(point.time) && point.time === collector.updated &&
		    point.time <= s.time && s.time - point.time <= 2 * (collector.interval || 3)) {
			rx = point.rx;
			tx = point.tx;
			pointTime = point.time;
		}

		if (rx != null || !samples.length)
			samples = core.mergeHistory(samples, [{ time: pointTime, rx: rx, tx: tx }], s.time, 900);

		return { rx: rx, tx: tx };
	}

	function resolveDeviceRates(s) {
		var totals = (s.accounting && s.accounting.totals) || {};
		var cachedRates = s.accounting && s.accounting.rates;

		if (cachedRates && typeof cachedRates === 'object' && Object.keys(cachedRates).length > 0)
			return cachedRates;

		if (!deviceBase || s.uptime < deviceBase.uptime) {
			deviceBase = s;
			fallbackDeviceRates = {};
		} else if (s.uptime - deviceBase.uptime >= 30) {
			var sec = s.uptime - deviceBase.uptime;
			var prevTotals = (deviceBase.accounting && deviceBase.accounting.totals) || {};
			(s.clients || []).forEach(function(client) {
				var t = totals[client.mac];
				var p = prevTotals[client.mac];
				fallbackDeviceRates[client.mac] = {
					rx: core.delta(t && t.rx, p && p.rx, sec, 120),
					tx: core.delta(t && t.tx, p && p.tx, sec, 120),
					h: []
				};
			});
			deviceBase = s;
		}
		return fallbackDeviceRates;
	}

	function updateView(s) {
		ensureSkeleton();
		var rates = (s === latest)
			? (samples.length ? samples[samples.length - 1] : { rx: null, tx: null })
			: ingestSamples(s);

		latest = s;

		var modelName = (s.board && s.board.model) || 'OpenWrt';
		setText(ui.modelEl, modelName);
		if (s.update)
			maybeCheckUpdate(s.update);

		var wanSummary = core.summarizeWans(s.wans, s.wan);
		var isMultiWan = wanSummary.total > 1;
		var activeWan = core.pickActiveWan(wanSummary.list, selectedWanName, s.wan) || s.wan;
		selectedWanName = activeWan ? activeWan.name : null;
		var rateDevice = s.wan && s.wan.rate_device;
		var uplink = core.uplink(activeWan || s.wan, rateDevice);

		ui.statusEl.classList.toggle('is-down', wanSummary.state === 'down');
		ui.statusEl.classList.toggle('is-warn', wanSummary.state === 'partial');
		ui.statusDot.classList.toggle('is-down', wanSummary.state === 'down');
		ui.statusDot.classList.toggle('is-warn', wanSummary.state === 'partial');
		var statusWanText;
		if (isMultiWan) {
			if (wanSummary.state === 'ok')
				statusWanText = wanSummary.total === 2 ? '双 WAN 正常' : ('多 WAN 正常（' + wanSummary.online + '/' + wanSummary.total + '）');
			else if (wanSummary.state === 'partial')
				statusWanText = 'WAN 部分在线（' + wanSummary.online + '/' + wanSummary.total + ' · ' + wanSummary.offlineNames.join(', ') + ' 离线）';
			else
				statusWanText = 'WAN 均未连接';
		} else {
			statusWanText = uplink.status;
		}
		setText(ui.statusWanText, statusWanText);
		// WAN address chips right after the status text; IPv6 chip only when present
		var stV4 = (activeWan && activeWan.ip) || '';
		var stV6 = (activeWan && activeWan.ipv6_addr) || '';
		if (stV4) {
			setText(ui.statusIpv4Text, 'IPv4 ' + stV4);
			ui.statusIpv4Item.style.display = '';
		} else {
			ui.statusIpv4Item.style.display = 'none';
		}
		if (stV6) {
			setText(ui.statusIpv6Text, 'IPv6 ' + stV6);
			ui.statusIpv6Item.style.display = '';
		} else {
			ui.statusIpv6Item.style.display = 'none';
		}
		ui.statusSepIpv4.style.display = (stV4 || stV6) ? '' : 'none';
		ui.statusSepIpv6.style.display = (stV4 && stV6) ? '' : 'none';
		if (stV4 || stV6)
			ui.statusIpv4Item.title = [stV4 ? ('IPv4: ' + stV4) : '', stV6 ? ('IPv6: ' + stV6) : ''].filter(Boolean).join(' · ');
		setText(ui.statusDevText, (s.clients || []).length + ' 台在线客户端');
		setText(ui.statusUptimeText, '已运行 ' + formatUptime(s.uptime));

		if (errorText) {
			setText(ui.errorEl, errorText);
			ui.errorEl.style.display = '';
		} else {
			ui.errorEl.style.display = 'none';
		}

		// KPI: Download & Upload with separated numeric/unit typography
		var downP = core.rateParts(rates.rx);
		setText(ui.downNum, downP.num);
		setText(ui.downUnit, downP.unit);

		var upP = core.rateParts(rates.tx);
		setText(ui.upNum, upP.num);
		setText(ui.upUnit, upP.unit);

		if (!isMultiWan) {
			ui.downNote.className = 'mf-note';
			ui.upNote.className = 'mf-note';
			setText(ui.downNote, uplink.rxNote);
			setText(ui.upNote, uplink.txNote);
			ui.downNote.removeAttribute('title');
			ui.upNote.removeAttribute('title');
		} else {
			var downParts = [];
			var upParts = [];
			var hasPerWanRate = false;
			wanSummary.list.forEach(function(w) {
				var lbl = w.label || w.name;
				if (!w.up) {
					downParts.push(lbl + ' 离线');
					upParts.push(lbl + ' 离线');
				} else if (w.rate && w.rate.rx != null) {
					hasPerWanRate = true;
					downParts.push(lbl + ' ' + core.rate(w.rate.rx));
					upParts.push(lbl + ' ' + core.rate(w.rate.tx));
				}
			});
			ui.downNote.className = 'mf-note mf-kpi-note-multi';
			ui.upNote.className = 'mf-note mf-kpi-note-multi';
			var downNoteText = hasPerWanRate ? downParts.join(' · ') : '多 WAN 聚合接收速率';
			var upNoteText = hasPerWanRate ? upParts.join(' · ') : '多 WAN 聚合发送速率';
			setText(ui.downNote, rateDevice ? uplink.rxNote : downNoteText);
			setText(ui.upNote, rateDevice ? uplink.txNote : upNoteText);
			ui.downNote.title = hasPerWanRate ? downNoteText : '';
			ui.upNote.title = hasPerWanRate ? upNoteText : '';
		}

		// KPI: Connections with progress bar
		var cCount = s.connections && s.connections.count;
		var cMax = s.connections && s.connections.max;
		setText(ui.connNum, cCount == null ? '—' : cCount.toLocaleString());
		setText(ui.connMax, cMax ? (' / ' + cMax.toLocaleString()) : '');
		var cPct = (cCount != null && cMax > 0) ? Math.min(100, (cCount / cMax) * 100) : 0;
		ui.connFill.style.width = Math.max(cPct > 0 ? 2 : 0, cPct).toFixed(1) + '%';
		ui.connFill.className = 'mf-bar-fill ' + (cPct >= 85 ? 'mf-bar-danger' : (cPct >= 65 ? 'mf-bar-warn' : 'mf-bar-down'));
		setText(ui.connPct, cPct < 1 && cPct > 0 ? cPct.toFixed(1) + '%' : Math.round(cPct) + '%');

		// KPI: Today's total traffic (received + sent)
		var todayDaily = (s.traffic_stats && s.traffic_stats.daily) || [];
		var todayRx = 0;
		var todayTx = 0;
		var todayKnown = false;
		if (todayDaily.length) {
			var todayPair = todayDaily[todayDaily.length - 1] || [0, 0];
			todayRx = +todayPair[0] || 0;
			todayTx = +todayPair[1] || 0;
			todayKnown = true;
		} else if (s.accounting && s.accounting.today) {
			Object.keys(s.accounting.today).forEach(function(mac) {
				var tt = s.accounting.today[mac] || {};
				todayRx += +tt.rx || 0;
				todayTx += +tt.tx || 0;
				todayKnown = true;
			});
		}
		if (todayKnown) {
			var totalP = formatTrafficParts(todayRx + todayTx);
			setText(ui.todayNum, totalP.num);
			setText(ui.todayUnit, totalP.unit);
			setText(ui.todayV4, 'IPv4流量：—');
			setText(ui.todayV6, 'IPv6流量：—');
			var split = (s.traffic_stats && s.traffic_stats.today_split) || null;
			if (split && split.v4 != null && split.v6 != null) {
				setText(ui.todayV4, 'IPv4流量：' + core.bytes(+split.v4 || 0));
				setText(ui.todayV6, 'IPv6流量：' + core.bytes(+split.v6 || 0));
			}
			setText(ui.todayUp, '上行流量：' + core.bytes(todayTx));
			setText(ui.todayDown, '下行流量：' + core.bytes(todayRx));
			ui.todayCard.title = '今日累计总流量 ' + core.bytes(todayRx + todayTx) +
				'（下行 ' + core.bytes(todayRx) + '，上行 ' + core.bytes(todayTx) +
				(split && split.v4 != null ? '；IPv4 ' + core.bytes(+split.v4 || 0) + '，IPv6 ' + core.bytes(+split.v6 || 0) : '') + '）';
		} else {
			setText(ui.todayNum, '—');
			setText(ui.todayUnit, '');
			setText(ui.todayV4, 'IPv4流量：—');
			setText(ui.todayV6, 'IPv6流量：—');
			setText(ui.todayUp, '上行流量：—');
			setText(ui.todayDown, '下行流量：—');
			ui.todayCard.removeAttribute('title');
		}

		renderTrafficChart();

		// Hardware ports full-width bar
		updatePorts(s.ports);

		// DHCP leases (read-only Argon-style list)
		updateDhcpLeases(s.dhcp_leases);

		// Device info: hardware / platform / software version / kernel version
		var boardInfo = s.board || {};
		var relInfo = boardInfo.release;
		var relDesc = '';
		var relDist = '';
		if (typeof relInfo === 'string') {
			relDesc = relInfo;
		} else if (relInfo && typeof relInfo === 'object') {
			relDist = relInfo.distribution || '';
			relDesc = relInfo.description || ((relDist + ' ' + (relInfo.version || '') + ' ' + (relInfo.revision || '')).trim());
		}
		relDist = boardInfo.distribution || relDist || (relDesc.split(/\s+/)[0] || '');
		var platformText = boardInfo.target || boardInfo.platform || boardInfo.system || '';
		setText(ui.devHostEl, boardInfo.hostname || '—');
		setText(ui.devModelEl, boardInfo.model || '—');
		setText(ui.devArchEl, boardInfo.arch || '—');
		setText(ui.devTargetEl, platformText || '—');
		setText(ui.devFirmwareEl, relDesc || '—');
		setText(ui.devKernelEl, boardInfo.kernel || '—');
		ui.devHostEl.title = boardInfo.hostname ? ('系统主机名 · 型号: ' + (boardInfo.board_name || boardInfo.model || '—')) : '';
		ui.devModelEl.title = boardInfo.board_name
			? (boardInfo.board_name + (boardInfo.system ? ' · ' + boardInfo.system : ''))
			: (boardInfo.system || '');
		ui.devArchEl.title = boardInfo.arch ? ('软件架构（DISTRIB_ARCH）: ' + boardInfo.arch) : '';
		ui.devTargetEl.title = [
			boardInfo.target ? ('目标平台: ' + boardInfo.target) : '',
			boardInfo.system ? ('CPU: ' + boardInfo.system) : ''
		].filter(Boolean).join(' · ');
		ui.devFirmwareEl.title = relDesc || '';
		ui.devKernelEl.title = boardInfo.kernel ? ('Linux ' + boardInfo.kernel) : '';

		if (relDist) {
			setText(ui.devDistText, relDist);
			ui.devDistPill.style.display = '';
		} else {
			ui.devDistPill.style.display = 'none';
		}

		// Clients (Online & Offline)
		var acc = s.accounting || {};
		var periodLabel = acc.period || '本月';
		setText(ui.periodBtnMonth, periodLabel);
		ui.periodBtnMonth.classList.toggle('is-active', trafficPeriodMode === 'period');
		ui.periodBtnToday.classList.toggle('is-active', trafficPeriodMode === 'today');
		setText(ui.totalColTh, (trafficPeriodMode === 'today' ? '今日' : periodLabel) + '流量');

		var totals = acc.totals || {};
		var todayTotals = acc.today || {};
		var dailyDates = (acc.daily && acc.daily.dates) || [];
		var dailyByMac = (acc.daily && acc.daily.by_mac) || {};
		var deviceRates = resolveDeviceRates(s);

		function wrapClientItem(client, isOff) {
			var t = totals[client.mac];
			var todayT = todayTotals[client.mac] || { rx: 0, tx: 0 };
			var r = isOff ? {} : (deviceRates[client.mac] || {});
			return {
				client: client,
				t: t,
				todayT: todayT,
				nowSec: s.time,
				periodLabel: periodLabel,
				dailyDates: dailyDates,
				dailySeries: dailyByMac[client.mac] || [],
				rx: r.rx,
				tx: r.tx,
				history: r.h || []
			};
		}

		function itemTrafficBytes(item) {
			return trafficPeriodMode === 'today'
				? (item.todayT.rx + item.todayT.tx)
				: (item.t ? (item.t.rx + item.t.tx) : 0);
		}
		function compareClientName(a, b) {
			var na = String((a.client && a.client.name) || '').toLowerCase();
			var nb = String((b.client && b.client.name) || '').toLowerCase();
			if (na !== nb) return na < nb ? -1 : 1;
			var ia = String((a.client && a.client.ip) || '');
			var ib = String((b.client && b.client.ip) || '');
			return ia < ib ? -1 : (ia > ib ? 1 : 0);
		}
		function ipv4Rank(ip) {
			var m = String(ip || '').match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
			if (!m)
				return null;
			var p0 = Number(m[1]), p1 = Number(m[2]), p2 = Number(m[3]), p3 = Number(m[4]);
			if (p0 > 255 || p1 > 255 || p2 > 255 || p3 > 255)
				return null;
			return p0 * 16777216 + p1 * 65536 + p2 * 256 + p3;
		}
		function compareClientIp(a, b) {
			var ia = String((a.client && a.client.ip) || '');
			var ib = String((b.client && b.client.ip) || '');
			var va = ipv4Rank(ia);
			var vb = ipv4Rank(ib);
			if (va != null && vb != null && va !== vb)
				return va - vb;
			if (va != null && vb == null)
				return -1;
			if (va == null && vb != null)
				return 1;
			if (ia !== ib)
				return ia < ib ? -1 : 1;
			return compareClientName(a, b);
		}

		// #36: Sort modes (rate with 10 KB/s idle anti-jitter floor, traffic, or fixed name)
		var IDLE_RATE_FLOOR = 10240;
		var onlineList = (s.clients || []).map(function(c) { return wrapClientItem(c, false); }).sort(function(a, b) {
			if (clientSortMode === 'name')
				return compareClientName(a, b);
			if (clientSortMode === 'ip')
				return compareClientIp(a, b);
			if (clientSortMode === 'traffic') {
				var td = itemTrafficBytes(b) - itemTrafficBytes(a);
				return td !== 0 ? td : compareClientName(a, b);
			}
			var ra = (a.rx || 0) + (a.tx || 0);
			var rb = (b.rx || 0) + (b.tx || 0);
			var effA = ra >= IDLE_RATE_FLOOR ? ra : 0;
			var effB = rb >= IDLE_RATE_FLOOR ? rb : 0;
			if (effB !== effA)
				return effB - effA;
			var diffT = itemTrafficBytes(b) - itemTrafficBytes(a);
			return diffT !== 0 ? diffT : compareClientName(a, b);
		});

		var offlineList = (s.offline_clients || []).map(function(c) { return wrapClientItem(c, true); });
		allDeviceList = onlineList.concat(offlineList);

		setText(ui.tabOnlineBtn, '在线 ' + onlineList.length);
		setText(ui.tabOfflineBtn, '离线 ' + offlineList.length);
		ui.tabOnlineBtn.classList.toggle('is-active', clientTabMode === 'online');
		ui.tabOfflineBtn.classList.toggle('is-active', clientTabMode === 'offline');
		Object.keys(ui.sortBtns).forEach(function(k) {
			ui.sortBtns[k].btn.classList.toggle('is-active', clientSortMode === k);
		});
		if (ui.sortBtns[clientSortMode])
			setText(ui.sortLabelEl, ui.sortBtns[clientSortMode].shortLabel);

		var isOfflineTab = clientTabMode === 'offline';
		ui.sortWrap.style.display = isOfflineTab ? 'none' : '';
		var activeList = isOfflineTab ? offlineList : onlineList;
		if (!isOfflineTab && wifiFilter) {
			activeList = onlineList.filter(function(item) {
				var w = item.client && item.client.wireless;
				if (!w) return false;
				if (wifiFilter.device && w.device)
					return w.device === wifiFilter.device;
				if (wifiFilter.ssid && w.ssid)
					return w.ssid === wifiFilter.ssid && (!wifiFilter.band || w.band === wifiFilter.band);
				return !wifiFilter.band || w.band === wifiFilter.band;
			});
			var wfBand = wifiFilter.band === '6 GHz' ? '6G' : (wifiFilter.band === '5 GHz' ? '5G' : '2.4G');
			setText(ui.wifiFilterText, '当前仅显示连入 ' + (wifiFilter.ssid || wifiFilter.device) + ' (' + wfBand + ') 的 ' + activeList.length + ' 台设备');
			ui.wifiFilterBar.style.display = '';
		} else {
			ui.wifiFilterBar.style.display = 'none';
		}
		var acctAvail = !!(s.accounting && s.accounting.available);
		updateDevicesTable(activeList, isOfflineTab, s.time, acctAvail);
		setText(ui.emptyClientsEl, isOfflineTab ? '暂无离线客户端记录' : (wifiFilter ? '该无线网络下暂无在线设备' : '暂无在线客户端'));
		ui.emptyClientsEl.style.display = activeList.length ? 'none' : '';
		ui.nlbwNoticeEl.style.display = (s.accounting && s.accounting.available) ? 'none' : '';

		// Router hardware status
		var prev = s._previous || null;
		var cpuVal = core.cpu(s.cpu, prev && prev.cpu);
		if (cpuVal == null && s.cpu_percent != null)
			cpuVal = s.cpu_percent;
		setText(ui.cpuPctEl, cpuVal == null ? '—' : cpuVal.toFixed(0) + '%');
		var activeSegs = cpuVal == null ? 0 : Math.max(cpuVal > 0 ? 1 : 0, Math.round((cpuVal / 100) * ui.cpuSegs.length));
		var cpuTone = cpuVal >= 80 ? 'danger' : (cpuVal >= 60 ? 'warn' : 'down');
		ui.cpuSegs.forEach(function(seg, idx) {
			seg.className = 'mf-cpu-seg' + (idx < activeSegs ? (' is-on tone-' + cpuTone) : '');
		});
		var cpuSpecParts = [];
		if (s.cpu_cores) cpuSpecParts.push(s.cpu_cores + ' 核');
		if (s.cpu_freq_mhz) {
			cpuSpecParts.push(s.cpu_freq_mhz >= 1000
				? (s.cpu_freq_mhz / 1000).toFixed(1) + ' GHz'
				: s.cpu_freq_mhz + ' MHz');
		}
		setText(ui.cpuSpecEl, cpuSpecParts.join(' · ') || '—');

		function formatUsedTotal(used, total) {
			if (used == null || total == null)
				return '—';
			var uStr = core.bytes(used);
			var tStr = core.bytes(total);
			var um = /^([0-9.]+)\s*(\S+)$/.exec(uStr);
			var tm = /^([0-9.]+)\s*(\S+)$/.exec(tStr);
			if (um && tm && um[2] === tm[2])
				return um[1] + ' / ' + tm[1] + ' ' + tm[2];
			return uStr + ' / ' + tStr;
		}

		var memory = s.memory || {};
		var memAvail = memory.available == null ? memory.free : memory.available;
		var memUsedBytes = memory.total && memAvail != null ? Math.max(0, memory.total - memAvail) : null;
		var memPct = (memory.total && memUsedBytes != null) ? (memUsedBytes / memory.total) * 100 : null;
		setText(ui.memPctEl, memPct == null ? '—' : memPct.toFixed(0) + '%');
		ui.memBarFill.style.width = memPct == null ? '0%' : Math.min(100, memPct).toFixed(1) + '%';
		ui.memBarFill.className = 'mf-bar-fill ' + (memPct >= 85 ? 'mf-bar-danger' : (memPct >= 70 ? 'mf-bar-warn' : 'mf-bar-down'));
		setText(ui.memDetailEl, formatUsedTotal(memUsedBytes, memory.total));
		if (memUsedBytes != null && memory.total)
			ui.memDetailEl.title = '已用 ' + core.bytes(memUsedBytes) + ' · 可用 ' + core.bytes(memAvail) + ' · 总计 ' + core.bytes(memory.total);

		var storage = s.storage;
		var availBytes = storage ? storage.bavail * storage.frsize : null;
		var totalBytes = (storage && storage.btotal) ? storage.btotal * storage.frsize : null;
		var usedStorageBytes = (totalBytes != null && availBytes != null) ? Math.max(0, totalBytes - availBytes) : null;
		var storageLow = availBytes != null && availBytes < 2 * 1048576;
		var usedStoragePct = (totalBytes && usedStorageBytes != null)
			? Math.min(100, Math.max(2, (usedStorageBytes / totalBytes) * 100))
			: null;
		setText(ui.storagePctEl, usedStoragePct != null ? usedStoragePct.toFixed(0) + '%' : '—');
		ui.storageFill.style.width = usedStoragePct != null ? usedStoragePct.toFixed(1) + '%' : '0%';
		ui.storageFill.className = 'mf-bar-fill ' + (storageLow ? 'mf-bar-danger' : (usedStoragePct >= 80 ? 'mf-bar-warn' : 'mf-bar-down'));
		var storageText = (usedStorageBytes != null && totalBytes)
			? (formatUsedTotal(usedStorageBytes, totalBytes) + (storageLow ? ' (空间不足)' : ''))
			: (availBytes != null ? ('剩余 ' + core.bytes(availBytes)) : '—');
		setText(ui.storageValEl, storageText);
		ui.storageValEl.className = 'mf-note mf-hw-right' + (storageLow ? ' is-warn' : '');
		if (usedStorageBytes != null && totalBytes)
			ui.storageValEl.title = '已用 ' + core.bytes(usedStorageBytes) + ' · 剩余 ' + core.bytes(availBytes) + ' · 总计 ' + core.bytes(totalBytes);

		// Extended storage partition (e.g. /mnt/mmcblk0p27); row stays hidden unless mounted
		var st2 = s.storage_extra;
		if (st2 && st2.total > 0) {
			var exTotal = st2.total * 1024;
			var exAvail = (st2.avail != null ? st2.avail : 0) * 1024;
			var exUsed = Math.max(0, exTotal - exAvail);
			var exPct = st2.used_pct != null ? st2.used_pct : Math.min(100, (exUsed / exTotal) * 100);
			setText(ui.storage2PctEl, Math.round(exPct) + '%');
			ui.storage2Fill.style.width = Math.max(2, Math.min(100, exPct)).toFixed(1) + '%';
			ui.storage2Fill.className = 'mf-bar-fill ' + (exPct >= 85 ? 'mf-bar-danger' : (exPct >= 80 ? 'mf-bar-warn' : 'mf-bar-down'));
			setText(ui.storage2ValEl, formatUsedTotal(exUsed, exTotal));
			ui.storage2ValEl.title = st2.mount + ' · 已用 ' + core.bytes(exUsed) + ' · 剩余 ' + core.bytes(exAvail) + ' · 总计 ' + core.bytes(exTotal);
			ui.hwStorage2Row.style.display = '';
		} else {
			ui.hwStorage2Row.style.display = 'none';
		}

		// Temperature display: 'grid' (default classic 2-col) or 'stack' (B-mode aligned with CPU/Mem/Storage)
		var tempLayout = (s.settings && s.settings.temp_layout === 'stack') ? 'stack' : 'grid';
		var temps = s.temperatures || { cpu: s.temperature, wifi: null, wifi_details: [], nss_details: [] };
		var tempNodes = [];
		function makeTempGauge(gridLabel, stackLabel, val, tip) {
			var lvl = val >= 75 ? 'danger' : (val >= 62 ? 'warn' : 'ok');
			var pct = Math.max(8, Math.min(100, ((val - 20) / 70) * 100));
			var fill = el('div', 'mf-temp-fill');
			fill.style.clipPath = 'inset(0 ' + (100 - pct).toFixed(1) + '% 0 0 round 999px)';
			var gauge;
			if (tempLayout === 'stack') {
				gauge = add(el('div', 'mf-temp-gauge tone-' + lvl), [
					el('strong', 'mf-temp-v', val.toFixed(1) + '℃'),
					add(el('div', 'mf-temp-track'), [fill]),
					el('span', 'mf-temp-k', stackLabel)
				]);
			} else {
				gauge = add(el('div', 'mf-temp-gauge tone-' + lvl), [
					add(el('div', 'mf-temp-g-head'), [
						el('span', 'mf-temp-k', gridLabel),
						el('strong', 'mf-temp-v', val.toFixed(1) + '℃')
					]),
					add(el('div', 'mf-temp-track'), [fill])
				]);
			}
			if (tip) gauge.title = tip;
			return gauge;
		}
		if (temps.cpu != null)
			tempNodes.push(makeTempGauge('CPU', 'CPU 核心', temps.cpu, 'CPU 传感器温度（健康区间 < 62℃）'));
		if (temps.wifi != null) {
			var wifiDetails = (temps.wifi_details || []).filter(function(d) {
				return d && typeof d.temp === 'number' && Number.isFinite(d.temp);
			});
			if (wifiDetails.length) {
				wifiDetails.forEach(function(d, idx) {
					var hasBand = d.band && d.band !== 'Wi-Fi';
					var gridLabel = hasBand ? d.band : (wifiDetails.length > 1 ? ('Wi-Fi ' + (idx + 1)) : 'Wi-Fi');
					var stackLabel = hasBand ? d.band : (wifiDetails.length > 1 ? ('Wi-Fi ' + (idx + 1)) : 'Wi-Fi 射频');
					tempNodes.push(makeTempGauge(gridLabel, stackLabel, d.temp, gridLabel + ': ' + d.temp.toFixed(1) + '℃ · 无线射频芯片温度'));
				});
			} else {
				tempNodes.push(makeTempGauge('Wi-Fi', 'Wi-Fi 射频', temps.wifi, '无线射频芯片温度'));
			}
		} else if (temps.pon != null) {
			tempNodes.push(makeTempGauge('光模块', '光模块温度', temps.pon, 'PON 光模块传感器温度（健康区间 < 65℃）'));
		}
		// NSS/PPE coprocessor temperature gauges removed by request (v22)
		if (!tempNodes.length)
			tempNodes.push(el('span', 'mf-note', '此设备未提供温度'));
		ui.hwCard.classList.toggle('is-temp-stack', tempLayout === 'stack');
		ui.tempGrid.className = 'mf-temp-grid' + (tempLayout === 'stack' ? ' is-stack' : (tempNodes.length <= 1 ? ' is-single' : ''));
		// Keep all temperature gauges on a single row in grid mode (columns = gauge count)
		if (tempLayout === 'stack')
			ui.tempGrid.style.removeProperty('--mf-temp-cols');
		else
			ui.tempGrid.style.setProperty('--mf-temp-cols', String(tempNodes.length));
		ui.tempGrid.replaceChildren.apply(ui.tempGrid, tempNodes);

		// 3-column Acceleration, Congestion Control & FullCone status tiles (hw=green, sw/sfe=yellow, off=dashed gray)
		var feat = s.features || {};
		function makeFeatTile(title, valueText, stateCls, tip) {
			var tile = add(el('div', 'mf-feat-tile ' + stateCls), [
				el('span', 'mf-feat-k', title),
				add(el('div', 'mf-feat-v-row'), [
					el('i', 'mf-feat-dot'),
					el('span', 'mf-feat-v', valueText)
				])
			]);
			if (tip) tile.title = tip;
			return tile;
		}
		var off = feat.offload || {};
		var offLabelMap = { hw: '硬件加速', sfe: 'SFE 加速', sw: '软件卸载' };
		var offText = off.enabled ? (off.label || offLabelMap[off.mode] || '已开启') : '已关闭';
		var offCls = !off.enabled ? 'is-off' : (off.mode === 'hw' ? 'is-on' : 'is-warn');
		var cca = feat.congestion || {};
		var ccaAlgoRaw = cca.algo ? String(cca.algo).toLowerCase() : '';
		var ccaAlgo = ccaAlgoRaw ? ccaAlgoRaw.toUpperCase() : '未检测';
		var ccaText = cca.enabled ? (ccaAlgo + ' 加速') : (ccaAlgoRaw ? (ccaAlgo + ' 默认') : '未检测');
		var ccaCls = cca.enabled ? 'is-on' : (ccaAlgoRaw === 'cubic' ? 'is-info' : 'is-off');
		var fc = feat.fullcone || {};
		var fcOn = !!fc.enabled;
		var fcText = fcOn ? (
			fc.provider === 'flowcone' ? 'FlowCone' :
			fc.provider === 'einat' ? 'Einat' :
			'已开启') : '已关闭';
		var fcTip = fcOn ? (
			fc.provider === 'flowcone' ? 'FlowCone eBPF 全锥形 NAT 已开启' :
			fc.provider === 'einat' ? 'Einat eBPF 全锥形 NAT 已开启' :
			'全锥形 NAT 已开启') : '全锥形 NAT 当前已关闭';

		// PPE (hardware flowtable) & NSS (Wi-Fi co-processor) engine status rows
		var engines = s.offload_engines || {};
		var ppeEng = engines.ppe || {};
		var nssEng = engines.nss || {};
		var hwOffloadOn = !!(off.enabled && off.mode === 'hw');
		function updateEngineRow(rowEl, stateEl, fillEl, detailEl, opts) {
			rowEl.classList.toggle('is-on', !!opts.on);
			rowEl.classList.toggle('is-off', !opts.on);
			setText(stateEl, opts.state);
			var pct = (opts.used != null && opts.cap > 0) ? Math.max(0, Math.min(100, (opts.used / opts.cap) * 100)) : 0;
			fillEl.style.width = pct > 0 ? Math.max(2, pct).toFixed(1) + '%' : '0%';
			fillEl.className = 'mf-bar-fill ' + (pct >= 85 ? 'mf-bar-danger' : (pct >= 60 ? 'mf-bar-warn' : 'mf-bar-down'));
			setText(detailEl, opts.detail || '—');
			rowEl.title = opts.tip || '';
		}
		if (ppeEng.present) {
			ui.hwPpeRow.style.display = '';
			var ppeUsed = ppeEng.active != null ? ppeEng.active : 0;
			var ppeCap = ppeEng.capacity || 0;
			var ppeV4 = ppeEng.active_v4 != null ? ppeEng.active_v4 : 0;
			var ppeV6 = ppeEng.active_v6 != null ? ppeEng.active_v6 : 0;
			var ppeOn = !!(ppeEng.enabled || hwOffloadOn || ppeUsed > 0);
			updateEngineRow(ui.hwPpeRow, ui.ppeStateEl, ui.ppeBarFill, ui.ppeDetailEl, {
				on: ppeOn,
				state: ppeOn ? '已启用' : '已就绪',
				used: ppeUsed,
				cap: ppeCap,
				detail: ppeCap > 0 ? ('活动 ' + ppeUsed + ' / ' + ppeCap) : (ppeUsed > 0 ? ('活动 ' + ppeUsed) : '—'),
				tip: 'PPE 硬件流表' + (ppeOn ? '（已启用）' : '（已就绪，未启用硬件流量卸载）') +
					' · IPv4 ' + ppeV4 + ' · IPv6 ' + ppeV6 +
					(ppeCap ? ' · 容量 ' + ppeCap : '') +
					(ppeEng.offloaded != null ? ' · 累计卸载 ' + ppeEng.offloaded + ' 条' : '') +
					(ppeEng.xmit_drop ? ' · 丢弃 ' + ppeEng.xmit_drop : '')
			});
		} else {
			// No PPE engine on this device: keep the row hidden entirely
			ui.hwPpeRow.style.display = 'none';
		}
		if (nssEng.present) {
			ui.hwNssRow.style.display = '';
			var nssV4 = nssEng.flows_v4 != null ? nssEng.flows_v4 : 0;
			var nssV6 = nssEng.flows_v6 != null ? nssEng.flows_v6 : 0;
			var nssUsed = nssEng.flows_total != null ? nssEng.flows_total : (nssV4 + nssV6);
			var nssCap = nssEng.flows_capacity || 0;
			var nssOn = !!nssEng.ready;
			updateEngineRow(ui.hwNssRow, ui.nssStateEl, ui.nssBarFill, ui.nssDetailEl, {
				on: nssOn,
				state: nssOn ? '已启动' : (nssEng.boot ? '启动中' : '未就绪'),
				used: nssUsed,
				cap: nssCap,
				detail: nssCap > 0 ? ('流表 ' + nssUsed + ' / ' + nssCap) : (nssUsed > 0 ? ('流表 ' + nssUsed) : '—'),
				tip: 'NSS Wi-Fi 协处理器' + (nssOn ? '（已就绪）' : '（未就绪）') +
					' · vdev ' + (nssEng.vdevs != null ? nssEng.vdevs : 0) +
					' · Wi-Fi 客户端 ' + (nssEng.peers != null ? nssEng.peers : 0) +
					' · IPv4 流 ' + nssV4 + ' · IPv6 流 ' + nssV6 +
					(nssEng.vdev_errors ? ' · 异常 ' + nssEng.vdev_errors : '')
			});
		} else {
			// No NSS coprocessor on this device: keep the row hidden entirely
			ui.hwNssRow.style.display = 'none';
		}

		ui.featuresWrap.replaceChildren(
			makeFeatTile('流量加速', offText, offCls, off.mode === 'hw' ? ('已开启' + offText + '（最佳性能）') : (off.enabled ? ('当前为' + (off.label || offText) + '（软件加速，未开启硬件加速）') : '未开启硬件加速、SFE 或软件流量卸载')),
			makeFeatTile('拥塞控制', ccaText, ccaCls, cca.enabled ? ('已启用 ' + ccaAlgo + ' TCP 拥塞控制算法') : (ccaAlgoRaw ? ('当前使用内核默认算法 ' + ccaAlgo + '，未开启 BBR') : '未检测到 TCP 拥塞控制算法')),
			makeFeatTile('FullCone NAT', fcText, fcOn ? 'is-on' : 'is-off', fcTip)
		);
		ui.featuresWrap.style.display = '';

		updateRadios(s.radios);
	}

	function schedule(ms) {
		clearTimeout(timer);
		if (!stopped)
			timer = setTimeout(tick, ms);
	}

	async function tick() {
		if (stopped || busy)
			return;
		if (document.hidden) {
			schedule(5000);
			return;
		}
		busy = true;
		var myEpoch = settingsEpoch;
		var t0 = Date.now();
		try {
			var askHistory = needHistory;
			var s = await api.snapshot(askHistory);
			if (myEpoch !== settingsEpoch)
				return;
			if (!s || !s.board || !s.wan)
				throw Error('数据接口不可用');
			errorText = '';
			s._previous = last;
			updateView(s);
			last = Object.assign({}, s, { _previous: null, history: null });
			lastTickTime = s.time || Math.floor(Date.now() / 1000);
			if (first && window.location && window.location.hash === '#settings') {
				if (window.history && window.history.replaceState)
					window.history.replaceState(null, '', window.location.pathname + window.location.search);
				if (settingsModal)
					settingsModal.open();
			}
			first = false;
		} catch (e) {
			if (myEpoch !== settingsEpoch)
				return;
			errorText = '数据更新失败：' + (e.message || e);
			if (latest) {
				updateView(latest);
			} else {
				root.replaceChildren(el('div', 'mf-notice warn', errorText));
			}
		} 		finally {
			busy = false;
			// Realtime rate views (5m/15m) poll every 3s to cut CPU cost; other
			// views keep the 1s cycle for the client table & status rows.
			var base = (trafficView === '5m' || trafficView === '15m') ? 3000 : 1000;
			var elapsed = Math.max(0, Date.now() - t0);
			var nextMs = Math.max(200, Math.min(5000, base - elapsed));
			schedule(myEpoch !== settingsEpoch ? 80 : nextMs);
		}
	}

	root.appendChild(el('p', 'mf-note', '正在读取路由器数据…'));
	tick();
	return cleanup;
}

return baseclass.extend({ mount: mount });
