/* ==========================================================
   TỦ SÁCH NHÀ SNOOPY — LOGIC GIAO DIỆN & TƯƠNG TÁC
   ========================================================== */

(function () {
  const { STATUS_META, COVER_COLORS, STANDARD_GENRES, RECOMMEND_OPTIONS, CURATED_QUOTES } = window.SNOOPY_CONFIG;
  const ICONS = window.SNOOPY_ICONS || {};
  const UI_ICONS = window.UI_ICONS || {};
  const API = window.SnoopyAPI;

  let settings = API.loadSettings();
  let state = {
    data: API.loadLocalData(),
    activeTab: 'all',
    viewMode: 'grid',
    search: '',
    format: 'all',
    genre: 'all',
    member: 'all',
    sortBy: 'updated_desc',
    quoteIndex: 0
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function formatVND(amount) {
    const n = Number(amount) || 0;
    return n.toLocaleString('vi-VN') + ' ₫';
  }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, shareText) {
    const el = $('toast');
    el.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = msg;
    el.appendChild(span);

    if (shareText) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-share-btn';
      btn.textContent = '📤 Báo Zalo';
      btn.addEventListener('click', () => {
        el.classList.add('hidden');
        shareNotifyZalo(shareText);
      });
      el.appendChild(btn);
    }

    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), shareText ? 6500 : 2800);
  }

  async function shareNotifyZalo(summaryText) {
    const appUrl = window.location.origin + window.location.pathname;
    const fullText = `📚 Tủ Sách Chung\n${summaryText}\n👉 Mở xem tại: ${appUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Tủ Sách Chung — Thông báo mới',
          text: fullText,
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(fullText);
      showToast('Đã chép lời nhắn! Mở Zalo dán gửi cho người kia nhé.');
    } catch (_) {
      window.prompt('Sao chép tin nhắn gửi qua Zalo:', fullText);
    }
  }

  function generateId(prefix) {
    return API.generateUniqueId(prefix);
  }

  // V8: So khớp linh hoạt tên thành viên (VD: "Huấn" khớp cả "Anh Huấn" và "Huấn")
  function stripHonorific(name) {
    return String(name || '')
      .trim()
      .toLowerCase()
      .replace(/^(anh|chị|chi|mẹ|me|em|bạn|ban)\s+/i, '')
      .trim();
  }

  function memberMatches(val, member) {
    if (!val || !member) return false;
    const a = String(val).trim().toLowerCase();
    const b = String(member).trim().toLowerCase();
    if (a === b) return true;
    const sa = stripHonorific(a);
    const sb = stripHonorific(b);
    return sa.length >= 2 && sa === sb;
  }

  function isBorrowed(book) {
    return (
      book.status !== 'wishlist' &&
      book.currentHolder &&
      book.owner &&
      book.owner !== 'Chung' &&
      !memberMatches(book.currentHolder, book.owner)
    );
  }

  function getBookAvgRating(book) {
    const reviewRatings = state.data.logs
      .filter((l) => l.bookId === book.id && Number(l.rating) > 0)
      .map((l) => Number(l.rating));
    if (reviewRatings.length > 0) {
      const sum = reviewRatings.reduce((a, b) => a + b, 0);
      return Number((sum / reviewRatings.length).toFixed(1));
    }
    return Number(book.rating) || 0;
  }

  // V7+V9: Trạng thái đọc ĐỘC LẬP & Mốc chương/phút nghe của từng thành viên
  function getMemberReadingState(book, member) {
    if (!member || book.status === 'wishlist') {
      return { status: 'unread', progress: 0, rating: 0, bookmark: '' };
    }
    const mLogs = state.data.logs.filter((l) => l.bookId === book.id && memberMatches(l.member, member));
    const rateLog = mLogs.find((l) => Number(l.rating) > 0);
    const rating = rateLog ? Number(rateLog.rating) : 0;
    let bookmark = '';
    for (const l of mLogs) {
      const bm = String(l.note || '').match(/\[MARK:([^\]]+)\]/);
      if (bm) { bookmark = bm[1].trim(); break; }
    }

    for (const l of mLogs) {
      if (l.action === 'Hoàn thành') return { status: 'completed', progress: 100, rating, bookmark };
      if (l.action === 'Cập nhật tiến độ') {
        const m = String(l.note || '').match(/\[PCT:(\d+)\]|(\d+)%/);
        const pct = m ? Math.min(100, Number(m[1] || m[2]) || 0) : 0;
        return { status: pct >= 100 ? 'completed' : pct > 0 ? 'reading' : 'unread', progress: pct, rating, bookmark };
      }
      if (l.action === 'Đánh giá' && Number(l.rating) > 0) {
        return { status: 'completed', progress: 100, rating, bookmark };
      }
      if (l.action === 'Mượn sách') {
        return { status: 'reading', progress: 10, rating, bookmark };
      }
    }

    if (book.status === 'completed' && (memberMatches(book.owner, member) || book.owner === 'Chung')) {
      return { status: 'completed', progress: 100, rating, bookmark };
    }
    if (book.status === 'reading' && (memberMatches(book.currentHolder, member) || memberMatches(book.owner, member))) {
      return { status: 'reading', progress: Number(book.progress) || 10, rating, bookmark };
    }
    return { status: 'unread', progress: 0, rating, bookmark };
  }

  // V9: Tiện ích Chữ lớn (A+), Nền Đọc Đêm, Giọng nói (Voice-to-Text), Trình phát Audio/YouTube & Xuất ảnh Trích dẫn
  function applyComfortSettings() {
    document.documentElement.classList.toggle('large-text', Boolean(settings.largeText));
    document.body.classList.toggle('night-paper', Boolean(settings.nightMode));
    if ($('btnToggleFontSize')) $('btnToggleFontSize').classList.toggle('active', Boolean(settings.largeText));
    if ($('btnToggleNight')) $('btnToggleNight').classList.toggle('active', Boolean(settings.nightMode));
  }

  function attachVoiceToInput(btn, inputEl) {
    if (!btn || !inputEl) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      btn.addEventListener('click', () => showToast('Trình duyệt này chưa hỗ trợ nhập bằng giọng nói.'));
      return;
    }
    let rec = null;
    btn.addEventListener('click', () => {
      if (rec) {
        rec.stop();
        return;
      }
      rec = new SR();
      rec.lang = 'vi-VN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      btn.classList.add('listening');
      showToast('Đang nghe... hãy nói tiếng Việt.');
      rec.onresult = (ev) => {
        const transcript = ev.results[0][0].transcript;
        inputEl.value = inputEl.value ? `${inputEl.value.trim()} ${transcript}` : transcript;
        inputEl.focus();
      };
      rec.onerror = () => showToast('Không nhận được giọng nói, thử lại nhé.');
      rec.onend = () => {
        btn.classList.remove('listening');
        rec = null;
      };
      rec.start();
    });
  }

  function renderMediaPlayerHtml(book) {
    const link = String(book.link || '').trim();
    if (!link) return '';
    // YouTube embed cho Sách nói
    const ytMatch = link.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (ytMatch && (book.format === 'Audiobook' || book.format === 'Ebook')) {
      return `
        <div class="media-player-box">
          <div style="font-size:0.78rem;font-weight:600;color:var(--ink-secondary);margin-bottom:8px">🎧 Trình phát Sách nói trực tiếp</div>
          <iframe src="https://www.youtube.com/embed/${ytMatch[1]}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>
        </div>
      `;
    }
    // Direct audio file (.mp3 / .m4a / .ogg / .wav)
    if (/\.(mp3|m4a|ogg|wav)(\?.*)?$/i.test(link)) {
      return `
        <div class="media-player-box">
          <div style="font-size:0.78rem;font-weight:600;color:var(--ink-secondary);margin-bottom:8px">🎧 Nghe trực tiếp</div>
          <audio controls preload="none" src="${escapeHtml(link)}"></audio>
        </div>
      `;
    }
    return '';
  }

  function loadCanvasImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function downloadQuoteCardImage(quoteText, sourceText) {
    // Ensure Vietnamese-capable web fonts (Lora & Inter) are loaded before drawing on Canvas
    try {
      if (document.fonts && document.fonts.load) {
        await Promise.all([
          document.fonts.load('italic 500 42px "Lora"'),
          document.fonts.load('italic 700 96px "Lora"'),
          document.fonts.load('600 28px "Inter"'),
          document.fonts.load('500 22px "Inter"'),
          document.fonts.ready,
        ]);
      }
    } catch (_) {
      // Fallback to system Vietnamese-safe fonts
    }

    const [artImg, badgeImg] = await Promise.all([
      loadCanvasImage('assets/snoopy-flower.jpg'),
      loadCanvasImage('assets/snoopy-smile.jpg'),
    ]);

    const cleanQuote = String(quoteText || '').normalize('NFC').trim();
    const cleanSource = String(sourceText || 'Tủ Sách Chung').normalize('NFC').trim();

    const drawCard = (includeImages) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');

      // Warm paper background
      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(0, 0, 1080, 1080);

      // Subtle editorial border
      ctx.strokeStyle = '#E7E1D6';
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, 984, 984);

      // Top Snoopy ink illustration blended seamlessly onto warm paper
      let contentTopY = 160;
      if (includeImages && artImg && artImg.naturalWidth > 0) {
        const targetH = 195;
        const targetW = Math.min(340, (artImg.naturalWidth / artImg.naturalHeight) * targetH);
        const drawH = (artImg.naturalHeight / artImg.naturalWidth) * targetW;
        const drawX = (1080 - targetW) / 2;
        const drawY = 86;
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(artImg, drawX, drawY, targetW, drawH);
        ctx.restore();
        contentTopY = drawY + drawH + 22;
      }

      // Crimson accent rule
      ctx.strokeStyle = '#C83228';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(490, contentTopY);
      ctx.lineTo(590, contentTopY);
      ctx.stroke();

      // Opening quote mark (Lora Vietnamese serif)
      ctx.fillStyle = '#C83228';
      ctx.font = 'italic 700 84px "Lora", "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('“', 540, contentTopY + 78);

      // Word wrap quote text with Vietnamese-safe Lora serif (auto-scale for long quotes)
      const isLong = cleanQuote.length > 150;
      const fontSize = isLong ? 35 : 42;
      const lineH = isLong ? 56 : 64;
      ctx.fillStyle = '#1C1917';
      ctx.font = `italic 500 ${fontSize}px "Lora", "Times New Roman", serif`;

      const maxW = 820;
      const words = cleanQuote.split(/\s+/).filter(Boolean);
      const lines = [];
      let curr = '';
      words.forEach((w) => {
        const test = curr ? `${curr} ${w}` : w;
        if (ctx.measureText(test).width > maxW) {
          if (curr) lines.push(curr);
          curr = w;
        } else {
          curr = test;
        }
      });
      if (curr) lines.push(curr);

      const visibleLines = lines.slice(0, 8);
      const quoteBlockH = visibleLines.length * lineH;
      const zoneTop = contentTopY + 115;
      const zoneBottom = 835;
      const startY = Math.max(zoneTop + fontSize, zoneTop + (zoneBottom - zoneTop - quoteBlockH) / 2 + fontSize * 0.75);

      visibleLines.forEach((ln, idx) => {
        ctx.fillText(ln, 540, startY + idx * lineH);
      });

      // Source attribution (wrapped if needed)
      ctx.fillStyle = '#6E685F';
      ctx.font = '600 26px "Inter", "Segoe UI", system-ui, sans-serif';
      const srcY = Math.min(878, startY + (visibleLines.length - 1) * lineH + 74);
      const srcText = `— ${cleanSource}`;
      ctx.fillText(srcText, 540, srcY, 840);

      // Footer watermark with circular Snoopy avatar badge
      const footerY = 964;
      const label = 'TỦ SÁCH CHUNG';
      ctx.font = '600 21px "Inter", "Segoe UI", system-ui, sans-serif';
      const labelW = ctx.measureText(label).width;

      if (includeImages && badgeImg && badgeImg.naturalWidth > 0) {
        const r = 19;
        const gap = 12;
        const totalW = r * 2 + gap + labelW;
        const startX = (1080 - totalW) / 2;

        ctx.save();
        ctx.beginPath();
        ctx.arc(startX + r, footerY - 7, r, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(badgeImg, startX, footerY - 7 - r, r * 2, r * 2);
        ctx.restore();

        ctx.strokeStyle = '#E7E1D6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(startX + r, footerY - 7, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#8A8177';
        ctx.textAlign = 'left';
        ctx.fillText(label, startX + r * 2 + gap, footerY);
      } else {
        ctx.fillStyle = '#8A8177';
        ctx.textAlign = 'center';
        ctx.fillText(label, 540, footerY);
      }

      return canvas;
    };

    let dataUrl = '';
    try {
      const canvas = drawCard(true);
      dataUrl = canvas.toDataURL('image/png');
    } catch (_) {
      const fallbackCanvas = drawCard(false);
      dataUrl = fallbackCanvas.toDataURL('image/png');
    }

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `trich-dan-tu-sach-${todayISO()}.png`;
    a.click();
    showToast('Đã lưu ảnh thẻ trích dẫn về máy!');
  }

  function extractCountryCounts(books) {
    const known = ['Việt Nam', 'Trung Quốc', 'Mỹ', 'Anh', 'Pháp', 'Nga', 'Brazil', 'Úc', 'Kyrgyzstan', 'Nhật Bản', 'Hàn Quốc', 'Đức', 'Ý', 'Tây Ban Nha', 'Ấn Độ'];
    const map = {};
    books.forEach((b) => {
      const loc = String(b.location || '');
      known.forEach((c) => {
        if (loc.toLowerCase().includes(c.toLowerCase())) {
          map[c] = (map[c] || 0) + 1;
        }
      });
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }

  // V7: Tính đồng thuận mua chung cho sách trong Kế hoạch mua (Wishlist)
  function getWishlistConsensus(book) {
    const logs = state.data.logs.filter((l) => l.bookId === book.id);
    const voteLogs = logs.filter((l) => l.action === 'Tán thành mua chung');
    const approvers = new Set();
    if (book.owner && book.owner !== 'Chung') approvers.add(book.owner);
    voteLogs.forEach((l) => { if (l.member) approvers.add(l.member); });

    const totalMembers = Math.max(1, (state.data.members || []).length);
    const needed = Math.min(2, totalMembers);
    const approverList = [...approvers];
    const isSharedPlan = book.owner === 'Chung' || voteLogs.length > 0;
    const isConsensus = approverList.length >= needed && isSharedPlan;
    const myApproved = approverList.includes(settings.activeUser);
    const discCount = logs.filter((l) => l.action === 'Thảo luận').length;

    return { approvers: approverList, isSharedPlan, isConsensus, myApproved, discCount };
  }

  function renderStars(score) {
    const n = Math.round(Number(score) || 0);
    if (!n) return '<span style="color:#9A948A">Chưa chấm</span>';
    return `<span class="stars">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span> <small>(${score})</small>`;
  }

  function coverColorFor(id) {
    let hash = 0;
    const str = String(id || 'BK');
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return COVER_COLORS[Math.abs(hash) % COVER_COLORS.length];
  }

  function pickInkArtwork(book) {
    if (book.status === 'wishlist') return ICONS.heart || '';
    if (book.status === 'reading') return ICONS.read || '';
    const g = String(book.genre || '');
    if (g.includes('Trinh thám')) return ICONS.detective || '';
    if (g.includes('Kinh doanh') || g.includes('Kỹ năng')) return ICONS.tea || '';
    if (g.includes('Khoa học') || g.includes('Thiếu nhi') || g.includes('Truyện tranh')) return ICONS.moon || '';
    // Đa dạng hóa tinh tế cho dòng Văn học / Tâm lý bằng 3 bức nét mực tay cùng phong cách
    const pool = [ICONS.flower, ICONS.read, ICONS.tea, ICONS.moon].filter(Boolean);
    let h = 0;
    const s = String(book.id || book.title || '');
    for (let i = 0; i < s.length; i++) h = s.charCodeAt(i) + ((h << 5) - h);
    return pool[Math.abs(h) % pool.length] || ICONS.flower || '';
  }

  function renderCoverHtml(book, extraClass = '') {
    const art = pickInkArtwork(book);
    const shortTitle = `${escapeHtml(book.title.slice(0, 26))}${book.title.length > 26 ? '…' : ''}`;
    const fallbackHtml = `<div class="book-cover-fallback">${art}<span class="cover-fallback-title">${shortTitle}</span></div>`;
    if (book.coverUrl) {
      return `
        <div class="book-cover ${extraClass}">
          <img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)}" loading="lazy"
            onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" />
          <div class="book-cover-fallback" style="display:none">${art}<span class="cover-fallback-title">${shortTitle}</span></div>
        </div>
      `;
    }
    return `<div class="book-cover ${extraClass}">${fallbackHtml}</div>`;
  }

  function mountSnoopyDecor() {
    if ($('emptyMascot') && ICONS.empty) $('emptyMascot').innerHTML = ICONS.empty;
    if ($('footerArt') && ICONS.footer) $('footerArt').innerHTML = ICONS.footer;
    document.querySelectorAll('.ui-ico[data-ui-ico]').forEach((el) => {
      const k = el.dataset.uiIco;
      if (UI_ICONS[k]) el.innerHTML = UI_ICONS[k];
    });
  }

  // Theme & Sync Header
  function applyThemeSettings() {
    $('shelfTitle').textContent = settings.shelfTitle || 'Tủ Sách Chung';
    const slot = $('mascotSlot');
    if (settings.mascotUrl && settings.mascotUrl.trim()) {
      slot.innerHTML = `<img src="${escapeHtml(settings.mascotUrl.trim())}" alt="Snoopy Mascot" />`;
    } else if (ICONS.avatar) {
      slot.innerHTML = ICONS.avatar;
    }
  }

  function renderHeroQuickMembers() {
    const el = $('heroQuickMembers');
    if (!el) return;
    const members = state.data.members || ['Anh Huấn', 'Snoopy'];
    const items = [
      { value: 'all', label: `Cả tủ (${state.data.books.length})` },
      ...members.map((m) => {
        const cnt = state.data.books.filter((b) => memberMatches(b.owner, m) || memberMatches(b.currentHolder, m)).length;
        return { value: m, label: `${m} (${cnt})` };
      }),
      {
        value: 'Chung',
        label: `Sách Chung (${state.data.books.filter((b) => b.owner === 'Chung').length})`
      }
    ];
    el.innerHTML = items.map((it) => `
      <button type="button" class="hero-member-pill ${state.member === it.value ? 'active' : ''}" data-hero-member="${escapeHtml(it.value)}">
        ${escapeHtml(it.label)}
      </button>
    `).join('');

    el.querySelectorAll('[data-hero-member]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.member = btn.dataset.heroMember;
        $('filterMember').value = state.member;
        if (state.activeTab === 'activity' || state.activeTab === 'budget') {
          state.activeTab = 'all';
          $('statusTabs').querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.status === 'all'));
        }
        renderHeroQuickMembers();
        renderBooks();
      });
    });
  }

  function updateSyncIndicator(status, message) {
    const dot = $('syncDot');
    const label = $('syncLabel');
    if (dot) {
      dot.className = 'avatar-sync-dot ' + (status === 'live' ? 'status-live' : status === 'error' ? 'status-error' : 'status-local');
      dot.title = message;
    }
    if (label) label.textContent = message;
  }

  // Populate Dynamic Selects (Members & Genres)
  function populateDropdowns() {
    const members = state.data.members || ['Thành viên 1', 'Thành viên 2'];

    // Active user switcher (nằm gọn trong Cài đặt) + nhãn cố định trên thanh tiêu đề
    const activeSel = $('activeUserSelect');
    if (activeSel) {
      activeSel.innerHTML = members.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
      if (!members.includes(settings.activeUser)) {
        settings.activeUser = members[0] || 'Thành viên 1';
        API.saveSettings(settings);
      }
      activeSel.value = settings.activeUser;
    }
    const badge = $('activeUserBadge');
    if (badge) {
      badge.textContent = settings.activeUser || 'Thành viên';
    }

    // Filter Member
    const fm = $('filterMember');
    const prevFm = fm.value;
    fm.innerHTML = `<option value="all">Mọi thành viên</option>` +
      members.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('') +
      `<option value="Chung">Sách Chung</option>`;
    if ([...fm.options].some((o) => o.value === prevFm)) fm.value = prevFm;

    // Filter Genre & Form Genre (7 chuẩn + giá trị cũ nếu có)
    const allGenres = [...new Set([
      ...(STANDARD_GENRES || []),
      ...state.data.books.map((b) => b.genre).filter(Boolean)
    ])];
    const fg = $('filterGenre');
    const prevFg = fg.value;
    fg.innerHTML = `<option value="all">Mọi thể loại</option>` +
      allGenres.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');
    if ([...fg.options].some((o) => o.value === prevFg)) fg.value = prevFg;

    $('fieldGenre').innerHTML = allGenres
      .map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`)
      .join('');

    // Form Owner & Current Holder
    const ownerOpts = members.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('') +
      `<option value="Chung">Sách Chung</option>`;
    $('fieldOwner').innerHTML = ownerOpts;

    const holderOpts = `<option value="">Chưa có / Trên kệ</option>` +
      members.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
    $('fieldCurrentHolder').innerHTML = holderOpts;
  }

  // Render KPI Dashboard (an toàn khi đã chuyển KPI sang tab Thống kê & Ngân sách)
  function renderKPIs() {
    if (!$('kpiTotal')) return;
    const books = state.data.books;
    const total = books.length;
    const reading = books.filter((b) => b.status === 'reading');
    const completed = books.filter((b) => b.status === 'completed');
    const wishlist = books.filter((b) => b.status === 'wishlist');
    const borrowed = books.filter(isBorrowed);

    const paperCount = books.filter((b) => b.format === 'Sách giấy').length;
    const ebookCount = books.filter((b) => b.format === 'Ebook').length;
    const comicCount = books.filter((b) => b.format === 'Truyện tranh').length;

    const spent = books
      .filter((b) => b.status !== 'wishlist')
      .reduce((acc, b) => acc + (Number(b.price) || 0), 0);
    const wishBudget = wishlist.reduce((acc, b) => acc + (Number(b.price) || 0), 0);

    $('kpiTotal').textContent = total;
    $('kpiFormatBreakdown').textContent = `Giấy: ${paperCount} · Ebook: ${ebookCount} · Truyện: ${comicCount}`;

    $('kpiReading').textContent = reading.length;
    $('kpiBorrowing').textContent = `Đang cho mượn: ${borrowed.length} cuốn`;

    $('kpiCompleted').textContent = completed.length;
    $('kpiSpent').textContent = `Đã chi: ${formatVND(spent)}`;

    $('kpiWishlist').textContent = wishlist.length;
    $('kpiWishlistBudget').textContent = `Dự kiến: ${formatVND(wishBudget)}`;
  }

  // Filter & Sort Books
  function getFilteredBooks() {
    const q = state.search.trim().toLowerCase();
    const priorityRank = { 'Cao': 1, 'Trung bình': 2, 'Thấp': 3 };

    return state.data.books
      .filter((b) => {
        if (state.activeTab === 'borrowed') {
          if (!isBorrowed(b)) return false;
        } else if (state.activeTab !== 'all' && b.status !== state.activeTab) {
          return false;
        }

        if (state.format !== 'all' && b.format !== state.format) return false;
        if (state.genre !== 'all' && b.genre !== state.genre) return false;
        if (state.member !== 'all') {
          if (state.member === 'Chung') {
            if (b.owner !== 'Chung') return false;
          } else if (!memberMatches(b.owner, state.member) && !memberMatches(b.currentHolder, state.member)) {
            return false;
          }
        }
        if (q) {
          const qNorm = normalizeText(q);
          const hayNorm = normalizeText(`${b.title} ${b.author} ${b.genre} ${b.volume} ${b.quote} ${b.location}`);
          if (qNorm && !hayNorm.includes(qNorm)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (state.sortBy) {
          case 'title_asc':
            return a.title.localeCompare(b.title, 'vi');
          case 'rating_desc':
            return getBookAvgRating(b) - getBookAvgRating(a);
          case 'price_desc':
            return (Number(b.price) || 0) - (Number(a.price) || 0);
          case 'priority_asc':
            return (priorityRank[a.priority] || 2) - (priorityRank[b.priority] || 2);
          default:
            return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
        }
      });
  }

  // Daily Quote (ưu tiên câu trích dẫn giàu cảm xúc, không chứa tên thành viên)
  function renderDailyQuote() {
    const memberNames = (state.data.members || []).map((m) => m.toLowerCase());
    const bookQuotes = state.data.books
      .filter((b) => {
        const q = String(b.quote || '').trim();
        if (!q) return false;
        const low = q.toLowerCase();
        return !memberNames.some((m) => m && low.includes(m));
      })
      .map((b) => ({ text: b.quote, source: `${b.title} — ${b.author}` }));

    const curated = Array.isArray(CURATED_QUOTES) ? CURATED_QUOTES : [];
    const pool = [...curated, ...bookQuotes];
    const bar = $('dailyQuoteBar');
    if (pool.length === 0) {
      bar.classList.add('hidden');
      return;
    }
    const picked = pool[state.quoteIndex % pool.length];
    $('dailyQuoteText').textContent = `“${picked.text}”`;
    $('dailyQuoteSource').textContent = `— ${picked.source}`;
    bar.classList.remove('hidden');
  }

  // Render Recommend Inbox (Gợi ý đọc sách từ người kia)
  function renderRecommendInbox() {
    const box = $('recommendInbox');
    if (!box) return;
    const me = settings.activeUser;
    const recs = state.data.logs.filter((l) => {
      if (l.action !== 'Gợi ý đọc') return false;
      if (!me) return true;
      return l.member !== me;
    }).slice(0, 3);

    if (recs.length === 0) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="recommend-inbox-title">💌 Gợi ý đọc sách dành cho ${escapeHtml(me || 'bạn')}</div>
      ${recs.map((r) => {
        const b = state.data.books.find((x) => x.id === r.bookId);
        const title = b ? b.title : r.bookId;
        return `
          <div class="recommend-item" data-id="${escapeHtml(r.bookId)}">
            <div><strong>${escapeHtml(r.member)}</strong> gợi ý đọc <strong>${escapeHtml(title)}</strong>: <em>“${escapeHtml(r.note)}”</em></div>
            <small style="color:var(--ink-muted);white-space:nowrap">${escapeHtml(r.date)}</small>
          </div>
        `;
      }).join('')}
    `;
    box.querySelectorAll('[data-id]').forEach((el) => {
      el.addEventListener('click', () => openDetailModal(el.dataset.id));
    });
  }

  // Render Quote Journal (Tab Sổ trích dẫn)
  function renderQuoteJournal() {
    const container = $('booksContainer');
    const emptyEl = $('emptyState');
    const items = state.data.books
      .filter((b) => b.quote && b.quote.trim())
      .map((b) => ({ id: b.id, quote: b.quote, title: b.title, author: b.author }));

    if (items.length === 0) {
      container.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');
    container.className = 'quote-journal-grid';
    container.innerHTML = items.map((it, idx) => `
      <article class="quote-journal-card" data-id="${escapeHtml(it.id)}">
        <blockquote>“${escapeHtml(it.quote)}”</blockquote>
        <div class="quote-journal-meta">
          <span><strong>${escapeHtml(it.title)}</strong> · ${escapeHtml(it.author)}</span>
          <button type="button" class="btn btn-ghost btn-sm" data-save-q="${idx}" title="Tải ảnh trích dẫn">🖼️</button>
        </div>
      </article>
    `).join('');

    container.querySelectorAll('[data-save-q]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const it = items[Number(btn.dataset.saveQ)];
        if (it) downloadQuoteCardImage(it.quote, `${it.title} — ${it.author}`);
      });
    });
    container.querySelectorAll('[data-id]').forEach((el) => {
      el.addEventListener('click', () => openDetailModal(el.dataset.id));
    });
  }

  // Render Author Shelf (Gom theo Tác giả)
  function renderAuthorShelf(list) {
    const container = $('booksContainer');
    const groups = {};
    list.forEach((b) => {
      const a = (b.author || 'Chưa rõ tác giả').trim();
      if (!groups[a]) groups[a] = [];
      groups[a].push(b);
    });
    const sorted = Object.entries(groups).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'vi'));

    container.className = 'author-groups';
    container.innerHTML = sorted.map(([author, books]) => `
      <article class="author-group-card">
        <div class="author-group-head">
          <h3>${escapeHtml(author)}</h3>
          <span class="status-badge pill-format">${books.length} cuốn</span>
        </div>
        <div class="author-book-chips">
          ${books.map((b) => `
            <button type="button" class="author-book-chip" data-id="${escapeHtml(b.id)}">
              ${escapeHtml(b.title)}${b.volume ? ` (${escapeHtml(b.volume)})` : ''}
            </button>
          `).join('')}
        </div>
      </article>
    `).join('');

    container.querySelectorAll('[data-id]').forEach((el) => {
      el.addEventListener('click', () => openDetailModal(el.dataset.id));
    });
  }

  // Render Activity Feed + Taste Match (Tab Nhật ký & Gu đọc)
  function renderActivityFeed() {
    const container = $('booksContainer');
    const emptyEl = $('emptyState');
    const books = state.data.books;
    const logs = state.data.logs.slice(0, 40);

    // Tính toán Độ hợp gu đọc sách
    const sharedCount = books.filter((b) => b.owner === 'Chung').length;
    const genreCounts = {};
    const authorCounts = {};
    books.forEach((b) => {
      if (b.genre) genreCounts[b.genre] = (genreCounts[b.genre] || 0) + 1;
      if (b.author && b.author !== 'Nhiều tác giả') authorCounts[b.author] = (authorCounts[b.author] || 0) + 1;
    });
    const topGenre = Object.entries(genreCounts).sort((a, b) => b[1] - a[1])[0];
    const topAuthor = Object.entries(authorCounts).sort((a, b) => b[1] - a[1])[0];

    // V12: Album Kỷ niệm Đọc sách theo Tháng/Năm (Reading Timeline)
    const monthGroups = {};
    logs.forEach((l) => {
      const d = String(l.date || '');
      const ym = /^\d{4}-\d{2}/.test(d) ? d.slice(0, 7) : 'Khác';
      if (!monthGroups[ym]) monthGroups[ym] = [];
      monthGroups[ym].push(l);
    });
    const sortedMonths = Object.keys(monthGroups).sort((a, b) => b.localeCompare(a));

    const timelineHtml = sortedMonths.length ? sortedMonths.map((ym) => {
      const mLogs = monthGroups[ym];
      const [yyyy, mm] = ym.includes('-') ? ym.split('-') : ['', ''];
      const heading = yyyy ? `Tháng ${Number(mm)}/${yyyy}` : 'Gần đây';
      const doneInMonth = mLogs.filter((l) => l.action === 'Hoàn thành').length;
      return `
        <section class="timeline-month-card">
          <div class="timeline-month-head">
            <h3>🗓️ ${escapeHtml(heading)}</h3>
            <span class="timeline-month-meta">${mLogs.length} hoạt động${doneInMonth ? ` · 🎉 ${doneInMonth} cuốn hoàn thành` : ''}</span>
          </div>
          <div class="timeline-month-items">
            ${mLogs.map((l) => {
              const book = books.find((b) => b.id === l.bookId);
              const bookTitle = book ? book.title : l.bookId;
              const cleanNote = String(l.note || '').replace(/\[PCT:\d+\]/g, '').replace(/\[MARK:[^\]]+\]/g, '').trim();
              return `
                <article class="feed-card" data-id="${escapeHtml(l.bookId)}">
                  <div>
                    <div style="font-weight:600;margin-bottom:3px">
                      <span style="color:var(--accent)">${escapeHtml(l.member)}</span>
                      · ${escapeHtml(l.action)}
                      · <strong>${escapeHtml(bookTitle)}</strong>
                      ${Number(l.rating) > 0 ? ` ${renderStars(l.rating)}` : ''}
                    </div>
                    ${cleanNote ? `<div style="font-size:0.84rem;color:var(--ink-secondary)">${escapeHtml(cleanNote)}</div>` : ''}
                  </div>
                  <small style="color:var(--ink-muted);white-space:nowrap">${escapeHtml(l.date)}</small>
                </article>
              `;
            }).join('')}
          </div>
        </section>
      `;
    }).join('') : '<p style="font-size:0.86rem;color:var(--ink-muted)">Chưa có hoạt động gần đây.</p>';

    emptyEl.classList.add('hidden');
    container.className = 'feed-list';
    container.innerHTML = `
      <section class="taste-match-card" aria-label="Gu đọc chung">
        <div class="taste-stat">
          <span class="taste-stat-label">Sách chung / đọc chung</span>
          <span class="taste-stat-val">${sharedCount} cuốn</span>
        </div>
        <div class="taste-stat">
          <span class="taste-stat-label">Thể loại chủ đạo</span>
          <span class="taste-stat-val">${topGenre ? `${escapeHtml(topGenre[0])} (${topGenre[1]})` : '—'}</span>
        </div>
        <div class="taste-stat">
          <span class="taste-stat-label">Tác giả nhiều sách nhất</span>
          <span class="taste-stat-val">${topAuthor ? `${escapeHtml(topAuthor[0])} (${topAuthor[1]})` : '—'}</span>
        </div>
      </section>
      ${timelineHtml}
    `;

    container.querySelectorAll('[data-id]').forEach((el) => {
      el.addEventListener('click', () => openDetailModal(el.dataset.id));
    });
  }

  // Render Budget & Stats Panel (Tab Thống kê & Ngân sách — gộp 4 ô KPI + Gu đọc + Ngân sách + Nhật ký gần đây)
  function renderBudgetPanel() {
    const container = $('booksContainer');
    const emptyEl = $('emptyState');
    emptyEl.classList.add('hidden');

    const books = state.data.books;
    const owned = books.filter((b) => b.status !== 'wishlist');
    const reading = books.filter((b) => b.status === 'reading');
    const completed = books.filter((b) => b.status === 'completed');
    const wishlist = books.filter((b) => b.status === 'wishlist');
    const borrowed = books.filter(isBorrowed);
    const highWish = wishlist.filter((b) => b.priority === 'Cao');

    const paperCount = books.filter((b) => b.format === 'Sách giấy').length;
    const ebookCount = books.filter((b) => b.format === 'Ebook').length;
    const comicCount = books.filter((b) => b.format === 'Truyện tranh').length;

    const totalSpent = owned.reduce((s, b) => s + (Number(b.price) || 0), 0);
    const totalWish = wishlist.reduce((s, b) => s + (Number(b.price) || 0), 0);
    const highWishTotal = highWish.reduce((s, b) => s + (Number(b.price) || 0), 0);
    const cap = Number(settings.budgetCap) || 0;
    const pct = cap > 0 ? Math.round((totalSpent / cap) * 100) : 0;
    const barClass = pct > 100 ? 'over' : pct >= 80 ? 'warn' : '';

    // Gu đọc chung
    const sharedCount = books.filter((b) => b.owner === 'Chung').length;
    const genreCounts = {};
    const authorCounts = {};
    books.forEach((b) => {
      if (b.genre) genreCounts[b.genre] = (genreCounts[b.genre] || 0) + 1;
      if (b.author && b.author !== 'Nhiều tác giả') authorCounts[b.author] = (authorCounts[b.author] || 0) + 1;
    });
    const topGenre = Object.entries(genreCounts).sort((a, b) => b[1] - a[1])[0];
    const topAuthor = Object.entries(authorCounts).sort((a, b) => b[1] - a[1])[0];

    // Split by owner
    const ownerTotals = {};
    owned.forEach((b) => {
      const k = b.owner || 'Chung';
      ownerTotals[k] = (ownerTotals[k] || 0) + (Number(b.price) || 0);
    });
    const splitRows = Object.entries(ownerTotals)
      .sort((a, b) => b[1] - a[1])
      .map(([name, amt]) => `
        <div class="split-row">
          <span>${name === 'Chung' ? 'Sách Chung' : escapeHtml(name)}</span>
          <strong>${formatVND(amt)}</strong>
        </div>
      `).join('') || '<p style="font-size:0.86rem;color:var(--ink-muted)">Chưa có dữ liệu chi tiêu.</p>';

    const highWishRows = highWish.map((b) => `
      <div class="split-row" style="cursor:pointer" data-id="${escapeHtml(b.id)}">
        <span>${escapeHtml(b.title)}${b.volume ? ` (${escapeHtml(b.volume)})` : ''}</span>
        <strong class="price-tag">${formatVND(b.price)}</strong>
      </div>
    `).join('') || '<p style="font-size:0.86rem;color:var(--ink-muted)">Không có cuốn Kế hoạch mua nào ở mức ưu tiên Cao.</p>';

    const recentLogs = state.data.logs.slice(0, 10);
    const countries = extractCountryCounts(books);
    const currentYear = new Date().getFullYear();

    container.className = 'plan-board';
    container.innerHTML = `
      <section class="wrapped-card" aria-label="Tổng kết năm đọc sách">
        <div class="wrapped-head">
          <h3>✨ Hành trình Đọc sách ${currentYear} (Year in Books)</h3>
          <button type="button" class="btn btn-secondary btn-sm" id="btnSaveWrapped">🖼️ Lưu ảnh tổng kết</button>
        </div>
        <div class="wrapped-grid">
          <div class="wrapped-stat">
            <div class="wrapped-stat-num">${completed.length}</div>
            <div class="wrapped-stat-lbl">Cuốn đã hoàn thành</div>
          </div>
          <div class="wrapped-stat">
            <div class="wrapped-stat-num">${countries.length}</div>
            <div class="wrapped-stat-lbl">Quốc gia đã đi qua</div>
          </div>
          <div class="wrapped-stat">
            <div class="wrapped-stat-num">${sharedCount}</div>
            <div class="wrapped-stat-lbl">Cuốn sách chung</div>
          </div>
          <div class="wrapped-stat">
            <div class="wrapped-stat-num" style="font-size:1.05rem">${topAuthor ? escapeHtml(topAuthor[0]) : '—'}</div>
            <div class="wrapped-stat-lbl">Tác giả gắn bó nhất</div>
          </div>
        </div>
      </section>

      ${countries.length ? `
        <section class="plan-section">
          <div class="plan-section-head">
            <h3>🌍 Bản đồ Quốc gia qua trang sách (${countries.length} quốc gia)</h3>
            <small style="color:var(--ink-muted)">Chạm vào tên nước để lọc sách</small>
          </div>
          <div class="country-chips">
            ${countries.map(([c, cnt]) => `<button type="button" class="country-chip" data-country="${escapeHtml(c)}">${escapeHtml(c)} (${cnt})</button>`).join('')}
          </div>
        </section>
      ` : ''}

      <section class="kpi-strip" aria-label="Tổng quan tủ sách">
        <article class="kpi-cell">
          <span class="kpi-label"><span class="status-dot dot-total"></span> Tổng tủ sách</span>
          <div class="kpi-value">${books.length}</div>
          <div class="kpi-sub">Giấy: ${paperCount} · Ebook: ${ebookCount} · Truyện: ${comicCount}</div>
        </article>
        <article class="kpi-cell">
          <span class="kpi-label"><span class="status-dot dot-reading"></span> Đang đọc</span>
          <div class="kpi-value">${reading.length}</div>
          <div class="kpi-sub">Đang cho mượn: ${borrowed.length} cuốn</div>
        </article>
        <article class="kpi-cell">
          <span class="kpi-label"><span class="status-dot dot-completed"></span> Đã đọc</span>
          <div class="kpi-value">${completed.length}</div>
          <div class="kpi-sub">Đã chi: ${formatVND(totalSpent)}</div>
        </article>
        <article class="kpi-cell">
          <span class="kpi-label"><span class="status-dot dot-wishlist"></span> Kế hoạch mua</span>
          <div class="kpi-value">${wishlist.length}</div>
          <div class="kpi-sub">Dự kiến: ${formatVND(totalWish)}</div>
        </article>
      </section>

      <section class="taste-match-card" style="margin-bottom:0" aria-label="Gu đọc chung">
        <div class="taste-stat">
          <span class="taste-stat-label">Sách chung / đọc chung</span>
          <span class="taste-stat-val">${sharedCount} cuốn</span>
        </div>
        <div class="taste-stat">
          <span class="taste-stat-label">Thể loại chủ đạo</span>
          <span class="taste-stat-val">${topGenre ? `${escapeHtml(topGenre[0])} (${topGenre[1]})` : '—'}</span>
        </div>
        <div class="taste-stat">
          <span class="taste-stat-label">Tác giả nhiều sách nhất</span>
          <span class="taste-stat-val">${topAuthor ? `${escapeHtml(topAuthor[0])} (${topAuthor[1]})` : '—'}</span>
        </div>
      </section>

      <div class="budget-grid">
        <article class="budget-card budget-full">
          <h3>Hạn mức &amp; Tiến độ chi tiêu mua sách</h3>
          <div class="split-row">
            <span>Đã chi (Sách đã sở hữu)</span>
            <strong>${formatVND(totalSpent)}</strong>
          </div>
          <div class="split-row">
            <span>Hạn mức đặt ra (chỉnh trong Cài đặt)</span>
            <strong>${cap > 0 ? formatVND(cap) : 'Chưa đặt hạn mức'}</strong>
          </div>
          ${cap > 0 ? `
            <div class="budget-bar-track">
              <div class="budget-bar-fill ${barClass}" style="width:${Math.min(pct, 100)}%"></div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:600">
              <span>Đã dùng: ${pct}%</span>
              <span>${cap >= totalSpent ? `Còn lại: ${formatVND(cap - totalSpent)}` : `Vượt hạn mức: ${formatVND(totalSpent - cap)}`}</span>
            </div>
          ` : ''}
        </article>

        <article class="budget-card">
          <h3>Chi tiêu theo Thành viên &amp; Quỹ Chung</h3>
          ${splitRows}
        </article>

        <article class="budget-card">
          <h3>Giỏ mua đợt tới (Ưu tiên Cao)</h3>
          ${highWishRows}
          <div class="split-row" style="margin-top:8px;border-top:1px solid var(--ink);padding-top:10px">
            <span><strong>Tổng cần cho đợt tới (${highWish.length} cuốn)</strong></span>
            <strong class="price-tag">${formatVND(highWishTotal)}</strong>
          </div>
          <div style="font-size:0.78rem;color:var(--ink-muted);margin-top:4px">
            Tổng toàn bộ Kế hoạch mua (${wishlist.length} cuốn): ${formatVND(totalWish)}
          </div>
        </article>
      </div>

      ${recentLogs.length ? `
        <section class="plan-section">
          <div class="plan-section-head"><h3>Nhật ký hoạt động gần đây</h3></div>
          <div class="feed-list">
            ${recentLogs.map((l) => {
              const bk = books.find((x) => x.id === l.bookId);
              return `
                <div class="feed-card" data-id="${escapeHtml(l.bookId)}">
                  <div>
                    <div style="font-weight:600;margin-bottom:2px">
                      <span style="color:var(--accent)">${escapeHtml(l.member)}</span> · ${escapeHtml(l.action)} · <strong>${escapeHtml(bk ? bk.title : l.bookId)}</strong>
                    </div>
                    <div style="font-size:0.82rem;color:var(--ink-secondary)">${escapeHtml(l.note)}</div>
                  </div>
                  <small style="color:var(--ink-muted);white-space:nowrap">${escapeHtml(l.date)}</small>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      ` : ''}
    `;

    const btnWrapped = $('btnSaveWrapped');
    if (btnWrapped) {
      btnWrapped.addEventListener('click', () => {
        const summary = `Hành trình ${currentYear}: ${completed.length} cuốn đã đọc qua ${countries.length} quốc gia, ${sharedCount} cuốn sách chung. Tác giả gắn bó nhất: ${topAuthor ? topAuthor[0] : 'nhiều tác giả'}.`;
        downloadQuoteCardImage(summary, `Year in Books ${currentYear}`);
      });
    }
    container.querySelectorAll('[data-country]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.search = btn.dataset.country;
        $('searchInput').value = btn.dataset.country;
        exitHomeView('all');
        showToast(`Đang lọc sách quốc gia: ${btn.dataset.country}`);
      });
    });
    container.querySelectorAll('[data-id]').forEach((el) => {
      el.addEventListener('click', () => openDetailModal(el.dataset.id));
    });
  }

  // V7: Không gian 1 — Kế hoạch Mua sách & Thống nhất Tủ chung
  async function approveBookForSharedShelf(bookId) {
    const book = state.data.books.find((b) => b.id === bookId);
    if (!book) return;
    const me = settings.activeUser || 'Thành viên';
    try {
      if (book.owner !== 'Chung') {
        const updated = { ...book, owner: 'Chung', priority: 'Cao', updatedAt: todayISO() };
        await API.upsertBook(settings, state.data, updated);
      }
      await API.addLog(settings, state.data, {
        logId: generateId('LG'),
        bookId: book.id,
        member: me,
        action: 'Tán thành mua chung',
        rating: 0,
        note: `${me} tán thành đưa cuốn này vào Tủ sách chung.`,
        date: todayISO()
      });
      renderAll();
      showToast(
        `${me} đã tán thành đưa "${book.title}" vào Tủ sách chung!`,
        `${me} vừa tán thành mua chung cuốn "${book.title}". Vào xem Kế hoạch mua nhé!`
      );
    } catch (err) {
      showToast('Lỗi đồng bộ: ' + err.message);
    }
  }

  async function markWishlistPurchased(bookId) {
    const book = state.data.books.find((b) => b.id === bookId);
    if (!book) return;
    const me = settings.activeUser || 'Thành viên';
    try {
      const updated = {
        ...book,
        status: 'reading',
        owner: book.owner || 'Chung',
        currentHolder: me,
        progress: 0,
        updatedAt: todayISO()
      };
      await API.upsertBook(settings, state.data, updated);
      await API.addLog(settings, state.data, {
        logId: generateId('LG'),
        bookId: book.id,
        member: me,
        action: 'Đã mua sách',
        rating: 0,
        note: `Đã mua và nhập vào Tủ sách (${formatVND(book.price)}).`,
        date: todayISO()
      });
      renderAll();
      showToast(`Đã nhập "${book.title}" vào Tủ sách!`);
    } catch (err) {
      showToast('Lỗi đồng bộ: ' + err.message);
    }
  }

  function renderPurchasePlan() {
    const container = $('booksContainer');
    const emptyEl = $('emptyState');
    const wishBooks = state.data.books.filter((b) => b.status === 'wishlist');

    if (wishBooks.length === 0) {
      container.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');

    const agreed = [];
    const discussing = [];
    const personal = [];

    wishBooks.forEach((b) => {
      const c = getWishlistConsensus(b);
      if (c.isConsensus) agreed.push({ book: b, c });
      else if (c.isSharedPlan) discussing.push({ book: b, c });
      else personal.push({ book: b, c });
    });

    const sumPrice = (arr) => arr.reduce((s, x) => s + (Number(x.book.price) || 0), 0);

    const renderCard = ({ book, c }, groupType) => `
      <div class="plan-item-card">
        <div class="plan-item-info" data-open-id="${escapeHtml(book.id)}">
          <div class="plan-item-title">${escapeHtml(book.title)}${book.volume ? ` <small>(${escapeHtml(book.volume)})</small>` : ''}</div>
          <div class="plan-item-meta">
            <span>${escapeHtml(book.author)}</span>
            <span>· <strong>${formatVND(book.price)}</strong></span>
            <span>· Ưu tiên: ${escapeHtml(book.priority || 'Trung bình')}</span>
            <span>· Tán thành: <strong>${c.approvers.length ? c.approvers.join(', ') : 'Chưa có'}</strong></span>
            ${c.discCount ? `<span>· 💬 ${c.discCount} góp ý</span>` : ''}
          </div>
        </div>
        <div class="plan-item-actions">
          ${!c.myApproved ? `<button type="button" class="btn btn-yellow btn-sm" data-vote-id="${escapeHtml(book.id)}">👍 Tán thành mua chung</button>` : ''}
          ${groupType === 'agreed' ? `<button type="button" class="btn btn-primary btn-sm" data-buy-id="${escapeHtml(book.id)}">✅ Đã mua → Nhập tủ</button>` : ''}
          <button type="button" class="btn btn-secondary btn-sm" data-open-id="${escapeHtml(book.id)}">💬 Thảo luận</button>
          <button type="button" class="btn btn-ghost btn-sm" data-share-id="${escapeHtml(book.id)}" title="Nhắn báo qua Zalo">📤 Báo Zalo</button>
        </div>
      </div>
    `;

    container.className = 'plan-board';
    container.innerHTML = `
      <section class="plan-section">
        <div class="plan-section-head">
          <h3>✅ Đã thống nhất mua chung đợt này (${agreed.length} cuốn)</h3>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="price-tag">Dự kiến: ${formatVND(sumPrice(agreed))}</span>
            ${agreed.length ? `<button type="button" class="btn btn-secondary btn-sm" id="btnCopyAgreedPlan">📋 Chép danh sách chốt mua</button>` : ''}
          </div>
        </div>
        <div class="plan-cards-list">
          ${agreed.length ? agreed.map((x) => renderCard(x, 'agreed')).join('') : '<p style="font-size:0.84rem;color:var(--ink-muted)">Chưa có cuốn nào đủ 2 người tán thành. Hãy bấm “👍 Tán thành mua chung” ở danh sách bên dưới.</p>'}
        </div>
      </section>

      <section class="plan-section">
        <div class="plan-section-head">
          <h3>💬 Đang chờ thảo luận đưa vào Tủ chung (${discussing.length} cuốn)</h3>
          <span style="font-size:0.82rem;color:var(--ink-secondary)">Dự kiến: ${formatVND(sumPrice(discussing))}</span>
        </div>
        <div class="plan-cards-list">
          ${discussing.length ? discussing.map((x) => renderCard(x, 'discussing')).join('') : '<p style="font-size:0.84rem;color:var(--ink-muted)">Không có cuốn nào đang chờ ý kiến.</p>'}
        </div>
      </section>

      <section class="plan-section">
        <div class="plan-section-head">
          <h3>👤 Kế hoạch mua riêng từng thành viên (${personal.length} cuốn)</h3>
          <span style="font-size:0.82rem;color:var(--ink-secondary)">Dự kiến: ${formatVND(sumPrice(personal))}</span>
        </div>
        <div class="plan-cards-list">
          ${personal.length ? personal.map((x) => renderCard(x, 'personal')).join('') : '<p style="font-size:0.84rem;color:var(--ink-muted)">Chưa có kế hoạch mua riêng.</p>'}
        </div>
      </section>
    `;

    container.querySelectorAll('[data-open-id]').forEach((el) => {
      el.addEventListener('click', () => openDetailModal(el.dataset.openId));
    });
    container.querySelectorAll('[data-vote-id]').forEach((el) => {
      el.addEventListener('click', () => approveBookForSharedShelf(el.dataset.voteId));
    });
    container.querySelectorAll('[data-buy-id]').forEach((el) => {
      el.addEventListener('click', () => markWishlistPurchased(el.dataset.buyId));
    });
    container.querySelectorAll('[data-share-id]').forEach((el) => {
      el.addEventListener('click', () => {
        const b = state.data.books.find((x) => x.id === el.dataset.shareId);
        if (!b) return;
        const me = settings.activeUser || 'Thành viên';
        shareNotifyZalo(`${me} đang xem cuốn "${b.title}" (${formatVND(b.price)}) trong Kế hoạch mua. Vào xem và chốt cùng nhé!`);
      });
    });

    const btnCopyAgreed = $('btnCopyAgreedPlan');
    if (btnCopyAgreed) {
      btnCopyAgreed.addEventListener('click', () => {
        const lines = agreed.map(({ book }, i) =>
          `${i + 1}. ${book.title} — ${book.author || 'Chưa rõ'} (${formatVND(book.price)})${book.link ? `\n   Link: ${book.link}` : ''}`
        );
        const summary = `🛒 DANH SÁCH CHỐT MUA CHUNG (${agreed.length} cuốn · Tổng ${formatVND(sumPrice(agreed))}):\n${lines.join('\n')}`;
        shareNotifyZalo(summary);
      });
    }
  }

  async function quickBumpMemberProgress(bookId, nextPct) {
    const book = state.data.books.find((b) => b.id === bookId);
    if (!book) return;
    const me = settings.activeUser || 'Thành viên';
    const pct = Math.max(0, Math.min(100, Number(nextPct) || 0));
    try {
      await API.addLog(settings, state.data, {
        logId: generateId('LG'),
        bookId: book.id,
        member: me,
        action: pct >= 100 ? 'Hoàn thành' : 'Cập nhật tiến độ',
        rating: 0,
        note: pct >= 100 ? `Đã đọc xong 100% [PCT:100]` : `Đọc tới ${pct}% [PCT:${pct}]`,
        date: todayISO()
      });
      if (pct >= 100 && book.status !== 'completed') {
        await API.upsertBook(settings, state.data, { ...book, status: 'completed', progress: 100, updatedAt: todayISO() });
      }
      renderAll();
      showToast(pct >= 100 ? `🎉 Chúc mừng ${me} đã đọc xong "${book.title}"!` : `Đã cập nhật "${book.title}" lên ${pct}%`);
    } catch (err) {
      showToast('Lỗi cập nhật tiến độ: ' + err.message);
    }
  }

  // V7+V12: Không gian 2 — Bản đồ Tình hình Đọc độc lập + Nút cập nhật nhanh 1 chạm
  function renderReadingBoard() {
    const container = $('booksContainer');
    const emptyEl = $('emptyState');
    emptyEl.classList.add('hidden');

    const members = state.data.members && state.data.members.length ? state.data.members : ['Anh Huấn', 'Snoopy'];
    const ownedBooks = state.data.books.filter((b) => b.status !== 'wishlist');
    const me = settings.activeUser || members[0];

    const columnsHtml = members.map((m) => {
      const readingList = [];
      let doneCount = 0;
      let unreadCount = 0;
      const isMeCol = memberMatches(m, me);

      ownedBooks.forEach((b) => {
        const st = getMemberReadingState(b, m);
        if (st.status === 'reading') readingList.push({ book: b, st });
        else if (st.status === 'completed') doneCount++;
        else unreadCount++;
      });

      return `
        <article class="reader-column">
          <div class="reader-col-head">
            <h3>${escapeHtml(m)}</h3>
            <div class="reader-stats-mini">
              <span>Đang đọc: <strong>${readingList.length}</strong></span>
              <span>· Đã đọc: <strong>${doneCount}</strong></span>
              <span>· Chưa đọc: <strong>${unreadCount}</strong></span>
            </div>
          </div>
          ${readingList.length ? readingList.map(({ book, st }) => `
            <div class="reader-book-row" data-id="${escapeHtml(book.id)}">
              <div style="font-family:var(--font-serif);font-weight:600;font-size:0.94rem">${escapeHtml(book.title)}</div>
              <div class="progress-wrap">
                <div class="progress-track"><div class="progress-fill" style="width:${st.progress}%"></div></div>
                <span>${st.progress}%</span>
              </div>
              ${isMeCol ? `
                <div class="reader-quick-btns">
                  <button type="button" class="btn btn-secondary btn-xs" data-quick-book="${escapeHtml(book.id)}" data-quick-pct="${Math.min(100, st.progress + 10)}">+10%</button>
                  <button type="button" class="btn btn-primary btn-xs" data-quick-book="${escapeHtml(book.id)}" data-quick-pct="100">✓ Xong</button>
                </div>
              ` : ''}
            </div>
          `).join('') : '<p style="font-size:0.82rem;color:var(--ink-muted)">Hiện chưa có cuốn nào đang đọc dở.</p>'}
        </article>
      `;
    }).join('');

    // Gợi ý nối tiếp: Sách người kia đã đọc xong nhưng bản thân chưa đọc
    const unreadSuggestions = ownedBooks.filter((b) => {
      const mySt = getMemberReadingState(b, me);
      if (mySt.status !== 'unread') return false;
      return members.some((other) => other !== me && getMemberReadingState(b, other).status === 'completed');
    }).slice(0, 8);

    container.className = 'reading-board';
    container.innerHTML = `
      <div class="readers-grid">${columnsHtml}</div>
      <section class="plan-section">
        <div class="plan-section-head">
          <h3>✨ Sách người kia đã đọc xong — ${escapeHtml(me)} chưa đọc (${unreadSuggestions.length} gợi ý)</h3>
        </div>
        <div class="author-book-chips">
          ${unreadSuggestions.length ? unreadSuggestions.map((b) => `
            <button type="button" class="author-book-chip" data-id="${escapeHtml(b.id)}">
              ${escapeHtml(b.title)} <small style="color:var(--ink-muted)">— ${escapeHtml(b.author)}</small>
            </button>
          `).join('') : '<p style="font-size:0.84rem;color:var(--ink-muted)">Bạn đã đọc gần hết các cuốn người kia từng đọc!</p>'}
        </div>
      </section>
    `;

    container.querySelectorAll('[data-quick-book]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        quickBumpMemberProgress(btn.dataset.quickBook, Number(btn.dataset.quickPct));
      });
    });

    container.querySelectorAll('[data-id]').forEach((el) => {
      el.addEventListener('click', () => openDetailModal(el.dataset.id));
    });
  }

  // Render Book List (Grid, Author, or Table)
  function renderBooks() {
    const filterRow = document.querySelector('.filter-row');
    if (state.activeTab === 'reading') {
      filterRow.classList.add('hidden');
      renderReadingBoard();
      return;
    }
    if (state.activeTab === 'wishlist') {
      filterRow.classList.add('hidden');
      renderPurchasePlan();
      return;
    }
    if (state.activeTab === 'quotes') {
      filterRow.classList.add('hidden');
      renderQuoteJournal();
      return;
    }
    if (state.activeTab === 'activity') {
      filterRow.classList.add('hidden');
      renderActivityFeed();
      return;
    }
    if (state.activeTab === 'budget') {
      filterRow.classList.add('hidden');
      renderBudgetPanel();
      return;
    }
    filterRow.classList.remove('hidden');

    const list = getFilteredBooks();
    const container = $('booksContainer');
    const emptyEl = $('emptyState');

    if (list.length === 0) {
      container.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');

    if (state.viewMode === 'author') {
      renderAuthorShelf(list);
      return;
    }

    if (state.viewMode === 'grid') {
      container.className = 'books-grid';
      container.innerHTML = list.map((b) => {
        const meta = STATUS_META[b.status] || STATUS_META.reading;
        const borrowed = isBorrowed(b);
        const avgRating = getBookAvgRating(b);
        const progress = b.status === 'completed' ? 100 : (Number(b.progress) || 0);

        return `
          <article class="book-card" data-id="${escapeHtml(b.id)}">
            <div class="book-card-top">
              ${renderCoverHtml(b)}
              <div class="book-info">
                <div class="book-badges">
                  <span class="status-badge ${meta.pillClass}">${meta.label}</span>
                  ${borrowed ? `<span class="status-badge pill-borrow">Đang mượn</span>` : `<span class="status-badge pill-format">${escapeHtml(b.format)}</span>`}
                </div>
                <h3 class="book-title">${escapeHtml(b.title)}${b.volume ? ` <small>(${escapeHtml(b.volume)})</small>` : ''}</h3>
                <div class="book-author">${escapeHtml(b.author)}</div>
                <div class="book-meta-row">
                  <span>${escapeHtml(b.owner || 'Chung')}</span>
                  ${b.location ? `<span>· ${escapeHtml(b.location)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="book-card-footer">
              ${b.status !== 'wishlist' ? (() => {
                const mStates = (state.data.members || []).map((m) => ({ m, st: getMemberReadingState(b, m) }));
                const activeReaders = mStates.filter((x) => x.st.status === 'reading' || x.st.status === 'completed');
                if (activeReaders.length >= 2 && mStates.some((x) => x.st.status === 'reading')) {
                  return `
                    <div class="buddy-bars" title="Cùng đọc 1 cuốn">
                      ${mStates.map(({ m, st }) => `
                        <div class="buddy-bar-row">
                          <span class="buddy-name">${escapeHtml(m)}</span>
                          <div class="buddy-track"><div class="buddy-fill ${st.status === 'completed' ? 'is-done' : ''}" style="width:${st.progress}%"></div></div>
                          <span class="buddy-pct">${st.progress}%</span>
                        </div>
                      `).join('')}
                    </div>
                  `;
                }
                return `
                  <div class="card-readers-line">
                    ${mStates.map(({ m, st }) => {
                      const cls = st.status === 'completed' ? 'is-done' : st.status === 'reading' ? 'is-reading' : '';
                      const txt = st.status === 'completed' ? 'Đã đọc' : st.status === 'reading' ? `${st.progress}%` : 'Chưa đọc';
                      return `<span class="reader-chip ${cls}">${escapeHtml(m)}: ${txt}</span>`;
                    }).join('')}
                  </div>
                `;
              })() : `
                <div class="card-bottom-line">
                  <span>Ưu tiên: <strong>${escapeHtml(b.priority || 'Trung bình')}</strong></span>
                  <span class="price-tag">${formatVND(b.price)}</span>
                </div>
              `}
              <div class="card-bottom-line">
                <div>${renderStars(avgRating)}</div>
                ${b.status !== 'wishlist' ? `<span style="font-size:0.76rem;color:#5A554C">${b.price ? formatVND(b.price) : ''}</span>` : ''}
              </div>
            </div>
          </article>
        `;
      }).join('');
    } else {
      container.className = 'books-table-wrap';
      container.innerHTML = `
        <table class="books-table">
          <thead>
            <tr>
              <th>Mã</th>
              <th>Tên sách / Truyện</th>
              <th>Tác giả</th>
              <th>Định dạng</th>
              <th>Trạng thái</th>
              <th>Sở hữu / Đang giữ</th>
              <th>Tiến độ</th>
              <th>Giá (VNĐ)</th>
              <th>Đánh giá</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((b) => {
              const meta = STATUS_META[b.status] || STATUS_META.reading;
              const borrowed = isBorrowed(b);
              return `
                <tr data-id="${escapeHtml(b.id)}">
                  <td><strong>${escapeHtml(b.id)}</strong></td>
                  <td>
                    <strong>${escapeHtml(b.title)}</strong>
                    ${b.volume ? `<br><small>${escapeHtml(b.volume)}</small>` : ''}
                  </td>
                  <td>${escapeHtml(b.author)}</td>
                  <td><span class="status-badge pill-format">${escapeHtml(b.format)}</span></td>
                  <td>
                    <span class="status-badge ${meta.pillClass}">${meta.icon} ${meta.label}</span>
                    ${borrowed ? `<br><span class="status-badge pill-borrow" style="margin-top:4px">🤝 Mượn</span>` : ''}
                  </td>
                  <td>${escapeHtml(b.owner)} ${b.currentHolder ? `→ <strong>${escapeHtml(b.currentHolder)}</strong>` : ''}</td>
                  <td>${b.status === 'wishlist' ? '—' : `${b.progress || 0}%`}</td>
                  <td>${formatVND(b.price)}</td>
                  <td>${renderStars(getBookAvgRating(b))}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    }

    container.querySelectorAll('[data-id]').forEach((el) => {
      el.addEventListener('click', () => openDetailModal(el.dataset.id));
    });
  }

  // V10: Trung tâm thông báo hoạt động mới từ thành viên khác (Lớp 1)
  const NOTIF_SEEN_KEY = 'snoopy_bookshelf_notif_seen_v1';

  function loadNotifSeenMap() {
    try {
      return JSON.parse(localStorage.getItem(NOTIF_SEEN_KEY) || '{}') || {};
    } catch (_) {
      return {};
    }
  }

  function saveNotifSeenMap(map) {
    try {
      localStorage.setItem(NOTIF_SEEN_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function getUserNotifKey() {
    return stripHonorific(settings.activeUser || 'default') || 'default';
  }

  function getNotifSeenSet() {
    const map = loadNotifSeenMap();
    const entry = map[getUserNotifKey()];
    return new Set(Array.isArray(entry) ? entry : []);
  }

  function markNotifUidsSeen(uids) {
    const map = loadNotifSeenMap();
    const key = getUserNotifKey();
    const set = new Set(Array.isArray(map[key]) ? map[key] : []);
    uids.forEach((id) => set.add(id));
    map[key] = Array.from(set).slice(-300);
    saveNotifSeenMap(map);
  }

  function getNotifIcon(action) {
    if (action === 'Thảo luận') return '💬';
    if (action === 'Tán thành mua chung') return '👍';
    if (action === 'Đề xuất mua sách' || action === 'Chờ duyệt mua chung') return '🛒';
    if (action === 'Gợi ý đọc') return '💌';
    if (action === 'Đã mua sách') return '✅';
    if (action === 'Hoàn thành') return '🎉';
    if (action === 'Đánh giá') return '⭐';
    if (action === 'Mượn sách' || action === 'Trả sách') return '🤝';
    return '📖';
  }

  function getNotificationItems() {
    const me = settings.activeUser || '';
    const booksById = {};
    (state.data.books || []).forEach((b) => { booksById[b.id] = b; });

    const seenSet = getNotifSeenSet();
    const items = [];
    const wishLoggedBookIds = new Set();

    // 1. All logs created by OTHER members
    (state.data.logs || []).forEach((l) => {
      if (!l.member || memberMatches(l.member, me)) return;
      const book = booksById[l.bookId];
      if (!book) return;
      if (l.action === 'Đề xuất mua sách' || l.action === 'Tán thành mua chung') {
        wishLoggedBookIds.add(l.bookId);
      }
      const uid = `LOG:${l.logId || `${l.bookId}_${l.date}_${l.action}`}`;
      const cleanNote = String(l.note || '').replace(/\[PCT:\d+\]/g, '').replace(/\[MARK:[^\]]+\]/g, '').trim();
      items.push({
        uid,
        bookId: l.bookId,
        bookTitle: book.title,
        isWishlist: book.status === 'wishlist',
        member: l.member,
        action: l.action || 'Cập nhật',
        note: cleanNote,
        date: l.date || book.updatedAt || '',
        icon: getNotifIcon(l.action),
        unread: !seenSet.has(uid),
      });
    });

    // 2. Pending wishlist items from other member / shared plan awaiting current user's consensus
    (state.data.books || []).forEach((b) => {
      if (b.status !== 'wishlist') return;
      const c = getWishlistConsensus(b);
      if (c.myApproved) return;
      if (!c.isSharedPlan && memberMatches(b.owner, me)) return;
      if (wishLoggedBookIds.has(b.id)) return;
      const uid = `WISH:${b.id}`;
      items.push({
        uid,
        bookId: b.id,
        bookTitle: b.title,
        isWishlist: true,
        member: b.owner === 'Chung' ? 'Kế hoạch chung' : (b.owner || 'Thành viên khác'),
        action: 'Chờ duyệt mua chung',
        note: `Đang trong Kế hoạch mua (${formatVND(b.price)}). Bấm vào để xem hoặc tán thành mua chung.`,
        date: b.updatedAt || '',
        icon: '🛒',
        unread: !seenSet.has(uid),
      });
    });

    // Sort newest first (unread prioritized gently within same date)
    items.sort((a, b) => {
      const cmp = String(b.date || '').localeCompare(String(a.date || ''));
      if (cmp !== 0) return cmp;
      return (b.unread ? 1 : 0) - (a.unread ? 1 : 0);
    });

    return items.slice(0, 40);
  }

  function renderNotifications() {
    const items = getNotificationItems();
    const unreadCount = items.filter((i) => i.unread).length;

    const badge = $('notifBadge');
    if (badge) {
      if (unreadCount > 0) {
        badge.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    // Highlight Kế hoạch mua tab if there's any unread wishlist activity or pending approval
    const me = settings.activeUser || '';
    const hasPendingWish = (state.data.books || []).some((b) => {
      if (b.status !== 'wishlist') return false;
      const c = getWishlistConsensus(b);
      return !c.myApproved && (c.isSharedPlan || !memberMatches(b.owner, me));
    });
    const hasUnreadWish = items.some((i) => i.unread && i.isWishlist);
    const showWishDot = hasPendingWish || hasUnreadWish;
    const tabDot = $('wishlistTabDot');
    const mobDot = $('mobWishlistDot');
    if (tabDot) tabDot.classList.toggle('hidden', !showWishDot);
    if (mobDot) mobDot.classList.toggle('hidden', !showWishDot);

    const listEl = $('notifList');
    const subEl = $('notifSubtitle');
    if (!listEl) return;

    if (subEl) {
      const syncSuffix = lastSyncLabel ? ` · Cập nhật ${lastSyncLabel}` : '';
      subEl.textContent = (unreadCount > 0
        ? `Bạn có ${unreadCount} hoạt động chưa xem`
        : 'Bạn đã xem hết mọi hoạt động gần đây') + syncSuffix;
    }

    if (!items.length) {
      listEl.innerHTML = '<div class="notif-empty">Chưa có hoạt động mới nào từ thành viên khác. Khi có thảo luận hoặc sách mới trong Kế hoạch mua, thông báo sẽ hiện tại đây.</div>';
      return;
    }

    listEl.innerHTML = items.map((it) => `
      <button type="button" class="notif-item ${it.unread ? 'unread' : ''}" data-notif-uid="${escapeHtml(it.uid)}" data-notif-book="${escapeHtml(it.bookId)}" data-notif-wish="${it.isWishlist ? '1' : '0'}">
        <span class="notif-item-icon">${it.icon}</span>
        <span class="notif-item-body">
          <div class="notif-item-title"><strong>${escapeHtml(it.member)}</strong> · ${escapeHtml(it.action)} — <strong>${escapeHtml(it.bookTitle)}</strong></div>
          ${it.note ? `<div class="notif-item-note">“${escapeHtml(it.note)}”</div>` : ''}
          <div class="notif-item-meta">
            <span>${escapeHtml(it.date || 'Gần đây')}</span>
            ${it.unread ? '<span class="notif-unread-pill">● Mới</span>' : ''}
          </div>
        </span>
      </button>
    `).join('');

    listEl.querySelectorAll('.notif-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        markNotifUidsSeen([btn.dataset.notifUid]);
        closeModal('notifModal');
        if ($('homeView') && !$('homeView').classList.contains('hidden')) {
          $('homeView').classList.add('hidden');
          $('shelfView').classList.remove('hidden');
        }
        if (btn.dataset.notifWish === '1') {
          state.status = 'wishlist';
          document.querySelectorAll('.tab-btn').forEach((t) => t.classList.toggle('active', t.dataset.status === 'wishlist'));
          document.querySelectorAll('.mob-nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.mobNav === 'wishlist'));
        }
        renderAll();
        openDetailModal(btn.dataset.notifBook);
      });
    });
  }

  function renderAll() {
    populateDropdowns();
    renderHeroQuickMembers();
    renderRecommendInbox();
    renderDailyQuote();
    renderKPIs();
    renderBooks();
    renderNotifications();
  }

  // Modal Open / Close
  function openModal(id) {
    $(id).classList.remove('hidden');
  }
  let readingTimerInterval = null;
  function stopReadingTimer() {
    if (readingTimerInterval) {
      clearInterval(readingTimerInterval);
      readingTimerInterval = null;
    }
  }

  function closeModal(id) {
    if (id === 'bookModal') stopIsbnScanner();
    if (id === 'detailModal') stopReadingTimer();
    $(id).classList.add('hidden');
  }

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll('.modal-backdrop').forEach((bg) => {
    bg.addEventListener('click', (e) => {
      if (e.target === bg) closeModal(bg.id);
    });
  });

  // Duplicate Check & Format Smart Hints
  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function checkDuplicateTitle() {
    const warnEl = $('duplicateWarning');
    const currentId = $('fieldBookId').value;
    const raw = $('fieldTitle').value.trim();
    const norm = normalizeText(raw);
    if (norm.length < 3) {
      warnEl.classList.add('hidden');
      return;
    }
    const matches = state.data.books.filter((b) => {
      if (b.id === currentId) return false;
      const bNorm = normalizeText(b.title);
      return bNorm === norm || bNorm.includes(norm) || norm.includes(bNorm);
    });
    if (matches.length > 0) {
      const m = matches[0];
      const st = (STATUS_META[m.status] || STATUS_META.reading).label;
      warnEl.innerHTML = `⚠️ Đã có sách tương tự trong tủ: <strong>${escapeHtml(m.title)}</strong> (${escapeHtml(st)} · ${escapeHtml(m.owner)}). Kiểm tra kỹ để tránh trùng.`;
      warnEl.classList.remove('hidden');
    } else {
      warnEl.classList.add('hidden');
    }
  }

  function updateFormatHints() {
    const fmt = $('fieldFormat').value;
    const volGroup = $('fieldVolume').closest('.form-group');
    const linkGroup = $('fieldLink').closest('.form-group');
    volGroup.classList.toggle('field-highlight', fmt === 'Truyện tranh');
    linkGroup.classList.toggle('field-highlight', fmt === 'Ebook' || fmt === 'Audiobook');
    if (fmt === 'Ebook' || fmt === 'Audiobook') {
      $('fieldLocation').placeholder = 'Kindle / Google Drive / Thư mục Ebook';
    } else if (fmt === 'Truyện tranh') {
      $('fieldVolume').placeholder = 'VD: Tập 1–10, Đủ bộ 1–24';
      $('fieldLocation').placeholder = 'Kệ truyện tranh - Tầng 1';
    } else {
      $('fieldLocation').placeholder = 'Kệ phòng khách - Tầng 2';
    }
  }

  // Add / Edit Book Modal
  function openBookModal(book = null) {
    populateDropdowns();
    const isEdit = Boolean(book);
    $('bookModalTitle').textContent = isEdit ? `Chỉnh sửa: ${book.title}` : 'Thêm sách mới vào tủ';
    $('btnDeleteBook').classList.toggle('hidden', !isEdit);

    $('fieldBookId').value = isEdit ? book.id : '';
    $('fieldTitle').value = isEdit ? book.title : '';
    $('fieldAuthor').value = isEdit ? book.author : '';
    $('fieldVolume').value = isEdit ? (book.volume || '') : '';
    $('fieldStatus').value = isEdit ? book.status : 'reading';
    $('fieldFormat').value = isEdit ? book.format : 'Sách giấy';
    $('fieldGenre').value = isEdit && book.genre ? book.genre : (STANDARD_GENRES[0] || 'Văn học & Tiểu thuyết');
    $('fieldOwner').value = isEdit ? (book.owner || settings.activeUser) : settings.activeUser;
    $('fieldCurrentHolder').value = isEdit ? (book.currentHolder || '') : settings.activeUser;
    $('fieldProgress').value = isEdit ? (book.progress || 0) : 0;
    $('fieldPrice').value = isEdit ? (book.price || '') : '';
    $('fieldPriority').value = isEdit ? (book.priority || 'Trung bình') : 'Trung bình';
    $('fieldRating').value = isEdit ? String(book.rating || 0) : '0';
    $('fieldLocation').value = isEdit ? (book.location || '') : '';
    $('fieldLink').value = isEdit ? (book.link || '') : '';
    $('fieldCoverUrl').value = isEdit ? (book.coverUrl || '') : '';
    $('fieldQuote').value = isEdit ? (book.quote || '') : '';

    $('duplicateWarning').classList.add('hidden');
    $('autoFillQuery').value = '';
    $('autoFillResults').innerHTML = '';
    $('autoFillResults').classList.add('hidden');
    if ($('autoFillShelfMatch')) {
      $('autoFillShelfMatch').innerHTML = '';
      $('autoFillShelfMatch').classList.add('hidden');
    }
    if ($('autoFillExternalLinks')) {
      $('autoFillExternalLinks').innerHTML = '';
      $('autoFillExternalLinks').classList.add('hidden');
    }
    $('autoFillBox').classList.toggle('hidden', isEdit);
    updateFormatHints();
    openModal('bookModal');
  }

  $('bookForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const existingId = $('fieldBookId').value;
    const status = $('fieldStatus').value;
    let progress = Number($('fieldProgress').value) || 0;
    if (status === 'completed') progress = 100;
    if (status === 'wishlist') progress = 0;

    const book = {
      id: existingId || generateId('BK', state.data.books, 'id'),
      title: $('fieldTitle').value.trim(),
      author: $('fieldAuthor').value.trim(),
      volume: $('fieldVolume').value.trim(),
      status,
      format: $('fieldFormat').value,
      genre: $('fieldGenre').value.trim() || 'Khác',
      owner: $('fieldOwner').value,
      currentHolder: status === 'wishlist' ? '' : $('fieldCurrentHolder').value,
      progress,
      price: Number($('fieldPrice').value) || 0,
      priority: $('fieldPriority').value,
      rating: Number($('fieldRating').value) || 0,
      location: $('fieldLocation').value.trim(),
      link: $('fieldLink').value.trim(),
      coverUrl: $('fieldCoverUrl').value.trim(),
      quote: $('fieldQuote').value.trim(),
      updatedAt: todayISO()
    };

    try {
      await API.upsertBook(settings, state.data, book);
      if (!existingId && status === 'wishlist') {
        const me = settings.activeUser || book.owner || 'Thành viên';
        await API.addLog(settings, state.data, {
          logId: generateId('LG'),
          bookId: book.id,
          member: me,
          action: 'Đề xuất mua sách',
          rating: 0,
          note: `Thêm vào Kế hoạch mua (${formatVND(book.price)}).`,
          date: todayISO()
        });
      }
      closeModal('bookModal');
      renderAll();
      if (!existingId && status === 'wishlist') {
        const me = settings.activeUser || 'Thành viên';
        showToast(
          'Đã thêm vào Kế hoạch mua!',
          `${me} vừa thêm cuốn "${book.title}" (${formatVND(book.price)}) vào Kế hoạch mua. Vào xem để thảo luận nhé!`
        );
      } else {
        showToast(existingId ? 'Đã cập nhật thông tin sách!' : 'Đã thêm sách mới lên kệ Snoopy!');
      }
    } catch (err) {
      showToast('Lỗi đồng bộ: ' + err.message);
    }
  });

  $('btnDeleteBook').addEventListener('click', async () => {
    const id = $('fieldBookId').value;
    if (!id || !confirm('Xóa cuốn sách này và toàn bộ nhật ký liên quan?')) return;
    try {
      await API.deleteBook(settings, state.data, id);
      closeModal('bookModal');
      closeModal('detailModal');
      renderAll();
      showToast('Đã xóa cuốn sách khỏi tủ.');
    } catch (err) {
      showToast('Lỗi xóa: ' + err.message);
    }
  });

  // Detail Modal (Borrow/Return + Member Reviews)
  function openDetailModal(bookId) {
    const book = state.data.books.find((b) => b.id === bookId);
    if (!book) return;

    const meta = STATUS_META[book.status] || STATUS_META.reading;
    const borrowed = isBorrowed(book);
    const logs = state.data.logs.filter((l) => l.bookId === book.id);
    const activeUser = settings.activeUser;

    $('detailModalTitle').textContent = `${meta.icon} ${book.title}`;
    $('detailModalBody').innerHTML = `
      <div class="detail-hero">
        ${renderCoverHtml(book, 'detail-cover')}
        <div style="flex:1">
          <div class="book-badges" style="margin-bottom:8px">
            <span class="status-badge ${meta.pillClass}">${meta.icon} ${meta.snoopyTag} (${meta.label})</span>
            <span class="status-badge pill-format">${escapeHtml(book.format)}</span>
            ${borrowed ? `<span class="status-badge pill-borrow">🤝 ${escapeHtml(book.currentHolder)} đang mượn</span>` : ''}
          </div>
          <h3 style="font-family:var(--font-display);font-size:1.3rem">${escapeHtml(book.title)}${book.volume ? ` — ${escapeHtml(book.volume)}` : ''}</h3>
          <p style="color:var(--ink-muted);margin-bottom:8px">Tác giả: <strong>${escapeHtml(book.author)}</strong> · Thể loại: <strong>${escapeHtml(book.genre)}</strong></p>
          <div>${renderStars(getBookAvgRating(book))}</div>
          ${book.link ? `<p style="margin-top:8px"><a href="${escapeHtml(book.link)}" target="_blank" rel="noopener" class="btn btn-sm btn-primary">${book.format === 'Audiobook' ? '🎧 Nghe tiếp sách nói' : book.format === 'Ebook' ? '📱 Đọc ngay Ebook' : '🔗 Mở link sách / nơi mua'}</a></p>` : ''}
        </div>
      </div>

      ${renderMediaPlayerHtml(book)}

      <div class="detail-meta-grid">
        <div><strong>Mã sách:</strong> ${escapeHtml(book.id)}</div>
        <div><strong>Người sở hữu:</strong> ${escapeHtml(book.owner)}</div>
        <div><strong>Đang giữ / đọc:</strong> ${escapeHtml(book.currentHolder || 'Trên kệ')}</div>
        <div><strong>Tiến độ:</strong> ${book.status === 'wishlist' ? 'Chưa mua' : `${book.progress || 0}%`}</div>
        <div><strong>Giá tiền:</strong> ${formatVND(book.price)}</div>
        <div><strong>Vị trí / Ghi chú kho:</strong> ${escapeHtml(book.location || '—')}</div>
      </div>

      ${(() => {
        const members = state.data.members || [];
        const pills = members.map((m) => {
          const st = getMemberReadingState(book, m);
          let label = `${escapeHtml(m)}: `;
          if (book.status === 'wishlist') {
            const c = getWishlistConsensus(book);
            label += c.approvers.includes(m) ? '👍 Đã tán thành' : 'Chưa phản hồi';
          } else if (st.status === 'completed') {
            label += `Đã đọc${st.rating ? ` ★${st.rating}` : ''}`;
          } else if (st.status === 'reading') {
            label += `Đang đọc (${st.progress}%)`;
          } else {
            label += 'Chưa đọc';
          }
          return `<span class="member-status-pill">${label}</span>`;
        }).join('');
        return `<div class="member-status-strip">${pills}</div>`;
      })()}

      ${book.status !== 'wishlist' ? (() => {
        const mySt = getMemberReadingState(book, activeUser);
        return `
        <div class="quick-progress-box">
          <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:600">
            <span>Tiến độ đọc riêng của ${escapeHtml(activeUser)}</span>
            <span id="quickProgressVal">${mySt.progress}%</span>
          </div>
          <div class="quick-slider-row">
            <input type="range" id="quickProgressSlider" min="0" max="100" step="5" value="${mySt.progress}" />
            <button type="button" class="btn btn-secondary btn-sm" data-step="10">+10%</button>
            <button type="button" class="btn btn-secondary btn-sm" data-step="25">+25%</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnSaveQuickProgress">Lưu tiến độ</button>
          </div>
          <div class="bookmark-row">
            <input type="text" id="quickBookmarkInput" value="${escapeHtml(mySt.bookmark || '')}" placeholder="${book.format === 'Audiobook' ? 'Mốc nghe: VD Chương 3 · 42:15' : 'Mốc đọc: VD Trang 120/300 hoặc Chương 5'}" />
          </div>
          <div class="reading-timer-bar" id="readingTimerBar">
            <span>⏱️ Hẹn giờ đọc:</span>
            <button type="button" class="btn btn-ghost btn-xs" data-timer-min="15">15p</button>
            <button type="button" class="btn btn-ghost btn-xs" data-timer-min="20">20p</button>
            <button type="button" class="btn btn-ghost btn-xs" data-timer-min="30">30p</button>
            <span class="timer-display hidden" id="timerDisplay">20:00</span>
            <button type="button" class="btn btn-danger btn-xs hidden" id="btnStopTimer">Dừng</button>
          </div>
        </div>`;
      })() : ''}

      ${book.quote ? `<div class="quote-box">“${escapeHtml(book.quote)}”</div>` : ''}

      <div class="detail-actions-bar">
        <button class="btn btn-secondary btn-sm" id="btnDetailEdit">✏️ Chỉnh sửa thông tin</button>
        ${book.status === 'wishlist' ? (() => {
          const c = getWishlistConsensus(book);
          return `
            ${!c.myApproved ? `<button class="btn btn-yellow btn-sm" id="btnDetailVote">👍 Tán thành mua chung</button>` : `<span class="status-badge pill-completed">✓ Bạn đã tán thành mua chung</span>`}
            <button class="btn btn-primary btn-sm" id="btnMarkBought">✅ Đã mua → Nhập tủ</button>
          `;
        })() : `
          <button class="btn btn-yellow btn-sm" id="btnRecommendBook">💌 Gợi ý người kia đọc</button>
        `}
        ${book.status !== 'wishlist' && book.currentHolder !== activeUser ? `
          <button class="btn btn-secondary btn-sm" id="btnBorrowNow">🤝 ${escapeHtml(activeUser)} mượn đọc</button>
        ` : ''}
        ${borrowed ? `
          <button class="btn btn-secondary btn-sm" id="btnReturnBook">↩️ Trả sách về cho ${escapeHtml(book.owner)}</button>
        ` : ''}
        <button class="btn btn-ghost btn-sm" id="btnDetailShareZalo" title="Gửi nhanh thông tin sách này sang Zalo">📤 Báo qua Zalo</button>
      </div>

      ${(() => {
        const discLogs = logs.filter((l) => l.action === 'Thảo luận' || l.action === 'Tán thành mua chung').slice().reverse();
        return `
          <div class="discussion-box">
            <h3>💬 Thảo luận về cuốn sách (${discLogs.length})</h3>
            <div class="discussion-messages">
              ${discLogs.length ? discLogs.map((d) => `
                <div class="disc-msg ${d.action === 'Tán thành mua chung' ? 'is-vote' : ''}">
                  <strong>${escapeHtml(d.member)}</strong> <small style="color:var(--ink-muted)">(${escapeHtml(d.date)})</small>: ${escapeHtml(d.note)}
                </div>
              `).join('') : '<p style="font-size:0.8rem;color:var(--ink-muted)">Chưa có trao đổi nào. Hãy nhắn ý kiến của bạn về cuốn sách này (giá bán, bản in, nội dung...).</p>'}
            </div>
            <form id="discussionForm" class="disc-form">
              <input type="text" id="discInput" required placeholder="Nhắn thảo luận với tư cách ${escapeHtml(activeUser)}..." />
              <button type="button" class="btn btn-secondary btn-mic" id="btnVoiceDisc" title="Nói tiếng Việt để nhập">🎙️</button>
              <button type="submit" class="btn btn-primary btn-sm">Gửi</button>
            </form>
          </div>
        `;
      })()}

      ${(() => {
        const members = state.data.members || [];
        const mySt = getMemberReadingState(book, activeUser);
        const perMember = members.map((m) => {
          const rev = logs.find((l) => memberMatches(l.member, m) && (Number(l.rating) > 0 || l.action === 'Đánh giá'));
          if (!rev) return '';
          const hideSpoiler = mySt.status !== 'completed' && !memberMatches(m, activeUser);
          return `
            <div class="dual-review-box">
              <strong>${escapeHtml(m)}</strong> ${renderStars(rev.rating)}
              ${hideSpoiler ? `
                <div class="spoiler-shield" title="Chạm để hiện cảm nhận">
                  <span class="spoiler-text">${escapeHtml(rev.note)}</span>
                  <span class="spoiler-hint">👁️ Chạm để xem cảm nhận của ${escapeHtml(m)} (tránh lộ nội dung)</span>
                </div>
              ` : `<div style="margin-top:4px;color:var(--ink-secondary)">${escapeHtml(rev.note)}</div>`}
            </div>`;
        }).filter(Boolean);
        return perMember.length >= 1 ? `<div class="dual-reviews-grid">${perMember.join('')}</div>` : '';
      })()}

      <div class="log-section">
        <h3>📝 Đánh giá & Nhật ký Mượn / Đọc (${logs.length})</h3>
        <div class="log-list">
          ${logs.length ? logs.map((l) => `
            <div class="log-item">
              <div class="log-item-head">
                <span>${escapeHtml(l.member)} · <em>${escapeHtml(l.action)}</em> ${Number(l.rating) > 0 ? renderStars(l.rating) : ''}</span>
                <small style="color:#5A554C">${escapeHtml(l.date)}</small>
              </div>
              <div>${escapeHtml(l.note)}</div>
            </div>
          `).join('') : '<p style="font-size:0.85rem;color:#5A554C">Chưa có ghi nhận nào. Hãy là người đầu tiên viết cảm nhận!</p>'}
        </div>

        <form id="reviewLogForm" class="review-form-box">
          <div style="font-weight:700;font-size:0.86rem">Mẫu cảm nhận 3 ý của: <span style="color:var(--red)">${escapeHtml(activeUser)}</span></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <select id="logRating" style="padding:6px 10px;border:2px solid #1F1F1F;border-radius:8px;font-family:inherit">
              <option value="5">★★★★★ (5 sao)</option>
              <option value="4">★★★★☆ (4 sao)</option>
              <option value="3">★★★☆☆ (3 sao)</option>
              <option value="2">★★☆☆☆ (2 sao)</option>
              <option value="1">★☆☆☆☆ (1 sao)</option>
              <option value="0">Chỉ ghi chú (không chấm sao)</option>
            </select>
            <select id="logRecommend" style="padding:6px 10px;border:2px solid #1F1F1F;border-radius:8px;font-family:inherit">
              <option value="">— Gợi ý cho người còn lại —</option>
              ${(RECOMMEND_OPTIONS || []).map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join('')}
            </select>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <input type="text" id="logNote" required placeholder="Điểm đắt giá nhất của cuốn sách (1–2 câu)..." style="flex:1;padding:7px 10px;border:1px solid var(--line-strong);border-radius:8px;font-family:inherit" />
            <button type="button" class="btn btn-secondary btn-mic" id="btnVoiceReview" title="Nói tiếng Việt để ghi cảm nhận">🎙️</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <input type="text" id="logQuote" placeholder="1 câu trích dẫn hay (tùy chọn, sẽ lưu vào thẻ sách nếu trống)..." style="flex:1;min-width:200px;padding:7px 10px;border:2px solid #1F1F1F;border-radius:8px;font-family:inherit" />
            <button type="submit" class="btn btn-primary btn-sm">Gửi cảm nhận</button>
          </div>
        </form>
      </div>
    `;

    // Bind detail actions
    $('btnDetailEdit').addEventListener('click', () => {
      closeModal('detailModal');
      openBookModal(book);
    });

    // Spoiler Shield toggle
    $('detailModalBody').querySelectorAll('.spoiler-shield').forEach((el) => {
      el.addEventListener('click', () => el.classList.toggle('revealed'));
    });

    // Mini Reading Timer (15 / 20 / 30 min)
    stopReadingTimer();
    const timerDisp = $('timerDisplay');
    const btnStopTimer = $('btnStopTimer');
    $('detailModalBody').querySelectorAll('[data-timer-min]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopReadingTimer();
        let remaining = Number(btn.dataset.timerMin) * 60;
        const renderTick = () => {
          const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
          const ss = String(remaining % 60).padStart(2, '0');
          if (timerDisp) timerDisp.textContent = `${mm}:${ss}`;
        };
        if (timerDisp) timerDisp.classList.remove('hidden');
        if (btnStopTimer) btnStopTimer.classList.remove('hidden');
        renderTick();
        showToast(`⏱️ Bắt đầu hẹn giờ đọc ${btn.dataset.timerMin} phút. Chúc đọc sách thư giãn!`);
        readingTimerInterval = setInterval(() => {
          remaining -= 1;
          if (remaining <= 0) {
            stopReadingTimer();
            if (timerDisp) timerDisp.textContent = '00:00';
            if (btnStopTimer) btnStopTimer.classList.add('hidden');
            showToast('🎉 Hết giờ đọc! Kéo thanh tiến độ phía trên để lưu mốc hôm nay nhé.');
            const sl = $('quickProgressSlider');
            if (sl) sl.focus();
            return;
          }
          renderTick();
        }, 1000);
      });
    });
    if (btnStopTimer) {
      btnStopTimer.addEventListener('click', () => {
        stopReadingTimer();
        if (timerDisp) timerDisp.classList.add('hidden');
        btnStopTimer.classList.add('hidden');
        showToast('Đã dừng hẹn giờ đọc.');
      });
    }

    const btnDetailShare = $('btnDetailShareZalo');
    if (btnDetailShare) {
      btnDetailShare.addEventListener('click', () => {
        const label = book.status === 'wishlist'
          ? `${activeUser} nhắc xem cuốn "${book.title}" trong Kế hoạch mua (${formatVND(book.price)}).`
          : `${activeUser} chia sẻ cuốn "${book.title}" (${book.author}) trong Tủ Sách Chung.`;
        shareNotifyZalo(label);
      });
    }

    const btnRec = $('btnRecommendBook');
    if (btnRec) {
      btnRec.addEventListener('click', async () => {
        const others = (state.data.members || []).filter((m) => m !== activeUser);
        const targetLabel = others.length ? others.join(', ') : 'thành viên khác';
        const msg = prompt(`Nhập lời nhắn gợi ý cuốn "${book.title}" cho ${targetLabel}:`, 'Cuốn này rất hay, cuối tuần đọc thử nhé!');
        if (msg === null) return;
        try {
          await API.addLog(settings, state.data, {
            logId: generateId('LG'),
            bookId: book.id,
            member: activeUser,
            action: 'Gợi ý đọc',
            rating: 0,
            note: msg.trim() || 'Gợi ý bạn đọc cuốn này!',
            date: todayISO()
          });
          renderAll();
          openDetailModal(book.id);
          showToast(
            `Đã gửi gợi ý đọc sách tới ${targetLabel}!`,
            `${activeUser} vừa gợi ý đọc cuốn "${book.title}": "${msg.trim() || 'Cuốn này hay lắm!'}"`
          );
        } catch (err) {
          showToast('Lỗi gửi gợi ý: ' + err.message);
        }
      });
    }

    // Quick Progress Slider binding
    const slider = $('quickProgressSlider');
    const valLabel = $('quickProgressVal');
    if (slider && valLabel) {
      slider.addEventListener('input', () => {
        valLabel.textContent = `${slider.value}%`;
      });
      $('detailModalBody').querySelectorAll('[data-step]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = Math.min(100, Number(slider.value) + Number(btn.dataset.step));
          slider.value = next;
          valLabel.textContent = `${next}%`;
        });
      });
      $('btnSaveQuickProgress').addEventListener('click', async () => {
        const nextPct = Number(slider.value) || 0;
        const bmVal = ($('quickBookmarkInput') ? $('quickBookmarkInput').value.trim() : '');
        const bmTag = bmVal ? ` [MARK:${bmVal}]` : '';
        try {
          await API.addLog(settings, state.data, {
            logId: generateId('LG'),
            bookId: book.id,
            member: activeUser,
            action: nextPct >= 100 ? 'Hoàn thành' : 'Cập nhật tiến độ',
            rating: 0,
            note: (nextPct >= 100 ? `${activeUser} đã đọc xong 100% [PCT:100]` : `${activeUser} đang đọc tới ${nextPct}% [PCT:${nextPct}]`) + bmTag,
            date: todayISO()
          });
          // Chỉ cập nhật book.currentHolder/updatedAt nhẹ nhàng, không đè trạng thái của người kia
          if (book.status !== 'completed' && nextPct >= 100) {
            await API.upsertBook(settings, state.data, { ...book, status: 'completed', progress: 100, updatedAt: todayISO() });
          } else if (book.status !== 'completed' && nextPct > 0) {
            await API.upsertBook(settings, state.data, { ...book, status: 'reading', progress: nextPct, currentHolder: activeUser, updatedAt: todayISO() });
          }
          renderAll();
          openDetailModal(book.id);
          showToast(`Đã lưu tiến độ riêng của ${activeUser}: ${nextPct}%!`);
        } catch (err) {
          showToast('Lỗi đồng bộ: ' + err.message);
        }
      });
    }

    const btnDetailVote = $('btnDetailVote');
    if (btnDetailVote) {
      btnDetailVote.addEventListener('click', async () => {
        await approveBookForSharedShelf(book.id);
        openDetailModal(book.id);
      });
    }

    attachVoiceToInput($('btnVoiceDisc'), $('discInput'));
    attachVoiceToInput($('btnVoiceReview'), $('logNote'));

    const discForm = $('discussionForm');
    if (discForm) {
      discForm.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const txt = $('discInput').value.trim();
        if (!txt) return;
        try {
          await API.addLog(settings, state.data, {
            logId: generateId('LG'),
            bookId: book.id,
            member: activeUser,
            action: 'Thảo luận',
            rating: 0,
            note: txt,
            date: todayISO()
          });
          renderAll();
          openDetailModal(book.id);
          showToast(
            'Đã gửi bình luận thảo luận!',
            `${activeUser} vừa bình luận trong cuốn "${book.title}": "${txt}"`
          );
        } catch (err) {
          showToast('Lỗi gửi thảo luận: ' + err.message);
        }
      });
    }

    const btnBought = $('btnMarkBought');
    if (btnBought) {
      btnBought.addEventListener('click', async () => {
        book.status = 'reading';
        book.currentHolder = activeUser;
        book.owner = book.owner || activeUser;
        book.updatedAt = todayISO();
        await API.upsertBook(settings, state.data, book);
        await API.addLog(settings, state.data, {
          logId: generateId('LG', state.data.logs, 'logId'),
          bookId: book.id,
          member: activeUser,
          action: 'Đã mua sách',
          rating: 0,
          note: `Chuyển từ Wishlist sang Đang đọc (${formatVND(book.price)}).`,
          date: todayISO()
        });
        renderAll();
        openDetailModal(book.id);
        showToast('Đã chuyển sách từ Wishlist sang Đang đọc!');
      });
    }

    const btnDone = $('btnMarkDone');
    if (btnDone) {
      btnDone.addEventListener('click', async () => {
        book.status = 'completed';
        book.progress = 100;
        book.updatedAt = todayISO();
        await API.upsertBook(settings, state.data, book);
        await API.addLog(settings, state.data, {
          logId: generateId('LG', state.data.logs, 'logId'),
          bookId: book.id,
          member: activeUser,
          action: 'Hoàn thành',
          rating: 0,
          note: 'Happy Dance! Đã đọc xong 100%.',
          date: todayISO()
        });
        renderAll();
        openDetailModal(book.id);
        showToast('Happy Dance! Đã đánh dấu hoàn thành cuốn sách.');
      });
    }

    const btnBorrow = $('btnBorrowNow');
    if (btnBorrow) {
      btnBorrow.addEventListener('click', async () => {
        book.currentHolder = activeUser;
        book.updatedAt = todayISO();
        await API.upsertBook(settings, state.data, book);
        await API.addLog(settings, state.data, {
          logId: generateId('LG', state.data.logs, 'logId'),
          bookId: book.id,
          member: activeUser,
          action: 'Mượn sách',
          rating: 0,
          note: `${activeUser} bắt đầu giữ / đọc cuốn này.`,
          date: todayISO()
        });
        renderAll();
        openDetailModal(book.id);
        showToast(`Đã ghi nhận ${activeUser} mượn sách!`);
      });
    }

    const btnReturn = $('btnReturnBook');
    if (btnReturn) {
      btnReturn.addEventListener('click', async () => {
        const borrower = book.currentHolder;
        book.currentHolder = book.owner;
        book.updatedAt = todayISO();
        await API.upsertBook(settings, state.data, book);
        await API.addLog(settings, state.data, {
          logId: generateId('LG', state.data.logs, 'logId'),
          bookId: book.id,
          member: activeUser,
          action: 'Trả sách',
          rating: 0,
          note: `${borrower} đã trả sách lại cho ${book.owner}.`,
          date: todayISO()
        });
        renderAll();
        openDetailModal(book.id);
        showToast(`Đã trả sách về cho ${book.owner}!`);
      });
    }

    $('reviewLogForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const rating = Number($('logRating').value) || 0;
      const rec = $('logRecommend').value;
      const coreNote = $('logNote').value.trim();
      const quoteText = $('logQuote').value.trim();
      if (!coreNote) return;

      const composedNote = [
        rec ? `[${rec}]` : '',
        coreNote,
        quoteText ? `“${quoteText}”` : ''
      ].filter(Boolean).join(' ');

      if (quoteText && !book.quote) {
        book.quote = quoteText;
        book.updatedAt = todayISO();
        await API.upsertBook(settings, state.data, book);
      }

      await API.addLog(settings, state.data, {
        logId: generateId('LG', state.data.logs, 'logId'),
        bookId: book.id,
        member: activeUser,
        action: rating > 0 ? 'Đánh giá' : 'Ghi chú',
        rating,
        note: composedNote,
        date: todayISO()
      });
      renderAll();
      openDetailModal(book.id);
      showToast('Đã lưu đánh giá của ' + activeUser);
    });

    openModal('detailModal');
  }

  // Settings Modal
  function renderMembersChips() {
    const members = state.data.members || [];
    $('membersList').innerHTML = members.map((m) => `
      <span class="member-chip">
        ${escapeHtml(m)}
        ${members.length > 1 ? `<button type="button" data-remove-member="${escapeHtml(m)}" title="Xóa thành viên">×</button>` : ''}
      </span>
    `).join('');

    $('membersList').querySelectorAll('[data-remove-member]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const name = btn.dataset.removeMember;
        const next = state.data.members.filter((x) => x !== name);
        await API.saveMembers(settings, state.data, next);
        renderMembersChips();
        renderAll();
        showToast('Đã xóa thành viên: ' + name);
      });
    });
  }

  function openSettingsModal() {
    $('settingApiUrl').value = settings.apiUrl || '';
    $('settingPin').value = settings.pin || '';
    $('settingShelfTitle').value = settings.shelfTitle || 'Tủ Sách Nhà Snoopy';
    $('settingMascotUrl').value = settings.mascotUrl || '';
    $('settingBudgetCap').value = settings.budgetCap || '';
    renderMembersChips();
    openModal('settingsModal');
  }

  $('btnAddMember').addEventListener('click', async () => {
    const name = $('newMemberName').value.trim();
    if (!name) return;
    if (state.data.members.includes(name)) {
      showToast('Tên thành viên đã tồn tại.');
      return;
    }
    const next = [...state.data.members, name];
    await API.saveMembers(settings, state.data, next);
    $('newMemberName').value = '';
    renderMembersChips();
    renderAll();
    showToast('Đã thêm thành viên: ' + name);
  });

  $('btnSaveSync').addEventListener('click', async () => {
    settings.apiUrl = $('settingApiUrl').value.trim();
    settings.pin = $('settingPin').value.trim();
    API.saveSettings(settings);
    await syncNow(true);
  });

  $('btnDisconnectSync').addEventListener('click', () => {
    settings.apiUrl = '';
    settings.pin = '';
    API.saveSettings(settings);
    $('settingApiUrl').value = '';
    $('settingPin').value = '';
    updateSyncIndicator('local', 'Chế độ Demo (Lưu trên trình duyệt)');
    showToast('Đã chuyển sang chế độ Demo (Local).');
  });

  $('btnSaveTheme').addEventListener('click', () => {
    settings.shelfTitle = $('settingShelfTitle').value.trim() || 'Tủ Sách Nhà Snoopy';
    settings.mascotUrl = $('settingMascotUrl').value.trim();
    settings.budgetCap = Number($('settingBudgetCap').value) || 0;
    API.saveSettings(settings);
    applyThemeSettings();
    renderAll();
    showToast('Đã cập nhật cài đặt tủ sách!');
  });

  $('btnCopyInviteLink').addEventListener('click', async () => {
    const tempSettings = {
      ...settings,
      apiUrl: $('settingApiUrl').value.trim() || settings.apiUrl,
      shelfTitle: $('settingShelfTitle').value.trim() || settings.shelfTitle,
      budgetCap: Number($('settingBudgetCap').value) || settings.budgetCap
    };
    if (!tempSettings.apiUrl) {
      showToast('Hãy dán Google Apps Script URL trước khi tạo Link mời.');
      return;
    }
    const link = API.buildInviteLink(tempSettings);
    try {
      await navigator.clipboard.writeText(link);
      showToast('Đã sao chép Link mời thành viên! Gửi kèm mã PIN riêng cho người nhận.');
    } catch {
      prompt('Sao chép Link mời thành viên bên dưới:', link);
    }
  });

  $('btnShowQrInvite').addEventListener('click', () => {
    const apiUrl = $('settingApiUrl').value.trim() || settings.apiUrl;
    if (!apiUrl) {
      showToast('Hãy dán Google Apps Script URL trước khi tạo mã QR.');
      return;
    }
    const link = API.buildInviteLink({ ...settings, apiUrl });
    const qrBox = $('qrInviteBox');
    $('qrInviteImg').src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(link)}`;
    qrBox.classList.toggle('hidden');
  });

  // Batch Cover Enricher (Tự động tìm ảnh bìa thật hàng loạt)
  $('btnBatchCovers').addEventListener('click', async () => {
    const missing = state.data.books.filter((b) => !b.coverUrl);
    if (missing.length === 0) {
      showToast('Tất cả sách trong tủ đã có ảnh bìa!');
      return;
    }
    const batch = missing.slice(0, 15);
    const btn = $('btnBatchCovers');
    const st = $('batchCoverStatus');
    btn.disabled = true;
    st.classList.remove('hidden');
    let updatedCount = 0;

    for (let i = 0; i < batch.length; i++) {
      const b = batch[i];
      st.textContent = `Đang tìm ảnh bìa (${i + 1}/${batch.length}): ${b.title}...`;
      try {
        const q = `${b.title} ${b.author || ''}`.trim();
        const results = await API.lookupBookOnline(q);
        const found = results.find((r) => r.coverUrl);
        if (found) {
          b.coverUrl = found.coverUrl;
          b.updatedAt = todayISO();
          await API.upsertBook(settings, state.data, b);
          updatedCount++;
        }
      } catch {
        // Bỏ qua cuốn lỗi mạng lẻ
      }
      await new Promise((r) => setTimeout(r, 350));
    }

    btn.disabled = false;
    renderAll();
    const remain = state.data.books.filter((b) => !b.coverUrl).length;
    st.textContent = `Hoàn tất đợt này: đã bổ sung ${updatedCount}/${batch.length} ảnh bìa. Còn ${remain} cuốn chưa có bìa (có thể bấm chạy tiếp).`;
    showToast(`Đã bổ sung ${updatedCount} ảnh bìa thật!`);
  });

  // Smart Book Picker ("Hôm nay đọc gì?")
  function runSmartPicker() {
    const mode = $('pickerMode').value;
    const me = settings.activeUser;
    let pool = state.data.books.slice();

    if (mode === 'other_member') {
      const myReviewedIds = new Set(state.data.logs.filter((l) => l.member === me).map((l) => l.bookId));
      pool = pool.filter((b) => b.status !== 'wishlist' && b.owner !== me && !myReviewedIds.has(b.id));
    } else if (mode === 'detective') {
      pool = pool.filter((b) => String(b.genre || '').includes('Trinh thám'));
    } else if (mode === 'literature') {
      pool = pool.filter((b) => String(b.genre || '').includes('Văn học'));
    } else if (mode === 'wishlist') {
      pool = pool.filter((b) => b.status === 'wishlist');
    }

    const resEl = $('pickerResult');
    if (pool.length === 0) {
      resEl.innerHTML = '<p style="font-size:0.86rem;color:var(--ink-muted)">Không có cuốn nào phù hợp điều kiện này. Thử chọn chế độ khác nhé!</p>';
      return;
    }
    const picked = pool[Math.floor(Math.random() * pool.length)];
    resEl.innerHTML = `
      <div class="picker-result-card">
        ${renderCoverHtml(picked)}
        <div style="flex:1">
          <div class="book-badges" style="margin-bottom:6px">
            <span class="status-badge pill-format">${escapeHtml(picked.genre)}</span>
            <span class="status-badge pill-reading">${escapeHtml(picked.owner)}</span>
          </div>
          <h3 style="font-family:var(--font-serif);font-size:1.15rem;margin-bottom:4px">${escapeHtml(picked.title)}</h3>
          <p style="font-size:0.84rem;color:var(--ink-secondary);margin-bottom:10px">${escapeHtml(picked.author)}</p>
          ${picked.quote ? `<p style="font-family:var(--font-serif);font-style:italic;font-size:0.86rem;margin-bottom:12px">“${escapeHtml(picked.quote)}”</p>` : ''}
          <button type="button" class="btn btn-primary btn-sm" id="btnOpenPicked">Xem chi tiết cuốn này</button>
        </div>
      </div>
    `;
    $('btnOpenPicked').addEventListener('click', () => {
      closeModal('pickerModal');
      openDetailModal(picked.id);
    });
  }

  // Export / Import / Reset
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  $('btnExportJson').addEventListener('click', () => {
    downloadFile(`snoopy-bookshelf-${todayISO()}.json`, JSON.stringify(state.data, null, 2), 'application/json');
    showToast('Đã tải xuống file sao lưu JSON.');
  });

  $('btnExportCsv').addEventListener('click', () => {
    const headers = ['id', 'title', 'author', 'volume', 'status', 'format', 'genre', 'owner', 'currentHolder', 'progress', 'price', 'priority', 'rating', 'location', 'link', 'coverUrl', 'quote', 'updatedAt'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [headers.join(',')].concat(
      state.data.books.map((b) => headers.map((h) => esc(b[h])).join(','))
    );
    downloadFile(`snoopy-bookshelf-${todayISO()}.csv`, '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8;');
    showToast('Đã xuất danh mục sách ra file CSV.');
  });

  $('inputImportJson').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!Array.isArray(parsed.books)) throw new Error('File JSON không đúng định dạng tủ sách.');
        state.data = {
          members: parsed.members || ['Thành viên 1', 'Thành viên 2'],
          books: parsed.books,
          logs: parsed.logs || []
        };
        API.saveLocalData(state.data);
        renderAll();
        showToast('Đã khôi phục dữ liệu từ JSON thành công!');
      } catch (err) {
        showToast('Lỗi nhập file: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  $('btnResetDemo').addEventListener('click', () => {
    if (!confirm('Khôi phục lại 6 cuốn sách mẫu ban đầu trên trình duyệt?')) return;
    state.data = API.resetDemo();
    renderAll();
    renderMembersChips();
    showToast('Đã khôi phục dữ liệu mẫu.');
  });

  // Sync Function + Auto-Sync on Mobile Resume (visibilitychange / focus)
  let lastSyncTs = 0;
  let lastSyncLabel = '';

  function formatTimeHHMM(d) {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  async function syncNow(showMessage = false) {
    if (!API.isLiveMode(settings)) {
      updateSyncIndicator('local', 'Chế độ Demo (Lưu trên trình duyệt)');
      if (showMessage) showToast('Đang ở chế độ Demo Local. Nhập URL Google Apps Script để đồng bộ.');
      return;
    }
    updateSyncIndicator('local', 'Đang đồng bộ với Google Sheets...');
    try {
      const res = await API.fetchAll(settings);
      state.data = res.data;
      lastSyncTs = Date.now();
      lastSyncLabel = formatTimeHHMM(new Date());
      renderAll();
      updateSyncIndicator('live', `Đã đồng bộ lúc ${lastSyncLabel}`);
      if (showMessage) showToast(`Đồng bộ thành công (${lastSyncLabel})!`);
    } catch (err) {
      updateSyncIndicator('error', 'Lỗi kết nối Sheets — đang hiển thị bản đệm');
      if (showMessage) showToast('Không thể kết nối Google Sheets: ' + err.message);
    }
  }

  function autoSyncIfStale(minAgeMs = 45000) {
    if (!settings.unlocked || !API.isLiveMode(settings)) return;
    if (Date.now() - lastSyncTs < minAgeMs) return;
    syncNow(false);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') autoSyncIfStale(45000);
  });
  window.addEventListener('focus', () => autoSyncIfStale(60000));

  // Keyboard Escape to close open modals
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openModals = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
    if (openModals.length > 0) {
      closeModal(openModals[openModals.length - 1].id);
    }
  });

  // Register lightweight Offline Service Worker (HTTPS only)
  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // V11: Tầng 3 — So khớp mờ chống mua trùng ngay trong Tủ sách hiện có
  function checkShelfFuzzyMatch(rawQuery) {
    const box = $('autoFillShelfMatch');
    if (!box) return;
    const norm = normalizeText(rawQuery);
    if (norm.length < 3 || /^https?:\/\//i.test(rawQuery.trim())) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    const tokens = norm.split(' ').filter((t) => t.length >= 2);
    if (!tokens.length) {
      box.classList.add('hidden');
      return;
    }
    const hits = (state.data.books || [])
      .map((b) => {
        const hay = normalizeText(`${b.title} ${b.author}`);
        if (!hay) return null;
        if (hay.includes(norm)) return { book: b, score: 100 };
        const matched = tokens.filter((t) => hay.includes(t)).length;
        const ratio = matched / tokens.length;
        if (matched >= 2 && ratio >= 0.6) return { book: b, score: Math.round(ratio * 80) };
        return null;
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    if (!hits.length) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    box.innerHTML = `
      <div style="font-weight:700">⚠️ Sách tương tự đã có trong Tủ sách (tránh mua trùng):</div>
      ${hits.map(({ book }) => {
        const st = (STATUS_META[book.status] || STATUS_META.reading).label;
        return `
          <div class="autofill-shelf-hit">
            <span><strong>${escapeHtml(book.title)}</strong> (${escapeHtml(book.author || 'Chưa rõ tác giả')}) — <em>${escapeHtml(st)}</em></span>
            <button type="button" class="btn btn-secondary btn-sm" data-open-existing="${escapeHtml(book.id)}">Xem cuốn này</button>
          </div>
        `;
      }).join('')}
    `;
    box.classList.remove('hidden');
    box.querySelectorAll('[data-open-existing]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModal('bookModal');
        openDetailModal(btn.dataset.openExisting);
      });
    });
  }

  // V11: Tầng 2 — Lối tắt kiểm chứng tên bìa & giá thực tế trên Tiki / Fahasa / Google Sách VN
  function renderExternalBookStoreLinks(queryStr) {
    const extEl = $('autoFillExternalLinks');
    if (!extEl) return;
    const q = String(queryStr || '').trim();
    if (!q) {
      extEl.classList.add('hidden');
      return;
    }
    const enc = encodeURIComponent(q);
    extEl.innerHTML = `
      <span>Kiểm chứng tên bìa &amp; giá bán thực tế:</span>
      <a class="autofill-ext-btn" href="https://tiki.vn/search?q=${enc}&category=8322" target="_blank" rel="noopener">🛒 Xem trên Tiki</a>
      <a class="autofill-ext-btn" href="https://www.fahasa.com/searchengine?q=${enc}" target="_blank" rel="noopener">📕 Xem trên Fahasa</a>
      <a class="autofill-ext-btn" href="https://www.google.com/search?q=${encodeURIComponent('sách ' + q)}" target="_blank" rel="noopener">🔎 Google Sách VN</a>
    `;
    extEl.classList.remove('hidden');
  }

  // Auto-Fill Book Lookup (V11: 3-Tier Multi-source + Store URL Paste + Fuzzy VN Ranking)
  async function runAutoFillLookup() {
    const rawInput = $('autoFillQuery').value.trim();
    if (!rawInput) {
      showToast('Nhập tên sách, tác giả, mã ISBN hoặc dán link Tiki/Fahasa.');
      return;
    }

    let searchQuery = rawInput;
    const parsedUrl = API.parseBookStoreUrl ? API.parseBookStoreUrl(rawInput) : null;
    if (parsedUrl && parsedUrl.isUrl) {
      $('fieldLink').value = parsedUrl.url;
      if (parsedUrl.slugQuery && parsedUrl.slugQuery.length >= 2) {
        searchQuery = parsedUrl.slugQuery;
        showToast(`Đã lưu link ${parsedUrl.store} và đang tra thông tin sách...`);
      } else {
        showToast(`Đã lưu đường dẫn ${parsedUrl.store} vào mục Link mua sách!`);
        return;
      }
    }

    checkShelfFuzzyMatch(searchQuery);
    renderExternalBookStoreLinks(searchQuery);

    const btn = $('btnAutoFill');
    const resultsEl = $('autoFillResults');
    btn.disabled = true;
    btn.textContent = 'Đang tìm...';
    resultsEl.classList.remove('hidden');
    resultsEl.innerHTML = '<div style="font-size:0.82rem;padding:6px">Đang tra cứu song song OpenLibrary, Google Books &amp; Wikipedia VN...</div>';

    try {
      const items = await API.lookupBookOnline(searchQuery);
      if (items.length === 0) {
        resultsEl.innerHTML = '<div style="font-size:0.82rem;padding:6px;color:var(--ink-secondary)">Chưa thấy bản khớp tự động. Anh bấm <strong>🛒 Xem trên Tiki</strong> hoặc <strong>📕 Xem trên Fahasa</strong> bên dưới để lấy đúng tên bìa tiếng Việt &amp; giá bán nhé.</div>';
      } else {
        resultsEl.innerHTML = items.map((item, idx) => `
          <button type="button" class="autofill-item" data-pick="${idx}">
            ${item.coverUrl ? `<img class="autofill-thumb" src="${escapeHtml(item.coverUrl)}" alt="" />` : '<div class="autofill-thumb"></div>'}
            <div style="min-width:0;flex:1">
              <div style="font-weight:700;font-size:0.84rem">${escapeHtml(item.title)}<span class="autofill-source-tag">${escapeHtml(item.source || 'Web')}</span></div>
              <div style="font-size:0.76rem;color:var(--ink-muted)">${escapeHtml(item.author || 'Chưa rõ tác giả')} · ${escapeHtml(item.genre)}</div>
            </div>
          </button>
        `).join('');

        resultsEl.querySelectorAll('[data-pick]').forEach((el) => {
          el.addEventListener('click', () => {
            const picked = items[Number(el.dataset.pick)];
            $('fieldTitle').value = picked.title;
            if (picked.author) $('fieldAuthor').value = picked.author;
            if (picked.coverUrl) $('fieldCoverUrl').value = picked.coverUrl;
            if (picked.genre) $('fieldGenre').value = picked.genre;
            if (picked.link && !$('fieldLink').value) $('fieldLink').value = picked.link;
            resultsEl.classList.add('hidden');
            checkDuplicateTitle();
            showToast('Đã điền tự động thông tin sách!');
          });
        });
      }
    } catch (err) {
      resultsEl.innerHTML = `<div style="font-size:0.82rem;color:var(--red-dark)">Lỗi tra cứu: ${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = '🔍 Tìm đa nguồn';
    }
  }

  // ISBN Camera Barcode Scanner
  let scannerStream = null;
  let scannerTimer = null;

  function stopIsbnScanner() {
    if (scannerTimer) {
      clearInterval(scannerTimer);
      scannerTimer = null;
    }
    if (scannerStream) {
      scannerStream.getTracks().forEach((t) => t.stop());
      scannerStream = null;
    }
    const area = $('scannerArea');
    if (area) area.classList.add('hidden');
  }

  async function startIsbnScanner() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Camera yêu cầu chạy trên HTTPS (GitHub Pages). Anh có thể gõ trực tiếp 13 số ISBN.');
      return;
    }
    if (!('BarcodeDetector' in window)) {
      showToast('Trình duyệt này chưa hỗ trợ quét mã vạch trực tiếp. Anh hãy nhập 13 số ISBN vào ô tìm kiếm.');
      return;
    }

    try {
      stopIsbnScanner();
      scannerStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } }
      });
      const video = $('scannerVideo');
      video.srcObject = scannerStream;
      $('scannerArea').classList.remove('hidden');

      const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8'] });
      scannerTimer = setInterval(async () => {
        if (!video || video.readyState < 2) return;
        try {
          const codes = await detector.detect(video);
          if (codes && codes.length > 0) {
            const raw = codes[0].rawValue;
            stopIsbnScanner();
            $('autoFillQuery').value = raw;
            showToast('Đã quét mã ISBN: ' + raw);
            runAutoFillLookup();
          }
        } catch {
          // Ignore single-frame detection errors
        }
      }, 350);
    } catch (err) {
      stopIsbnScanner();
      showToast('Không thể mở camera: ' + err.message);
    }
  }

  // Event Bindings
  $('btnAddBook').addEventListener('click', () => openBookModal(null));
  $('btnOpenGuide').addEventListener('click', () => openModal('guideModal'));
  $('btnOpenSettings').addEventListener('click', openSettingsModal);
  $('btnSyncNow').addEventListener('click', () => syncNow(true));
  $('btnNextQuote').addEventListener('click', () => {
    state.quoteIndex += 1;
    renderDailyQuote();
  });
  $('btnAutoFill').addEventListener('click', runAutoFillLookup);
  $('btnScanIsbn').addEventListener('click', startIsbnScanner);
  $('btnStopScanner').addEventListener('click', stopIsbnScanner);
  $('autoFillQuery').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runAutoFillLookup();
    }
  });
  $('autoFillQuery').addEventListener('input', (e) => {
    const val = e.target.value.trim();
    checkShelfFuzzyMatch(val);
    if (val.length >= 2 && !/^https?:\/\//i.test(val)) {
      renderExternalBookStoreLinks(val);
    } else if ($('autoFillExternalLinks')) {
      $('autoFillExternalLinks').classList.add('hidden');
    }
  });
  $('fieldTitle').addEventListener('input', checkDuplicateTitle);
  $('fieldFormat').addEventListener('change', updateFormatHints);

  $('activeUserSelect').addEventListener('change', (e) => {
    settings.activeUser = e.target.value;
    API.saveSettings(settings);
    renderAll();
    showToast('Đã cố định thiết bị này với tên: ' + settings.activeUser);
  });

  $('statusTabs').querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('statusTabs').querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeTab = btn.dataset.status;
      renderBooks();
    });
  });

  $('searchInput').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderBooks();
  });
  $('filterFormat').addEventListener('change', (e) => {
    state.format = e.target.value;
    renderBooks();
  });
  $('filterGenre').addEventListener('change', (e) => {
    state.genre = e.target.value;
    renderBooks();
  });
  $('filterMember').addEventListener('change', (e) => {
    state.member = e.target.value;
    renderHeroQuickMembers();
    renderBooks();
  });
  $('sortBy').addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderBooks();
  });

  $('btnViewGrid').addEventListener('click', () => {
    state.viewMode = 'grid';
    $('btnViewGrid').classList.add('active');
    $('btnViewAuthor').classList.remove('active');
    $('btnViewTable').classList.remove('active');
    renderBooks();
  });
  $('btnViewAuthor').addEventListener('click', () => {
    state.viewMode = 'author';
    $('btnViewAuthor').classList.add('active');
    $('btnViewGrid').classList.remove('active');
    $('btnViewTable').classList.remove('active');
    renderBooks();
  });
  $('btnViewTable').addEventListener('click', () => {
    state.viewMode = 'table';
    $('btnViewTable').classList.add('active');
    $('btnViewGrid').classList.remove('active');
    $('btnViewAuthor').classList.remove('active');
    renderBooks();
  });

  // V8: Snoopy Quiet Home View (Nút Home mặt Snoopy)
  let homeQuoteIdx = 0;
  let homeCurrentBookId = '';

  function getTimeGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Chào buổi sáng bình yên';
    if (h < 18) return 'Buổi chiều thư thả bên trang sách';
    return 'Buổi tối ấm áp & dịu dàng';
  }

  function buildHomeInspirationPool() {
    const pool = [];
    const memberNames = (state.data.members || []).map((m) => m.toLowerCase());

    // 1. Trích đoạn văn học thấm thía đã tuyển chọn
    (CURATED_QUOTES || []).forEach((q) => {
      pool.push({ tag: 'Trích đoạn cảm xúc', text: q.text, source: q.source, bookId: '' });
    });

    // 2. Trích dẫn hay từ các cuốn sách có trong tủ (không chứa tên thành viên)
    state.data.books.forEach((b) => {
      const q = String(b.quote || '').trim();
      if (!q) return;
      const low = q.toLowerCase();
      if (memberNames.some((m) => m && low.includes(m))) return;
      pool.push({ tag: 'Từ tủ sách của chúng ta', text: q, source: `${b.title} — ${b.author}`, bookId: b.id });
    });

    // 3. Gợi ý đọc dịu dàng hôm nay (sách người kia đã đọc mà mình chưa đọc)
    const me = settings.activeUser;
    const members = state.data.members || [];
    const unread = state.data.books.filter((b) => {
      if (b.status === 'wishlist') return false;
      if (getMemberReadingState(b, me).status !== 'unread') return false;
      return members.some((other) => !memberMatches(other, me) && getMemberReadingState(b, other).status === 'completed');
    });
    if (unread.length > 0) {
      const pick = unread[Math.floor(Math.random() * unread.length)];
      pool.splice(2, 0, {
        tag: 'Gợi ý đọc hôm nay',
        text: `Có một cuốn sách hay đang chờ bạn mở trang đầu tiên: “${pick.title}” của tác giả ${pick.author}.`,
        source: `${pick.genre} · Đã có trên kệ`,
        bookId: pick.id
      });
    }
    return pool;
  }

  function renderHomeQuote() {
    const pool = buildHomeInspirationPool();
    if (!pool.length) return;
    const item = pool[homeQuoteIdx % pool.length];
    $('homeGreeting').textContent = getTimeGreeting();
    $('homeCardTag').textContent = item.tag;
    $('homeQuoteText').textContent = `“${item.text}”`;
    $('homeQuoteSource').textContent = `— ${item.source}`;
    homeCurrentBookId = item.bookId || '';
    $('btnHomeOpenBook').classList.toggle('hidden', !homeCurrentBookId);
  }

  function openHomeView() {
    $('shelfView').classList.add('hidden');
    $('homeView').classList.remove('hidden');
    homeQuoteIdx = Math.floor(Math.random() * Math.max(1, (CURATED_QUOTES || []).length));
    renderHomeQuote();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function exitHomeView(targetTab = null) {
    $('homeView').classList.add('hidden');
    $('shelfView').classList.remove('hidden');
    if (targetTab) {
      state.activeTab = targetTab;
      $('statusTabs').querySelectorAll('.tab-btn').forEach((t) => {
        t.classList.toggle('active', t.dataset.status === targetTab);
      });
      renderBooks();
    }
  }

  $('btnHomeBrand').addEventListener('click', openHomeView);
  $('btnHomeNextQuote').addEventListener('click', () => {
    homeQuoteIdx += 1;
    renderHomeQuote();
  });
  $('btnHomeSaveQuote').addEventListener('click', () => {
    const q = $('homeQuoteText').textContent.replace(/^[“"]|[”"]$/g, '');
    const s = $('homeQuoteSource').textContent.replace(/^—\s*/, '');
    downloadQuoteCardImage(q, s);
  });
  $('btnToggleFontSize').addEventListener('click', () => {
    settings.largeText = !settings.largeText;
    API.saveSettings(settings);
    applyComfortSettings();
    showToast(settings.largeText ? 'Đã bật Chế độ Chữ lớn (A+)' : 'Đã về cỡ chữ tiêu chuẩn');
  });
  $('btnToggleNight').addEventListener('click', () => {
    settings.nightMode = !settings.nightMode;
    API.saveSettings(settings);
    applyComfortSettings();
    showToast(settings.nightMode ? 'Đã bật Nền đọc buổi tối dịu mắt' : 'Đã về nền giấy sáng');
  });
  $('btnHomeOpenBook').addEventListener('click', () => {
    if (!homeCurrentBookId) return;
    exitHomeView(null);
    openDetailModal(homeCurrentBookId);
  });
  document.querySelectorAll('[data-home-go]').forEach((btn) => {
    btn.addEventListener('click', () => exitHomeView(btn.dataset.homeGo));
  });

  // Smart Picker, Mobile Filter Drawer & Mobile Bottom Bar
  $('btnSmartPicker').addEventListener('click', () => {
    openModal('pickerModal');
    runSmartPicker();
  });
  $('btnRollPicker').addEventListener('click', runSmartPicker);
  $('pickerMode').addEventListener('change', runSmartPicker);

  $('btnToggleFilters').addEventListener('click', () => {
    $('filterControls').classList.toggle('open');
  });

  document.querySelectorAll('[data-mob-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.mobNav;
      if (action === 'add') {
        openBookModal(null);
        return;
      }
      if (action === 'picker') {
        openModal('pickerModal');
        runSmartPicker();
        return;
      }
      if (action === 'settings') {
        openSettingsModal();
        return;
      }
      document.querySelectorAll('[data-mob-nav]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      exitHomeView(action);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // Member Lock Screen & 2-Layer PIN Verification
  function showLockScreen(errMsg = '') {
    $('appShell').classList.add('hidden');
    $('lockScreen').classList.remove('hidden');
    $('lockShelfTitle').textContent = settings.shelfTitle || 'Tủ Sách Chung';
    $('lockApiUrl').value = settings.apiUrl || '';
    $('lockPinInput').value = '';
    // Nếu đã có apiUrl (từ Link mời hoặc lần trước), thu gọn ô URL để chỉ cần nhập PIN
    if (settings.apiUrl && settings.apiUrl.startsWith('http')) {
      $('lockApiDetails').removeAttribute('open');
    } else {
      $('lockApiDetails').setAttribute('open', '');
    }
    const errEl = $('lockError');
    if (errMsg) {
      errEl.textContent = errMsg;
      errEl.classList.remove('hidden');
    } else {
      errEl.classList.add('hidden');
    }
    setTimeout(() => $('lockPinInput').focus(), 50);
  }

  function revealAppShell() {
    $('lockScreen').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    applyThemeSettings();
    renderAll();
  }

  function lockAndSignOut() {
    settings.pin = '';
    settings.unlocked = false;
    API.saveSettings(settings);
    API.clearLocalCache();
    state.data = { members: [], books: [], logs: [] };
    showLockScreen('');
    showToast('Đã khóa tủ sách và xóa dữ liệu đệm trên thiết bị.');
  }

  $('lockForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const apiUrl = $('lockApiUrl').value.trim();
    const pin = $('lockPinInput').value.trim();
    const errEl = $('lockError');
    const btn = $('btnUnlock');

    if (!pin) {
      errEl.textContent = 'Vui lòng nhập mã PIN thành viên.';
      errEl.classList.remove('hidden');
      $('lockPinInput').focus();
      return;
    }
    if (!apiUrl || !apiUrl.startsWith('http')) {
      errEl.textContent = 'Vui lòng nhập đường dẫn Google Apps Script Web App hợp lệ.';
      errEl.classList.remove('hidden');
      $('lockApiDetails').setAttribute('open', '');
      return;
    }

    errEl.classList.add('hidden');
    btn.disabled = true;
    btn.textContent = 'Đang xác thực...';

    const candidate = { ...settings, apiUrl, pin };
    try {
      const res = await API.fetchAll(candidate);
      settings = { ...candidate, unlocked: true };
      API.saveSettings(settings);
      state.data = res.data;
      updateSyncIndicator('live', 'Đã kết nối Google Sheets');
      revealAppShell();
      showToast('Mở khóa tủ sách thành công!');
    } catch (err) {
      errEl.textContent = err.message || 'Sai mã PIN hoặc không thể kết nối Google Sheets.';
      errEl.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Mở khóa tủ sách';
    }
  });

  $('btnLockApp').addEventListener('click', lockAndSignOut);

  if ($('btnOpenNotif')) {
    $('btnOpenNotif').addEventListener('click', () => {
      renderNotifications();
      openModal('notifModal');
      autoSyncIfStale(25000);
    });
  }

  if ($('btnMarkAllNotifRead')) {
    $('btnMarkAllNotifRead').addEventListener('click', () => {
      const items = getNotificationItems();
      markNotifUidsSeen(items.map((i) => i.uid));
      renderNotifications();
      showToast('Đã đánh dấu đã xem tất cả thông báo.');
    });
  }

  // Boot (kiểm tra Magic Invite Link & yêu cầu xác thực PIN)
  applyComfortSettings();
  mountSnoopyDecor();
  const invitedConfig = API.parseInviteFromHash();
  if (invitedConfig && invitedConfig.apiUrl) {
    const urlChanged = invitedConfig.apiUrl !== settings.apiUrl;
    settings = {
      ...settings,
      apiUrl: invitedConfig.apiUrl,
      shelfTitle: invitedConfig.shelfTitle || settings.shelfTitle,
      budgetCap: invitedConfig.budgetCap || settings.budgetCap,
      unlocked: urlChanged ? false : settings.unlocked
    };
    if (urlChanged) {
      settings.pin = '';
      API.clearLocalCache();
    }
    API.saveSettings(settings);
  }

  (async function bootAuth() {
    if (API.isLiveMode(settings) && settings.unlocked) {
      try {
        const res = await API.fetchAll(settings);
        state.data = res.data;
        updateSyncIndicator('live', 'Đã kết nối Google Sheets');
        revealAppShell();
        return;
      } catch (err) {
        settings.pin = '';
        settings.unlocked = false;
        API.saveSettings(settings);
        API.clearLocalCache();
        showLockScreen('Phiên đăng nhập hết hạn hoặc mã PIN đã thay đổi. Vui lòng nhập lại.');
        return;
      }
    }
    showLockScreen('');
  })();
})();
