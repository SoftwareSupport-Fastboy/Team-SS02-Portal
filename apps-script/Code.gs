/**
 * ============================================================================
 * TEAM SS-02 PORTAL — GOOGLE APPS SCRIPT BACKEND (GOOGLE SHEETS DATABASE)
 * ============================================================================
 * Cách cài đặt:
 * 1. Mở file Google Sheet dùng làm database → Extensions → Apps Script.
 * 2. Xóa toàn bộ code mặc định và dán toàn bộ file này vào Code.gs.
 * 3. Lưu lại (Ctrl + S).
 * 4. Chọn hàm `setupSheets` trên thanh công cụ → bấm Run (cấp quyền lần đầu)
 *    để tự tạo 2 tab `users`, `records` và seed sẵn 9 thành viên Team SS-02.
 * 5. Bấm Deploy → New deployment → Type: Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 *    → Bấm Deploy và copy Web app URL (dạng https://script.google.com/macros/s/.../exec).
 */

var GOOGLE_CLIENT_ID = '616072276757-nf2kr9luq47ll1vvnvmaa7h13qjboba1.apps.googleusercontent.com';

var USERS_SHEET_NAME = 'users';
var RECORDS_SHEET_NAME = 'records';

var USER_HEADERS = [
  'id',
  'name',
  'email',
  'role',
  'avatar_url',
  'created_at',
  'updated_at',
];

var RECORD_HEADERS = [
  'id',
  'title',
  'category',
  'description',
  'status',
  'reject_reason',
  'created_by_name',
  'created_by_email',
  'reviewed_by_name',
  'reviewed_by_email',
  'reviewed_at',
  'created_at',
  'updated_at',
];

var VALID_ROLES = ['Admin', 'Manager', 'Member'];
var VALID_STATUSES = ['Pending', 'Approved', 'Denied'];

var SEED_USERS = [
  { name: 'Loc Nguyen (SS-02)', email: 'loc_nguyen@fastboy.net', role: 'Admin' },
  { name: 'Tra Le Leader (SS-02)', email: 'tra_le@fastboy.net', role: 'Manager' },
  { name: 'Hanh An SS_02', email: 'hanhan_ss@fastboy.net', role: 'Member' },
  { name: 'Linh To (SS-02)', email: 'thuylinh_to@fastboy.net', role: 'Member' },
  { name: 'Long Bui (SS-02)', email: 'long_bui@fastboy.net', role: 'Member' },
  { name: 'Minh Nguyen (SS-02)', email: 'duyminh_nguyen@fastboy.net', role: 'Member' },
  { name: 'Nhu Tran (Oliver SS-02)', email: 'quynhnhu_tran@fastboy.net', role: 'Member' },
  { name: 'Phuc Phan (SS-02)', email: 'vinhphuc_phan@fastboy.net', role: 'Member' },
  { name: 'Phuong Pham (SS-02)', email: 'phuong_pham@fastboy.net', role: 'Member' },
];

/**
 * Chạy hàm này 1 lần để khởi tạo 2 tab `users`, `records` và dữ liệu seed.
 */
function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var now = new Date().toISOString();

  var usersSheet = ensureSheet_(ss, USERS_SHEET_NAME, USER_HEADERS);
  if (usersSheet.getLastRow() <= 1) {
    var userRows = SEED_USERS.map(function (u) {
      return [
        Utilities.getUuid(),
        u.name,
        u.email.toLowerCase(),
        u.role,
        '',
        now,
        now,
      ];
    });
    usersSheet.getRange(2, 1, userRows.length, USER_HEADERS.length).setValues(userRows);
  }

  var recordsSheet = ensureSheet_(ss, RECORDS_SHEET_NAME, RECORD_HEADERS);
  if (recordsSheet.getLastRow() <= 1) {
    var hoursAgo = function (h) {
      return new Date(Date.now() - h * 3600 * 1000).toISOString();
    };
    var sampleRecords = [
      [
        Utilities.getUuid(),
        'Cập nhật danh sách khách hàng tiềm năng tuần 1',
        'Cập nhật dữ liệu',
        'Đã tổng hợp 35 liên hệ mới từ chiến dịch tháng này và chuẩn hóa số điện thoại.',
        'Pending',
        '',
        'Hanh An SS_02',
        'hanhan_ss@fastboy.net',
        '',
        '',
        '',
        hoursAgo(2),
        hoursAgo(2),
      ],
      [
        Utilities.getUuid(),
        'Đề xuất tối ưu kịch bản phản hồi ticket ưu tiên',
        'Đề xuất / Yêu cầu',
        'Rút ngắn thời gian phản hồi lần đầu xuống dưới 15 phút bằng bộ mẫu câu chuẩn.',
        'Approved',
        '',
        'Linh To (SS-02)',
        'thuylinh_to@fastboy.net',
        'Tra Le Leader (SS-02)',
        'tra_le@fastboy.net',
        hoursAgo(5),
        hoursAgo(12),
        hoursAgo(5),
      ],
      [
        Utilities.getUuid(),
        'Báo cáo xử lý sự cố đồng bộ đơn hàng khu vực Tây Nam',
        'Xử lý sự cố',
        'Đã kiểm tra log lỗi timeout từ cổng thanh toán, cần xác nhận bổ sung mã đơn bị ảnh hưởng.',
        'Denied',
        'Thiếu danh sách mã đơn hàng chi tiết và thời điểm xảy ra lỗi. Vui lòng bổ sung rồi gửi lại.',
        'Long Bui (SS-02)',
        'long_bui@fastboy.net',
        'Loc Nguyen (SS-02)',
        'loc_nguyen@fastboy.net',
        hoursAgo(8),
        hoursAgo(20),
        hoursAgo(8),
      ],
      [
        Utilities.getUuid(),
        'Tổng hợp tài liệu onboarding thành viên mới team SS-02',
        'Tài liệu / Quy trình',
        'Bao gồm checklist công cụ nội bộ, quy trình gửi duyệt dữ liệu và đầu mối liên hệ.',
        'Pending',
        '',
        'Minh Nguyen (SS-02)',
        'duyminh_nguyen@fastboy.net',
        '',
        '',
        '',
        hoursAgo(26),
        hoursAgo(26),
      ],
    ];
    recordsSheet
      .getRange(2, 1, sampleRecords.length, RECORD_HEADERS.length)
      .setValues(sampleRecords);
  }

  Logger.log('SS-02 Portal sheets initialized successfully.');
}

function doGet() {
  return jsonOut_({
    ok: true,
    service: 'team-ss02-portal-gas',
    timestamp: new Date().toISOString(),
  });
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = String(body.action || '');
    var idToken = String(body.idToken || '');
    var payload = body.payload || {};

    if (!idToken) {
      return errorOut_(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập bằng tài khoản Google.');
    }

    var googleProfile = verifyGoogleIdToken_(idToken);
    if (!googleProfile) {
      return errorOut_(
        401,
        'TOKEN_EXPIRED',
        'Phiên đăng nhập Google đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.'
      );
    }

    var currentUser = findUserByEmail_(googleProfile.email);

    if (action === 'session') {
      if (currentUser && googleProfile.picture && currentUser.avatar_url !== googleProfile.picture) {
        updateUserAvatarSafe_(currentUser.id, googleProfile.picture);
        currentUser.avatar_url = googleProfile.picture;
      }
      return jsonOut_({
        ok: true,
        authenticated: true,
        authorized: Boolean(currentUser),
        user: currentUser || undefined,
        googleProfile: googleProfile,
        oauthMode: 'google',
      });
    }

    if (!currentUser) {
      return errorOut_(
        403,
        'NOT_WHITELISTED',
        'Tài khoản của bạn chưa được cấp quyền truy cập hệ thống nội bộ. Vui lòng liên hệ Admin hoặc Manager.'
      );
    }

    // Read-only routes
    if (action === 'getRecords') {
      return handleGetRecords_(payload);
    }
    if (action === 'getUsers') {
      if (!isManagerOrAdmin_(currentUser.role)) {
        return errorOut_(
          403,
          'FORBIDDEN_ROLE',
          'Bạn không có quyền xem danh sách nhân sự. Chỉ Manager hoặc Admin mới được phép.'
        );
      }
      return handleGetUsers_();
    }

    // Write routes protected with LockService
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      // Re-fetch user inside lock to guarantee fresh role
      currentUser = findUserByEmail_(googleProfile.email);
      if (!currentUser) {
        return errorOut_(
          403,
          'NOT_WHITELISTED',
          'Tài khoản của bạn chưa được cấp quyền truy cập hệ thống nội bộ. Vui lòng liên hệ Admin hoặc Manager.'
        );
      }

      switch (action) {
        case 'createRecord':
          return handleCreateRecord_(currentUser, payload);
        case 'updateRecord':
          return handleUpdateRecord_(currentUser, payload);
        case 'reviewRecord':
          return handleReviewRecord_(currentUser, payload);
        case 'deleteRecord':
          return handleDeleteRecord_(currentUser, payload);
        case 'createUser':
          return handleCreateUser_(currentUser, payload);
        case 'updateUser':
          return handleUpdateUser_(currentUser, payload);
        case 'deleteUser':
          return handleDeleteUser_(currentUser, payload);
        default:
          return errorOut_(400, 'UNKNOWN_ACTION', 'Hành động không được hỗ trợ: ' + action);
      }
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return errorOut_(500, 'SERVER_ERROR', 'Lỗi hệ thống: ' + (err && err.message ? err.message : String(err)));
  }
}

/* ========================= AUTH & TOKEN VERIFICATION ========================= */

function verifyGoogleIdToken_(idToken) {
  var cache = CacheService.getScriptCache();
  var cacheKey = 'gid_' + sha256Hex_(idToken).slice(0, 48);
  var cached = cache.get(cacheKey);
  if (cached) {
    try {
      var parsedCache = JSON.parse(cached);
      if (parsedCache.exp && Number(parsedCache.exp) * 1000 > Date.now()) {
        return {
          email: parsedCache.email,
          name: parsedCache.name,
          picture: parsedCache.picture || undefined,
        };
      }
    } catch (e) {}
  }

  var res = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );
  if (res.getResponseCode() !== 200) {
    return null;
  }

  var info = JSON.parse(res.getContentText());
  if (!info || !info.email) return null;
  if (String(info.email_verified) !== 'true') return null;
  if (info.aud !== GOOGLE_CLIENT_ID) return null;
  if (!info.exp || Number(info.exp) * 1000 <= Date.now()) return null;

  var profile = {
    email: String(info.email).trim().toLowerCase(),
    name: String(info.name || info.email).trim(),
    picture: info.picture ? String(info.picture) : undefined,
    exp: Number(info.exp),
  };

  var ttl = Math.min(300, Math.max(10, Math.floor(profile.exp - Date.now() / 1000) - 5));
  cache.put(cacheKey, JSON.stringify(profile), ttl);

  return {
    email: profile.email,
    name: profile.name,
    picture: profile.picture,
  };
}

function sha256Hex_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text);
  return bytes
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

/* ========================= RECORDS HANDLERS ========================= */

function handleGetRecords_(filters) {
  var allRecords = readAllRecords_();
  var allUsers = readAllUsers_();

  var stats = { total: allRecords.length, pending: 0, approved: 0, denied: 0 };
  for (var i = 0; i < allRecords.length; i++) {
    if (allRecords[i].status === 'Pending') stats.pending++;
    else if (allRecords[i].status === 'Approved') stats.approved++;
    else if (allRecords[i].status === 'Denied') stats.denied++;
  }

  var search = String(filters.search || '').trim().toLowerCase();
  var status = String(filters.status || '').trim();
  var createdBy = String(filters.createdBy || '').trim().toLowerCase();
  var category = String(filters.category || '').trim();
  var dateFrom = String(filters.dateFrom || '').trim();
  var dateTo = String(filters.dateTo || '').trim();

  var filtered = allRecords.filter(function (rec) {
    if (status && VALID_STATUSES.indexOf(status) !== -1 && rec.status !== status) {
      return false;
    }
    if (createdBy && rec.created_by_email.toLowerCase() !== createdBy) {
      return false;
    }
    if (category && rec.category !== category) {
      return false;
    }
    var day = String(rec.created_at || '').slice(0, 10);
    if (dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(dateFrom) && day < dateFrom) {
      return false;
    }
    if (dateTo && /^\d{4}-\d{2}-\d{2}$/.test(dateTo) && day > dateTo) {
      return false;
    }
    if (search) {
      var hay = [
        rec.title,
        rec.description,
        rec.category,
        rec.created_by_name,
        rec.created_by_email,
      ]
        .join(' ')
        .toLowerCase();
      if (hay.indexOf(search) === -1) return false;
    }
    return true;
  });

  filtered.sort(function (a, b) {
    return String(b.created_at).localeCompare(String(a.created_at));
  });

  // Build creator filter list from both users and records
  var creatorMap = {};
  for (var uIdx = 0; uIdx < allUsers.length; uIdx++) {
    var u = allUsers[uIdx];
    creatorMap[u.email.toLowerCase()] = { name: u.name, email: u.email };
  }
  for (var rIdx = 0; rIdx < allRecords.length; rIdx++) {
    var r = allRecords[rIdx];
    var key = r.created_by_email.toLowerCase();
    if (!creatorMap[key]) {
      creatorMap[key] = { name: r.created_by_name, email: r.created_by_email };
    }
  }
  var creators = Object.keys(creatorMap)
    .map(function (k) {
      return creatorMap[k];
    })
    .sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });

  return jsonOut_({
    ok: true,
    records: filtered,
    stats: stats,
    creators: creators,
  });
}

function handleCreateRecord_(currentUser, payload) {
  var title = String(payload.title || '').trim();
  var category = String(payload.category || '').trim();
  var description = String(payload.description || '').trim();

  if (!title) return errorOut_(400, 'VALIDATION', 'Vui lòng nhập tiêu đề / nội dung công việc.');
  if (title.length > 250) return errorOut_(400, 'VALIDATION', 'Tiêu đề không được vượt quá 250 ký tự.');
  if (!category) return errorOut_(400, 'VALIDATION', 'Vui lòng chọn phân loại.');
  if (description.length > 5000) {
    return errorOut_(400, 'VALIDATION', 'Chi tiết / Ghi chú không được vượt quá 5000 ký tự.');
  }

  var now = new Date().toISOString();
  var record = {
    id: Utilities.getUuid(),
    title: title,
    category: category,
    description: description,
    status: 'Pending',
    reject_reason: null,
    created_by_name: currentUser.name,
    created_by_email: currentUser.email,
    reviewed_by_name: null,
    reviewed_by_email: null,
    reviewed_at: null,
    created_at: now,
    updated_at: now,
  };

  var sheet = getRecordsSheet_();
  sheet.appendRow(recordToRow_(record));

  return jsonOut_({ ok: true, record: record });
}

function handleUpdateRecord_(currentUser, payload) {
  var id = String(payload.id || '').trim();
  var found = findRecordRowById_(id);
  if (!found) return errorOut_(404, 'NOT_FOUND', 'Không tìm thấy bản ghi.');

  var existing = found.record;
  if (!canEditOrDeleteRecord_(currentUser, existing)) {
    if (existing.created_by_email.toLowerCase() !== currentUser.email.toLowerCase()) {
      return errorOut_(
        403,
        'FORBIDDEN_NOT_OWNER',
        'Bạn không có quyền chỉnh sửa bản ghi của thành viên khác.'
      );
    }
    return errorOut_(
      403,
      'FORBIDDEN_ALREADY_REVIEWED',
      'Bản ghi đã được duyệt hoặc từ chối nên không thể chỉnh sửa nữa.'
    );
  }

  var title = String(payload.title || '').trim();
  var category = String(payload.category || '').trim();
  var description = String(payload.description || '').trim();

  if (!title) return errorOut_(400, 'VALIDATION', 'Vui lòng nhập tiêu đề / nội dung công việc.');
  if (title.length > 250) return errorOut_(400, 'VALIDATION', 'Tiêu đề không được vượt quá 250 ký tự.');
  if (!category) return errorOut_(400, 'VALIDATION', 'Vui lòng chọn phân loại.');
  if (description.length > 5000) {
    return errorOut_(400, 'VALIDATION', 'Chi tiết / Ghi chú không được vượt quá 5000 ký tự.');
  }

  var now = new Date().toISOString();
  var updated = {
    id: existing.id,
    title: title,
    category: category,
    description: description,
    status: existing.status,
    reject_reason: existing.reject_reason,
    created_by_name: existing.created_by_name,
    created_by_email: existing.created_by_email,
    reviewed_by_name: existing.reviewed_by_name,
    reviewed_by_email: existing.reviewed_by_email,
    reviewed_at: existing.reviewed_at,
    created_at: existing.created_at,
    updated_at: now,
  };

  if (isManagerOrAdmin_(currentUser.role) && typeof payload.status === 'string') {
    var reqStatus = payload.status.trim();
    if (VALID_STATUSES.indexOf(reqStatus) === -1) {
      return errorOut_(400, 'VALIDATION', 'Trạng thái không hợp lệ.');
    }
    updated.status = reqStatus;
    if (reqStatus === 'Denied') {
      var reason = typeof payload.reject_reason === 'string' ? payload.reject_reason.trim() : '';
      updated.reject_reason = reason || null;
      updated.reviewed_by_name = currentUser.name;
      updated.reviewed_by_email = currentUser.email;
      updated.reviewed_at = now;
    } else if (reqStatus === 'Approved') {
      updated.reject_reason = null;
      updated.reviewed_by_name = currentUser.name;
      updated.reviewed_by_email = currentUser.email;
      updated.reviewed_at = now;
    } else {
      updated.reject_reason = null;
      updated.reviewed_by_name = null;
      updated.reviewed_by_email = null;
      updated.reviewed_at = null;
    }
  }

  var sheet = getRecordsSheet_();
  sheet.getRange(found.rowIndex, 1, 1, RECORD_HEADERS.length).setValues([recordToRow_(updated)]);

  return jsonOut_({ ok: true, record: updated });
}

function handleReviewRecord_(currentUser, payload) {
  if (!isManagerOrAdmin_(currentUser.role)) {
    return errorOut_(
      403,
      'FORBIDDEN_ROLE',
      'Bạn không có quyền duyệt dữ liệu. Chỉ Manager hoặc Admin mới được phép.'
    );
  }

  var id = String(payload.id || '').trim();
  var found = findRecordRowById_(id);
  if (!found) return errorOut_(404, 'NOT_FOUND', 'Không tìm thấy bản ghi.');

  var status = String(payload.status || '').trim();
  if (VALID_STATUSES.indexOf(status) === -1) {
    return errorOut_(400, 'VALIDATION', 'Trạng thái duyệt không hợp lệ (Pending, Approved, Denied).');
  }

  var rawReason = typeof payload.reject_reason === 'string' ? payload.reject_reason.trim() : '';
  if (rawReason.length > 1000) {
    return errorOut_(400, 'VALIDATION', 'Lý do từ chối không được vượt quá 1000 ký tự.');
  }

  var now = new Date().toISOString();
  var existing = found.record;
  var updated = {
    id: existing.id,
    title: existing.title,
    category: existing.category,
    description: existing.description,
    status: status,
    reject_reason: status === 'Denied' ? rawReason || null : null,
    created_by_name: existing.created_by_name,
    created_by_email: existing.created_by_email,
    reviewed_by_name: status === 'Pending' ? null : currentUser.name,
    reviewed_by_email: status === 'Pending' ? null : currentUser.email,
    reviewed_at: status === 'Pending' ? null : now,
    created_at: existing.created_at,
    updated_at: now,
  };

  var sheet = getRecordsSheet_();
  sheet.getRange(found.rowIndex, 1, 1, RECORD_HEADERS.length).setValues([recordToRow_(updated)]);

  return jsonOut_({ ok: true, record: updated });
}

function handleDeleteRecord_(currentUser, payload) {
  var id = String(payload.id || '').trim();
  var found = findRecordRowById_(id);
  if (!found) return errorOut_(404, 'NOT_FOUND', 'Không tìm thấy bản ghi.');

  var existing = found.record;
  if (!canEditOrDeleteRecord_(currentUser, existing)) {
    if (existing.created_by_email.toLowerCase() !== currentUser.email.toLowerCase()) {
      return errorOut_(
        403,
        'FORBIDDEN_NOT_OWNER',
        'Bạn không có quyền xóa bản ghi của thành viên khác.'
      );
    }
    return errorOut_(
      403,
      'FORBIDDEN_ALREADY_REVIEWED',
      'Bản ghi đã được duyệt hoặc từ chối nên không thể xóa nữa.'
    );
  }

  var sheet = getRecordsSheet_();
  sheet.deleteRow(found.rowIndex);

  return jsonOut_({ ok: true, id: existing.id });
}

/* ========================= USERS (TEAM MANAGEMENT) HANDLERS ========================= */

function handleGetUsers_() {
  var users = readAllUsers_();
  var order = { Admin: 1, Manager: 2, Member: 3 };
  users.sort(function (a, b) {
    var diff = (order[a.role] || 9) - (order[b.role] || 9);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });
  return jsonOut_({ ok: true, users: users });
}

function handleCreateUser_(currentUser, payload) {
  if (!isManagerOrAdmin_(currentUser.role)) {
    return errorOut_(403, 'FORBIDDEN_ROLE', 'Chỉ Manager hoặc Admin mới được thêm nhân viên.');
  }

  var name = String(payload.name || '').trim();
  var email = String(payload.email || '').trim().toLowerCase();
  var role = String(payload.role || 'Member').trim();

  if (!name) return errorOut_(400, 'VALIDATION', 'Vui lòng nhập tên nhân viên.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return errorOut_(400, 'VALIDATION', 'Vui lòng nhập địa chỉ email Google hợp lệ.');
  }
  if (VALID_ROLES.indexOf(role) === -1) {
    return errorOut_(400, 'VALIDATION', 'Vai trò không hợp lệ (Admin, Manager, Member).');
  }

  if (findUserByEmail_(email)) {
    return errorOut_(409, 'DUPLICATE_EMAIL', 'Email ' + email + ' đã tồn tại trong danh sách truy cập.');
  }

  var now = new Date().toISOString();
  var user = {
    id: Utilities.getUuid(),
    name: name,
    email: email,
    role: role,
    avatar_url: null,
    created_at: now,
    updated_at: now,
  };

  getUsersSheet_().appendRow(userToRow_(user));
  return jsonOut_({ ok: true, user: user });
}

function handleUpdateUser_(currentUser, payload) {
  if (!isManagerOrAdmin_(currentUser.role)) {
    return errorOut_(403, 'FORBIDDEN_ROLE', 'Chỉ Manager hoặc Admin mới được sửa thông tin nhân viên.');
  }

  var id = String(payload.id || '').trim();
  var found = findUserRowById_(id);
  if (!found) return errorOut_(404, 'NOT_FOUND', 'Không tìm thấy nhân viên.');

  var existing = found.user;
  var name = typeof payload.name === 'string' ? payload.name.trim() : existing.name;
  var email =
    typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : existing.email;
  var role = typeof payload.role === 'string' ? payload.role.trim() : existing.role;

  if (!name) return errorOut_(400, 'VALIDATION', 'Vui lòng nhập tên nhân viên.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return errorOut_(400, 'VALIDATION', 'Địa chỉ email Google không hợp lệ.');
  }
  if (VALID_ROLES.indexOf(role) === -1) {
    return errorOut_(400, 'VALIDATION', 'Vai trò không hợp lệ (Admin, Manager, Member).');
  }

  var conflict = findUserByEmail_(email);
  if (conflict && conflict.id !== existing.id) {
    return errorOut_(409, 'DUPLICATE_EMAIL', 'Email ' + email + ' đã được sử dụng bởi thành viên khác.');
  }

  if (existing.role === 'Admin' && role !== 'Admin') {
    var admins = readAllUsers_().filter(function (u) {
      return u.role === 'Admin';
    });
    if (admins.length <= 1) {
      return errorOut_(400, 'LAST_ADMIN', 'Hệ thống phải có ít nhất một tài khoản Admin.');
    }
  }

  var now = new Date().toISOString();
  var updated = {
    id: existing.id,
    name: name,
    email: email,
    role: role,
    avatar_url: existing.avatar_url,
    created_at: existing.created_at,
    updated_at: now,
  };

  getUsersSheet_().getRange(found.rowIndex, 1, 1, USER_HEADERS.length).setValues([userToRow_(updated)]);

  // Sync created_by_email in records if user's email changed
  if (existing.email.toLowerCase() !== email.toLowerCase()) {
    syncRecordEmails_(existing.email, email);
  }

  return jsonOut_({ ok: true, user: updated });
}

function handleDeleteUser_(currentUser, payload) {
  if (!isManagerOrAdmin_(currentUser.role)) {
    return errorOut_(403, 'FORBIDDEN_ROLE', 'Chỉ Manager hoặc Admin mới được xóa nhân viên.');
  }

  var id = String(payload.id || '').trim();
  var found = findUserRowById_(id);
  if (!found) return errorOut_(404, 'NOT_FOUND', 'Không tìm thấy nhân viên.');

  var existing = found.user;
  if (existing.id === currentUser.id) {
    return errorOut_(400, 'SELF_DELETE', 'Bạn không thể tự xóa tài khoản đang đăng nhập.');
  }

  if (existing.role === 'Admin') {
    var admins = readAllUsers_().filter(function (u) {
      return u.role === 'Admin';
    });
    if (admins.length <= 1) {
      return errorOut_(400, 'LAST_ADMIN', 'Không thể xóa tài khoản Admin cuối cùng trong hệ thống.');
    }
  }

  getUsersSheet_().deleteRow(found.rowIndex);
  return jsonOut_({ ok: true, id: existing.id });
}

/* ========================= SHEET DATA HELPERS ========================= */

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getUsersSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ensureSheet_(ss, USERS_SHEET_NAME, USER_HEADERS);
}

function getRecordsSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ensureSheet_(ss, RECORDS_SHEET_NAME, RECORD_HEADERS);
}

function readAllUsers_() {
  var sheet = getUsersSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, USER_HEADERS.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    if (!r[0] && !r[2]) continue;
    out.push({
      id: String(r[0]),
      name: String(r[1]),
      email: String(r[2]).trim().toLowerCase(),
      role: String(r[3]),
      avatar_url: r[4] ? String(r[4]) : null,
      created_at: r[5] ? String(r[5]) : '',
      updated_at: r[6] ? String(r[6]) : '',
    });
  }
  return out;
}

function findUserByEmail_(email) {
  var target = String(email || '').trim().toLowerCase();
  var users = readAllUsers_();
  for (var i = 0; i < users.length; i++) {
    if (users[i].email.toLowerCase() === target) return users[i];
  }
  return null;
}

function findUserRowById_(id) {
  var sheet = getUsersSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return null;
  var values = sheet.getRange(2, 1, lastRow - 1, USER_HEADERS.length).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]) === id) {
      var r = values[i];
      return {
        rowIndex: i + 2,
        user: {
          id: String(r[0]),
          name: String(r[1]),
          email: String(r[2]).trim().toLowerCase(),
          role: String(r[3]),
          avatar_url: r[4] ? String(r[4]) : null,
          created_at: r[5] ? String(r[5]) : '',
          updated_at: r[6] ? String(r[6]) : '',
        },
      };
    }
  }
  return null;
}

function updateUserAvatarSafe_(id, avatarUrl) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var found = findUserRowById_(id);
    if (!found) return;
    getUsersSheet_().getRange(found.rowIndex, 5).setValue(avatarUrl);
  } finally {
    lock.releaseLock();
  }
}

function userToRow_(u) {
  return [
    u.id,
    u.name,
    u.email.toLowerCase(),
    u.role,
    u.avatar_url || '',
    u.created_at,
    u.updated_at,
  ];
}

function readAllRecords_() {
  var sheet = getRecordsSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, RECORD_HEADERS.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    if (!r[0]) continue;
    out.push({
      id: String(r[0]),
      title: String(r[1]),
      category: String(r[2]),
      description: String(r[3] || ''),
      status: String(r[4] || 'Pending'),
      reject_reason: r[5] ? String(r[5]) : null,
      created_by_name: String(r[6] || ''),
      created_by_email: String(r[7] || '').trim().toLowerCase(),
      reviewed_by_name: r[8] ? String(r[8]) : null,
      reviewed_by_email: r[9] ? String(r[9]) : null,
      reviewed_at: r[10] ? String(r[10]) : null,
      created_at: r[11] ? String(r[11]) : '',
      updated_at: r[12] ? String(r[12]) : '',
    });
  }
  return out;
}

function findRecordRowById_(id) {
  var sheet = getRecordsSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return null;
  var values = sheet.getRange(2, 1, lastRow - 1, RECORD_HEADERS.length).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]) === id) {
      var r = values[i];
      return {
        rowIndex: i + 2,
        record: {
          id: String(r[0]),
          title: String(r[1]),
          category: String(r[2]),
          description: String(r[3] || ''),
          status: String(r[4] || 'Pending'),
          reject_reason: r[5] ? String(r[5]) : null,
          created_by_name: String(r[6] || ''),
          created_by_email: String(r[7] || '').trim().toLowerCase(),
          reviewed_by_name: r[8] ? String(r[8]) : null,
          reviewed_by_email: r[9] ? String(r[9]) : null,
          reviewed_at: r[10] ? String(r[10]) : null,
          created_at: r[11] ? String(r[11]) : '',
          updated_at: r[12] ? String(r[12]) : '',
        },
      };
    }
  }
  return null;
}

function recordToRow_(rec) {
  return [
    rec.id,
    rec.title,
    rec.category,
    rec.description || '',
    rec.status,
    rec.reject_reason || '',
    rec.created_by_name,
    rec.created_by_email.toLowerCase(),
    rec.reviewed_by_name || '',
    rec.reviewed_by_email || '',
    rec.reviewed_at || '',
    rec.created_at,
    rec.updated_at,
  ];
}

function syncRecordEmails_(oldEmail, newEmail) {
  var sheet = getRecordsSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;
  var range = sheet.getRange(2, 8, lastRow - 1, 1);
  var values = range.getValues();
  var changed = false;
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim().toLowerCase() === oldEmail.toLowerCase()) {
      values[i][0] = newEmail.toLowerCase();
      changed = true;
    }
  }
  if (changed) range.setValues(values);
}

function isManagerOrAdmin_(role) {
  return role === 'Admin' || role === 'Manager';
}

function canEditOrDeleteRecord_(user, record) {
  if (!user) return false;
  if (isManagerOrAdmin_(user.role)) return true;
  return (
    record.created_by_email.toLowerCase() === user.email.toLowerCase() &&
    record.status === 'Pending'
  );
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function errorOut_(status, code, message) {
  return jsonOut_({
    ok: false,
    status: status,
    code: code,
    error: message,
  });
}
