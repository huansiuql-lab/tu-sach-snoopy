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

  function loadLocalData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Fallback to default
    }
    const clone = JSON.parse(JSON.stringify(DEFAULT_DATA));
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

    const data = {
      members: json.members && json.members.length ? json.members : ['Thành viên 1', 'Thành viên 2'],
      books: Array.isArray(json.books) ? json.books : [],
      logs: Array.isArray(json.logs) ? json.logs : []
    };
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

  // Tự động tra cứu thông tin sách & ảnh bìa qua Google Books API (miễn phí, không cần key)
  function mapCategoryToStandard(categories) {
    const text = (categories || []).join(' ').toLowerCase();
    if (/comic|manga|graphic novel/.test(text)) return 'Truyện tranh / Manga / Comic';
    if (/detective|mystery|crime|thriller|suspense/.test(text)) return 'Trinh thám & Tâm lý tội phạm';
    if (/business|economics|finance|management|money/.test(text)) return 'Kinh doanh, Tài chính & Quản trị';
    if (/self-help|personal|habit|productivity/.test(text)) return 'Kỹ năng & Phát triển bản thân';
    if (/psychology|family|relationship|parenting|health/.test(text)) return 'Tâm lý, Gia đình & Đời sống';
    if (/science|history|social|biography|philosophy|politics/.test(text)) return 'Khoa học, Lịch sử & Xã hội';
    if (/juvenile|children/.test(text)) return 'Thiếu nhi & Khác';
    return 'Văn học & Tiểu thuyết';
  }

  async function lookupBookOnline(query) {
    const cleaned = String(query || '').trim();
    if (!cleaned) return [];
    const isIsbn = /^[0-9\-X]{10,17}$/i.test(cleaned.replace(/\s+/g, ''));
    const qParam = isIsbn ? `isbn:${cleaned.replace(/[^0-9X]/gi, '')}` : cleaned;

    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(qParam)}&maxResults=5`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Không thể kết nối dịch vụ tra cứu sách.');
    const json = await res.json();
    const items = Array.isArray(json.items) ? json.items : [];

    return items.map((item) => {
      const info = item.volumeInfo || {};
      let thumb = (info.imageLinks && (info.imageLinks.thumbnail || info.imageLinks.smallThumbnail)) || '';
      if (thumb.startsWith('http://')) thumb = thumb.replace('http://', 'https://');
      return {
        title: info.title || '',
        author: Array.isArray(info.authors) ? info.authors.join(', ') : '',
        coverUrl: thumb,
        genre: mapCategoryToStandard(info.categories),
        link: info.infoLink || ''
      };
    }).filter((x) => x.title);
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
    lookupBookOnline
  };
})();
