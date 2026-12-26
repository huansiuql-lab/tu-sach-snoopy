/* ==========================================================
   LỚP DỮ LIỆU, ĐỒNG BỘ AN TOÀN V2, MAGIC LINK & TRA CỨU SÁCH
   ========================================================== */

window.SnoopyAPI = (function () {
  const { STORAGE_KEY, SETTINGS_KEY, DEFAULT_DATA, DEFAULT_SETTINGS } = window.SNOOPY_CONFIG;

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  const PLACEHOLDER_MEMBER_RE = /^thành\s*viên\s*[12]$/i;

  function sanitizeShelfData(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const rawMembers = Array.isArray(src.members) ? src.members.filter((m) => m && !PLACEHOLDER_MEMBER_RE.test(String(m).trim())) : [];
    const members = rawMembers.length ? rawMembers : ['Huấn', 'Snoopy'];
    const books = Array.isArray(src.books) ? src.books : [];
    const logs = Array.isArray(src.logs)
      ? src.logs.filter((l) => l && !PLACEHOLDER_MEMBER_RE.test(String(l.member || '').trim()))
      : [];
    return { members, books, logs };
  }

  function loadLocalData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return sanitizeShelfData(JSON.parse(raw));
    } catch {
      // Fallback to default
    }
    const clone = sanitizeShelfData(JSON.parse(JSON.stringify(DEFAULT_DATA)));
    saveLocalData(clone);
    return clone;
  }

  function saveLocalData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function isLiveMode(settings) {
    return Boolean(settings && settings.apiUrl && settings.apiUrl.trim().startsWith('http'));
  }

  // Tạo ID duy nhất chống trùng tuyệt đối giữa 2+ người dùng
  function generateUniqueId(prefix) {
    const now = new Date();
    const ymd = String(now.getFullYear()).slice(2) +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0');
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${ymd}-${rand}`;
  }

  // Gửi POST text/plain để tránh CORS preflight và bảo mật PIN trong body
  async function postToSheets(settings, action, payload = {}) {
    const res = await fetch(settings.apiUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action,
        pin: settings.pin || '',
        payload
      })
    });
    const json = await res.json();
    if (!json.ok) {
      throw new Error(json.error || 'Lỗi giao tiếp với Google Sheets');
    }
    return json;
  }

  async function fetchAll(settings) {
    if (!isLiveMode(settings)) {
      return { mode: 'local', data: loadLocalData() };
    }
    // Ưu tiên POST (bảo mật PIN không lộ trên URL), fallback GET nếu Apps Script bản cũ
    let json;
    try {
      json = await postToSheets(settings, 'getAll', {});
    } catch (postErr) {
      if (String(postErr.message || '').includes('Hành động không hợp lệ')) {
        const url = new URL(settings.apiUrl.trim());
        url.searchParams.set('action', 'getAll');
        if (settings.pin) url.searchParams.set('pin', settings.pin);
        const res = await fetch(url.toString(), { method: 'GET' });
        json = await res.json();
        if (!json.ok) throw new Error(json.error || 'Không thể tải dữ liệu từ Google Sheets');
      } else {
        throw postErr;
      }
    }

    const data = sanitizeShelfData({
      members: json.members && json.members.length ? json.members : ['Huấn', 'Snoopy'],
      books: Array.isArray(json.books) ? json.books : [],
      logs: Array.isArray(json.logs) ? json.logs : []
    });
    saveLocalData(data);
    return { mode: 'live', data };
  }

  // Ghi lên Sheets trước khi chốt Local để chống lệch dữ liệu khi lỗi mạng/sai PIN
  async function upsertBook(settings, data, book) {
    if (isLiveMode(settings)) {
      await postToSheets(settings, 'upsertBook', book);
    }
    const idx = data.books.findIndex((b) => b.id === book.id);
    if (idx >= 0) data.books[idx] = book;
    else data.books.unshift(book);
    saveLocalData(data);
    return data;
  }

  async function deleteBook(settings, data, bookId) {
    if (isLiveMode(settings)) {
      await postToSheets(settings, 'deleteBook', { id: bookId });
    }
    data.books = data.books.filter((b) => b.id !== bookId);
    data.logs = data.logs.filter((l) => l.bookId !== bookId);
    saveLocalData(data);
    return data;
  }

  async function addLog(settings, data, logEntry) {
    if (isLiveMode(settings)) {
      await postToSheets(settings, 'addLog', logEntry);
    }
    data.logs.unshift(logEntry);
    saveLocalData(data);
    return data;
  }

  async function saveMembers(settings, data, members) {
    if (isLiveMode(settings)) {
      await postToSheets(settings, 'saveMembers', { members });
    }
    data.members = members;
    saveLocalData(data);
    return data;
  }

  function resetDemo() {
    const clone = JSON.parse(JSON.stringify(DEFAULT_DATA));
    saveLocalData(clone);
    return clone;
  }

  // Magic Invite Link (#config=...) — CHỈ nhúng apiUrl, KHÔNG nhúng mã PIN để bảo mật
  function buildInviteLink(settings) {
    const payload = {
      apiUrl: settings.apiUrl || '',
      shelfTitle: settings.shelfTitle || 'Tủ Sách Chung',
      budgetCap: Number(settings.budgetCap) || 2000000
    };
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    const base = window.location.href.split('#')[0];
    return `${base}#config=${encoded}`;
  }

  function clearLocalCache() {
    localStorage.removeItem(STORAGE_KEY);
  }

  function parseInviteFromHash() {
    const hash = window.location.hash || '';
    const match = hash.match(/#config=([A-Za-z0-9+/=]+)/);
    if (!match) return null;
    try {
      const jsonStr = decodeURIComponent(escape(atob(match[1])));
      const parsed = JSON.parse(jsonStr);
      if (parsed && typeof parsed === 'object') {
        history.replaceState(null, '', window.location.pathname + window.location.search);
        return parsed;
      }
    } catch {
      return null;
    }
    return null;
  }

  // Tự động tra cứu thông tin sách đa nguồn (OpenLibrary + Google Books VI + Wikipedia VN) & xếp hạng thông minh
  function mapCategoryToStandard(categories) {
    const text = (categories || []).join(' ').toLowerCase();
    if (/comic|manga|graphic novel|truyện tranh/.test(text)) return 'Truyện tranh / Manga / Comic';
    if (/detective|mystery|crime|thriller|suspense|trinh thám|tội phạm/.test(text)) return 'Trinh thám & Tâm lý tội phạm';
    if (/business|economics|finance|management|money|kinh doanh|tài chính|quản trị/.test(text)) return 'Kinh doanh, Tài chính & Quản trị';
    if (/self-help|personal|habit|productivity|kỹ năng|phát triển bản thân/.test(text)) return 'Kỹ năng & Phát triển bản thân';
    if (/psychology|family|relationship|parenting|health|tâm lý|gia đình/.test(text)) return 'Tâm lý, Gia đình & Đời sống';
    if (/science|history|social|biography|philosophy|politics|khoa học|lịch sử|triết học/.test(text)) return 'Khoa học, Lịch sử & Xã hội';
    if (/juvenile|children|thiếu nhi/.test(text)) return 'Thiếu nhi & Khác';
    return 'Văn học & Tiểu thuyết';
  }

  function stripVN(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hasVietnameseChars(str) {
    return /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(String(str || ''));
  }

  function parseBookStoreUrl(raw) {
    const text = String(raw || '').trim();
    if (!/^https?:\/\//i.test(text)) return null;
    try {
      const u = new URL(text);
      const host = u.hostname.toLowerCase();
      let store = 'Web';
      if (host.includes('tiki.vn')) store = 'Tiki';
      else if (host.includes('fahasa.com')) store = 'Fahasa';
      else if (host.includes('shopee.vn')) store = 'Shopee';
      else if (host.includes('goodreads.com')) store = 'Goodreads';

      // Extract readable slug from Tiki/Fahasa URL path
      const segs = u.pathname.split('/').filter(Boolean);
      const lastSeg = decodeURIComponent(segs[segs.length - 1] || '');
      const cleanSlug = lastSeg
        .replace(/\.html?$/i, '')
        .replace(/-p\d+$/i, '')
        .replace(/-i\.\d+\.\d+$/i, '')
        .replace(/-\d{5,}$/i, '')
        .replace(/[-_]+/g, ' ')
        .trim();

      return { isUrl: true, store, url: text, slugQuery: cleanSlug };
    } catch (_) {
      return null;
    }
  }

  async function fetchOpenLibrary(q, isIsbn) {
    const param = isIsbn
      ? `isbn=${encodeURIComponent(q.replace(/[^0-9X]/gi, ''))}`
      : `q=${encodeURIComponent(q)}`;
    const url = `https://openlibrary.org/search.json?${param}&limit=12&fields=title,author_name,cover_i,first_publish_year,language,key,subject`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = await res.json();
    const docs = Array.isArray(json.docs) ? json.docs : [];
    return docs.map((d) => {
      const langs = Array.isArray(d.language) ? d.language : [];
      const isVi = langs.includes('vie') || hasVietnameseChars(d.title);
      return {
        title: String(d.title || '').trim(),
        author: Array.isArray(d.author_name) ? d.author_name.slice(0, 2).join(', ') : '',
        coverUrl: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '',
        genre: mapCategoryToStandard(d.subject || []),
        link: d.key ? `https://openlibrary.org${d.key}` : '',
        source: 'OpenLibrary',
        isVi
      };
    }).filter((x) => x.title);
  }

  async function fetchGoogleBooks(q, isIsbn) {
    const qParam = isIsbn ? `isbn:${q.replace(/[^0-9X]/gi, '')}` : q;
    const langPart = isIsbn ? '' : '&langRestrict=vi';
    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(qParam)}${langPart}&maxResults=8`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = await res.json();
    const items = Array.isArray(json.items) ? json.items : [];
    return items.map((item) => {
      const info = item.volumeInfo || {};
      let thumb = (info.imageLinks && (info.imageLinks.thumbnail || info.imageLinks.smallThumbnail)) || '';
      if (thumb.startsWith('http://')) thumb = thumb.replace('http://', 'https://');
      return {
        title: String(info.title || '').trim(),
        author: Array.isArray(info.authors) ? info.authors.join(', ') : '',
        coverUrl: thumb,
        genre: mapCategoryToStandard(info.categories || []),
        link: info.infoLink || '',
        source: 'Google Books',
        isVi: info.language === 'vi' || hasVietnameseChars(info.title)
      };
    }).filter((x) => x.title);
  }

  async function fetchWikipediaVi(q) {
    const url = `https://vi.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q + ' sách OR "tiểu thuyết" OR truyện')}&utf8=&format=json&origin=*&srlimit=6`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = await res.json();
    const list = (json.query && Array.isArray(json.query.search)) ? json.query.search : [];
    const bookHintRe = /tiểu thuyết|cuốn sách|tác phẩm|truyện dài|truyện ngắn|tập truyện|nhà xuất bản|tác giả|hồi ký|tự truyện|trinh thám|văn học|sách/i;

    return list
      .filter((it) => {
        const plainSnip = String(it.snippet || '').replace(/<[^>]+>/g, '');
        return bookHintRe.test(it.title + ' ' + plainSnip) && !/\(phim\)|\(bài hát\)|\(album\)|\(định hướng\)/i.test(it.title);
      })
      .map((it) => {
        const cleanTitle = String(it.title || '').replace(/\s*\((tiểu thuyết|sách|truyện|truyện ngắn|truyện dài|tác phẩm)\)\s*$/i, '').trim();
        const plainSnip = String(it.snippet || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const authorMatch = plainSnip.match(/(?:của|tác giả|viết bởi)\s+([A-ZÀ-Ỹ][^\.,;\(]{2,36})/u);
        return {
          title: cleanTitle,
          author: authorMatch ? authorMatch[1].trim() : '',
          coverUrl: '',
          genre: mapCategoryToStandard([plainSnip]),
          link: `https://vi.wikipedia.org/wiki/${encodeURIComponent(it.title.replace(/ /g, '_'))}`,
          source: 'Wikipedia VN',
          isVi: true
        };
      })
      .filter((x) => x.title);
  }

  function scoreBookCandidate(item, queryNorm, queryTokens) {
    const titleNorm = stripVN(item.title);
    const authorNorm = stripVN(item.author);
    let score = 0;

    if (titleNorm === queryNorm) score += 70;
    else if (titleNorm.startsWith(queryNorm)) score += 40;
    else if (titleNorm.includes(queryNorm)) score += 28;

    if (queryTokens.length > 0) {
      let titleHits = 0;
      let authorHits = 0;
      queryTokens.forEach((tok) => {
        if (tok.length < 2) return;
        if (titleNorm.includes(tok)) titleHits += 1;
        else if (authorNorm.includes(tok)) authorHits += 1;
      });
      score += (titleHits / queryTokens.length) * 42;
      score += Math.min(20, authorHits * 10);
    }

    if (item.isVi) score += 22;
    if (item.coverUrl) score += 14;
    if (item.author) score += 8;
    // Penalize overly long junk titles
    if (item.title.length > 90) score -= 8;
    return score;
  }

  async function lookupBookOnline(query) {
    const cleaned = String(query || '').trim();
    if (!cleaned) return [];
    const isIsbn = /^[0-9\-X]{10,17}$/i.test(cleaned.replace(/\s+/g, ''));

    const tasks = [
      fetchOpenLibrary(cleaned, isIsbn),
      fetchGoogleBooks(cleaned, isIsbn),
      ...(isIsbn ? [] : [fetchWikipediaVi(cleaned)])
    ];

    const settled = await Promise.allSettled(tasks);
    const merged = [];
    settled.forEach((r) => {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        merged.push(...r.value);
      }
    });

    const queryNorm = stripVN(cleaned);
    const queryTokens = queryNorm.split(' ').filter(Boolean);

    // Score and deduplicate by normalized title + first author
    const scored = merged.map((it) => ({
      ...it,
      _score: scoreBookCandidate(it, queryNorm, queryTokens)
    })).sort((a, b) => b._score - a._score);

    const seen = new Set();
    const deduped = [];
    scored.forEach((it) => {
      const key = `${stripVN(it.title)}|${stripVN(it.author).split(' ').slice(0, 2).join(' ')}`;
      if (seen.has(key)) return;
      seen.add(key);
      deduped.push(it);
    });

    return deduped.slice(0, 8);
  }

  return {
    loadSettings,
    saveSettings,
    loadLocalData,
    saveLocalData,
    isLiveMode,
    generateUniqueId,
    fetchAll,
    upsertBook,
    deleteBook,
    addLog,
    saveMembers,
    resetDemo,
    clearLocalCache,
    buildInviteLink,
    parseInviteFromHash,
    lookupBookOnline,
    parseBookStoreUrl
  };
})();
