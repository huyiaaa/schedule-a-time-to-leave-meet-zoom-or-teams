# ⏰ Auto Leave Meeting – Chrome Extension

Tự động rời khỏi cuộc họp **Google Meet**, **Zoom**, **Microsoft Teams** vào đúng thời điểm bạn đặt.

---

## 🚀 Cài đặt

1. Tải và giải nén file `.zip` này ra một thư mục
2. Mở Chrome → vào địa chỉ: `chrome://extensions/`
3. Bật **Developer mode** (góc trên phải)
4. Nhấn **Load unpacked** → chọn thư mục vừa giải nén
5. Extension sẽ xuất hiện trên thanh công cụ Chrome ✅

---

## 🎯 Cách dùng

1. **Mở tab cuộc họp** (Google Meet / Zoom / Teams)
2. **Bấm vào icon** extension trên Chrome
3. **Chọn nền tảng** (hoặc để "Tự động" để tự nhận diện)
4. **Nhập giờ rời** hoặc dùng nút preset (+5, +10, +30 phút, +1 giờ)
5. Nhấn **Bắt đầu hẹn giờ** ✅
6. Đúng thời điểm → extension tự bấm nút "Leave" và gửi notification

---

## 🔧 Hỗ trợ nền tảng

| Nền tảng | URL nhận diện |
|---|---|
| Google Meet | `meet.google.com` |
| Zoom | `zoom.us/wc/` hoặc `zoom.us/j/` |
| Microsoft Teams | `teams.microsoft.com` |

---

## 📝 Lưu ý

- Extension cần **tab cuộc họp đang mở** để bấm nút Leave
- Nếu cuộc họp đã kết thúc trước giờ đặt, không có gì xảy ra
- Hẹn giờ vẫn hoạt động kể cả khi popup đóng (Chrome alarm)
- Log hoạt động được lưu trong popup để kiểm tra

---

## 📁 Cấu trúc file

```
meeting-exit-extension/
├── manifest.json       # Cấu hình extension
├── popup.html          # Giao diện người dùng
├── popup.js            # Logic popup
├── background.js       # Service worker (xử lý alarm)
├── content.js          # Script chạy trong tab họp
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```
