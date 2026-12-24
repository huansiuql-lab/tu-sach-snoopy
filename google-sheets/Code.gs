/**
 * ============================================================
 * TỦ SÁCH NHÀ SNOOPY — GOOGLE APPS SCRIPT API (ĐỌC/GHI 2 CHIỀU)
 * ============================================================
 * Hướng dẫn nhanh:
 * 1. Mở Google Sheets mới -> Tiện ích mở rộng -> Apps Script.
 * 2. Dán toàn bộ mã này vào Code.gs -> Lưu.
 * 3. Chọn hàm `setupSheets` trên thanh công cụ -> Chạy (Run) 1 lần để tự tạo 4 sheet + dữ liệu mẫu.
 * 4. Nhấn Triển khai (Deploy) -> Triển khai mới (New deployment) -> Ứng dụng web (Web app):
 *    - Thực thi với tư cách: Tôi (Me)
 *    - Ai có quyền truy cập: Bất kỳ ai (Anyone)
 * 5. Sao chép URL Web App dán vào mục "Cài đặt" trên giao diện Tủ sách Snoopy.
 */

// Đổi mã PIN bảo vệ tại đây (để chuỗi rỗng '' nếu không cần PIN)
const SHARED_PIN = '';

const SHEET_BOOKS = 'Books';
const SHEET_LOGS = 'Reading_Log';
const SHEET_MEMBERS = 'Members';
const SHEET_DASHBOARD = 'Dashboard';

const BOOK_HEADERS = [
  'id', 'title', 'author', 'volume', 'status', 'format', 'genre',
  'owner', 'currentHolder', 'progress', 'price', 'priority',
  'rating', 'location', 'link', 'coverUrl', 'quote', 'updatedAt'
];

const LOG_HEADERS = [
  'logId', 'bookId', 'member', 'action', 'rating', 'note', 'date'
];

/**
 * Chạy hàm này 1 lần để khởi tạo cấu trúc 4 sheet + công thức Dashboard + dữ liệu mẫu
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Sheet Books
  let bookSheet = ss.getSheetByName(SHEET_BOOKS) || ss.insertSheet(SHEET_BOOKS);
  if (bookSheet.getLastRow() === 0) {
    bookSheet.appendRow(BOOK_HEADERS);
    styleHeaderRow_(bookSheet, BOOK_HEADERS.length, '#D93829', '#FFFFFF');

    const sampleBooks = [
      ['BK-001', 'Peanuts Tuyển Tập — Cuộc Đời Của Snoopy', 'Charles M. Schulz', 'Tập 1', 'completed', 'Truyện tranh', 'Truyện tranh / Manga / Comic', 'Thành viên 1', 'Thành viên 1', 100, 145000, 'Cao', 5, 'Kệ phòng khách - Tầng 1', '', '', 'Hãy giữ đầu ngẩng cao... đó là bí quyết của cuộc sống.', '2026-12-20'],
      ['BK-002', 'Nhà Giả Kim', 'Paulo Coelho', '', 'reading', 'Sách giấy', 'Văn học & Tiểu thuyết', 'Thành viên 1', 'Thành viên 2', 65, 79000, 'Trung bình', 4, 'Đang cho mượn', '', '', 'Khi bạn thực sự khao khát một điều gì, cả vũ trụ sẽ hợp lực giúp bạn đạt được.', '2026-12-22'],
      ['BK-003', 'Atomic Habits — Thay Đổi Tí Hon Hiệu Quả Bất Ngờ', 'James Clear', '', 'reading', 'Ebook', 'Kỹ năng & Phát triển bản thân', 'Thành viên 2', 'Thành viên 2', 40, 115000, 'Trung bình', 5, 'Kindle / Google Drive', 'https://jamesclear.com/atomic-habits', '', 'Bạn không vươn tới tầm mục tiêu của mình, bạn rơi xuống tầm hệ thống của mình.', '2026-12-21'],
      ['BK-004', 'Doraemon Tuyển Tập Tranh Truyện Ngắn', 'Fujiko F. Fujio', 'Boxset Tập 1–10', 'wishlist', 'Truyện tranh', 'Truyện tranh / Manga / Comic', 'Chung', '', 0, 250000, 'Cao', 0, 'Dự kiến mua dịp cuối năm', '', '', 'Bộ truyện đọc thư giãn cuối tuần cho cả hai người.', '2026-12-23'],
      ['BK-005', 'Tâm Lý Học Về Tiền', 'Morgan Housel', '', 'completed', 'Sách giấy', 'Kinh doanh, Tài chính & Quản trị', 'Thành viên 2', 'Thành viên 2', 100, 168000, 'Trung bình', 5, 'Kệ làm việc - Ngăn trên', '', '', 'Làm giàu là một chuyện, giữ được sự giàu có lại là một kỹ năng hoàn toàn khác.', '2026-12-18'],
      ['BK-006', 'Cây Cam Ngọt Của Tôi', 'José Mauro de Vasconcelos', '', 'wishlist', 'Sách giấy', 'Văn học & Tiểu thuyết', 'Thành viên 1', '', 0, 108000, 'Trung bình', 0, 'Danh sách mua đợt tới', '', '', '', '2026-12-22']
    ];
    bookSheet.getRange(2, 1, sampleBooks.length, BOOK_HEADERS.length).setValues(sampleBooks);
    bookSheet.setFrozenRows(1);
    bookSheet.getRange('K2:K1000').setNumberFormat('#,##0');

    // Data Validation cho cột Trạng thái, Định dạng, Thể loại (8 nhóm chuẩn), Ưu tiên mua
    const statusRule = SpreadsheetApp.newDataValidation().requireValueInList(['reading', 'completed', 'wishlist'], true).build();
    const formatRule = SpreadsheetApp.newDataValidation().requireValueInList(['Sách giấy', 'Ebook', 'Truyện tranh', 'Audiobook'], true).build();
    const genreRule = SpreadsheetApp.newDataValidation().requireValueInList([
      'Văn học & Tiểu thuyết',
      'Trinh thám & Tâm lý tội phạm',
      'Kỹ năng & Phát triển bản thân',
      'Kinh doanh, Tài chính & Quản trị',
      'Tâm lý, Gia đình & Đời sống',
      'Khoa học, Lịch sử & Xã hội',
      'Truyện tranh / Manga / Comic',
      'Thiếu nhi & Khác'
    ], true).build();
    const priorityRule = SpreadsheetApp.newDataValidation().requireValueInList(['Cao', 'Trung bình', 'Thấp'], true).build();

    bookSheet.getRange('E2:E1000').setDataValidation(statusRule);
    bookSheet.getRange('F2:F1000').setDataValidation(formatRule);
    bookSheet.getRange('G2:G1000').setDataValidation(genreRule);
    bookSheet.getRange('L2:L1000').setDataValidation(priorityRule);
  }

  // 2. Sheet Reading_Log
  let logSheet = ss.getSheetByName(SHEET_LOGS) || ss.insertSheet(SHEET_LOGS);
  if (logSheet.getLastRow() === 0) {
    logSheet.appendRow(LOG_HEADERS);
    styleHeaderRow_(logSheet, LOG_HEADERS.length, '#F4C430', '#1F1F1F');
    const sampleLogs = [
      ['LG-001', 'BK-001', 'Thành viên 1', 'Đánh giá', 5, 'Hài hước nhẹ nhàng, đọc mỗi tối vài trang rất chữa lành.', '2026-12-20'],
      ['LG-002', 'BK-002', 'Thành viên 2', 'Mượn sách', 0, 'Mượn đọc cuối tuần, đã đọc đến đoạn tới sa mạc.', '2026-12-22'],
      ['LG-003', 'BK-005', 'Thành viên 1', 'Đánh giá', 5, 'Dễ hiểu, nhiều câu chuyện thực tế về quản lý tài chính cá nhân.', '2026-12-19']
    ];
    logSheet.getRange(2, 1, sampleLogs.length, LOG_HEADERS.length).setValues(sampleLogs);
    logSheet.setFrozenRows(1);
  }

  // 3. Sheet Members
  let memSheet = ss.getSheetByName(SHEET_MEMBERS) || ss.insertSheet(SHEET_MEMBERS);
  if (memSheet.getLastRow() === 0) {
    memSheet.appendRow(['memberName']);
    styleHeaderRow_(memSheet, 1, '#1F1F1F', '#FFFDF7');
    memSheet.getRange(2, 1, 2, 1).setValues([['Thành viên 1'], ['Thành viên 2']]);
    memSheet.setFrozenRows(1);
  }

  // 4. Sheet Dashboard (công thức động)
  let dash = ss.getSheetByName(SHEET_DASHBOARD) || ss.insertSheet(SHEET_DASHBOARD, 0);
  dash.clear();
  const dashRows = [
    ['TỦ SÁCH NHÀ SNOOPY — TỔNG QUAN', 'Giá trị', 'Đơn vị'],
    ['Tổng số đầu sách / bộ truyện', '=COUNTA(Books!A2:A)', 'cuốn/bộ'],
    ['Đang đọc (Snoopy on the Doghouse)', '=COUNTIF(Books!E2:E,"reading")', 'cuốn'],
    ['Đã đọc (Happy Dance!)', '=COUNTIF(Books!E2:E,"completed")', 'cuốn'],
    ['Sắp mua (Wishlist Letter)', '=COUNTIF(Books!E2:E,"wishlist")', 'cuốn'],
    ['Số lượng Sách giấy', '=COUNTIF(Books!F2:F,"Sách giấy")', 'cuốn'],
    ['Số lượng Ebook', '=COUNTIF(Books!F2:F,"Ebook")', 'cuốn'],
    ['Số lượng Truyện tranh', '=COUNTIF(Books!F2:F,"Truyện tranh")', 'cuốn/bộ'],
    ['Tổng chi tiêu sách đã sở hữu', '=SUMIF(Books!E2:E,"<>wishlist",Books!K2:K)', 'VNĐ'],
    ['Tổng ngân sách dự kiến Wishlist', '=SUMIF(Books!E2:E,"wishlist",Books!K2:K)', 'VNĐ'],
    ['Điểm đánh giá trung bình', '=IFERROR(AVERAGEIF(Books!M2:M,">0"),0)', 'sao']
  ];
  dash.getRange(1, 1, dashRows.length, 3).setValues(dashRows);
  styleHeaderRow_(dash, 3, '#D93829', '#FFFFFF');
  dash.getRange('B9:B10').setNumberFormat('#,##0');
  dash.getRange('B11').setNumberFormat('0.0');
  dash.autoResizeColumns(1, 3);
}

function styleHeaderRow_(sheet, cols, bgHex, fgHex) {
  const range = sheet.getRange(1, 1, 1, cols);
  range.setBackground(bgHex).setFontColor(fgHex).setFontWeight('bold');
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function checkPin_(providedPin) {
  if (!SHARED_PIN) return true;
  return String(providedPin || '') === String(SHARED_PIN);
}

function sheetToObjects_(sheet, headers) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values
    .filter((row) => String(row[0] || '').trim() !== '')
    .map((row) => {
      const obj = {};
      headers.forEach((h, i) => {
        let v = row[i];
        if (v instanceof Date) {
          v = Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        }
        obj[h] = v;
      });
      return obj;
    });
}

function readAllData_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const bookSheet = ss.getSheetByName(SHEET_BOOKS);
  const logSheet = ss.getSheetByName(SHEET_LOGS);
  const memSheet = ss.getSheetByName(SHEET_MEMBERS);

  if (!bookSheet || !logSheet || !memSheet) {
    return { ok: false, error: 'Chưa chạy hàm setupSheets() trong Apps Script.' };
  }

  const books = sheetToObjects_(bookSheet, BOOK_HEADERS).map((b) => ({
    ...b,
    progress: Number(b.progress) || 0,
    price: Number(b.price) || 0,
    rating: Number(b.rating) || 0
  }));

  const logs = sheetToObjects_(logSheet, LOG_HEADERS).map((l) => ({
    ...l,
    rating: Number(l.rating) || 0
  })).reverse();

  const lastMem = memSheet.getLastRow();
  const members = lastMem >= 2
    ? memSheet.getRange(2, 1, lastMem - 1, 1).getValues().map((r) => String(r[0] || '').trim()).filter(Boolean)
    : ['Thành viên 1', 'Thành viên 2'];

  return { ok: true, members, books, logs };
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (!checkPin_(params.pin)) {
      return jsonResponse_({ ok: false, error: 'Sai mã PIN bảo vệ.' });
    }
    return jsonResponse_(readAllData_());
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!checkPin_(body.pin)) {
      return jsonResponse_({ ok: false, error: 'Sai mã PIN bảo vệ.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = body.action;
    const payload = body.payload || {};

    if (action === 'getAll') {
      return jsonResponse_(readAllData_());
    }

    if (action === 'upsertBook') {
      const sheet = ss.getSheetByName(SHEET_BOOKS);
      const rowData = BOOK_HEADERS.map((h) => payload[h] !== undefined ? payload[h] : '');
      const lastRow = sheet.getLastRow();
      let foundRow = -1;
      if (lastRow >= 2) {
        const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]) === String(payload.id)) {
            foundRow = i + 2;
            break;
          }
        }
      }
      if (foundRow > 0) {
        sheet.getRange(foundRow, 1, 1, BOOK_HEADERS.length).setValues([rowData]);
      } else {
        sheet.appendRow(rowData);
      }
      return jsonResponse_({ ok: true });
    }

    if (action === 'deleteBook') {
      const bookSheet = ss.getSheetByName(SHEET_BOOKS);
      const lastRow = bookSheet.getLastRow();
      if (lastRow >= 2) {
        const ids = bookSheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0]) === String(payload.id)) {
            bookSheet.deleteRow(i + 2);
          }
        }
      }
      const logSheet = ss.getSheetByName(SHEET_LOGS);
      const lastLog = logSheet.getLastRow();
      if (lastLog >= 2) {
        const logBookIds = logSheet.getRange(2, 2, lastLog - 1, 1).getValues();
        for (let i = logBookIds.length - 1; i >= 0; i--) {
          if (String(logBookIds[i][0]) === String(payload.id)) {
            logSheet.deleteRow(i + 2);
          }
        }
      }
      return jsonResponse_({ ok: true });
    }

    if (action === 'addLog') {
      const logSheet = ss.getSheetByName(SHEET_LOGS);
      const rowData = LOG_HEADERS.map((h) => payload[h] !== undefined ? payload[h] : '');
      logSheet.appendRow(rowData);
      return jsonResponse_({ ok: true });
    }

    if (action === 'saveMembers') {
      const memSheet = ss.getSheetByName(SHEET_MEMBERS);
      const members = Array.isArray(payload.members) ? payload.members : [];
      if (memSheet.getLastRow() >= 2) {
        memSheet.getRange(2, 1, memSheet.getLastRow() - 1, 1).clearContent();
      }
      if (members.length > 0) {
        memSheet.getRange(2, 1, members.length, 1).setValues(members.map((m) => [m]));
      }
      return jsonResponse_({ ok: true });
    }

    return jsonResponse_({ ok: false, error: 'Hành động không hợp lệ: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
