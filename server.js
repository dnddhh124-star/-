const express = require('express');
const cors = require('cors');
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');
const bodyParser = require('body-parser');

const app = express();
const PORT = 3000;
const DB_FILE = 'database.xlsx';

app.use(cors());
app.use(bodyParser.json());

// Initialize Database if not exists
if (!fs.existsSync(DB_FILE)) {
    const wb = XLSX.utils.book_new();
    const studentHeaders = [["الاسم", "الصف", "الهاتف"]];
    const gradeHeaders = [["اسم الطالب", "المادة", "الدرجة", "ملاحظات", "التاريخ"]];
    const activityHeaders = [["العنوان", "التاريخ", "التفاصيل"]]; // Simple activity storage

    const wsStudents = XLSX.utils.aoa_to_sheet(studentHeaders);
    const wsGrades = XLSX.utils.aoa_to_sheet(gradeHeaders);
    const wsActivities = XLSX.utils.aoa_to_sheet(activityHeaders);

    XLSX.utils.book_append_sheet(wb, wsStudents, "Students");
    XLSX.utils.book_append_sheet(wb, wsGrades, "Grades");
    XLSX.utils.book_append_sheet(wb, wsActivities, "Activities");

    XLSX.writeFile(wb, DB_FILE);
    console.log('Created new database.xlsx');
}

// Helpers
function readDB() {
    const workbook = XLSX.readFile(DB_FILE);
    const studentsSheet = workbook.Sheets["Students"];
    const gradesSheet = workbook.Sheets["Grades"];
    const activitiesSheet = workbook.Sheets["Activities"];

    return {
        students: XLSX.utils.sheet_to_json(studentsSheet),
        grades: XLSX.utils.sheet_to_json(gradesSheet),
        activities: activitiesSheet ? XLSX.utils.sheet_to_json(activitiesSheet) : []
    };
}

function writeToSheet(sheetName, newData) {
    const workbook = XLSX.readFile(DB_FILE);
    const sheet = workbook.Sheets[sheetName];

    // Convert current sheet to json to append (wasteful but simple for this scale)
    // Actually, sheet_add_json is better

    XLSX.utils.sheet_add_json(sheet, [newData], { skipHeader: true, origin: -1 });
    XLSX.writeFile(workbook, DB_FILE);
}

// Routes
app.get('/api/data', (req, res) => {
    try {
        const data = readDB();
        // Standardize keys for Frontend
        const cleanStudents = data.students.map(s => ({
            name: s["الاسم"] || s["Name"],
            level: s["الصف"] || s["Class"],
            phone: s["الهاتف"] || s["Phone"]
        }));

        const cleanGrades = data.grades.map(g => ({
            studentName: g["اسم الطالب"],
            subject: g["المادة"],
            val: g["الدرجة"],
            note: g["ملاحظات"],
            date: g["التاريخ"]
        }));

        // Activities might be simpler, let's keep frontend expectations
        // Note: Images/Videos hard to store in Excel effectively, 
        // will keep Activities in LocalStorage for media or just basic text in Excel?
        // User asked for "grades and students" in Excel. Activities might stay local/JSON?
        // Let's send students/grades from Excel.

        res.json({ students: cleanStudents, grades: cleanGrades });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to read database" });
    }
});

app.post('/api/grades', (req, res) => {
    const { studentName, subject, val, note, date } = req.body;
    // Keys must match headers exactly
    const row = {
        "اسم الطالب": studentName,
        "المادة": subject,
        "الدرجة": val,
        "ملاحظات": note,
        "التاريخ": date
    };
    try {
        writeToSheet("Grades", row);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Failed to write grade" });
    }
});

app.post('/api/students', (req, res) => {
    const { name, level, phone } = req.body;
    const row = {
        "الاسم": name,
        "الصف": level,
        "الهاتف": phone
    };
    try {
        writeToSheet("Students", row);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Failed to write student" });
    }
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Open http://localhost:${PORT} in your browser to verify.`);
});
