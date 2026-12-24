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

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function generateId(prefix) {
    return API.generateUniqueId(prefix);
  }

  function isBorrowed(book) {
    return (
      book.status !== 'wishlist' &&
      book.currentHolder &&
      book.owner &&
      book.owner !== 'Chung' &&
      book.currentHolder !== book.owner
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
    if (book.coverUrl) {
      return `<div class="book-cover ${extraClass}"><img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)}" loading="lazy" /></div>`;
    }
    const art = pickInkArtwork(book);
    return `
      <div class="book-cover ${extraClass}">
        <div class="book-cover-fallback">
          ${art}
          <span class="cover-fallback-title">${escapeHtml(book.title.slice(0, 26))}${book.title.length > 26 ? '…' : ''}</span>
        </div>
      </div>
    `;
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
        const cnt = state.data.books.filter((b) => b.owner === m || b.currentHolder === m).length;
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
    dot.className = 'status-dot ' + (status === 'live' ? 'status-live' : status === 'error' ? 'status-error' : 'status-local');
    label.textContent = message;
  }

  // Populate Dynamic Selects (Members & Genres)
  function populateDropdowns() {
    const members = state.data.members || ['Thành viên 1', 'Thành viên 2'];

    // Active user switcher
    const activeSel = $('activeUserSelect');
    activeSel.innerHTML = members.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
    if (!members.includes(settings.activeUser)) {
      settings.activeUser = members[0] || 'Thành viên 1';
      API.saveSettings(settings);
    }
    activeSel.value = settings.activeUser;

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

  // Render KPI Dashboard
  function renderKPIs() {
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
          if (b.owner !== state.member && b.currentHolder !== state.member) return false;
        }
        if (q) {
          const hay = `${b.title} ${b.author} ${b.genre} ${b.volume} ${b.quote} ${b.location}`.toLowerCase();
          if (!hay.includes(q)) return false;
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

  // Render Activity Feed (Tab Nhật ký nhóm)
  function renderActivityFeed() {
    const container = $('booksContainer');
    const emptyEl = $('emptyState');
    const logs = state.data.logs.slice(0, 40);
    if (logs.length === 0) {
      container.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');
    container.className = 'feed-list';
    container.innerHTML = logs.map((l) => {
      const book = state.data.books.find((b) => b.id === l.bookId);
      const bookTitle = book ? book.title : l.bookId;
      return `
        <article class="feed-card" data-id="${escapeHtml(l.bookId)}">
          <div>
            <div style="font-weight:700;margin-bottom:3px">
              <span style="color:var(--red)">${escapeHtml(l.member)}</span>
              · ${escapeHtml(l.action)}
              · <strong>${escapeHtml(bookTitle)}</strong>
              ${Number(l.rating) > 0 ? ` ${renderStars(l.rating)}` : ''}
            </div>
            <div style="font-size:0.86rem">${escapeHtml(l.note)}</div>
          </div>
          <small style="color:var(--ink-muted);white-space:nowrap">${escapeHtml(l.date)}</small>
        </article>
      `;
    }).join('');

    container.querySelectorAll('[data-id]').forEach((el) => {
      el.addEventListener('click', () => openDetailModal(el.dataset.id));
    });
  }

  // Render Budget & Split Panel (Tab Ngân sách)
  function renderBudgetPanel() {
    const container = $('booksContainer');
    const emptyEl = $('emptyState');
    emptyEl.classList.add('hidden');

    const books = state.data.books;
    const owned = books.filter((b) => b.status !== 'wishlist');
    const wishlist = books.filter((b) => b.status === 'wishlist');
    const highWish = wishlist.filter((b) => b.priority === 'Cao');

    const totalSpent = owned.reduce((s, b) => s + (Number(b.price) || 0), 0);
    const totalWish = wishlist.reduce((s, b) => s + (Number(b.price) || 0), 0);
    const highWishTotal = highWish.reduce((s, b) => s + (Number(b.price) || 0), 0);
    const cap = Number(settings.budgetCap) || 0;
    const pct = cap > 0 ? Math.round((totalSpent / cap) * 100) : 0;
    const barClass = pct > 100 ? 'over' : pct >= 80 ? 'warn' : '';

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
          <span>${name === 'Chung' ? '🤝 Sách Chung' : `👤 ${escapeHtml(name)}`}</span>
          <strong>${formatVND(amt)}</strong>
        </div>
      `).join('') || '<p style="font-size:0.86rem;color:var(--ink-muted)">Chưa có dữ liệu chi tiêu.</p>';

    const highWishRows = highWish.map((b) => `
      <div class="split-row" style="cursor:pointer" data-id="${escapeHtml(b.id)}">
        <span>✉️ ${escapeHtml(b.title)}${b.volume ? ` (${escapeHtml(b.volume)})` : ''}</span>
        <strong class="price-tag">${formatVND(b.price)}</strong>
      </div>
    `).join('') || '<p style="font-size:0.86rem;color:var(--ink-muted)">Không có cuốn Wishlist nào ở mức ưu tiên Cao.</p>';

    container.className = 'budget-grid';
    container.innerHTML = `
      <article class="budget-card budget-full">
        <h3>💰 Hạn mức &amp; Tiến độ chi tiêu mua sách</h3>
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
        <h3>👥 Chi tiêu theo Thành viên &amp; Quỹ Chung</h3>
        ${splitRows}
      </article>

      <article class="budget-card">
        <h3>🛍️ Giỏ mua đợt tới (Wishlist ưu tiên Cao)</h3>
        ${highWishRows}
        <div class="split-row" style="margin-top:8px;border-top:2px solid var(--ink);padding-top:10px">
          <span><strong>Tổng cần cho đợt tới (${highWish.length} cuốn)</strong></span>
          <strong class="price-tag">${formatVND(highWishTotal)}</strong>
        </div>
        <div style="font-size:0.78rem;color:var(--ink-muted);margin-top:4px">
          Tổng toàn bộ Wishlist (${wishlist.length} cuốn): ${formatVND(totalWish)}
        </div>
      </article>
    `;

    container.querySelectorAll('[data-id]').forEach((el) => {
      el.addEventListener('click', () => openDetailModal(el.dataset.id));
    });
  }

  // Render Book List (Grid or Table)
  function renderBooks() {
    const filterRow = document.querySelector('.filter-row');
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
              ${b.status !== 'wishlist' ? `
                <div class="progress-wrap">
                  <div class="progress-track">
                    <div class="progress-fill ${progress >= 100 ? 'done' : ''}" style="width:${progress}%"></div>
                  </div>
                  <span>${progress}%</span>
                </div>
              ` : `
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

  function renderAll() {
    populateDropdowns();
    renderHeroQuickMembers();
    renderDailyQuote();
    renderKPIs();
    renderBooks();
  }

  // Modal Open / Close
  function openModal(id) {
    $(id).classList.remove('hidden');
  }
  function closeModal(id) {
    if (id === 'bookModal') stopIsbnScanner();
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
      closeModal('bookModal');
      renderAll();
      showToast(existingId ? 'Đã cập nhật thông tin sách!' : 'Đã thêm sách mới lên kệ Snoopy!');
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
          ${book.link ? `<p style="margin-top:8px"><a href="${escapeHtml(book.link)}" target="_blank" rel="noopener" class="btn btn-sm btn-secondary">🔗 Mở link Ebook / Nơi mua</a></p>` : ''}
        </div>
      </div>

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
          const mLogs = logs.filter((l) => l.member === m);
          const lastRate = mLogs.find((l) => Number(l.rating) > 0);
          const isHolding = book.currentHolder === m && book.status !== 'wishlist';
          let label = `${escapeHtml(m)}: `;
          if (lastRate) label += `★${lastRate.rating}`;
          else if (isHolding) label += `Đang giữ (${book.progress || 0}%)`;
          else if (mLogs.length) label += escapeHtml(mLogs[0].action);
          else label += 'Chưa đọc';
          return `<span class="member-status-pill">${label}</span>`;
        }).join('');
        return `<div class="member-status-strip">${pills}</div>`;
      })()}

      ${book.status !== 'wishlist' ? `
        <div class="quick-progress-box">
          <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:700">
            <span>📖 Cập nhật tiến độ nhanh (${escapeHtml(activeUser)})</span>
            <span id="quickProgressVal">${book.progress || 0}%</span>
          </div>
          <div class="quick-slider-row">
            <input type="range" id="quickProgressSlider" min="0" max="100" step="5" value="${book.progress || 0}" />
            <button type="button" class="btn btn-secondary btn-sm" data-step="10">+10%</button>
            <button type="button" class="btn btn-secondary btn-sm" data-step="25">+25%</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnSaveQuickProgress">Lưu tiến độ</button>
          </div>
        </div>
      ` : ''}

      ${book.quote ? `<div class="quote-box">“${escapeHtml(book.quote)}”</div>` : ''}

      <div class="detail-actions-bar">
        <button class="btn btn-secondary btn-sm" id="btnDetailEdit">✏️ Chỉnh sửa thông tin</button>
        ${book.status === 'wishlist' ? `
          <button class="btn btn-primary btn-sm" id="btnMarkBought">🛍️ Đã mua → Chuyển sang Đang đọc</button>
        ` : ''}
        ${book.status === 'reading' ? `
          <button class="btn btn-yellow btn-sm" id="btnMarkDone">🎵 Đánh dấu Đã đọc (100%)</button>
        ` : ''}
        ${book.status !== 'wishlist' && book.currentHolder !== activeUser ? `
          <button class="btn btn-secondary btn-sm" id="btnBorrowNow">🤝 ${escapeHtml(activeUser)} mượn đọc</button>
        ` : ''}
        ${borrowed ? `
          <button class="btn btn-secondary btn-sm" id="btnReturnBook">↩️ Trả sách về cho ${escapeHtml(book.owner)}</button>
        ` : ''}
      </div>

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
          <input type="text" id="logNote" required placeholder="Điểm đắt giá nhất của cuốn sách (1–2 câu)..." style="width:100%;padding:7px 10px;border:2px solid #1F1F1F;border-radius:8px;font-family:inherit" />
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
        const updated = {
          ...book,
          progress: nextPct,
          status: nextPct >= 100 ? 'completed' : 'reading',
          currentHolder: book.currentHolder || activeUser,
          updatedAt: todayISO()
        };
        try {
          await API.upsertBook(settings, state.data, updated);
          await API.addLog(settings, state.data, {
            logId: generateId('LG'),
            bookId: book.id,
            member: activeUser,
            action: nextPct >= 100 ? 'Hoàn thành' : 'Cập nhật tiến độ',
            rating: 0,
            note: nextPct >= 100 ? 'Happy Dance! Đã đọc xong 100%.' : `Đã đọc tới ${nextPct}%.`,
            date: todayISO()
          });
          renderAll();
          openDetailModal(book.id);
          showToast(`Đã lưu tiến độ ${nextPct}%!`);
        } catch (err) {
          showToast('Lỗi đồng bộ: ' + err.message);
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
      pin: $('settingPin').value.trim() || settings.pin,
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
      showToast('Đã sao chép Link mời thành viên! Gửi link này để kết nối 1 chạm.');
    } catch {
      prompt('Sao chép Link mời thành viên bên dưới:', link);
    }
  });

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

  // Sync Function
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
      renderAll();
      updateSyncIndicator('live', 'Đã kết nối Google Sheets (Đọc/Ghi 2 chiều)');
      if (showMessage) showToast('Đồng bộ Google Sheets thành công!');
    } catch (err) {
      updateSyncIndicator('error', 'Lỗi kết nối Sheets — đang hiển thị bản đệm');
      showToast('Không thể kết nối Google Sheets: ' + err.message);
    }
  }

  // Auto-Fill Book Lookup
  async function runAutoFillLookup() {
    const q = $('autoFillQuery').value.trim();
    if (!q) {
      showToast('Nhập tên sách hoặc mã ISBN để tìm tự động.');
      return;
    }
    const btn = $('btnAutoFill');
    const resultsEl = $('autoFillResults');
    btn.disabled = true;
    btn.textContent = 'Đang tìm...';
    resultsEl.classList.remove('hidden');
    resultsEl.innerHTML = '<div style="font-size:0.82rem;padding:4px">Đang tra cứu trên Google Books...</div>';

    try {
      const items = await API.lookupBookOnline(q);
      if (items.length === 0) {
        resultsEl.innerHTML = '<div style="font-size:0.82rem;padding:4px">Không tìm thấy kết quả phù hợp. Thử từ khóa ngắn hơn.</div>';
      } else {
        resultsEl.innerHTML = items.map((item, idx) => `
          <button type="button" class="autofill-item" data-pick="${idx}">
            ${item.coverUrl ? `<img class="autofill-thumb" src="${escapeHtml(item.coverUrl)}" alt="" />` : '<div class="autofill-thumb"></div>'}
            <div>
              <div style="font-weight:700;font-size:0.84rem">${escapeHtml(item.title)}</div>
              <div style="font-size:0.76rem;color:var(--ink-muted)">${escapeHtml(item.author || 'Không rõ tác giả')} · ${escapeHtml(item.genre)}</div>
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
            showToast('Đã điền tự động thông tin sách & ảnh bìa!');
          });
        });
      }
    } catch (err) {
      resultsEl.innerHTML = `<div style="font-size:0.82rem;color:var(--red-dark)">Lỗi tra cứu: ${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = '🔍 Tìm tự động';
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
  $('fieldTitle').addEventListener('input', checkDuplicateTitle);
  $('fieldFormat').addEventListener('change', updateFormatHints);

  $('activeUserSelect').addEventListener('change', (e) => {
    settings.activeUser = e.target.value;
    API.saveSettings(settings);
    showToast('Đang thao tác với tên: ' + settings.activeUser);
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
    $('btnViewTable').classList.remove('active');
    renderBooks();
  });
  $('btnViewTable').addEventListener('click', () => {
    state.viewMode = 'table';
    $('btnViewTable').classList.add('active');
    $('btnViewGrid').classList.remove('active');
    renderBooks();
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

  // Boot (kiểm tra Magic Invite Link & yêu cầu xác thực PIN)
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
