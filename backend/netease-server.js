const express = require('express');
const cors = require('cors');
const request = require('superagent');
const netease = require('netease-cloud-music-api');

const app = express();
app.use(cors());

let authCookie = '';

// 启动时自动登录
const phone = process.env.NETEASE_PHONE || '';
const password = process.env.NETEASE_PASSWORD || '';

if (phone && password) {
  netease.login({ username: phone, password }, (err, res) => {
    if (err) {
      console.error('网易云登录失败:', err.message || err);
      return;
    }
    const cookies = res.cookie || [];
    authCookie = Array.isArray(cookies)
      ? cookies.map(c => c.split(';')[0]).join('; ')
      : cookies;
    console.log('网易云账号登录成功');
  });
} else {
  console.log('未设置 NETEASE_PHONE / NETEASE_PASSWORD，VIP 歌曲可能无法播放');
}

app.get('/search', (req, res) => {
  const { keywords, limit = 10 } = req.query;
  if (!keywords) return res.status(400).json({ error: 'keywords required' });

  netease.search({ s: keywords, limit: parseInt(limit), type: 1 }, (err, data) => {
    if (err) return res.status(500).json({ error: err.message || String(err) });
    const songs = (data.result && data.result.songs) || [];
    res.json(songs.map(s => ({
      id: s.id,
      name: s.name,
      artists: (s.artists || []).map(a => a.name).join('/'),
      album: (s.album || {}).name || '',
      duration: s.duration,
      image: netease.getImgUrl(s.id)
    })));
  });
});

const Crypto = require('netease-cloud-music-api/modules/crypto');
const neteaseConfig = require('netease-cloud-music-api/modules/config');

// URL 缓存，网易云链接 20 分钟过期，缓存 15 分钟
const urlCache = new Map();
const CACHE_TTL = 15 * 60 * 1000;

function fetchPlayUrl(id, br, cookie, callback) {
  const cacheKey = `${id}_${br || 320000}`;
  const cached = urlCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return callback(null, cached.item);
  }

  const body = Crypto.aesRsaEncrypt(JSON.stringify({
    ids: [parseInt(id)],
    br: parseInt(br) || 320000,
    csrf_token: ''
  }));
  const req = request
    .post('http://music.163.com/weapi/song/enhance/player/url?csrf_token=')
    .set(neteaseConfig.headers)
    .send(body);
  if (cookie) req.set('Cookie', cookie);
  req.end((err, r) => {
    if (err) return callback(err);
    const d = JSON.parse(r.text);
    const item = d.data && d.data[0];
    if (item && item.url) {
      urlCache.set(cacheKey, { item, ts: Date.now() });
    }
    callback(null, item);
  });
}

// 每 10 分钟清理过期缓存
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of urlCache) {
    if (now - v.ts > CACHE_TTL) urlCache.delete(k);
  }
}, 10 * 60 * 1000);

app.get('/song/url', (req, res) => {
  const { id, br = 320000 } = req.query;
  if (!id) return res.status(400).json({ error: 'id required' });

  fetchPlayUrl(id, br, authCookie, (err, item) => {
    if (err) return res.status(500).json({ error: err.message || String(err) });
    res.json({ id: parseInt(id), url: item ? item.url || '' : '', fee: item ? item.fee : 0, flag: item ? item.flag : 0 });
  });
});

app.get('/song/detail', (req, res) => {
  const { ids } = req.query;
  if (!ids) return res.status(400).json({ error: 'ids required' });

  const idList = ids.split(',').map(Number);
  netease.getSongDetail(idList, (err, data) => {
    if (err) return res.status(500).json({ error: err.message || String(err) });
    const songs = Array.isArray(data) ? data : [data];
    res.json(songs.map(s => ({
      id: s.id,
      name: s.name,
      artists: (s.artists || []).map(a => a.name).join('/'),
      album: (s.album || {}).name || '',
      image: netease.getImgUrl(s.id)
    })));
  });
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.NETEASE_PORT || 3000;
app.listen(PORT, () => console.log(`Netease API server on port ${PORT}`));
