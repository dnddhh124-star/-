/*
 * School App Logic
 * Uses LocalStorage for data persistence.
 */

// --- Constants ---
const ADMIN_PASS = "123456"; // Simple hardcoded password for demo
const DB_STUDENTS = "school_students";
const DB_GRADES = "school_grades";
const DB_ACTIVITIES = "school_activities";
const DB_PENDING_STUDENTS = "school_pending_students";

const SERVER_URL = 'http://localhost:3000/api';

// --- Helpers ---
function getStudents() { return JSON.parse(localStorage.getItem(DB_STUDENTS) || "[]"); }

async function saveStudent(s) {
    // Local Save
    const list = getStudents();
    list.push(s);
    localStorage.setItem(DB_STUDENTS, JSON.stringify(list));

    // Server Sync
    try {
        await fetch(`${SERVER_URL}/students`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(s)
        });
    } catch (e) { console.log('Server offline, saved locally only.'); }
}

function getPendingStudents() { return JSON.parse(localStorage.getItem(DB_PENDING_STUDENTS) || "[]"); }

function savePendingStudent(s) {
    const list = getPendingStudents();
    list.push(s);
    localStorage.setItem(DB_PENDING_STUDENTS, JSON.stringify(list));
}

function deletePendingStudent(index) {
    const pendingList = getPendingStudents();

    // Remove from pending
    pendingList.splice(index, 1);
    localStorage.setItem(DB_PENDING_STUDENTS, JSON.stringify(pendingList));

    renderPendingStudents();
}

function approveStudent(index) {
    const pendingList = getPendingStudents();
    const student = pendingList[index];

    // Save to official list
    saveStudent(student);

    // Remove from pending
    pendingList.splice(index, 1);
    localStorage.setItem(DB_PENDING_STUDENTS, JSON.stringify(pendingList));

    alert('تم قبول الطالب بنجاح وإضافته للنظام');
    renderPendingStudents();
    renderApprovedStudents();

    // Update student count if on admin page
    const countSpan = document.getElementById('studentCount');
    if (countSpan) countSpan.textContent = getStudents().length;
}

function getGrades() { return JSON.parse(localStorage.getItem(DB_GRADES) || "[]"); }

async function saveGrade(g) {
    // Local Save
    const list = getGrades();
    list.push(g);
    localStorage.setItem(DB_GRADES, JSON.stringify(list));

    // Server Sync
    try {
        await fetch(`${SERVER_URL}/grades`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(g)
        });
    } catch (e) { console.log('Server offline, saved locally only.'); }
}

function getActivities() { return JSON.parse(localStorage.getItem(DB_ACTIVITIES) || "[]"); }
function saveActivity(a) {
    const list = getActivities();
    list.unshift(a);
    localStorage.setItem(DB_ACTIVITIES, JSON.stringify(list));
}
function deleteActivity(index) {
    const list = getActivities();
    list.splice(index, 1);
    localStorage.setItem(DB_ACTIVITIES, JSON.stringify(list));
    location.reload();
}

// Sync from Server on Load
async function syncData() {
    try {
        const res = await fetch(`${SERVER_URL}/data`);
        if (res.ok) {
            const data = await res.json();
            // Update LocalStorage with Server Data (Server is Truth)
            if (data.students && data.students.length > 0) {
                localStorage.setItem(DB_STUDENTS, JSON.stringify(data.students));
            }
            if (data.grades && data.grades.length > 0) {
                localStorage.setItem(DB_GRADES, JSON.stringify(data.grades));
            }
            console.log('Synced with Excel Server');
        }
    } catch (e) {
        console.log('Running in Offline/Local Mode');
    }
}

// --- Initialization ---
document.addEventListener('DOMContentLoaded', async () => {

    // Try to sync first
    await syncData();

    // PWA Service Worker Registration
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js')
            .then(() => console.log('Service Worker Registered'))
            .catch(err => console.log('SW Failed:', err));
    }

    // 1. Index Page: Load Activities
    const activityFeed = document.getElementById('activity-feed');
    if (activityFeed) {
        const acts = getActivities();
        if (acts.length === 0) {
            // Default welcome activity if empty
            activityFeed.innerHTML += `
                <div class="card">
                    <h4 class="card-title">أهلاً بكم في التطبيق الجديد</h4>
                    <p>لا توجد نشاطات جديدة حالياً.</p>
                </div>
            `;
        } else {
            // Keep the static "Registration Open" card? Or clear? Let's append to it.
            // Actually, let's clear static content if we have dynamic ones so it doesn't duplicate hard.
            // But for now, let's just prepend dynamic ones.
            acts.forEach(act => {
                const card = document.createElement('div');
                card.className = 'card fade-in';

                let mediaHtml = '';
                if (act.imagesRaw && Array.isArray(act.imagesRaw)) {
                    act.imagesRaw.forEach(img => {
                        mediaHtml += `<img src="${img}" style="width:100%; max-height:400px; object-fit:cover; border-radius:8px; margin-bottom:10px;">`;
                    });
                } else if (act.imageRaw) {
                    // Fallback for single image (legacy data)
                    mediaHtml += `<img src="${act.imageRaw}" style="width:100%; max-height:400px; object-fit:cover; border-radius:8px; margin-bottom:10px;">`;
                }

                card.innerHTML = `
                    ${mediaHtml}
                    <h4 class="card-title">${act.title}</h4>
                    <div class="card-meta">
                         <span><i class="far fa-calendar"></i> ${act.date}</span>
                    </div>
                    <p>${act.desc}</p>
                `;
                activityFeed.insertBefore(card, activityFeed.firstChild);
            });
        }
    }

    // 2. Register Page
    const registerForm = document.getElementById('registerForm');
    const studentCodeInput = document.getElementById('studentCode');

    // Generate student code on page load
    if (studentCodeInput) {
        const generateCode = () => Math.floor(100000 + Math.random() * 900000).toString();
        studentCodeInput.value = generateCode();
    }

    if (registerForm) {
        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('studentName').value;
            const level = document.getElementById('studentClass').value;
            const section = document.getElementById('studentSection').value;
            const code = document.getElementById('studentCode').value;
            const phone = document.getElementById('parentPhone').value;

            const newStudent = { id: Date.now(), name, level, section, code, phone };
            savePendingStudent(newStudent);
            alert(`تم إرسال طلب التسجيل بنجاح!\nالكود الخاص بك هو: ${code}\nيرجى الانتظار لحين موافقة الإدارة على طلبك قبل مراجعة الدرجات.`);
            window.location.href = 'index.html';
        });
    }

    // 3. Login Page Logic
    // 3. Login Page Logic
    const teacherForm = document.getElementById('teacherLoginForm');
    const adminForm = document.getElementById('adminLoginForm');

    if (teacherForm) {
        teacherForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const pass = document.getElementById('teacherPassword').value;
            // Teacher Password
            if (pass === '11') {
                localStorage.setItem('userRole', 'teacher');
                window.location.href = 'teacher.html';
            } else {
                document.getElementById('teacherLoginError').style.display = 'block';
            }
        });
    }

    if (adminForm) {
        adminForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const pass = document.getElementById('adminPassword').value;
            // Admin Password
            if (pass === '22') {
                localStorage.setItem('userRole', 'admin');
                window.location.href = 'admin.html';
            } else {
                document.getElementById('adminLoginError').style.display = 'block';
            }
        });
    }

    // 4. Shared Dashboard Logic (Teacher & Admin)
    const studentSelect = document.getElementById('studentSelect');

    // --- Teacher/Grade Logic ---
    const countSpan = document.getElementById('studentCount');
    if (countSpan) {
        const students = getStudents();
        countSpan.textContent = students.length;
    }

    if (studentSelect) {
        // Populate students
        const students = getStudents();

        students.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.name; // Using name as basic ID for simplicity 
            opt.textContent = `${s.name} (${s.level})`;
            studentSelect.appendChild(opt);
        });

        // Add Grade Form
        const gradeForm = document.getElementById('gradeForm');
        if (gradeForm) {
            gradeForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const studentName = studentSelect.value;
                const subject = document.getElementById('subjectSelect').value;
                const val = document.getElementById('gradeValue').value;
                const note = document.getElementById('gradeNote').value;
                const date = new Date().toLocaleDateString('ar-IQ');

                saveGrade({ studentName, subject, val, note, date });
                alert('تم حفظ الدرجة بنجاح!');
                e.target.reset();
            });
        }


    }

    // --- Admin Functions ---
    // 1. Excel Import


    // 2. Activity Logic (with Media)
    const activityForm = document.getElementById('activityForm');
    if (activityForm) {
        activityForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const title = document.getElementById('actTitle').value;
            const desc = document.getElementById('actDesc').value;
            const imageInput = document.getElementById('actImage');
            const date = new Date().toLocaleDateString('ar-IQ');

            const saveAct = (imagesData) => {
                saveActivity({ title, desc, date, imagesRaw: imagesData });
                alert('تم نشر الإعلان بنجاح!');
                e.target.reset();
                renderManageActivities(); // Refresh list
            };

            if (imageInput.files.length > 0) {
                const readers = [];
                const imagesData = [];
                let loadedCount = 0;

                for (let i = 0; i < imageInput.files.length; i++) {
                    const reader = new FileReader();
                    reader.onload = function (event) {
                        imagesData[i] = event.target.result;
                        loadedCount++;
                        if (loadedCount === imageInput.files.length) {
                            saveAct(imagesData);
                        }
                    };
                    reader.readAsDataURL(imageInput.files[i]);
                }
            } else {
                saveAct([]);
            }
        });
    }

    // --- Initialize Global Rendering ---
    renderManageActivities();
    renderPendingStudents();
    renderApprovedStudents();

    // Add Search Listener (if element exists)
    const searchInput = document.getElementById('searchApproved');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            renderApprovedStudents(term);
        });
    }

    function renderApprovedStudents(filter = '') {
        const container = document.getElementById('approvedStudentsList');
        if (!container) return;

        let students = getStudents();
        if (filter) {
            students = students.filter(s =>
                s.name.toLowerCase().includes(filter) ||
                s.code.toString().includes(filter)
            );
        }

        container.innerHTML = '';

        if (students.length === 0) {
            container.innerHTML = `<p class="text-center" style="color: #aaa; padding: 1rem;">${filter ? 'لا توجد نتائج تطابق البحث' : 'لا يوجد طلاب مقبولون حالياً.'}</p>`;
            return;
        }

        students.forEach((s) => {
            const card = document.createElement('div');
            card.className = 'card fade-in';
            card.style.padding = '1rem';
            card.style.marginBottom = '0.5rem';
            card.style.borderRight = '5px solid #4CAF50';

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                    <div>
                        <h5 style="margin:0 0 5px 0; color: var(--primary-color);">${s.name}</h5>
                        <p style="margin:0; font-size:0.85rem; color:#555;">
                            <b>الصف:</b> ${s.level} - ${s.section} | <b>الكود:</b> <span style="color:var(--accent-color); font-weight:bold;">${s.code}</span>
                        </p>
                        <p style="margin:5px 0 0 0; font-size:0.85rem; color:#555;">
                            <b>هاتف ولي الأمر:</b> ${s.phone}
                        </p>
                    </div>
                </div>
            `;
            container.appendChild(card);
        });
    }

    function renderPendingStudents() {
        const container = document.getElementById('pendingStudentsList');
        if (!container) return;

        const pending = getPendingStudents();
        container.innerHTML = '';

        if (pending.length === 0) {
            container.innerHTML = '<p class="text-center" style="color: #aaa; padding: 1rem;">لا توجد طلبات تسجيل جديدة حالياً.</p>';
            return;
        }

        pending.forEach((s, index) => {
            const card = document.createElement('div');
            card.className = 'card fade-in';
            card.style.padding = '1rem';
            card.style.marginBottom = '0.5rem';
            card.style.display = 'flex';
            card.style.justifyContent = 'space-between';
            card.style.alignItems = 'center';

            card.innerHTML = `
                <div>
                    <h5 style="margin:0 0 5px 0;">${s.name}</h5>
                    <span style="font-size:0.85rem; color:gray;">
                        الصف: ${s.level} - ${s.section} | الهاتف: ${s.phone}
                    </span>
                </div>
                <div style="display:flex; gap: 5px;">
                    <button onclick="approveStudent(${index})" class="btn btn-primary" style="background-color: #4CAF50; padding: 0.4rem 0.8rem; font-size: 0.85rem;">
                        <i class="fas fa-check"></i> قبول
                    </button>
                    <button onclick="if(confirm('هل أنت متأكد من رفض هذا الطلب؟')) deletePendingStudent(${index})" class="btn btn-primary" style="background-color: #ff5252; padding: 0.4rem 0.8rem; font-size: 0.85rem;">
                        <i class="fas fa-times"></i> رفض
                    </button>
                </div>
            `;
            container.appendChild(card);
        });
    }

    function renderManageActivities() {
        const listContainer = document.getElementById('activityList');
        if (!listContainer) return;

        const acts = getActivities();
        listContainer.innerHTML = '';
        if (acts.length === 0) {
            listContainer.innerHTML = '<p class="text-center">لا توجد نشاطات حالياً.</p>';
            return;
        }

        acts.forEach((act, index) => {
            const item = document.createElement('div');
            item.className = 'card';
            item.style.padding = '1rem';
            item.style.marginBottom = '0.5rem';
            item.style.display = 'flex';
            item.style.justifyContent = 'space-between';
            item.style.alignItems = 'center';

            item.innerHTML = `
                <div>
                    <strong>${act.title}</strong>
                    <br>
                    <span style="font-size:0.8rem; color:gray;">${act.date}</span>
                </div>
                <button onclick="if(confirm('هل أنت متأكد من حذف هذا النشاط؟')) deleteActivity(${index})" 
                        class="btn btn-primary" style="background-color: #ff5252; padding: 0.5rem 1rem;">
                    <i class="fas fa-trash"></i> حذف
                </button>
            `;
            listContainer.appendChild(item);
        });
    }

    // Parent Communication Logic
    const btnWhatsapp = document.getElementById('btnWhatsapp');
    if (btnWhatsapp) {
        btnWhatsapp.addEventListener('click', () => {
            const phone = document.getElementById('parentPhoneContact').value;
            if (!phone) {
                alert('يرجى إدخال رقم الهاتف');
                return;
            }
            // Basic cleaning of phone number
            let cleanPhone = phone.replace(/\D/g, '');
            // Assume Iraq key if missing
            if (cleanPhone.startsWith('07')) {
                cleanPhone = '964' + cleanPhone.substring(1);
            }
            window.open(`https://wa.me/${cleanPhone}`, '_blank');
        });
    }

    // 5. Parents Page (Search with 3-field validation)
    const searchForm = document.getElementById('searchForm');
    if (searchForm) {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const searchName = document.getElementById('searchName').value.trim();
            const searchClass = document.getElementById('searchClass').value;
            const searchSection = document.getElementById('searchSection').value;
            const searchCode = document.getElementById('searchCode').value.trim();
            const resultsArea = document.getElementById('resultsArea');
            resultsArea.innerHTML = '';

            const allGrades = getGrades();
            const allStudents = getStudents();

            // Find student with EXACT match on all 3 fields
            const studentInfo = allStudents.find(s =>
                s.name === searchName &&
                s.level === searchClass &&
                s.section === searchSection &&
                s.code === searchCode
            );

            if (!studentInfo) {
                resultsArea.innerHTML = `
                    <div class="card text-center" style="background-color: #fff3cd; border: 2px solid #ffc107;">
                        <i class="fas fa-exclamation-triangle" style="font-size: 3rem; color: #ffc107; margin-bottom: 1rem;"></i>
                        <h4 style="color: #856404;">لم يتم العثور على الطالب</h4>
                        <p style="color: #856404;">يرجى التأكد من صحة البيانات المدخلة (الاسم، الصف، الشعبة، والكود)</p>
                    </div>`;
                return;
            }

            // Filter grades for this specific student
            const studentGrades = allGrades.filter(g => g.studentName === studentInfo.name);

            if (studentGrades.length === 0) {
                resultsArea.innerHTML = `
                    <div class="card fade-in">
                        <div style="text-align: center; margin-bottom: 1rem;">
                            <i class="fas fa-user-graduate" style="font-size: 3rem; color: var(--primary-light);"></i>
                        </div>
                        <h3 class="card-title" style="text-align: center;">${studentInfo.name}</h3>
                        <div style="text-align: center; margin-bottom: 1rem;">
                            <span class="text-light">الصف: ${studentInfo.level} - ${studentInfo.section}</span><br>
                            <span class="text-light" style="font-size: 0.9rem;">الكود: ${studentInfo.code}</span>
                        </div>
                        <hr style="margin: 1rem 0; border:0; border-top:1px solid #eee">
                        <p class="text-center" style="color: #999;">لا توجد درجات مرصودة حتى الآن.</p>
                    </div>`;
            } else {
                // Render Table
                let rows = studentGrades.map(g => {
                    let color = g.val >= 50 ? 'green' : 'red';
                    return `
                        <tr>
                            <td style="padding: 10px; border-bottom: 1px solid #eee;">${g.subject}</td>
                            <td style="padding: 10px; border-bottom: 1px solid #eee; font-weight:bold; color:${color}">${g.val}%</td>
                            <td style="padding: 10px; border-bottom: 1px solid #eee; font-size: 0.9em; color: gray;">${g.note || '-'}</td>
                        </tr>
                    `;
                }).join('');

                resultsArea.innerHTML = `
                    <div class="card fade-in">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <h3 class="card-title" style="margin-bottom:0;">${studentInfo.name}</h3>
                                <span class="text-light">الصف: ${studentInfo.level} - ${studentInfo.section}</span><br>
                                <span class="text-light" style="font-size: 0.85rem;">الكود: ${studentInfo.code}</span>
                            </div>
                            <i class="fas fa-user-graduate" style="font-size: 2rem; color: var(--primary-light); opacity: 0.2;"></i>
                        </div>
                        <hr style="margin: 1rem 0; border:0; border-top:2px solid var(--primary-color);">
                        
                        <table style="width:100%; border-collapse: collapse;">
                            <thead>
                                <tr style="background: #f9f9f9;">
                                    <th style="padding: 10px; text-align: right;">المادة</th>
                                    <th style="padding: 10px; text-align: right;">الدرجة</th>
                                    <th style="padding: 10px; text-align: right;">ملاحظات</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rows}
                            </tbody>
                        </table>
                    </div>
                `;
            }
        });
    }

});
