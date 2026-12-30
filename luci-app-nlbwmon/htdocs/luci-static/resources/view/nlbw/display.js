'use strict';
'require view';
'require network';
'require request';
'require fs';
'require ui';
'require dom';
'require uci';

/* global Chart -- set up by nlbw.chart.min.js, which render() loads */

/* Okabe-Ito colour blind safe qualitative palette (minus its black entry,
 * which would be a poor choice on the dark theme). Its colours are clearly
 * distinguishable for most forms of colour blindness and are also a
 * solid choice for everyone else. They will be re-used sequentially,
 * which is standard practice for pie charts.
 * See https://jfly.uni-koeln.de/color/ */
const chartColors = [
	'#e69f00', '#56b4e9', '#009e73', '#f0e442',
	'#0072b2', '#d55e00', '#cc79a7'
];

/* We calculate the highlight colour for the table rows by appending an
 * alpha channel to the segment colour, 0x59 translating to approx 35%
 * opacity. */
const chartRowAlpha = '59';

const chartRegistry = {};
let trafficPeriods = [];
let trafficData = { columns: [], data: [] };
let todayTraffic = null;
let todayBaseline = null;
let lastSeenData = null;
let dailyHistory = null;

/* 每日汇总柱状图（独立页签「流量汇总」，位于「流量分布」页签之前）：
 * - 数据来自 /usr/libexec/nlbwmon-action daily-history（最多保留 180 天）；
 *   页签内六张同款柱状图：总流量 / IPv4流量 / IPv6流量 /
 *   连接 / 协议 / 在线主机；
 * - 「显示范围」切换（最近 30 天 / 最近 90 天 / 最近 180 天）六张图共用；无论查看多少天，
 *   一屏最多只显示 30 天，更早的数据通过左右滑动查看；
 * - 纵轴从 0 开始：总流量 / IPv4 流量 / 协议流量 / IPv6 流量 / 连接图 / 在线主机图
 *   按最大值自动取整（1/2/5×10^n）分格；
 * - 柱子颜色按当日各主机在对应指标里的占比堆叠分段：只统计数据表里显示的主机（静态租约白名单口径），
 *   每段用该主机的固定色（整体统一 65% 不透明度）；
 *   流量图按各主机流量占比、连接图按各主机连接数占比；
 *   协议图按当日各协议流量占比堆叠分段、按当日流量降序（上少下多，与其余柱状图一致），
 *   用协议固定色（与「应用层协议」页签协议行配色一致，颜色不随分段位置变化）；
 *   在线主机按首次确认的无线、有线 MAC 分别计数，未确认或冲突的记录用灰色表示；
 *   分别用固定色 HOST_ACCESS_WIFI_COLOR / HOST_ACCESS_WIRED_COLOR；
 *   没有无线信息的历史天（旧数据）仍整柱单色，按日期取 DAY_COLORS 中的彩色（30 天循环一次）；
 *   柱状图分段的主机固定色与「流量分布」表整行底色一一对应：按主机 IP 从小到大（静态租约按租约顺序）
 *   依次取 HOST_COLORS 的 60 种颜色（同一主机永远同色、60 色循环，未在主机表显示的 MAC / 历史残留排在其后），
 *   协议分段色与「应用层协议」表行序号一一对应，保证信息汇总页与后面三张表颜色对应；
 *   「流量分布」「IPv6」两张表整行底色按主机固定色（静态租约按租约顺序、其余按 IP 从小到大，同主机同色），
 *   「应用层协议」表每行颜色与「流量分布」表逐行一致；
 *   旧历史没有分主机明细（或连接明细/协议流量明细）时退化为按主 Host 整柱单色或显示 '-'；柱顶为圆角（半径 6px）。
 * - 柱顶上方单行标注（流量图 / 协议图只显示日流量，连接图只显示日连接数、
 *   在线主机图只显示日主机数），X 轴下方 MM/DD；
 *   全屏（≥1200px）按 2 列 × 3 行排布：第一行「总流量 / 在线主机」、
 *   第二行「IPv4流量 / IPv6流量」、第三行「连接 / 协议」；
 *   单列按实际天数均分，最多一屏 30 天；密集时旋转标签避免重叠。 */
const DAILY_MAX_DAYS = 180;
const DAILY_DEFAULT_DAYS = 30;
const DAILY_MIN_SLOT = 18; /* 极窄窗口保留可读间距，允许横向滚动 */
const DAILY_MIN_CELL_H = 44; /* 每格至少 44px */
/* 固定配色板（60 色循环）：按黄金角 137.508° 分布（起始色相 12°、饱和度 0.64、亮度 0.5），相邻色差明显。
 * - 「流量分布」「IPv6」表整行底色：按主机固定色（buildHostColorMap），
 *   静态租约按租约配置顺序、其余按 IP 地址从小到大依次取色，60 色循环，同一主机永远同色；
 * - 「应用层协议」表整行底色：第 i 行与「流量分布」表第 i 行同色；
 * - 每日柱状图分段：主机分段与「流量分布」同主机同色，协议分段与「应用层协议」表同协议行同色。 */
const HOST_COLORS = [
	'#d14f2e', '#2ed17e', '#ae2ed1', '#c5d12e', '#2e95d1', '#d12e66',
	'#36d12e', '#552ed1', '#d1852e', '#2ed1b5', '#d12ebe', '#8ed12e',
	'#2e5fd1', '#d12e2f', '#2ed15c', '#8c2ed1', '#d1bc2e', '#2eb7d1',
	'#d12e87', '#58d12e', '#342ed1', '#d1632e', '#2ed193', '#c32ed1',
	'#b0d12e', '#2e80d1', '#d12e51', '#2ed13b', '#6a2ed1', '#d19a2e',
	'#2ed1ca', '#d12ea9', '#79d12e', '#2e4ad1', '#d1422e', '#2ed171',
	'#a12ed1', '#d1d12e', '#2ea2d1', '#d12e72', '#43d12e', '#492ed1',
	'#d1782e', '#2ed1a8', '#d12ecb', '#9bd12e', '#2e6bd1', '#d12e3c',
	'#2ed150', '#7f2ed1', '#d1af2e', '#2ec4d1', '#d12e94', '#65d12e',
	'#2e35d1', '#d1572e', '#2ed186', '#b62ed1', '#bdd12e', '#2e8dd1'
];
const HOST_UNKNOWN_COLOR = '#8a94a6'; /* 未匹配到主机（无 MAC / 旧数据）时的中性色 */
const HOST_FILL_OPACITY = 0.65; /* 无分段整柱单色时的 65% 不透明度 */
const HOST_ROW_ALPHA = 'a6';   /* 65% 不透明度：颜色 + 0xa6（166/255 = 65%），表格整行与柱状图分段统一 */

/* 给 6 位十六进制色追加 65% alpha，使其与三张表整行底色（HOST_COLORS[i] + 'a6'）完全一致 */
function withRowAlpha(color) {
	return (typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color))
		? color + HOST_ROW_ALPHA
		: color;
}

/* 取某主机的整行底色（IP / 静态租约顺序固定色 + 65% alpha）；无映射返回空串 */
function hostRowColorOf(hostColors, mac) {
	const c = hostColors[String(mac || '').toUpperCase()];
	return c ? (c + HOST_ROW_ALPHA) : '';
}

/* 在线主机柱色：30 色按黄金角分布，相邻日期色差明显，按日期序号模 30 循环一次
 * （仅用于没有无线/有线接入方式信息的历史天） */
const DAY_COLORS = (function() {
	const arr = [];

	for (let i = 0; i < 30; i++)
		arr.push('hsl(' + Math.round((i * 137.508) % 360) + ', 72%, 50%)');

	return arr;
})();

/* 在线主机按接入方式堆叠的两段固定色（无线 / 有线） */
const HOST_ACCESS_WIFI_COLOR = '#2e95d1';
const HOST_ACCESS_WIRED_COLOR = '#d18a2e';

function dayColorOf(date) {
	const n = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
	return DAY_COLORS[((n % 30) + 30) % 30];
}

function ipv4Num(ip) {
	const m = String(ip || '').trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);

	if (!m)
		return null;

	let n = 0;

	for (let i = 1; i <= 4; i++) {
		const v = +m[i];

		if (v > 255)
			return null;

		n = n * 256 + v;
	}

	return n;
}

/* 建立 主机 MAC -> 固定颜色 的映射：按「静态租约按租约顺序，其余按 IP 地址从小到大」排序后
 * 依次取 HOST_COLORS（60 色循环）。同一主机在「流量分布」「IPv6」表和柱状图分段里永远同色，
 * 不随流量排序或页面刷新变化。
 * - 静态租约（staticLeases.order）按 /etc/config/dhcp 里 config host 段的先后顺序排在最前，
 *   同段里可按 IP 关联到多个 MAC，用租约序号作主键；
 * - 非租约主机（无静态租约时即全部主机）按 IPv4 数值从小到大排序，无 IPv4 按 MAC 字典序排后；
 * - 汇总口径与 renderHostData/query 完全一致（静态租约白名单 + 有流量 + MAC 非全零），
 *   再补进历史明细里当前周期无流量的白名单主机，保证历史分段也有稳定颜色。 */
function buildHostColorMap() {
	const all = {};         /* mac -> true */
	const ipOf = {};        /* mac -> 最小 IPv4 数值 */
	const leaseIpRank = {}; /* IPv4 数值 -> 静态租约序号（按 config host 顺序） */
	const leaseMacRank = {};/* mac -> 静态租约序号 */

	function note(mac, ip) {
		mac = String(mac || '').toUpperCase();

		if (!mac || mac === '00:00:00:00:00:00')
			return;

		all[mac] = true;

		const n = ipv4Num(ip);

		if (n !== null && (ipOf[mac] === undefined || n < ipOf[mac]))
			ipOf[mac] = n;
	}

	/* 静态租约顺序：租约段的 IP / MAC 都映射到同一个序号 */
	if (staticLeases && Array.isArray(staticLeases.order)) {
		staticLeases.order.forEach(function(entry, idx) {
			for (const ip of (entry.ip || [])) {
				const n = ipv4Num(ip);
				if (n !== null && leaseIpRank[n] === undefined)
					leaseIpRank[n] = idx;
			}
			for (const mac of (entry.mac || [])) {
				const m = String(mac).toUpperCase();
				if (m && m !== '00:00:00:00:00:00' && leaseMacRank[m] === undefined)
					leaseMacRank[m] = idx;
			}
		});
	}

	if (Array.isArray(trafficData.columns) && Array.isArray(trafficData.data)) {
		const cols = {};

		for (let i = 0; i < trafficData.columns.length; i++)
			cols[trafficData.columns[i]] = i;

		for (const r of trafficData.data) {
			if (!r)
				continue;

			const mac = String(r[cols.mac] || '').toUpperCase();

			if (!mac || mac === '00:00:00:00:00:00')
				continue;

			const bytes = (Number(r[cols.rx_bytes]) || 0) + (Number(r[cols.tx_bytes]) || 0);

			if (bytes <= 0)
				continue;

			if (!isStaticLeaseRecord(cols, r))
				continue;

			note(mac, cols.ip !== undefined ? r[cols.ip] : null);
		}
	}

	if (L.isObject(dailyHistory) && Array.isArray(dailyHistory.days)) {
		for (const it of dailyHistory.days) {
			if (!L.isObject(it) || !Array.isArray(it.breakdown))
				continue;

			for (const b of it.breakdown) {
				if (!Array.isArray(b) || b.length < 2)
					continue;

				const bmac = String(b[0] || '').toUpperCase();
				const bbytes = Math.max(0, Number(b[1]) || 0);

				if (bmac && bmac !== '00:00:00:00:00:00' && bbytes > 0 && leaseScopeAllowsMac(bmac))
					note(bmac, null);
			}
		}
	}

	const leaseRank = function(mac) {
		if (leaseMacRank[mac] !== undefined)
			return leaseMacRank[mac];
		/* 租约段里常只有 IP、没有 MAC，通过主机当前 IPv4 反查租约序号 */
		const n = ipOf[mac];
		if (n !== undefined && leaseIpRank[n] !== undefined)
			return leaseIpRank[n];
		return null;
	};

	const macs = Object.keys(all);

	macs.sort(function(a, b) {
		const ra = leaseRank(a), rb = leaseRank(b);
		const ha = ra !== null, hb = rb !== null;

		if (ha && hb) {
			if (ra !== rb)
				return ra - rb;
		}
		else if (ha !== hb) {
			return ha ? -1 : 1;
		}

		const ia = ipOf[a], ib = ipOf[b];
		const xa = ia !== undefined, xb = ib !== undefined;

		if (xa && xb && ia !== ib)
			return ia - ib;
		if (xa !== xb)
			return xa ? -1 : 1;

		return a < b ? -1 : (a > b ? 1 : 0);
	});

	const map = {};

	for (let i = 0; i < macs.length; i++)
		map[macs[i]] = HOST_COLORS[i % HOST_COLORS.length];

	return map;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
let dailyRange = DAILY_DEFAULT_DAYS;
let hostTableRowColors = []; /* 「流量分布」表行色序列，供「应用层协议」表逐行对齐 */

function svgNode(tag, attrs, text) {
	const el = document.createElementNS(SVG_NS, tag);

	for (const k in (attrs || {}))
		if (attrs[k] !== null && attrs[k] !== undefined)
			el.setAttribute(k, attrs[k]);

	if (text !== null && text !== undefined)
		el.textContent = text;

	return el;
}

function parseYmdDate(str) {
	const m = String(str || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

	if (!m)
		return null;

	const y = +m[1], mo = +m[2], d = +m[3];
	const date = new Date(y, mo - 1, d);

	if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d)
		return null;

	return date;
}

function ymdKeyOf(date) {
	const p = function(n) { return (n < 10 ? '0' : '') + n; };
	return date.getFullYear() + '-' + p(date.getMonth() + 1) + '-' + p(date.getDate());
}

function formatDailyBytes(bytes) {
	bytes = Number(bytes) || 0;

	if (bytes <= 0)
		return '0';

	/* 流量单位：KB / MB / GB / TB（1024 进制，保留两位小数） */
	const T = 1024 * 1024 * 1024 * 1024, G = 1024 * 1024 * 1024, M = 1024 * 1024, K = 1024;

	if (bytes >= T)
		return (bytes / T).toFixed(2) + 'TB';
	if (bytes >= G)
		return (bytes / G).toFixed(2) + 'GB';
	if (bytes >= M)
		return (bytes / M).toFixed(2) + 'MB';
	if (bytes >= K)
		return (bytes / K).toFixed(2) + 'KB';

	return Math.round(bytes) + 'B';
}

/* 连接数按 K（千）/ M（百万）/ B（十亿）缩写，保留两位小数；小于 1000 显示整数 */
function formatDailyConns(n) {
	n = Math.max(0, Math.floor(Number(n) || 0));

	if (n >= 1000000000)
		return (n / 1000000000).toFixed(2) + 'B';
	if (n >= 1000000)
		return (n / 1000000).toFixed(2) + 'M';
	if (n >= 1000)
		return (n / 1000).toFixed(2) + 'K';

	return String(n);
}

/* 取整刻度步长：把 raw 向上取到 1 / 2 / 5 × 10^n 中最小的不小于它的整数 */
function niceNumStep(raw) {
	if (!(raw > 0))
		return 1;

	const mag = Math.pow(10, Math.floor(Math.log10(raw)));
	const f = raw / mag;
	let n;

	if (f <= 1)
		n = 1;
	else if (f <= 2)
		n = 2;
	else if (f <= 5)
		n = 5;
	else
		n = 10;

	return Math.max(1, Math.round(n * mag));
}

/* 连接数 / 主机图纵轴刻度标签：1000 以上用 K / M / B 缩写并去掉多余小数（如 50K、1.5M） */
function formatCompactNum(n) {
	n = Math.max(0, Math.round(Number(n) || 0));

	function trim(v) {
		return String(Math.round(v * 10) / 10);
	}

	if (n >= 1000000000)
		return trim(n / 1000000000) + 'B';
	if (n >= 1000000)
		return trim(n / 1000000) + 'M';
	if (n >= 1000)
		return trim(n / 1000) + 'K';

	return String(n);
}

/* 服务端把每个 MAC 最近一次被观察到在线的时刻存成 Unix 时间戳；
 * 页面按本地时间显示成 YY/MM/DD HH:MM:SS（日期用斜杠、时间用冒号分隔）；
 * 超过 3 天（259200 秒）没有再连接的显示 `-`。 */
const LAST_SEEN_MAX_AGE = 3 * 86400;
function formatLastSeen(ts) {
	ts = Number(ts) || 0;
	if (ts <= 0)
		return '-';
	if (Date.now() / 1000 - ts > LAST_SEEN_MAX_AGE)
		return '-';
	const d = new Date(ts * 1000);
	const p = function(n) { return (n < 10 ? '0' : '') + n; };
	return p(d.getFullYear() % 100) + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' +
	       p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
let hostNames = {};
/* DHCP 静态租约白名单：{ ip: {...}, mac: {...}, count: n }。
 * null 表示一条都没配（或 uci / 配置文件都读不出来），这时不过滤，保持原样。 */
let staticLeases = null;
/* 没有静态租约时只在页面提示一次，免得以为统计坏了 */
let leaseHintShown = false;
/* 连通扩散后的口径：种子是租约里的 IP/MAC，同一台设备的多块网卡都并进来。 */
let leaseScope = null;
let leaseScopeHints = -1;

function isStaticLeaseRecord(columns, record) {
	if (!staticLeases)
		return true;

	const hints = Object.keys(hostInfo).length;

	/* hostInfo 是异步加载的，加载完要按新的 hints 重建一次口径 */
	if (!leaseScope || hints !== leaseScopeHints) {
		leaseScope = buildLeaseScope(columns);
		leaseScopeHints = hints;
	}

	const ip = record[columns.ip] ? String(record[columns.ip]).toLowerCase() : '';
	const mac = record[columns.mac] ? String(record[columns.mac]).toLowerCase() : '';

	return !!(leaseScope.ip[ip] || leaseScope.mac[mac]);
}

/* 从静态租约出发，把「同一台设备的其他网卡」一并纳入。
 *
 * nlbwmon 按 MAC 归属流量：一台机器既插网线又开无线（或手机用随机 MAC），
 * 静态租约里只会登记当次 DHCP 请求的那个 MAC，其余 MAC 的 IPv6 流量记在别的
 * MAC 名下，白名单匹配不上，表现就是「这台机器没有 IPv6 流量」；同一 IP 先后
 * 换过多块网卡时同理。
 *
 * 把流量记录里的 (ip, mac) 与 host hints 的 (ipv4/ipv6, mac) 当作二部图的边，
 * 以租约里的 IP/MAC 为种子做连通扩散，同一连通分量整体保留。 */
function buildLeaseScope(columns) {
	const scope = { ip: Object.assign({}, staticLeases.ip), mac: Object.assign({}, staticLeases.mac) };
	const links = [];

	try {
		for (let rec of trafficData.data) {
			const ip = rec[columns.ip] ? String(rec[columns.ip]).toLowerCase() : '';
			const mac = rec[columns.mac] ? String(rec[columns.mac]).toLowerCase() : '';

			if (ip && mac)
				links.push([ip, mac]);
		}
	}
	catch (e) {}

	for (let mac in hostInfo) {
		const hint = hostInfo[mac];

		if (!hint)
			continue;

		for (let addr of [].concat(hint.ipv4 || [], hint.ipv6 || []))
			if (addr)
				links.push([String(addr).toLowerCase(), mac.toLowerCase()]);
	}

	for (let round = 0; round < 16; round++) {
		let changed = false;

		for (let link of links) {
			if (!scope.ip[link[0]] && !scope.mac[link[1]])
				continue;

			if (!scope.ip[link[0]]) { scope.ip[link[0]] = true; changed = true; }
			if (!scope.mac[link[1]]) { scope.mac[link[1]] = true; changed = true; }
		}

		if (!changed)
			break;
	}

	return scope;
}

/* 按与主机表完全相同的静态租约白名单口径，判断某个 MAC 是否属于「数据表里显示的主机」。
 * 每日历史明细只在 staticLeases 存在时用它过滤，避免把未在主机表显示的路由器自身 / 随机 MAC /
 * 上游侧流量也切成一堆看不懂的细条。 */
function leaseScopeAllowsMac(mac) {
	if (!staticLeases)
		return true;

	const columns = {};

	if (Array.isArray(trafficData.columns))
		for (let i = 0; i < trafficData.columns.length; i++)
			columns[trafficData.columns[i]] = i;

	const hints = Object.keys(hostInfo).length;

	if (!leaseScope || hints !== leaseScopeHints) {
		leaseScope = buildLeaseScope(columns);
		leaseScopeHints = hints;
	}

	return !!leaseScope.mac[String(mac || '').toLowerCase()];
}

/* uci RPC 没权限时的兜底：直接解析 /etc/config/dhcp。
 * 只认 config host 段里的 option ip / option mac，多值按 uci 引号切词。 */
function parseStaticLeases(text) {
	const leases = { ip: {}, mac: {}, count: 0, order: [] };
	let inHost = false, entry = null;

	for (let line of String(text || '').split('\n')) {
		line = line.trim();

		if (!line || line.charAt(0) === '#')
			continue;

		if (/^config\s+host\b/.test(line)) { inHost = true; entry = { ip: [], mac: [] }; continue; }
		if (/^config\s+/.test(line)) {
			if (entry && (entry.ip.length || entry.mac.length))
				leases.order.push(entry);
			inHost = false; entry = null; continue;
		}
		if (!inHost || !entry)
			continue;

		const m = line.match(/^option\s+(ip|mac)\s+(.*)$/);

		if (!m)
			continue;

		for (let tok of (m[2].match(/'[^']*'|"[^"]*"|\S+/g) || [])) {
			const v = tok.replace(/^['"]|['"]$/g, '').trim().toLowerCase();

			if (!v)
				continue;

			if (m[1] === 'ip') { leases.ip[v] = true; leases.count++; entry.ip.push(v); }
			else { leases.mac[v] = true; leases.count++; entry.mac.push(v); }
		}
	}

	if (entry && (entry.ip.length || entry.mac.length))
		leases.order.push(entry);

	return leases;
}

/* 客户端明细弹窗分页：IPv4/IPv6 流量明细每页 10 条，表格右下角带页码按钮与每页条数选择。 */
function renderDetailPagedTable(table, rows, state) {
	if (!table)
		return;

	const size = state.size;
	const pages = Math.max(1, Math.ceil(rows.length / size));
	const cur = Math.min(Math.max(1, state.page), pages);
	state.page = cur;
	const start = (cur - 1) * size;
	cbi_update_table(table, rows.slice(start, start + size));

	let pager = table.nextElementSibling;
	if (!pager || !pager.classList || !pager.classList.contains('nlbw-detail-pager')) {
		pager = E('div', { 'class': 'nlbw-detail-pager' });
		table.parentNode.insertBefore(pager, table.nextSibling);
	}

	while (pager.firstChild)
		pager.removeChild(pager.firstChild);

	pager.style.cssText = 'display:flex;justify-content:flex-end;align-items:center;gap:6px;margin:8px 0 0;flex-wrap:wrap;';
	if (!rows.length || pages <= 1) {
		pager.style.display = 'none';
		return;
	}
	pager.style.display = '';

	const btnStyle = 'min-width:30px;height:30px;padding:0 8px;border:1px solid #dcdfe6;border-radius:4px;background:#fff;color:#606266;cursor:pointer;font-size:13px;line-height:28px;text-align:center;box-sizing:border-box;';
	const activeStyle = 'border-color:#409eff;color:#409eff;';
	const disabledStyle = 'opacity:.45;cursor:not-allowed;';

	function mkBtn(label, page, opts) {
		const b = E('button', {
			'type': 'button',
			'style': btnStyle + (opts && opts.active ? activeStyle : '') + (opts && opts.disabled ? disabledStyle : '')
		}, label);
		b.disabled = !!(opts && opts.disabled);
		b.addEventListener('click', function(ev) {
			ev.preventDefault();
			ev.stopPropagation();
			if (b.disabled)
				return;
			state.page = page;
			renderDetailPagedTable(table, rows, state);
		});
		return b;
	}

	pager.appendChild(mkBtn('<', cur - 1, { disabled: cur <= 1 }));

	const items = [];
	if (pages <= 5) {
		for (let i = 1; i <= pages; i++)
			items.push(i);
	}
	else {
		items.push(1);
		const s = Math.max(2, cur - 1), e = Math.min(pages - 1, cur + 1);
		if (s > 2)
			items.push('...');
		for (let i = s; i <= e; i++)
			items.push(i);
		if (e < pages - 1)
			items.push('...');
		items.push(pages);
	}
	for (let it of items) {
		if (it === '...')
			pager.appendChild(E('span', { 'style': 'padding:0 2px;color:#909399;' }, '...'));
		else
			pager.appendChild(mkBtn(String(it), it, { active: it === cur }));
	}

	pager.appendChild(mkBtn('>', cur + 1, { disabled: cur >= pages }));

	const sel = E('select', {
		'style': 'height:30px;border:1px solid #dcdfe6;border-radius:4px;background:#fff;color:#606266;padding:0 6px;font-size:13px;box-sizing:border-box;'
	});
	for (let n of [10, 20, 50, 100])
		sel.appendChild(E('option', { 'value': n }, n + ' 条/页'));
	sel.value = String(size);
	sel.addEventListener('change', function(ev) {
		ev.stopPropagation();
		state.size = parseInt(sel.value, 10) || 10;
		state.page = 1;
		renderDetailPagedTable(table, rows, state);
	});
	pager.appendChild(sel);
}

const hostInfo = {};
let ouiData = [];

return view.extend({
	load() {
		/* 先把静态租约读进来，后面所有统计口径都以它为准 */
		return this.loadStaticLeases().then(L.bind(function() {
			this.loadOUI();
			return Promise.all([
				this.loadHosts(),
				this.loadPeriods(),
				this.loadData()
			]);
		}, this));
	},

	/* /etc/config/dhcp 里的 config host（网络 → DHCP/DNS → 静态地址分配）。
	 * 一个 host 可以绑多个 IP / 多个 MAC，uci RPC 这时返回数组，统一 [].concat
	 * 摊平，避免拼成 "aa:..,bb:.." 这种永远匹配不上的假值。
	 * uci RPC 没权限（ACL 缺 dhcp）或读不出来时，退回直接解析配置文件。
	 * 一条都没配时置 null，调用方据此不过滤。 */
	loadStaticLeases() {
		function absorb(leases, sections) {
			for (let s of sections) {
				const entry = { ip: [], mac: [] };

				for (let ip of [].concat(s.ip || []).join(' ').toLowerCase().split(/\s+/))
					if (ip) { leases.ip[ip] = true; leases.count++; entry.ip.push(ip); }

				for (let mac of [].concat(s.mac || []).join(' ').toLowerCase().split(/\s+/))
					if (mac) { leases.mac[mac] = true; leases.count++; entry.mac.push(mac); }

				if (entry.ip.length || entry.mac.length)
					leases.order.push(entry);
			}

			return leases;
		}

		return L.resolveDefault(uci.load('dhcp'), null).then(function() {
			const leases = { ip: {}, mac: {}, count: 0, order: [] };

			try {
				absorb(leases, uci.sections('dhcp', 'host'));
			}
			catch (e) {
				leases.count = 0;
			}

			if (leases.count)
				return leases;

			return L.resolveDefault(fs.read('/etc/config/dhcp'), '').then(parseStaticLeases);
		}).then(function(leases) {
			staticLeases = (leases && leases.count) ? leases : null;
			leaseScope = null;
			leaseScopeHints = -1;

			return staticLeases;
		}).catch(function() {
			staticLeases = null;

			return null;
		});
	},

	loadHosts() {
		return L.resolveDefault(network.getHostHints()).then(function(res) {
			if (res) {
				const hints = res.getMACHints();

				for (let hint of hints) {
					hostInfo[hint[0]] = {
						name: res.getHostnameByMACAddr(hint[0]),
						ipv6: res.getIP6AddrByMACAddr(hint[0]),
						ipv4: res.getIPAddrByMACAddr(hint[0])
					};
				}
			}
		});
	},

	loadOUI() {
		const url = 'https://raw.githubusercontent.com/jow-/oui-database/master/oui.json';

		return L.resolveDefault(request.get(url, { cache: true })).then(function(res) {
			res = res ? res.json() : [];

			if (Array.isArray(res))
				ouiData = res;
		});
	},

	loadPeriods() {
		return L.resolveDefault(fs.exec_direct('/usr/libexec/nlbwmon-action', [ 'periods' ], 'json')).then(function(res) {
			if (L.isObject(res) && Array.isArray(res.periods))
				trafficPeriods = res.periods;
		});
	},

	loadData(period) {
		const args = [ 'download', '-g', 'family,mac,ip,layer7', '-o', '-rx_bytes,-tx_bytes' ];

		if (period)
			args.push('-t', period);

		/* 今日流量 = 当前周期实时累计（不带 -t）− 服务端保存的当天零点基线 */
		const liveArgs = [ 'download', '-g', 'family,mac,ip,layer7', '-o', '-rx_bytes,-tx_bytes' ];
		const liveReq = period
			? L.resolveDefault(fs.exec_direct('/usr/libexec/nlbwmon-action', liveArgs, 'json'), null)
			: Promise.resolve(null);
		const baseReq = L.resolveDefault(fs.exec_direct('/usr/libexec/nlbwmon-action', [ 'today-baseline' ], 'json'), null);
		/* 最后一次连接：每台 MAC 最近一次被路由器观察到在线的 Unix 时间戳。
		 * 页面打开/手动刷新时都会走到这里；nlbwmon-action last-seen 会先立即
		 * 采样一次（refresh），因此在线主机显示的就是打开/刷新这一刻的实际时间。 */
		const lastSeenReq = L.resolveDefault(fs.exec_direct('/usr/libexec/nlbwmon-action', [ 'last-seen' ], 'json'), null);
		/* 每日流量历史：最近 180 天的每日总流量与主 Host，供顶部柱状图使用 */
		const dailyReq = L.resolveDefault(fs.exec_direct('/usr/libexec/nlbwmon-action', [ 'daily-history' ], 'json'), null);

		return Promise.all([
			fs.exec_direct('/usr/libexec/nlbwmon-action', args, 'json'),
			liveReq,
			baseReq,
			lastSeenReq,
			dailyReq
		]).then(L.bind(function(vals) {
			const res = vals[0];

			if (!L.isObject(res) || !Array.isArray(res.columns) || !Array.isArray(res.data))
				throw new Error(_('Malformed data received'));

			trafficData = res;
			todayTraffic = period ? vals[1] : res;
			todayBaseline = vals[2];
			lastSeenData = vals[3];
			dailyHistory = vals[4];

			const addrs = this.query(null, [ 'ip' ], null);
			const ipAddrs = [];

			for (let addr of addrs)
				if (ipAddrs.indexOf(addr.ip) < 0)
					ipAddrs.push(addr.ip);

			if (ipAddrs.length)
				return L.resolveDefault(network.reverseLookup(ipAddrs, 1000, 1000), {}).then(function(res) {
					hostNames = res;
				});
		}, this)).catch(function(err) {
			ui.addNotification(null, _('Unable to fetch traffic statistic data: %s').format(err.message));
		});
	},

	off(elem) {
		const val = [0, 0];
		do {
			if (!isNaN(elem.offsetLeft) && !isNaN(elem.offsetTop)) {
				val[0] += elem.offsetLeft;
				val[1] += elem.offsetTop;
			}
		}
		while ((elem = elem.offsetParent) != null);
		return val;
	},

	kpi(id, val1, val2, val3) {
		const e = dom.elem(id) ? id : document.getElementById(id);

		if (val1 && val2 && val3)
			e.innerHTML = _('%s, %s and %s').format(val1, val2, val3);
		else if (val1 && val2)
			e.innerHTML = _('%s and %s').format(val1, val2);
		else if (val1)
			e.innerHTML = val1;

		e.parentNode.style.display = val1 ? 'list-item' : '';
	},

	pie(id, data) {
		const total = data.reduce(function(n, d) { return n + d.value }, 0);

		data.sort(function(a, b) { return b.value - a.value });

		if (total === 0)
			data = [{
				value: 1,
				color: '#cccccc',
				label: [ _('no traffic') ]
			}];

		for (let i = 0; i < data.length; i++) {
			if (!data[i].color) {
				let color = chartColors[i % chartColors.length];

				/* Avoid repeating adjacent colours in the pie chart where
				 * they would otherwise occur. */
				if (i > 0 && i === data.length - 1 && color === data[0].color)
					color = chartColors[(i + 1) % chartColors.length];

				data[i].color = color;
				data[i].label.push(color + chartRowAlpha);
			}
		}

		const node = dom.elem(id) ? id : document.getElementById(id);
		const key = dom.elem(id) ? id.id : id;
		const ctx = node.getContext('2d');

		if (chartRegistry.hasOwnProperty(key))
			chartRegistry[key].destroy();

		chartRegistry[key] = new Chart(ctx).Doughnut(data, {
			segmentStrokeWidth: 1,
			percentageInnerCutout: 30
		});

		return chartRegistry[key];
	},

	/* 每日汇总柱状图：流量 / 连接 / 主机三张同款图（位于独立页签「流量汇总」内） */
	renderDailyChart() {
		const root = document.getElementById('daily-summary');

		if (!root)
			return;

		while (root.firstChild)
			root.removeChild(root.firstChild);

		const byDate = {};

		if (L.isObject(dailyHistory) && Array.isArray(dailyHistory.days)) {
			for (const it of dailyHistory.days) {
				if (!L.isObject(it))
					continue;

				const date = parseYmdDate(it.date);

				if (!date)
					continue;

				const mac = it.mac ? String(it.mac).toUpperCase() : '';
				/* 旧版服务端没有 conns 字段（null）：显示 '-'，不把未知当 0 */
				const conns = (it.conns === null || it.conns === undefined)
					? null
					: Math.max(0, Math.floor(Number(it.conns) || 0));

				/* 当日各协议流量与连接数：[[协议名, 字节, 连接数], ...]（新格式，第 3 项连接数可选）；
				 * 旧历史只有协议名字符串数组（无字节）时 protocols 保留名称用于固定色，
				 * protoBytes 为 null，协议流量图显示 '-'；无此字段时两者均为 null。 */
				let protocols = null;
				let protoBytes = null;

				if (Array.isArray(it.protocols)) {
					const names = [];
					const pairs = [];

					for (const p of it.protocols) {
						if (Array.isArray(p) && p.length >= 2) {
							const nm = String(p[0] || '');
							const b = Math.max(0, Number(p[1]) || 0);

							if (nm) {
								names.push(nm);
								pairs.push([ nm, b ]);
							}
						} else if (p !== null && p !== undefined && String(p) !== '') {
							names.push(String(p));
						}
					}

					if (names.length)
						protocols = names;
					if (pairs.length)
						protoBytes = pairs;
				}

				/* 当天在线主机里的无线 MAC 集合（新格式服务端才提供 wmacs；
				 * 缺失表示该天没有接入方式信息，在线主机柱仍整柱单色） */
				let wifiMacs = null;

				if (Array.isArray(it.wmacs)) {
					wifiMacs = {};

					for (const m of it.wmacs) {
						const up = String(m || '').toUpperCase();

						if (up)
							wifiMacs[up] = true;
					}
				}

				/* 分主机明细：[["MAC", bytes, conns?], ...]（旧版服务端只有 ["MAC", bytes]）。
				 * 只保留「nlbwmon 数据表里显示的主机」（静态租约白名单口径，
				 * 与 renderHostData/query 的 isStaticLeaseRecord 一致），
				 * 过滤后按保留的主机重新汇总当日总流量、客户端数，以及（若带连接明细）当日连接总数。 */
				let breakdown = null;
				let filtered = false;
				let hadConns = false;
				let hadV4V6 = false;

				if (Array.isArray(it.breakdown)) {
					breakdown = [];

					for (const b of it.breakdown) {
						if (!Array.isArray(b) || b.length < 2)
							continue;

						const bmac = String(b[0] || '').toUpperCase();
						const bbytes = Math.max(0, Number(b[1]) || 0);
						const bconns = (b.length >= 3 && b[2] !== null && b[2] !== undefined)
							? Math.max(0, Math.floor(Number(b[2]) || 0))
							: null;
						const bv4 = (b.length >= 4 && b[3] !== null && b[3] !== undefined)
							? Math.max(0, Number(b[3]) || 0)
							: null;
						const bv6 = (b.length >= 5 && b[4] !== null && b[4] !== undefined)
							? Math.max(0, Number(b[4]) || 0)
							: null;

						if (bconns !== null)
							hadConns = true;
						if (bv4 !== null || bv6 !== null)
							hadV4V6 = true;

						if (bmac && bmac !== '00:00:00:00:00:00' && bbytes > 0) {
							if (staticLeases) {
								filtered = true;
								if (!leaseScopeAllowsMac(bmac))
									continue;
							}

							breakdown.push([bmac, bbytes, bconns, bv4, bv6]);
						}
					}

					if (!breakdown.length)
						breakdown = null;
				}

				let dayBytes = Math.max(0, Number(it.bytes) || 0);
				let dayHosts = Math.max(0, Math.floor(Number(it.hosts) || 0));
				let dayConns = conns;
				let dayBytes4 = null;
				let dayBytes6 = null;
				let topMac = mac;
				let topName = it.name ? String(it.name) : '';

				if (filtered) {
					dayBytes = 0;
					dayHosts = breakdown ? breakdown.length : 0;
					topMac = '';
					topName = '';
				}

				if (hadConns) {
					dayConns = 0;

					if (breakdown)
						for (const b of breakdown)
							if (b[2] !== null)
								dayConns += b[2];
				}

				if (hadV4V6 && breakdown) {
					dayBytes4 = 0;
					dayBytes6 = 0;

					for (const b of breakdown) {
						if (b[3] !== null)
							dayBytes4 += b[3];
						if (b[4] !== null)
							dayBytes6 += b[4];
					}
				}

				/* 仅按独立证据计数；没有接入记录的旧日期保留整柱。 */
				let wifiHosts = null, wiredHosts = null, unknownHosts = null;
				if (wifiMacs && breakdown && breakdown.length === dayHosts) {
					const lan = new Set((it.lmacs || []).map(m => String(m).toUpperCase()));
					wifiHosts = wiredHosts = unknownHosts = 0;
					for (const [m] of breakdown) {
						const w = !!wifiMacs[m], l = lan.has(m);
						if (w === l) unknownHosts++;
						else if (w) wifiHosts++;
						else wiredHosts++;
					}
				}

				if (breakdown) {
					if (filtered)
						for (const b of breakdown)
							dayBytes += b[1];

					let top = -1;

					for (const b of breakdown) {
						if (b[1] > top) {
							top = b[1];
							topMac = b[0];
							topName = (hostInfo[b[0].toLowerCase()] && hostInfo[b[0].toLowerCase()].name) ||
								(hostInfo[b[0]] && hostInfo[b[0]].name) || '';
						}
					}
				}

				byDate[ymdKeyOf(date)] = {
					bytes: dayBytes,
					hosts: dayHosts,
					wifiHosts: wifiHosts,
					wiredHosts: wiredHosts,
					unknownHosts: unknownHosts,
					conns: dayConns,
					bytes4: dayBytes4,
					bytes6: dayBytes6,
					mac: topMac,
					name: topName,
					breakdown: breakdown,
					connsBreakdown: hadConns,
					v4v6Breakdown: hadV4V6,
					protocols: protocols,
					protoBytes: protoBytes
				};
			}
		}

		/* 范围切换（三张图共用）：最近 30 天 / 最近 90 天 / 最近 180 天。
		 * 页签名已经是「信息汇总」，页内不再重复显示居中标题。 */
		const range = E('div', { 'class': 'daily-range' }, [
			E('span', { 'class': 'daily-range-label' }, _('显示范围'))
		]);

		[DAILY_DEFAULT_DAYS, 90, DAILY_MAX_DAYS].forEach(L.bind(function(n) {
			const btn = E('button', {
				'type': 'button',
				'class': 'daily-range-btn' + (dailyRange === n ? ' active' : '')
			}, _('最近 %d 天').format(n));

			btn.addEventListener('click', L.bind(function(ev) {
				ev.preventDefault();
				if (dailyRange === n)
					return;
				dailyRange = n;
				this.renderDailyChart();
			}, this));

			range.appendChild(btn);
		}, this));

		root.appendChild(E('div', { 'class': 'daily-toolbar' }, [ range ]));

		/* 全屏按 2 列排布时，每张图可用宽度约为容器一半（减去列间距），
		 * 柱槽按单列宽度计算，避免 SVG 超出列宽；窄屏回退 1 列时用整宽。 */
		const rootWidth = root.clientWidth;
		const twoCols = window.matchMedia('(min-width: 1200px)').matches;
		const colWidth = twoCols ? Math.floor((rootWidth - 12) / 2) : rootWidth;

		root._renderedWidth = rootWidth;

		const today = new Date();
		today.setHours(0, 0, 0, 0);

		/* 最多展示最近 180 天；从有记录的第一天开始逐日连续排布到昨天/今天 */
		const windowStart = new Date(today.getTime());
		windowStart.setDate(windowStart.getDate() - (DAILY_MAX_DAYS - 1));

		let first = null;

		for (const key in byDate) {
			const date = parseYmdDate(key);

			if (date && (!first || date < first))
				first = date;
		}

		if (!first) {
			root.appendChild(E('div', { 'class': 'daily-empty' }, [ _('暂无每日流量数据（最多保留最近 %d 天）').format(DAILY_MAX_DAYS) ]));
			return;
		}

		if (first < windowStart)
			first = windowStart;

		const days = [];

		for (let d = new Date(first.getTime()); d <= today; d.setDate(d.getDate() + 1)) {
			const key = ymdKeyOf(d);
			const rec = byDate[key] || { bytes: 0, hosts: 0, wifiHosts: null, wiredHosts: null, conns: null, bytes4: null, bytes6: null, mac: '', name: '', breakdown: null, connsBreakdown: false, v4v6Breakdown: false, protocols: null, protoBytes: null };
			const weekday = (d.getDay() + 6) % 7; /* 0=周一 ... 6=周日 */

			days.push({
				date: new Date(d.getTime()),
				key: key,
				bytes: rec.bytes,
				hosts: rec.hosts,
				wifiHosts: rec.wifiHosts,
				wiredHosts: rec.wiredHosts,
				unknownHosts: rec.unknownHosts || 0,
				conns: rec.conns,
				bytes4: rec.bytes4,
				bytes6: rec.bytes6,
				mac: rec.mac,
				name: rec.name,
				breakdown: rec.breakdown,
				connsBreakdown: rec.connsBreakdown,
				v4v6Breakdown: rec.v4v6Breakdown,
				protocols: rec.protocols,
				protoBytes: rec.protoBytes,
				weekday: weekday
			});
		}

		if (days.length > DAILY_MAX_DAYS)
			days.splice(0, days.length - DAILY_MAX_DAYS);

		/* 按所选范围（30/90/180 天）取数，但一屏始终只显示 30 天，其余横向滚动查看 */
		const shown = days.slice(-Math.min(dailyRange, days.length));

		/* 主机固定色：与「流量分布」表完全同口径、同排序（按总流量降序），
		 * 第 i 行 = HOST_COLORS[i]，柱状图分段与对应主机行同色。 */
		const hostRows = this.query(
			function(c, r) {
				return ((r[c.rx_bytes] > 0 || r[c.tx_bytes] > 0) &&
				        String(r[c.mac]).toUpperCase() !== '00:00:00:00:00:00');
			},
			['mac'],
			function(r1, r2) {
				return ((r2.rx_bytes + r2.tx_bytes) - (r1.rx_bytes + r1.tx_bytes));
			}
		);
		const hostColors = buildHostColorMap();

		/* 协议固定色：与「应用层协议」表行色一一对应，而该表第 i 行又与「流量分布」表第 i 行同色，
		 * 即 HOST_COLORS 中按主机 IP / 静态租约顺序分配的颜色。
		 * 历史里出现但当前周期表内没有的协议排在表内协议之后按 60 色循环兜底。 */
		const layer7Rows = this.query(
			null, ['layer7'],
			function(r1, r2) {
				return ((r2.rx_bytes + r2.tx_bytes) - (r1.rx_bytes + r1.tx_bytes));
			}
		);
		const protoSet = {};

		for (const dd of days)
			if (dd.protocols)
				for (const p of dd.protocols)
					protoSet[p] = true;

		const protoColors = {};
		const protoRank = {};
		let protoIdx = 0;

		for (const rec of layer7Rows) {
			const p = rec.layer7 || 'other';

			if (protoColors[p])
				continue;

			protoColors[p] = hostRowColorOf(hostColors, hostRows[protoIdx] ? hostRows[protoIdx].mac : null) ||
			                 (HOST_COLORS[protoIdx % HOST_COLORS.length] + HOST_ROW_ALPHA);
			protoRank[p] = protoIdx;
			protoIdx++;
		}

		Object.keys(protoSet).sort().forEach(function(p) {
			if (protoColors[p])
				return;

			protoColors[p] = HOST_COLORS[protoIdx % HOST_COLORS.length] + HOST_ROW_ALPHA;
			protoRank[p] = protoIdx;
			protoIdx++;
		});

		const protoBytesTotal = function(dd) {
			if (!dd.protoBytes)
				return 0;
			let s = 0;

			for (const pb of dd.protoBytes)
				s += pb[1];
			return s;
		};

		/* 每日柱状图悬浮提示（自定义浮层，三张图共用，鼠标移到不同颜色的分段上立即显示对应主机） */
		let tipEl = document.getElementById('daily-chart-tip');

		if (!tipEl) {
			tipEl = document.createElement('div');
			tipEl.setAttribute('id', 'daily-chart-tip');
			tipEl.style.cssText = 'position:fixed;display:none;z-index:20000;pointer-events:none;' +
				'max-width:280px;padding:5px 8px;border-radius:4px;background:rgba(0,0,0,.78);' +
				'color:#fff;font-size:12px;line-height:1.5;white-space:pre-line;' +
				'box-shadow:0 2px 8px rgba(0,0,0,.25);';
			document.body.appendChild(tipEl);
		}

		function hostDisplayName(mac) {
			const up = String(mac || '').toUpperCase();
			const hint = hostInfo[up] || hostInfo[up.toLowerCase()];

			return (hint && hint.name) ? hint.name : '';
		}

		const dateStr = function(dd) {
			const yy = String(dd.date.getFullYear());
			const mm = String(dd.date.getMonth() + 1).padStart(2, '0');
			const dayOfMonth = String(dd.date.getDate()).padStart(2, '0');

			return yy + '/' + mm + '/' + dayOfMonth;
		};

		const weekdayStr = function(dd) {
			return dd.key + ' 周' + '一二三四五六日'.charAt(dd.weekday);
		};

		const hostLabel = function(mac) {
			const name = hostDisplayName(mac);

			return name ? name + ' (' + mac + ')' : mac;
		};

		/* 总流量、IPv4、IPv6、协议各自按所选时间范围的峰值自动分格。 */
		const bytesScaleAuto = function(max) {
			const step = niceNumStep(max / 8);
			const steps = Math.max(1, Math.ceil(max / step));

			return {
				steps: steps,
				top: steps * step,
				plotH: Math.max(230, steps * DAILY_MIN_CELL_H),
				label: function(t) { return t === 0 ? '0' : formatDailyBytes(t * step); }
			};
		};

		const charts = [
			{
				id: 'daily-chart',
				title: _('总流量'),
				value: function(dd) { return dd.bytes; },
				segs: function(dd) {
					if (dd.breakdown && dd.breakdown.length)
						return dd.breakdown.map(function(b) { return [ b[0], b[1] ]; })
							.sort(function(a, b) { return b[1] - a[1]; });
					if (dd.mac && dd.bytes > 0)
						return [ [ dd.mac, dd.bytes ] ];
					return null;
				},
				scale: bytesScaleAuto,
				/* 柱顶单行标注：只显示该图对应的具体流量值 */
				labels: function(dd) {
					return formatDailyBytes(dd.bytes);
				},
				dayTip: function(dd) {
					return weekdayStr(dd) + '\n' +
						'每日总流量: ' + formatDailyBytes(dd.bytes) + '\n' +
						'客户端: ' + dd.hosts + '\n' +
						'连接数: ' + (dd.conns === null ? '-' : formatDailyConns(dd.conns));
				},
				segTip: function(dd, seg, pct) {
					return '主机: ' + hostLabel(seg[0]) + '\n' +
						'流量: ' + formatDailyBytes(seg[1]) + ' (' + pct + '%)' + '\n' +
						'当日连接数: ' + (dd.conns === null ? '-' : formatDailyConns(dd.conns)) + '\n' +
						'日期: ' + dateStr(dd);
				}
			},
			{
				id: 'daily-v4-chart',
				title: _('IPv4流量'),
				value: function(dd) { return dd.bytes4 === null ? 0 : dd.bytes4; },
				segs: function(dd) {
					if (dd.breakdown && dd.breakdown.length && dd.v4v6Breakdown) {
						const list = [];

						for (const b of dd.breakdown)
							if (b[3] !== null && b[3] > 0)
								list.push([ b[0], b[3] ]);

						if (list.length)
							return list.sort(function(a, b) { return b[1] - a[1]; });
					}

					return null;
				},
				scale: bytesScaleAuto,
				/* 柱顶单行标注：只显示当日 IPv4 流量值（旧历史无拆分时显示 '-'） */
				labels: function(dd) {
					return dd.bytes4 === null ? '-' : formatDailyBytes(dd.bytes4);
				},
				dayTip: function(dd) {
					return weekdayStr(dd) + '\n' +
						'每日IPv4流量: ' + (dd.bytes4 === null ? '-' : formatDailyBytes(dd.bytes4)) + '\n' +
						'每日总流量: ' + formatDailyBytes(dd.bytes) + '\n' +
						'客户端: ' + dd.hosts;
				},
				segTip: function(dd, seg, pct) {
					return '主机: ' + hostLabel(seg[0]) + '\n' +
						'IPv4流量: ' + formatDailyBytes(seg[1]) + ' (' + pct + '%)' + '\n' +
						'日期: ' + dateStr(dd);
				}
			},
			{
				id: 'daily-v6-chart',
				title: _('IPv6流量'),
				value: function(dd) { return dd.bytes6 === null ? 0 : dd.bytes6; },
				segs: function(dd) {
					if (dd.breakdown && dd.breakdown.length && dd.v4v6Breakdown) {
						const list = [];

						for (const b of dd.breakdown)
							if (b[4] !== null && b[4] > 0)
								list.push([ b[0], b[4] ]);

						if (list.length)
							return list.sort(function(a, b) { return b[1] - a[1]; });
					}

					return null;
				},
				scale: bytesScaleAuto,
				/* 柱顶单行标注：只显示当日 IPv6 流量值（旧历史无拆分时显示 '-'） */
				labels: function(dd) {
					return dd.bytes6 === null ? '-' : formatDailyBytes(dd.bytes6);
				},
				dayTip: function(dd) {
					return weekdayStr(dd) + '\n' +
						'每日IPv6流量: ' + (dd.bytes6 === null ? '-' : formatDailyBytes(dd.bytes6)) + '\n' +
						'每日总流量: ' + formatDailyBytes(dd.bytes) + '\n' +
						'客户端: ' + dd.hosts;
				},
				segTip: function(dd, seg, pct) {
					return '主机: ' + hostLabel(seg[0]) + '\n' +
						'IPv6流量: ' + formatDailyBytes(seg[1]) + ' (' + pct + '%)' + '\n' +
						'日期: ' + dateStr(dd);
				}
			},
			{
				id: 'daily-conns-chart',
				title: _('连接'),
				value: function(dd) { return dd.conns === null ? 0 : dd.conns; },
				segs: function(dd) {
					if (dd.breakdown && dd.breakdown.length && dd.connsBreakdown) {
						const list = [];

						for (const b of dd.breakdown)
							if (b[2] !== null && b[2] > 0)
								list.push([ b[0], b[2] ]);

						if (list.length)
							return list.sort(function(a, b) { return b[1] - a[1]; });
					}

					if (dd.mac && dd.conns > 0)
						return [ [ dd.mac, dd.conns ] ];
					return null;
				},
				scale: function(max) {
					const step = niceNumStep(max / 8);
					const steps = Math.max(1, Math.ceil(max / step));

					return {
						steps: steps,
						top: steps * step,
						plotH: Math.max(230, steps * DAILY_MIN_CELL_H),
						label: function(t) { return formatCompactNum(t * step); }
					};
				},
				/* 柱顶单行标注：只显示当日连接数具体数字 */
				labels: function(dd) {
					return dd.conns === null ? '-' : formatDailyConns(dd.conns);
				},
				dayTip: function(dd) {
					return weekdayStr(dd) + '\n' +
						'每日总连接数: ' + (dd.conns === null ? '-' : formatDailyConns(dd.conns)) + '\n' +
						'客户端: ' + dd.hosts + '\n' +
						'流量: ' + formatDailyBytes(dd.bytes);
				},
				segTip: function(dd, seg, pct) {
					return '主机: ' + hostLabel(seg[0]) + '\n' +
						'连接数: ' + formatDailyConns(seg[1]) + ' (' + pct + '%)' + '\n' +
						'当日总流量: ' + formatDailyBytes(dd.bytes) + '\n' +
						'日期: ' + dateStr(dd);
				}
			},
			{
				id: 'daily-proto-chart',
				title: _('协议'),
				value: function(dd) { return protoBytesTotal(dd); },
				segs: function(dd) {
					if (dd.protoBytes && dd.protoBytes.length) {
						const list = dd.protoBytes.slice();

						/* 按当日各协议流量降序堆叠（大的在下、小的在上，与其余柱状图一致）；
						 * 流量相同时再按「应用层协议」表行序号稳定顺序。颜色按协议名固定，不受排序影响。 */
						list.sort(function(a, b) {
							if (b[1] !== a[1])
								return b[1] - a[1];
							const ra = protoRank[a[0]] !== undefined ? protoRank[a[0]] : 1e9;
							const rb = protoRank[b[0]] !== undefined ? protoRank[b[0]] : 1e9;

							if (ra !== rb)
								return ra - rb;
							return a[0] < b[0] ? -1 : (a[0] > b[0] ? 1 : 0);
						});

						return list;
					}

					return null;
				},
				colorOf: function(p) { return protoColors[p] || HOST_UNKNOWN_COLOR; },
				scale: bytesScaleAuto,
				/* 柱顶单行标注：显示当日协议流量合计（旧历史无协议流量明细时显示 '-'） */
				labels: function(dd) {
					return dd.protoBytes ? formatDailyBytes(protoBytesTotal(dd)) : '-';
				},
				dayTip: function(dd) {
					return weekdayStr(dd) + '\n' +
						'每日协议流量: ' + (dd.protoBytes ? formatDailyBytes(protoBytesTotal(dd)) : '-') + '\n' +
						'活跃协议数: ' + (dd.protocols ? dd.protocols.length : '-') + '\n' +
						'每日总流量: ' + formatDailyBytes(dd.bytes) + '\n' +
						'连接数: ' + (dd.conns === null ? '-' : formatDailyConns(dd.conns));
				},
				segTip: function(dd, seg, pct) {
					return '协议: ' + seg[0] + '\n' +
						'当日流量: ' + formatDailyBytes(seg[1]) + ' (' + pct + '%)\n' +
						'当日协议流量合计: ' + formatDailyBytes(protoBytesTotal(dd)) + '\n' +
						'日期: ' + dateStr(dd);
				}
			},
			{
				id: 'daily-hosts-chart',
				title: _('在线主机'),
				value: function(dd) { return dd.hosts; },
				/* 只统计当日在线主机总数，不分具体主机：
				 * - 有记录时按无线、有线、未识别堆叠；
				 * - 无接入方式信息的旧历史天：segs 返回 null，整柱单色按日期取 DAY_COLORS 30 天循环彩色 */
				segs: function(dd) {
					if (dd.wifiHosts === null || dd.wiredHosts === null)
						return null;

					const list = [];

					if (dd.wifiHosts > 0)
						list.push([ 'wifi', dd.wifiHosts ]);
					if (dd.wiredHosts > 0)
						list.push([ 'wired', dd.wiredHosts ]);
					if (dd.unknownHosts > 0)
						list.push([ 'unknown', dd.unknownHosts ]);

					return list.length ? list : null;
				},
				colorOf: function(key) {
					return key === 'wifi' ? HOST_ACCESS_WIFI_COLOR : (key === 'wired' ? HOST_ACCESS_WIRED_COLOR : HOST_UNKNOWN_COLOR);
				},
				barColorOf: function(dd) {
					/* 两段堆叠时底柱设为 none，避免整柱日历色从半透明分段下透出混色 */
					if (dd.wifiHosts === null || dd.wiredHosts === null)
						return dayColorOf(dd.date);

					return 'none';
				},
				scale: function(max) {
					const step = niceNumStep(max / 6);
					const steps = Math.max(1, Math.ceil(max / step));

					return {
						steps: steps,
						top: steps * step,
						plotH: Math.max(230, steps * DAILY_MIN_CELL_H),
						label: function(t) { return String(t * step); }
					};
				},
				/* 柱顶单行标注：只显示当日主机数量 */
				labels: function(dd) {
					return String(dd.hosts);
				},
				dayTip: function(dd) {
					let tip = weekdayStr(dd) + '\n' +
						'每日主机数: ' + dd.hosts + '\n';

					if (dd.wifiHosts !== null && dd.wiredHosts !== null)
						tip += '无线: ' + dd.wifiHosts + ' / 有线: ' + dd.wiredHosts + ' / 未识别: ' + dd.unknownHosts + '\n';

					return tip +
						'流量: ' + formatDailyBytes(dd.bytes) + '\n' +
						'连接数: ' + (dd.conns === null ? '-' : formatDailyConns(dd.conns));
				},
				segTip: function(dd, seg, pct) {
					return '接入方式: ' + (seg[0] === 'wifi' ? '无线' : (seg[0] === 'wired' ? '有线' : '未识别')) + '\n' +
						'主机数: ' + seg[1] + ' (' + pct + '%)\n' +
						'每日主机数: ' + dd.hosts + '\n' +
						'日期: ' + dateStr(dd);
				}
			}
		];

		/* 全屏 2 列 × 3 行顺序：
		 * 第一行 总流量 / 在线主机；
		 * 第二行 IPv4流量 / IPv6流量；
		 * 第三行 连接 / 协议。 */
		const chartOrder = [
			'daily-chart', 'daily-hosts-chart',
			'daily-v4-chart', 'daily-v6-chart',
			'daily-conns-chart', 'daily-proto-chart'
		];

		charts.sort(function(a, b) {
			return chartOrder.indexOf(a.id) - chartOrder.indexOf(b.id);
		});

		/* 六张图独立计算刻度，共用最高绘图区高度。 */
		const chartScales = charts.map(function(cfg) {
			let maxVal = 0;

			for (const dd of shown) {
				const v = cfg.value(dd);

				if (v > maxVal)
					maxVal = v;
			}

			return cfg.scale(maxVal);
		});
		const PLOT_H = Math.max(...chartScales.map(sc => sc.plotH));
		const axisWidth = 80;
		const avail = Math.max(1, colWidth - axisWidth);
		const visibleDays = Math.max(1, Math.min(DAILY_DEFAULT_DAYS, shown.length));
		const SLOT = Math.max(DAILY_MIN_SLOT, avail / visibleDays);
		const BAR_W = Math.min(96, SLOT * 0.76);
		const compact = SLOT < 62;
		const TOP_PAD = compact ? 74 : 28, BOTTOM_PAD = SLOT < 34 ? 42 : 26;
		const H = TOP_PAD + PLOT_H + BOTTOM_PAD;
		const W = Math.round(shown.length * SLOT);
		const baseY = TOP_PAD + PLOT_H;

		charts.forEach(L.bind(function(cfg, idx) {
			const titleEl = E('div', { 'class': 'daily-block-title' }, cfg.title);
			const block = E('div', { 'class': 'daily-block' }, [ titleEl ]);

			if (cfg.legend) {
				const legendEl = E('span', { 'class': 'daily-legend' });

				for (const lg of cfg.legend)
					legendEl.appendChild(E('span', { 'class': 'daily-legend-item' }, [
						E('i', { 'class': 'daily-legend-dot', 'style': 'background:%s'.format(lg.color) }),
						lg.label
					]));

				titleEl.appendChild(legendEl);
			}

			const sc = chartScales[idx];
			const steps = sc.steps;
			const topVal = sc.top;

			const wrap = E('div', { 'class': 'daily-chart-wrap' });
			const yaxis = E('div', { 'class': 'daily-yaxis',
				'style': 'height:%dpx;flex-basis:%dpx;width:%dpx'.format(H, axisWidth, axisWidth) });

			for (let t = 0; t <= steps; t++) {
				const y = baseY - (t / steps) * PLOT_H;

				yaxis.appendChild(E('span', {
					'style': 'top:%dpx'.format(Math.round(y))
				}, [ sc.label(t) ]));
			}

			const svg = svgNode('svg', {
				'width': W, 'height': H, 'viewBox': '0 0 %d %d'.format(W, H), 'role': 'img'
			});

			/* 水平网格线（每格按刻度） */
			for (let t = 0; t <= steps; t++) {
				const y = baseY - (t / steps) * PLOT_H;

				svg.appendChild(svgNode('line', {
					'x1': 0, 'x2': W, 'y1': y, 'y2': y,
					'stroke': 'currentColor',
					'stroke-opacity': t === 0 ? 0.45 : 0.14,
					'stroke-width': t === 0 ? 1.2 : 1
				}));
			}

			shown.forEach(function(dd, i) {
				const x0 = i * SLOT;
				const cx = x0 + SLOT / 2;
				const val = cfg.value(dd);
				const ratio = topVal > 0 ? Math.max(0, Math.min(1, val / topVal)) : 0;
				/* 峰值较大时少量新流量也要可见；零值不画柱，标签仍显示实际值。 */
				const h = val > 0 ? Math.max(3, ratio * PLOT_H) : 0;
				const barTop = baseY - h;

				const g = svgNode('g', { 'data-tip': cfg.dayTip(dd) });

				/* 覆盖整列的透明命中区，零流量天也能悬停查看 */
				g.appendChild(svgNode('rect', {
					'x': x0, 'y': TOP_PAD, 'width': SLOT, 'height': PLOT_H,
					'fill': '#000000', 'fill-opacity': 0, 'stroke': 'none'
				}));

				if (h > 0) {
					/* 柱体顶部两个圆角、底部直角（贴住基线）；
					 * 柱内按各主机在对应指标里的占比从下往上堆叠分段，每段用该主机的固定色，
					 * 分段整体用圆角柱体路径做 clipPath，保持柱顶圆角。 */
					const bx = cx - BAR_W / 2, br = Math.min(6, BAR_W / 2, h / 2);
					const barD = 'M ' + bx + ' ' + baseY +
					             ' L ' + bx + ' ' + (barTop + br) +
					             ' Q ' + bx + ' ' + barTop + ' ' + (bx + br) + ' ' + barTop +
					             ' L ' + (bx + BAR_W - br) + ' ' + barTop +
					             ' Q ' + (bx + BAR_W) + ' ' + barTop + ' ' + (bx + BAR_W) + ' ' + (barTop + br) +
					             ' L ' + (bx + BAR_W) + ' ' + baseY + ' Z';
					const segs = cfg.segs(dd);
					const hasSegs = !!(segs && segs.length && val > 0);

					/* 有分段时不画灰底，避免从半透明分段下透出混色；
					 * 分段颜色直接取 HOST_COLORS[i] + 65% alpha（与三张表整行底色完全一致）。 */
					g.appendChild(svgNode('path', {
						'd': barD,
						'fill': hasSegs ? 'none' : ((cfg.barColorOf ? cfg.barColorOf(dd) : cfg.barColor) || HOST_UNKNOWN_COLOR),
						'stroke': 'none',
						'fill-opacity': HOST_FILL_OPACITY
					}));

					if (hasSegs) {
						const clipId = cfg.id + '-clip-' + i;
						const defs = svgNode('defs');
						const clip = svgNode('clipPath', { 'id': clipId });

						clip.appendChild(svgNode('path', { 'd': barD }));
						defs.appendChild(clip);
						g.appendChild(defs);

						const segG = svgNode('g', { 'clip-path': 'url(#' + clipId + ')' });
						let cum = 0;

						for (const seg of segs) {
							const share = Math.min(1, Math.max(0, seg[1] / val));
							const yBot = baseY - cum * h;

							cum += share;

							const yTop = baseY - cum * h;
							const segH = yBot - yTop;

							if (segH <= 0)
								continue;

							const segColor = cfg.colorOf ? cfg.colorOf(seg[0]) : (hostColors[seg[0]] || HOST_UNKNOWN_COLOR);

							segG.appendChild(svgNode('rect', {
								'x': bx, 'y': yTop, 'width': BAR_W, 'height': segH,
								'fill': withRowAlpha(segColor),
								'stroke': 'none',
								'data-tip': cfg.segTip(dd, seg, (share * 100).toFixed(1))
							}));
						}

						g.appendChild(segG);
					}
				}

				/* 柱顶上方单行：只显示本图对应的具体数值（日流量 / 日连接数 / 日主机数） */
				const topText = cfg.labels(dd);
				const topOpacity = val > 0 ? 1 : 0.65;

				if (topText !== null && topText !== undefined && topText !== '')
					g.appendChild(svgNode('text', {
						'x': compact ? 0 : cx, 'y': compact ? 4 : barTop - 9,
						'transform': compact ? `translate(${cx} ${barTop - 6}) rotate(-90)` : 'translate(0 0)',
						'text-anchor': compact ? 'start' : 'middle',
						'font-size': '11', 'font-weight': '700',
						'fill': '#000000', 'fill-opacity': topOpacity
					}, topText));

				/* X 轴下方：MM/DD */
				g.appendChild(svgNode('text', {
					'x': SLOT < 34 ? 0 : cx, 'y': SLOT < 34 ? 3 : baseY + 17,
					'transform': SLOT < 34 ? `translate(${cx} ${baseY + 6}) rotate(-90)` : 'translate(0 0)',
					'text-anchor': SLOT < 34 ? 'end' : 'middle',
					'font-size': '10', 'font-weight': '500', 'fill': '#222a36', 'fill-opacity': 1
				}, String(dd.date.getMonth() + 1).padStart(2, '0') + '/' + String(dd.date.getDate()).padStart(2, '0')));

				svg.appendChild(g);
			});

			svg.addEventListener('mousemove', function(ev) {
				let el = ev.target;

				while (el && el !== svg && !el.getAttribute('data-tip'))
					el = el.parentNode;

				if (!el || el === svg) {
					tipEl.style.display = 'none';
					return;
				}

				tipEl.textContent = el.getAttribute('data-tip');
				tipEl.style.display = 'block';

				const pad = 12, tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
				let x = ev.clientX + pad, y = ev.clientY + pad;

				if (x + tw > window.innerWidth - 4)
					x = ev.clientX - tw - pad;
				if (y + th > window.innerHeight - 4)
					y = ev.clientY - th - pad;

				tipEl.style.left = Math.max(4, x) + 'px';
				tipEl.style.top = Math.max(4, y) + 'px';
			});

			svg.addEventListener('mouseleave', function() {
				tipEl.style.display = 'none';
			});

			const scroller = E('div', { 'class': 'daily-scroll' }, [ svg ]);

			wrap.appendChild(yaxis);
			wrap.appendChild(scroller);
			block.appendChild(wrap);
			root.appendChild(block);
		}, this));

		/* 默认滚动到最右侧，看到最近日期的柱子 */
		window.setTimeout(function() {
			const scrollers = root.querySelectorAll('.daily-scroll');

			for (let i = 0; i < scrollers.length; i++)
				scrollers[i].scrollLeft = scrollers[i].scrollWidth;
		}, 0);
	},

	oui(mac) {
		let m, l = 0, r = ouiData.length / 3 - 1;
		const mac1 = parseInt(mac.replace(/[^a-fA-F0-9]/g, ''), 16);

		while (l <= r) {
			m = l + Math.floor((r - l) / 2);

			const mask = (0xffffffffffff -
						(Math.pow(2, 48 - ouiData[m * 3 + 1]) - 1));

			const mac1_hi = ((mac1 / 0x10000) & (mask / 0x10000)) >>> 0;
			const mac1_lo = ((mac1 &  0xffff) & (mask &  0xffff)) >>> 0;

			const mac2 = parseInt(ouiData[m * 3], 16);
			const mac2_hi = (mac2 / 0x10000) >>> 0;
			const mac2_lo = (mac2 &  0xffff) >>> 0;

			if (mac1_hi === mac2_hi && mac1_lo === mac2_lo)
				return ouiData[m * 3 + 2];

			if (mac2_hi > mac1_hi ||
				(mac2_hi === mac1_hi && mac2_lo > mac1_lo))
				r = m - 1;
			else
				l = m + 1;
		}

		return null;
	},

	query(filter, group, order) {
		const columns = {}, records = {}, result = [];

		if (typeof(group) !== 'function' && typeof(group) !== 'object')
			group = ['mac'];

		for (let i = 0; i < trafficData.columns.length; i++)
			columns[trafficData.columns[i]] = i;

		for (let record of trafficData.data) {

			/* 只留 DHCP 静态租约里的终端（含同一设备的多块网卡）。放在这里过滤，
			 * 主机表、协议表、IPv6 表和明细弹窗才是同一个口径。 */
			if (!isStaticLeaseRecord(columns, record))
				continue;

			if (typeof(filter) === 'function' && filter(columns, record) !== true)
				continue;

			let key;

			if (typeof(group) === 'function') {
				key = group(columns, record);
			}
			else {
				key = [];

				for (let g of group)
					if (columns.hasOwnProperty(g))
						key.push(record[columns[g]]);

				key = key.join(',');
			}

			if (!records.hasOwnProperty(key)) {
				const rec = {};

				for (let col in columns)
					rec[col] = record[columns[col]];

				records[key] = rec;
				result.push(rec);
			}
			else {
				records[key].conns    += record[columns.conns];
				records[key].rx_bytes += record[columns.rx_bytes];
				records[key].rx_pkts  += record[columns.rx_pkts];
				records[key].tx_bytes += record[columns.tx_bytes];
				records[key].tx_pkts  += record[columns.tx_pkts];
			}
		}

		if (typeof(order) === 'function')
			result.sort(order);

		return result;
	},

	renderPeriods() {
		if (!trafficPeriods.length)
			return E([]);

		const choices = {};
		const keys = [];

		for (let i = trafficPeriods.length - 1; i >= 0; i--) {
			const e = trafficPeriods[i];

			const ymd1 = e.split(/-/);
			const d1 = new Date(+ymd1[0], +ymd1[1] - 1, +ymd1[2]);
			let ymd2, d2, pd;

			if (i > 0) {
				ymd2 = trafficPeriods[i - 1].split(/-/);
				d2 = new Date(+ymd2[0], +ymd2[1] - 1, +ymd2[2]);
				d2.setDate(d2.getDate() - 1);
				pd = e;
			}
			else {
				d2 = new Date();
				pd = '-';
			}

			keys.push(pd);
			choices[pd] = '%04d-%02d-%02d - %04d-%02d-%02d'.format(
				d1.getFullYear(), d1.getMonth() + 1, d1.getDate(),
				d2.getFullYear(), d2.getMonth() + 1, d2.getDate()
			);
		}

		const dropdown = new ui.Dropdown('-', choices, { sort: keys, optional: false }).render();

		dropdown.addEventListener('cbi-dropdown-change', ui.createHandlerFn(this, function(ev) {
			ui.hideTooltip(ev);

			const period = ev.detail.value.value != '-' ? ev.detail.value.value : null;

			return this.loadData(period).then(L.bind(function() {
				this.renderHostData();
				this.renderDailyChart();
				this.renderLayer7Data();
				this.renderIPv6Data();
			}, this));
		}));

		return E('p', { 'class': 'nlbw-period' }, [
			_('Select accounting period:'), ' ', dropdown
		]);
	},

	formatHostname(dns) {
		if (dns === undefined || dns === null || dns === '')
			return '-';

		dns = dns.split('.')[0];

		if (dns.length > 12)
			return '<span title="%q">%h…</span>'.format(dns, dns.substr(0, 12));

		return '%h'.format(dns);
	},

	renderHostData() {
		if (!staticLeases && !leaseHintShown && trafficData.data.length) {
			leaseHintShown = true;
			ui.addNotification(null, E('p', _('No DHCP static lease configured, listing every host.')));
		}

		const hostData = this.query(
			function(c, r) {
				// 屏蔽没有归属到终端的记录（nlbwmon 的 MAC 全零）：这类行就是
				// 旧版前端里的「其他」，会把休眠设备、路由器自身和上游侧流量
				// 混成一条，点开也只有一坨分不清的数。
				return ((r[c.rx_bytes] > 0 || r[c.tx_bytes] > 0) &&
				        String(r[c.mac]).toUpperCase() !== '00:00:00:00:00:00');
			},
			['mac'],
			//function(c, r) {
			//	return (r[c.mac] !== '00:00:00:00:00:00') ? r[c.mac] : r[c.ip];
			//},
			function(r1, r2) {
				return ((r2.rx_bytes + r2.tx_bytes) - (r1.rx_bytes + r1.tx_bytes));
			}
		);

		const todayBytes = {};
		const todayConns = {};
		const curBytes = {};
		const curConns = {};

		if (todayTraffic && Array.isArray(todayTraffic.columns) && Array.isArray(todayTraffic.data)) {
			const tcols = {};

			for (let i = 0; i < todayTraffic.columns.length; i++)
				tcols[todayTraffic.columns[i]] = i;

			for (let row of todayTraffic.data) {
				const tmac = row[tcols.mac] ? String(row[tcols.mac]).toUpperCase() : '';
				if (!tmac || tmac === '00:00:00:00:00:00')
					continue;

				const bytes = (Number(row[tcols.rx_bytes]) || 0) + (Number(row[tcols.tx_bytes]) || 0);
				curBytes[tmac] = (curBytes[tmac] || 0) + bytes;
				curConns[tmac] = (curConns[tmac] || 0) + (Number(row[tcols.conns]) || 0);
			}
		}

		/* 服务端每分钟把当天零点后的当前周期累计写入基线文件；
		 * 月初（周期已清零，当前累计本身就是今日流量）或累计小于基线时基线按 0 处理。 */
		const baseDate = (L.isObject(todayBaseline) && typeof todayBaseline.date === 'string') ? todayBaseline.date : '';
		const firstOfMonth = (baseDate.length === 10 && baseDate.substr(8, 2) === '01');
		const baseBytes = {};
		const baseConns = {};

		if (!firstOfMonth && L.isObject(todayBaseline) && L.isObject(todayBaseline.base)) {
			for (const bmac in todayBaseline.base) {
				const bval = Number(todayBaseline.base[bmac]) || 0;

				if (bval > 0)
					baseBytes[String(bmac).toUpperCase()] = bval;
			}
		}

		if (!firstOfMonth && L.isObject(todayBaseline) && L.isObject(todayBaseline.conns)) {
			for (const bmac in todayBaseline.conns) {
				const bval = Number(todayBaseline.conns[bmac]) || 0;

				if (bval > 0)
					baseConns[String(bmac).toUpperCase()] = bval;
			}
		}

		for (const cmac in curBytes) {
			const cur = curBytes[cmac];
			const base = baseBytes[cmac] || 0;

			todayBytes[cmac] = (base > 0 && cur < base) ? cur : Math.max(0, cur - base);
		}

		for (const cmac in curConns) {
			const cur = curConns[cmac];
			const base = baseConns[cmac] || 0;

			todayConns[cmac] = (base > 0 && cur < base) ? cur : Math.max(0, cur - base);
		}

		const lastSeenHosts = (L.isObject(lastSeenData) && L.isObject(lastSeenData.hosts)) ? lastSeenData.hosts : {};
		const hostColors = buildHostColorMap();
		const rowColors = [];
		const rows = [];

		for (let rec of hostData) {
			const mac = rec.mac.toUpperCase();
			const hasMac = (mac !== '00:00:00:00:00:00');
			const key = hasMac ? mac : rec.ip;
			// 明细表拿 href 里的值去比对原始记录（r[c.mac] === key || r[c.ip] === key），
			// 而 nlbwmon 的 MAC 是小写、key 是大写，直接比会全部落空，弹窗就剩「无数据」。
			// 锚点单独取 ref，保留数据库原值。
			const ref = hasMac ? rec.mac : rec.ip;
			const dns = (hostInfo[mac] ? hostInfo[mac].name : null) || hostNames[rec.ip] || null;

			const cell = E('div', this.formatHostname(dns));

			/* 按主机固定色（静态租约按租约顺序、其余按 IP 从小到大），60 色循环 */
			rowColors.push(hostRowColorOf(hostColors, mac) || (HOST_COLORS[rowColors.length % HOST_COLORS.length] + HOST_ROW_ALPHA));

			rows.push([
				cell,
				E('a', {
					'href':         '#' + ref,
					'data-col':     'ip',
					'data-tooltip': _('Source IP')
				}, hasMac ? mac : (rec.ip || _('other'))),
				[ rec.rx_bytes + rec.tx_bytes, formatDailyBytes(rec.rx_bytes + rec.tx_bytes) ],
				[ todayBytes[mac] || 0, formatDailyBytes(todayBytes[mac] || 0) ],
				[ rec.conns, E('a', {
					'href':         '#' + ref,
					'data-col':     'layer7',
					'data-tooltip': _('Protocol')
				}, '%1000.2m'.format(rec.conns)) ],
				[ todayConns[mac] || 0, '%1000.2m'.format(todayConns[mac] || 0) ],
				[ rec.rx_bytes, formatDailyBytes(rec.rx_bytes) ],
				[ rec.rx_pkts,  '%1000.2mP'.format(rec.rx_pkts)  ],
				[ rec.tx_bytes, formatDailyBytes(rec.tx_bytes) ],
				[ rec.tx_pkts,  '%1000.2mP'.format(rec.tx_pkts)  ],
				[ lastSeenHosts[mac] || 0, formatLastSeen(lastSeenHosts[mac]) ]
			]);
		}

		cbi_update_table('#host-data', rows, E('em', _('No data recorded yet.')));
		hostTableRowColors = rowColors;

		/* 整行底色：按主机固定色（静态租约按租约顺序、其余按 IP 从小到大），
		 * 与「IPv6」表、柱状图分段同主机同色；行内文字统一黑色。 */
		const hostTable = document.getElementById('host-data');

		if (hostTable) {
			const trs = hostTable.querySelectorAll('tr:not(.table-titles)');

			if (trs.length === rowColors.length)
				for (let i = 0; i < trs.length; i++) {
					if (!rowColors[i]) {
						trs[i].style.backgroundColor = '';
						trs[i].style.color = '';
						continue;
					}

					trs[i].style.backgroundColor = rowColors[i];
					trs[i].style.color = '#000000';

					const links = trs[i].querySelectorAll('a');

					for (let k = 0; k < links.length; k++) {
						links[k].style.color = '#000000';
						links[k].style.textDecorationColor = 'currentColor';
					}
				}
		}
	},

	renderLayer7Data() {
		const layer7Data = this.query(
			null, ['layer7'],
			function(r1, r2) {
				return ((r2.rx_bytes + r2.tx_bytes) - (r1.rx_bytes + r1.tx_bytes));
			}
		);

		/* 今日各协议的流量与连接数：来自 daily-history 最后一天（今天）的
		 * protocols [[协议名, 今日字节, 今日连接数], ...]（第 3 项连接数可选）；
		 * 旧历史只有协议名字符串（无字节）时该协议显示 '-'。 */
		const todayProtoBytes = {};
		const todayProtoConns = {};
		let hasTodayProto = false;

		if (L.isObject(dailyHistory) && Array.isArray(dailyHistory.days) && dailyHistory.days.length) {
			const last = dailyHistory.days[dailyHistory.days.length - 1];

			if (L.isObject(last) && Array.isArray(last.protocols)) {
				hasTodayProto = true;

				for (const p of last.protocols) {
					if (Array.isArray(p) && p.length >= 2) {
						const nm = String(p[0] || '');

						if (!nm)
							continue;

						todayProtoBytes[nm] = Math.max(0, Number(p[1]) || 0);

						if (p.length >= 3 && p[2] !== null && p[2] !== undefined)
							todayProtoConns[nm] = Math.max(0, Math.floor(Number(p[2]) || 0));
					} else if (p !== null && p !== undefined && String(p) !== '') {
						todayProtoBytes[String(p)] = null;
					}
				}
			}
		}

		/* 每行颜色与「流量分布」表逐行一致：第 i 行 = hostTableRowColors[i]，
		 * 超出流量分布行数时用 60 色循环兜底；柱状图协议分段据此与协议行同色。 */
		const rows = [];
		const rowColors = [];

		for (let rec of layer7Data) {
			const name = rec.layer7 || _('other');
			/* 服务端协议名空值记为 'other'，表格展示名是 _('other')，查今日明细需用原始键 */
			const pkey = rec.layer7 || 'other';
			const cell = E('div', name);
			const tb = todayProtoBytes[pkey];
			const tc = todayProtoConns[pkey];
			const bytesTotal = rec.rx_bytes + rec.tx_bytes;

			const i = rowColors.length;
			rowColors.push(hostTableRowColors[i] || (HOST_COLORS[i % HOST_COLORS.length] + HOST_ROW_ALPHA));

			rows.push([
				cell,
				[ rec.conns,    '%1000m'.format(rec.conns) ],
				[ tc !== undefined ? tc : 0, tc !== undefined ? '%1000m'.format(tc) : '-' ],
				[ bytesTotal,   formatDailyBytes(bytesTotal) ],
				[ hasTodayProto ? (tb !== null && tb !== undefined ? tb : 0) : 0,
				  !hasTodayProto || tb === null || tb === undefined ? '-' : formatDailyBytes(tb) ],
				[ rec.rx_bytes, formatDailyBytes(rec.rx_bytes) ],
				[ rec.rx_pkts,  '%1000.2mP'.format(rec.rx_pkts)  ],
				[ rec.tx_bytes, formatDailyBytes(rec.tx_bytes) ],
				[ rec.tx_pkts,  '%1000.2mP'.format(rec.tx_pkts)  ]
			]);
		}

		cbi_update_table('#layer7-data', rows, E('em', 	_('No data recorded yet.')));

		/* 整行底色：与「流量分布」表逐行一致，行内文字统一黑色。 */
		const layer7Table = document.getElementById('layer7-data');

		if (layer7Table) {
			const trs = layer7Table.querySelectorAll('tr:not(.table-titles)');

			if (trs.length === rowColors.length)
				for (let i = 0; i < trs.length; i++) {
					if (!rowColors[i]) {
						trs[i].style.backgroundColor = '';
						trs[i].style.color = '';
						continue;
					}

					trs[i].style.backgroundColor = rowColors[i];
					trs[i].style.color = '#000000';

					const links = trs[i].querySelectorAll('a');

					for (let k = 0; k < links.length; k++) {
						links[k].style.color = '#000000';
						links[k].style.textDecorationColor = 'currentColor';
					}
				}
		}

	},

	renderIPv6Data() {
		const records = {};

		const ipv6Data = this.query(
			null, ['family', 'mac'],
			function(r1, r2) {
				return ((r2.rx_bytes + r2.tx_bytes) - (r1.rx_bytes + r1.tx_bytes));
			}
		);

		for (let rec of ipv6Data) {
			const mac = rec.mac.toUpperCase();
			const recs = records[mac] || {};

			recs[rec.family] = rec;
			records[mac] = recs;
		}

		/* 今日各 MAC 的 IPv4 / IPv6 流量：来自 daily-history 最后一天（今天）的
		 * breakdown [MAC, bytes, conns, v4, v6]；旧历史无 v4/v6 时显示 '-'。 */
		const todayV4 = {};
		const todayV6 = {};
		let hasTodayBreakdown = false;

		if (L.isObject(dailyHistory) && Array.isArray(dailyHistory.days) && dailyHistory.days.length) {
			const last = dailyHistory.days[dailyHistory.days.length - 1];

			if (L.isObject(last) && Array.isArray(last.breakdown)) {
				hasTodayBreakdown = true;

				for (const b of last.breakdown) {
					if (!Array.isArray(b) || b.length < 5)
						continue;

					const bmac = String(b[0] || '').toUpperCase();
					if (!bmac)
						continue;

					todayV4[bmac] = Math.max(0, Number(b[3]) || 0);
					todayV6[bmac] = Math.max(0, Number(b[4]) || 0);
				}
			}
		}

		const hostColors = buildHostColorMap();
		const rowColors = [];
		const rows = [];

		for (let mac in records) {
			if (mac === '00:00:00:00:00:00')
				continue;

			const dns = hostInfo[mac] ? hostInfo[mac].name : null;
			const rec4 = records[mac][4];
			const rec6 = records[mac][6];

			/* 按主机固定色（静态租约按租约顺序、其余按 IP 从小到大），与「流量分布」表同主机同色 */
			rowColors.push(hostRowColorOf(hostColors, mac) || (HOST_COLORS[rowColors.length % HOST_COLORS.length] + HOST_ROW_ALPHA));

			rows.push([
				this.formatHostname(dns),
				mac,
				[
					0,
					E([], [
						E('span', _('IPv4')),
						E('span', _('IPv6'))
					])
				],
				[
					(rec4 ? rec4.rx_bytes + rec4.tx_bytes : 0) + (rec6 ? rec6.rx_bytes + rec6.tx_bytes : 0),
					E([], [
						E('span', rec4 ? formatDailyBytes(rec4.rx_bytes + rec4.tx_bytes) : '-'),
						E('span', rec6 ? formatDailyBytes(rec6.rx_bytes + rec6.tx_bytes) : '-')
					])
				],
				[
					(rec4 ? (todayV4[mac] || 0) : 0) + (rec6 ? (todayV6[mac] || 0) : 0),
					E([], [
						E('span', rec4 ? (hasTodayBreakdown ? formatDailyBytes(todayV4[mac] || 0) : '-') : '-'),
						E('span', rec6 ? (hasTodayBreakdown ? formatDailyBytes(todayV6[mac] || 0) : '-') : '-')
					])
				],
				[
					(rec4 ? rec4.rx_bytes : 0) + (rec6 ? rec6.rx_bytes : 0),
					E([], [
						E('span', rec4 ? formatDailyBytes(rec4.rx_bytes) : '-'),
						E('span', rec6 ? formatDailyBytes(rec6.rx_bytes) : '-')
					])
				],
				[
					(rec4 ? rec4.rx_pkts : 0) + (rec6 ? rec6.rx_pkts : 0),
					E([], [
						E('span', rec4 ? '%1000.2mP'.format(rec4.rx_pkts)  : '-'),
						E('span', rec6 ? '%1000.2mP'.format(rec6.rx_pkts)  : '-')
					])
				],
				[
					(rec4 ? rec4.tx_bytes : 0) + (rec6 ? rec6.tx_bytes : 0),
					E([], [
						E('span', rec4 ? formatDailyBytes(rec4.tx_bytes) : '-'),
						E('span', rec6 ? formatDailyBytes(rec6.tx_bytes) : '-')
					])
				],
				[
					(rec4 ? rec4.tx_pkts : 0) + (rec6 ? rec6.tx_pkts : 0),
					E([], [
						E('span', rec4 ? '%1000.2mP'.format(rec4.tx_pkts)  : '-'),
						E('span', rec6 ? '%1000.2mP'.format(rec6.tx_pkts)  : '-')
					])
				]
			]);
		}

		cbi_update_table('#ipv6-data', rows, E('em', _('No data recorded yet.')));

		/* 整行底色：按主机固定色（静态租约按租约顺序、其余按 IP 从小到大），
		 * 与「流量分布」表同主机同色 + 65% 不透明度 HOST_ROW_ALPHA，行内文字统一黑色。 */
		const ipv6Table = document.getElementById('ipv6-data');

		if (ipv6Table) {
			const trs = ipv6Table.querySelectorAll('tr:not(.table-titles)');

			if (trs.length === rowColors.length)
				for (let i = 0; i < trs.length; i++) {
					if (!rowColors[i]) {
						trs[i].style.backgroundColor = '';
						trs[i].style.color = '';
						continue;
					}

					trs[i].style.backgroundColor = rowColors[i];
					trs[i].style.color = '#000000';

					const links = trs[i].querySelectorAll('a');

					for (let k = 0; k < links.length; k++) {
						links[k].style.color = '#000000';
						links[k].style.textDecorationColor = 'currentColor';
					}
				}
		}

	},

	renderHostDetail(node, tooltip) {
		const key = node.getAttribute('href').substr(1);
		const col = node.getAttribute('data-col');
		const label = node.getAttribute('data-tooltip');

		const detailData = this.query(
			function(c, r) {
				return ((r[c.mac] === key || r[c.ip] === key) &&
				        (r[c.rx_bytes] > 0 || r[c.tx_bytes] > 0));
			},
			[col],
			function(r1, r2) {
				return ((r2.rx_bytes + r2.tx_bytes) - (r1.rx_bytes + r1.tx_bytes));
			}
		);

		const rxData = [], txData = [];

		dom.content(tooltip, [
			E('div', { 'class': 'head' }, [
				E('div', { 'class': 'pie' }, [
					E('label', _('Download', 'Traffic counter')),
					E('canvas', { 'id': 'bubble-pie1', 'width': 100, 'height': 100 })
				]),
				E('div', { 'class': 'pie' }, [
					E('label', _('Upload', 'Traffic counter')),
					E('canvas', { 'id': 'bubble-pie2', 'width': 100, 'height': 100 })
				]),
				E('div', { 'class': 'kpi' }, [
					E('ul', [
						E('li', _('Hostname: <big id="bubble-hostname">example.org</big>')),
						E('li', _('Vendor: <big id="bubble-vendor">Example Corp.</big>'))
					])
				])
			]),
			E('table', { 'class': 'table' }, [
				E('tr', { 'class': 'tr table-titles' }, [
					E('th', { 'class': 'th' }, label || col),
					E('th', { 'class': 'th' }, _('Conn.')),
					E('th', { 'class': 'th' }, _('Down. (Bytes)')),
					E('th', { 'class': 'th' }, _('Down. (Pkts.)')),
					E('th', { 'class': 'th' }, _('Up. (Bytes)')),
					E('th', { 'class': 'th' }, _('Up. (Pkts.)')),
				])
			])
		]);

		const rows = [];

		for (let rec of detailData) {
			const cell = E('div', rec[col] || _('other'));

			rows.push([
				cell,
				[ rec.conns,    '%1000.2m'.format(rec.conns)     ],
				[ rec.rx_bytes, formatDailyBytes(rec.rx_bytes) ],
				[ rec.rx_pkts,  '%1000.2mP'.format(rec.rx_pkts)  ],
				[ rec.tx_bytes, formatDailyBytes(rec.tx_bytes) ],
				[ rec.tx_pkts,  '%1000.2mP'.format(rec.tx_pkts)  ]
			]);

			rxData.push({
				label: ['%s: {bytes}'.format(rec[col] || _('other')), cell],
				value: rec.rx_bytes
			});

			txData.push({
				label: ['%s: {bytes}'.format(rec[col] || _('other')), cell],
				value: rec.tx_bytes
			});
		}

		renderDetailPagedTable(tooltip.querySelector('table'), rows, { page: 1, size: 10 });

		this.pie(tooltip.querySelector('#bubble-pie1'), rxData);
		this.pie(tooltip.querySelector('#bubble-pie2'), txData);

		const mac = key.toUpperCase();
		let name = hostInfo.hasOwnProperty(mac) ? hostInfo[mac].name : null;

		if (!name)
			for (let dd of detailData)
				if ((name = hostNames[dd.ip]) !== undefined)
					break;

		if (mac !== '00:00:00:00:00:00') {
			this.kpi(tooltip.querySelector('#bubble-hostname'), name);
			this.kpi(tooltip.querySelector('#bubble-vendor'), this.oui(mac));
		}
		else {
			this.kpi(tooltip.querySelector('#bubble-hostname'));
			this.kpi(tooltip.querySelector('#bubble-vendor'));
		}

		const rect = node.getBoundingClientRect()
		let x, y;

		if ('ontouchstart' in window || window.innerWidth <= 992) {
			const vpHeight = Math.max(document.documentElement.clientHeight, window.innerHeight || 0);
			const scrollFrom = window.pageYOffset;
			const scrollTo = scrollFrom + rect.top - vpHeight * 0.5;
			let start = null;

			tooltip.style.top = (rect.top + rect.height + window.pageYOffset) + 'px';
			tooltip.style.left = 0;

			const scrollStep = function(timestamp) {
				if (!start)
					start = timestamp;

				const duration = Math.max(timestamp - start, 1);
				if (duration < 100) {
					document.body.scrollTop = scrollFrom + (scrollTo - scrollFrom) * (duration / 100);
					window.requestAnimationFrame(scrollStep);
				}
				else {
					document.body.scrollTop = scrollTo;
				}
			};

			window.requestAnimationFrame(scrollStep);
		}
		else {
			x = rect.left + rect.width + window.pageXOffset,
		    y = rect.top + window.pageYOffset;

			if ((y + tooltip.offsetHeight) > (window.innerHeight + window.pageYOffset))
				y -= ((y + tooltip.offsetHeight) - (window.innerHeight + window.pageYOffset));

			tooltip.style.top = y + 'px';
			tooltip.style.left = x + 'px';
		}

		return false;
	},

	setupCharts() {
		/* 给视图根容器加类：把「选择统计周期」行排到页签栏同一行、紧跟在「导出」之后 */
		const periodRow = document.querySelector('p.nlbw-period');

		if (periodRow && periodRow.parentNode)
			periodRow.parentNode.classList.add('nlbw-view-root');

		Chart.defaults.global.customTooltips = L.bind(function(tooltip) {
			let tooltipEl = document.getElementById('chartjs-tooltip');

			if (!tooltipEl) {
				tooltipEl = document.createElement('div');
				tooltipEl.setAttribute('id', 'chartjs-tooltip');
				document.body.appendChild(tooltipEl);
			}

			if (!tooltip) {
				if (tooltipEl.row)
					tooltipEl.row.style.backgroundColor = '';

				tooltipEl.style.opacity = 0;
				return;
			}

			const pos = this.off(tooltip.chart.canvas);

			tooltipEl.className = tooltip.yAlign;
			tooltipEl.innerHTML = tooltip.text[0];

			tooltipEl.style.opacity = 1;
			tooltipEl.style.left = pos[0] + tooltip.x + 'px';
			tooltipEl.style.top = pos[1] + tooltip.y - tooltip.caretHeight - tooltip.caretPadding + 'px';

			const row = findParent(tooltip.text[1], '.tr');
			const highlight = tooltip.text[2];

			if (row && highlight) {
				row.style.backgroundColor = highlight;
				tooltipEl.row = row;
			}
		}, this);

		Chart.defaults.global.tooltipFontSize = 10;
		Chart.defaults.global.tooltipTemplate = function(tip) {
			const lbl = tip.label[0];
			/* 流量标签里的 {bytes} 用 KB/MB/GB/TB 单位替换，其余标签保持原 format 行为 */
			tip.label[0] = (typeof lbl === 'string' && lbl.indexOf('{bytes}') >= 0)
				? lbl.replace('{bytes}', formatDailyBytes(tip.value))
				: lbl.format(tip.value);
			return tip.label;
		};

		this.renderHostData();
		this.renderDailyChart();
		this.renderLayer7Data();
		this.renderIPv6Data();
	},

	handleDownload(type, group, order) {
		const args = [ 'download', '-f', type ];

		if (group)
			args.push('-g', group);

		if (order)
			args.push('-o', order);

		return fs.exec_direct('/usr/libexec/nlbwmon-action', args, 'blob').then(function(blob) {
			const data = blob.slice(0, blob.size, (type == 'csv') ? 'text/csv' : 'application/json');
			const name = 'nlbwmon-data.%s'.format(type);
			const url = window.URL.createObjectURL(data);
			const link = E('a', { 'style': 'display:none', 'href': url, 'download': name });

			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
			window.URL.revokeObjectURL(url);
		}).catch(function(err) {
			ui.addNotification(null, E('p', [ _('Failed to download traffic data: %s').format(err.message) ]));
		});
	},

	handleCommit() {
		return fs.exec('/usr/libexec/nlbwmon-action', [ 'commit' ]).then(function(res) {
			if (res.code != 0)
				throw new Error(res.stderr || res.stdout);

			window.location.reload(true);
		}).catch(function(err) {
			ui.addNotification(null, E('p', [ _('Failed to commit database: %s').format(err.message) ]));
		});
	},

	render() {
		document.addEventListener('tooltip-open', L.bind(function(ev) {
			this.renderHostDetail(ev.detail.target, ev.target);
		}, this));

		if ('ontouchstart' in window) {
			document.addEventListener('touchstart', function(ev) {
				const tooltip = document.querySelector('.cbi-tooltip');
				if (tooltip === ev.target || tooltip.contains(ev.target))
					return;

				ui.hideTooltip(ev);
			});
		}

		/* 「流量汇总」独立页签（排在「流量分布」之前）：
		 * 首次渲染时如果页签被隐藏（clientWidth 为 0），宽度会按最小槽位回退；
		 * 切回该页签后按实际宽度重绘一次。 */
		const summaryPane = E('div', {
			'class': 'cbi-section',
			'data-tab': 'summary',
			'data-tab-title': _('信息汇总')
		}, [
			E('div', { 'class': 'daily-summary', 'id': 'daily-summary' })
		]);

		summaryPane.addEventListener('cbi-tab-active', L.bind(function(ev) {
			if (!ev.detail || ev.detail.tab !== 'summary')
				return;

			const root = document.getElementById('daily-summary');

			if (root && root._renderedWidth !== undefined &&
			    root._renderedWidth !== root.clientWidth && root.clientWidth > 0)
				this.renderDailyChart();
		}, this));

		const node = E([], [
			E('link', { 'rel': 'stylesheet', 'href': L.resource('view/nlbw.css') }),
			E('script', {
				'type': 'text/javascript',
				'src': L.resource('nlbw.chart.min.js'),
				'load': L.bind(this.setupCharts, this)
			}),

			E('h2', [ _('Netlink Bandwidth Monitor') ]),
			this.renderPeriods(),

			E('div', [
				summaryPane,
				E('div', { 'class': 'cbi-section', 'data-tab': 'traffic', 'data-tab-title': _('Traffic Distribution') }, [
					E('table', { 'class': 'table', 'id': 'host-data' }, [
						E('tr', { 'class': 'tr table-titles' }, [
							E('th', { 'class': 'th left hostname' }, [ _('Host') ]),
							E('th', { 'class': 'th right' }, [ _('MAC') ]),
							E('th', { 'class': 'th right' }, [ _('总流量（字节）') ]),
							E('th', { 'class': 'th right' }, [ _('今日流量（字节）') ]),
							E('th', { 'class': 'th right' }, [ _('总连接') ]),
							E('th', { 'class': 'th right' }, [ _('今日连接') ]),
							E('th', { 'class': 'th right' }, [ _('Download (Bytes)') ]),
							E('th', { 'class': 'th right' }, [ _('Download (Packets)') ]),
							E('th', { 'class': 'th right' }, [ _('Upload (Bytes)') ]),
							E('th', { 'class': 'th right' }, [ _('Upload (Packets)') ]),
							E('th', { 'class': 'th right' }, [ _('最后一次连接') ]),
						]),
						E('tr', { 'class': 'tr placeholder' }, [
							E('td', { 'class': 'td' }, [
								E('em', { 'class': 'spinning' }, [ _('Collecting data...') ])
							])
						])
					]),
					E('div', { 'class': 'right' }, [
						E('button', {
							'class': 'cbi-button',
							'click': ui.createHandlerFn(this, 'handleCommit')
							}, _('Force reload…')
						)
					])
				]),

				E('div', { 'class': 'cbi-section', 'data-tab': 'layer7', 'data-tab-title': _('Application Protocols') }, [
					E('table', { 'class': 'table', 'id': 'layer7-data' }, [
						E('tr', { 'class': 'tr table-titles' }, [
							E('th', { 'class': 'th left' }, [ _('Application') ]),
							E('th', { 'class': 'th right' }, [ _('总连接') ]),
							E('th', { 'class': 'th right' }, [ _('今日连接') ]),
							E('th', { 'class': 'th right' }, [ _('总流量（字节）') ]),
							E('th', { 'class': 'th right' }, [ _('今日流量（字节）') ]),
							E('th', { 'class': 'th right' }, [ _('Download (Bytes)') ]),
							E('th', { 'class': 'th right' }, [ _('Download (Packets)') ]),
							E('th', { 'class': 'th right' }, [ _('Upload (Bytes)') ]),
							E('th', { 'class': 'th right' }, [ _('Upload (Packets)') ]),
						]),
						E('tr', { 'class': 'tr placeholder' }, [
							E('td', { 'class': 'td' }, [
								E('em', { 'class': 'spinning' }, [ _('Collecting data...') ])
							])
						])
					]),
					E('div', { 'class': 'right' }, [
						E('button', {
							'class': 'cbi-button',
							'click': ui.createHandlerFn(this, 'handleCommit')
							}, _('Force reload…')
						)
					])
				]),

				E('div', { 'class': 'cbi-section', 'data-tab': 'ipv6', 'data-tab-title': _('IPv6') }, [
					E('table', { 'class': 'table', 'id': 'ipv6-data' }, [
						E('tr', { 'class': 'tr table-titles' }, [
							E('th', { 'class': 'th left' }, [ _('Host') ]),
							E('th', { 'class': 'th right' }, [ _('MAC') ]),
							E('th', { 'class': 'th double right hide-xs' }, [ _('Family') ]),
							E('th', { 'class': 'th double right' }, [ _('总流量（字节）') ]),
							E('th', { 'class': 'th double right' }, [ _('今日流量（字节）') ]),
							E('th', { 'class': 'th double right' }, [ _('Download (Bytes)') ]),
							E('th', { 'class': 'th double right' }, [ _('Download (Packets)') ]),
							E('th', { 'class': 'th double right' }, [ _('Upload (Bytes)') ]),
							E('th', { 'class': 'th double right' }, [ _('Upload (Packets)') ]),
						]),
						E('tr', { 'class': 'tr placeholder' }, [
							E('td', { 'class': 'td' }, [
								E('em', { 'class': 'spinning' }, [ _('Collecting data...') ])
							])
						])
					]),
					E('div', { 'class': 'right' }, [
						E('button', {
							'class': 'cbi-button',
							'click': ui.createHandlerFn(this, 'handleCommit')
							}, _('Force reload…')
						)
					])
				]),

				E('div', { 'class': 'cbi-section', 'data-tab': 'export', 'data-tab-title': _('Export') }, [
					E('div', { 'class': 'cbi-section-node cbi-sction-node-tabbed' }, [
						E('div', { 'class': 'cbi-value' }, [
							E('label', { 'class': 'cbi-value-title' }, _('Grouped by MAC (CSV)')),
							E('div', { 'class': 'cbi-value-field' }, [
								E('button', {
									'class': 'cbi-button',
									'click': ui.createHandlerFn(this, 'handleDownload', 'csv', 'mac', '-rx,-tx')
								}, [ _('Export') ])
							])
						]),
						E('div', { 'class': 'cbi-value' }, [
							E('label', { 'class': 'cbi-value-title' }, _('Grouped by IP (CSV)')),
							E('div', { 'class': 'cbi-value-field' }, [
								E('button', {
									'class': 'cbi-button',
									'click': ui.createHandlerFn(this, 'handleDownload', 'csv', 'ip', '-rx,-tx')
								}, [ _('Export') ])
							])
						]),
						E('div', { 'class': 'cbi-value' }, [
							E('label', { 'class': 'cbi-value-title' }, _('Grouped by protocol (CSV)')),
							E('div', { 'class': 'cbi-value-field' }, [
								E('button', {
									'class': 'cbi-button',
									'click': ui.createHandlerFn(this, 'handleDownload', 'csv', 'layer7', '-rx,-tx')
								}, [ _('Export') ])
							])
						]),
						E('div', { 'class': 'cbi-value' }, [
							E('label', { 'class': 'cbi-value-title' }, _('Dump (JSON)')),
							E('div', { 'class': 'cbi-value-field' }, [
								E('button', {
									'class': 'cbi-button',
									'click': ui.createHandlerFn(this, 'handleDownload', 'json', null, null)
								}, [ _('Export') ])
							])
						])
					])
				])
			])
		]);

		ui.tabs.initTabGroup(node.lastElementChild.childNodes);

		return node;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
