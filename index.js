// ================= CONFIG =================
const GALLERY_BIN_ID = "6900b07943b1c97be987175f";
const GALLERY_API_URL = `https://api.jsonbin.io/v3/b/${GALLERY_BIN_ID}`;
const ADMINS = ["meowcum"];
let currentUser = null;

// =============== ELEMENTS ===============
const galleryEl = document.getElementById('gallery');
const loginBox = document.getElementById('loginBox');
const uploadBox = document.getElementById('uploadBox');
const nameInput = document.getElementById('nameInput');
const loginBtn = document.getElementById('loginBtn');
const addBtn = document.getElementById('addBtn');
const logoutBtn = document.getElementById('logoutBtn');
const userInfo = document.getElementById('userInfo');
const imageUpload = document.getElementById('imageUpload');
const linkInput = document.getElementById('linkInput');
const msgBox = document.getElementById('msg');
const progressContainer = document.getElementById('progressContainer');
const progressBar = document.getElementById('progressBar');

// =============== FUNCTIONS ===============
function showMsg(text, color = "#0078d7", duration = 5000) {
    msgBox.textContent = text;
    msgBox.style.background = color;
    msgBox.style.display = 'block';
    clearTimeout(msgBox.hideTimer);
    msgBox.hideTimer = setTimeout(() => msgBox.style.display = 'none', duration);
}

async function loadGallery() {
    galleryEl.textContent = "กำลังโหลด...";
    try {
        const res = await fetch(GALLERY_API_URL + "/latest");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const items = data.record.gallery || [];
        localStorage.setItem('gallery', JSON.stringify(items));
        return items;
    } catch (e) {
        console.warn("ใช้ localStorage แทน JSONBin", e);
        showMsg('⚠️ โหลดจาก server ไม่สำเร็จ, ใช้ข้อมูลในเครื่องแทน', '#ffcc00');
        return JSON.parse(localStorage.getItem('gallery') || '[]');
    }
}

async function saveGallery(items) {
    localStorage.setItem('gallery', JSON.stringify(items));
    try {
        const res = await fetch(GALLERY_API_URL, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ gallery: items })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (e) {
        console.warn("ไม่สามารถบันทึก JSONBin", e);
        showMsg('❌ บันทึกบน server ไม่สำเร็จ, เก็บลง localStorage แทน', '#ff4d4d');
    }
}

function renderGallery(items) {
    galleryEl.innerHTML = '';
    if (items.length === 0) {
        galleryEl.textContent = "ยังไม่มีรูปหรือไฟล์";
        return;
    }

    items.forEach((item, i) => {
        const card = document.createElement('div');
        card.className = 'card';

        if (item.type === 'image') {
            const img = document.createElement('img');
            img.src = item.data;
            img.loading = "lazy";
            img.onerror = () => {
                card.innerHTML = "<div style='color:#f55;'>ไม่สามารถแสดงภาพนี้ได้</div>";
            };
            card.appendChild(img);
        } else if (item.type === 'file') {
            const link = document.createElement('a');
            link.href = item.data;
            link.download = item.name;
            link.textContent = `📎 ดาวน์โหลดไฟล์: ${item.name}`;
            link.style.wordBreak = 'break-all';
            card.appendChild(link);
        } else {
            const a = document.createElement('a');
            a.href = item.data;
            a.target = "_blank";
            a.textContent = item.data;
            card.appendChild(a);
        }

        const uname = document.createElement('div');
        uname.className = 'username';
        let expireText = '';
        if (item.created) {
            const remain = Math.max(0, 30 - Math.floor((Date.now() - item.created) / (24 * 60 * 60 * 1000)));
            expireText = ` (เหลือ ${remain} วัน)`;
        }
        uname.textContent = item.user + expireText;
        card.appendChild(uname);

        if (currentUser && (ADMINS.includes(currentUser.name) || currentUser.name === item.user)) {
            const delBtn = document.createElement('button');
            delBtn.className = 'delete-btn';
            delBtn.textContent = '×';
            delBtn.onclick = async () => {
                if (confirm('ลบรายการนี้ไหม?')) {
                    items.splice(i, 1);
                    await saveGallery(items);
                    renderGallery(await loadGallery());
                    showMsg('🗑️ ลบสำเร็จ', '#ff4d4d');
                }
            };
            card.appendChild(delBtn);
        }

        galleryEl.appendChild(card);
    });
}

// เพิ่มไฟล์ทุกชนิด (ภาพ/ไฟล์ทั่วไป)
async function addImages(files) {
    let items = await loadGallery();
    progressContainer.style.display = 'block';
    progressBar.style.width = '0%';
    progressBar.textContent = '';

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        progressBar.textContent = `กำลังอ่านไฟล์ ${file.name}...`;

        try {
            const reader = new FileReader();
            const fileData = await new Promise((resolve, reject) => {
                reader.onload = e => resolve(e.target.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });

            const isImage = file.type.startsWith('image/');

            items.push({
                type: isImage ? 'image' : 'file',
                data: fileData,
                name: file.name,
                mime: file.type,
                user: currentUser.name,
                created: Date.now()
            });

            showMsg(`✅ เพิ่มไฟล์ ${file.name} สำเร็จ`, '#28a745');
        } catch (err) {
            console.warn("เพิ่มไฟล์ไม่สำเร็จ:", file.name, err);
            showMsg(`❌ เพิ่มไฟล์ "${file.name}" ล้มเหลว`, '#ff4d4d');
        }

        const percent = Math.round(((i + 1) / files.length) * 100);
        progressBar.style.width = percent + '%';
        progressBar.textContent = `${percent}%`;
    }

    await saveGallery(items);
    renderGallery(await loadGallery());
    showMsg('🎉 อัปโหลดเสร็จสิ้น!', '#28a745');
    progressContainer.style.display = 'none';
}

// =============== LOGIN =================
loginBtn.onclick = async () => {
    const name = nameInput.value.trim().toLowerCase();
    if (!name) return alert("กรุณากรอกชื่อผู้ใช้");
    currentUser = { name, pass: "" };
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    loginBox.style.display = 'none';
    uploadBox.style.display = 'flex';
    userInfo.textContent = `👤 เข้าสู่ระบบเป็น: ${currentUser.name}${ADMINS.includes(currentUser.name) ? " (ผู้ดูแล)" : ""}`;
    renderGallery(await loadGallery());
    showMsg('เข้าสู่ระบบสำเร็จ!', '#28a745');
};

logoutBtn.onclick = () => {
    localStorage.removeItem('currentUser');
    location.reload();
};

// =============== ADD IMAGE / LINK =================
addBtn.onclick = async () => {
    if (imageUpload.files.length > 0) {
        await addImages([...imageUpload.files]);
    } else if (linkInput.value.trim() !== '') {
        let items = await loadGallery();
        try {
            new URL(linkInput.value);
            items.push({
                type: 'link',
                data: linkInput.value.trim(),
                user: currentUser.name,
                created: Date.now()
            });
            await saveGallery(items);
            renderGallery(await loadGallery());
            showMsg('✅ เพิ่มลิงก์สำเร็จ!', '#28a745');
        } catch {
            alert('กรุณาใส่ URL ที่ถูกต้อง');
        }
    } else {
        alert('กรุณาเลือกรูปหรือไฟล์ หรือใส่ URL');
    }
    imageUpload.value = '';
    linkInput.value = '';
};

// =============== INIT =================
(async function init() {
    currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
    if (currentUser) {
        loginBox.style.display = 'none';
        uploadBox.style.display = 'flex';
        userInfo.textContent = `👤 เข้าสู่ระบบเป็น: ${currentUser.name}${ADMINS.includes(currentUser.name) ? " (ผู้ดูแล)" : ""}`;
    }
    renderGallery(await loadGallery());
    setInterval(async () => {
        renderGallery(await loadGallery());
    }, 15000);
})();
