
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

let lessons = [];
let pdfLessons = [];
let currentLesson = null;

let startedAt = null;
let timerInterval = null;
let completed = false;
let filterLevel = "All";

// PDF settings
let currentTestMode = "page";
let currentDuration = 5;
let remainingSeconds = 0;

// PDF sequence
let pdfSequenceActive = false;
let pdfSequenceIndex = 0;

// Timer mode passage tracking
let timerPassageIndex = 0;
let timerTotalCorrect = 0;
let timerTotalTyped = 0;
let timerTotalErrors = 0;
let timerTotalSeconds = 0;
let timerPassageBaseText = "";

// History
const HISTORY_KEY = "typeflow_history_v1";
const GOAL_KEY = "typeflow_goal_v1";

const quickLesson = {
    id: "quick",
    title: "The art of getting better",
    level: "Beginner",
    category: "Warm-up",
    text: "Progress does not happen overnight. It comes from showing up, practising with patience, and learning from small mistakes. Focus on each word, keep your hands relaxed, and remember that accuracy is more important than speed when you are starting out."
};


// ==========================================
// LOCAL STORAGE
// ==========================================

function history() {
    try {
        return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    } catch {
        return [];
    }
}

function saveHistory(h) {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(h.slice(0, 100)));
}

function todayKey() {
    const d = new Date();

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function todayCount() {
    try {
        const goals = JSON.parse(localStorage.getItem(GOAL_KEY) || "{}");
        return goals[todayKey()] || 0;
    } catch {
        return 0;
    }
}

function incrementDailyGoal() {
    const goals = JSON.parse(localStorage.getItem(GOAL_KEY) || "{}");

    goals[todayKey()] = (goals[todayKey()] || 0) + 1;

    localStorage.setItem(GOAL_KEY, JSON.stringify(goals));
}


// ==========================================
// DASHBOARD
// ==========================================

function updateDashboard() {
    const h = history();

    const best = Math.max(0, ...h.map(x => x.wpm));

    const avg = h.length
        ? Math.round(h.reduce((a, x) => a + x.accuracy, 0) / h.length)
        : 0;

    const count = todayCount();
    const pct = Math.min(100, count / 3 * 100);

    $("#bestWpm").innerHTML = `${best} <small>WPM</small>`;
    $("#avgAccuracy").innerHTML = `${avg}<small>%</small>`;
    $("#testsDone").textContent = h.length;

    $("#goalCount").textContent = count;
    $("#goalProgressText").textContent = count;

    $("#goalBar").style.width = pct + "%";
    $("#goalBar2").style.width = pct + "%";

    $("#pBest").innerHTML = `${best} <small>WPM</small>`;

    $("#pAvg").innerHTML = `${
        h.length
            ? Math.round(h.reduce((a, x) => a + x.wpm, 0) / h.length)
            : 0
    } <small>WPM</small>`;

    $("#pTests").textContent = h.length;

    $("#pTime").innerHTML = `${
        Math.round(h.reduce((a, x) => a + x.seconds, 0) / 60)
    } <small>min</small>`;

    renderHistory();
}


// ==========================================
// HELPERS
// ==========================================

function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[c]));
}

function fmt(s) {
    s = Math.max(0, Math.floor(s));

    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function elapsed() {
    return startedAt
        ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
        : 0;
}

function getCorrectCharacters(typed, target) {
    let correct = 0;

    for (let i = 0; i < typed.length; i++) {
        if (typed[i] === target[i]) {
            correct++;
        }
    }

    return correct;
}

function getSafeLessonText(text) {
    return String(text || "").trim();
}


// ==========================================
// LESSON CARDS
// ==========================================

function card(l) {
    return `
        <article class="lesson-card" data-id="${escapeHTML(l.id)}">

            <div class="lesson-card-top">
                <span class="lesson-level">${escapeHTML(l.level)}</span>
                <span class="muted tiny">${escapeHTML(l.category || "Practice")}</span>
            </div>

            <h3>${escapeHTML(l.title)}</h3>

            <p>${escapeHTML(l.text)}</p>

            <div class="lesson-card-foot">
                <span>⌁ ${Math.max(1, Math.ceil(l.text.split(/\s+/).length / 35))} min</span>
                <b>Start lesson →</b>
            </div>

        </article>
    `;
}

function renderLessons() {
    const all = [...lessons, ...pdfLessons];
    const popular = lessons.slice(0, 3);

    $("#homeLessons").innerHTML = popular.map(card).join("");

    const q = ($("#lessonSearch")?.value || "").toLowerCase();

    const filtered = all.filter(l =>
        (filterLevel === "All" || l.level === filterLevel) &&
        (`${l.title} ${l.category} ${l.text}`).toLowerCase().includes(q)
    );

    $("#allLessons").innerHTML = filtered.length
        ? filtered.map(card).join("")
        : '<div class="empty-state">No lessons found. Try another search or upload a PDF.</div>';

    $$(".lesson-card").forEach(el => {
        el.addEventListener("click", () => {
            const l = all.find(x => x.id === el.dataset.id);

            if (l) {
                pdfSequenceActive = false;
                startTest(l);
            }
        });
    });
}


// ==========================================
// VIEW NAVIGATION
// ==========================================

function switchView(name) {
    $$(".view").forEach(v => v.classList.remove("active"));

    $("#" + name + "View").classList.add("active");

    $$(".nav-item").forEach(b =>
        b.classList.toggle("active", b.dataset.view === name)
    );

    const labels = {
        practice: "Practice",
        library: "Lesson library",
        upload: "Upload a PDF",
        progress: "My progress",
        test: "Typing test"
    };

    $("#crumb").textContent = labels[name] || "Practice";

    window.scrollTo({
        top: 0,
        behavior: "instant"
    });

    if (name === "progress") {
        updateDashboard();
    }
}


// ==========================================
// SCROLL TO TEST
// ==========================================

function scrollToTypingTest() {
    requestAnimationFrame(() => {
        const testView = $("#testView");

        if (testView) {
            testView.scrollIntoView({
                behavior: "instant",
                block: "start"
            });
        }

        const input = $("#typingInput");

        if (input && !input.disabled) {
            input.focus({
                preventScroll: true
            });
        }
    });
}


// ==========================================
// PDF SEQUENCE INFORMATION
// ==========================================

function updatePdfSequenceInfo() {
    let info = $("#pdfSequenceInfo");

    if (!info) {
        info = document.createElement("div");
        info.id = "pdfSequenceInfo";
        info.className = "muted tiny";

        $("#testTitle").insertAdjacentElement("afterend", info);
    }

    if (currentTestMode === "timer" && pdfSequenceActive) {
        info.textContent =
            `PDF Passage ${timerPassageIndex + 1} of ${pdfLessons.length}`;
        info.hidden = false;

    } else if (currentTestMode === "page" && pdfSequenceActive) {
        info.textContent =
            `PDF Passage ${pdfSequenceIndex + 1} of ${pdfLessons.length}`;
        info.hidden = false;

    } else {
        info.hidden = true;
    }
}


// ==========================================
// RENDER PASSAGE
// ==========================================

function renderPassage(typed) {
    const target = currentLesson.text;

    let html = "";

    for (let i = 0; i < target.length; i++) {
        let cls = "";

        if (i < typed.length) {
            cls = typed[i] === target[i]
                ? "correct"
                : "incorrect";
        } else if (i === typed.length) {
            cls = "current";
        }

        html += `<span class="${cls}">${escapeHTML(target[i])}</span>`;
    }

    $("#passage").innerHTML = html;
}


// ==========================================
// START TEST
// ==========================================

function startTest(l, options = {}) {
    if (!l || !getSafeLessonText(l.text)) return;

    currentLesson = {
        ...l,
        text: getSafeLessonText(l.text)
    };

    completed = false;

    clearInterval(timerInterval);
    timerInterval = null;

    currentTestMode = options.mode || "page";
    currentDuration = options.duration || 5;

    remainingSeconds = currentDuration * 60;

    startedAt = currentTestMode === "timer" ? Date.now() : null;

    $("#testTitle").textContent = currentLesson.title;

    $("#testCategory").textContent =
        `${currentLesson.category || "PRACTICE"} · ${currentLesson.level}`.toUpperCase();

    $("#typingInput").value = "";
    $("#typingInput").disabled = false;

    $("#resultCard").hidden = true;
    $("#finishTest").disabled = false;

    $("#timerLabel").textContent =
        currentTestMode === "timer" ? "TIME LEFT" : "TIME";

    $("#timer").textContent =
        currentTestMode === "timer" ? fmt(remainingSeconds) : "00:00";

    $("#liveWpm").textContent = "0";
    $("#liveAccuracy").textContent = "100%";

    $("#charCount").textContent = `0 / ${currentLesson.text.length}`;

    $("#progressPercent").textContent = "0% completed";
    $("#typingProgress").style.width = "0%";

    renderPassage("");

    switchView("test");

    updatePdfSequenceInfo();

    if (currentTestMode === "timer") {
        timerInterval = setInterval(updateMetrics, 250);
    }

    scrollToTypingTest();
}


// ==========================================
// TIMER MODE: LOAD NEXT PASSAGE
// ==========================================

function loadNextTimerPassage() {
    if (timerPassageIndex >= pdfLessons.length) {
        timerPassageIndex = 0;
    }

    const nextLesson = pdfLessons[timerPassageIndex];

    if (!nextLesson) return false;

    currentLesson = {
        ...nextLesson,
        text: getSafeLessonText(nextLesson.text)
    };

    timerPassageBaseText = currentLesson.text;

    timerPassageIndex++;

    $("#testTitle").textContent = "PDF Timer Test";

    $("#testCategory").textContent =
        `YOUR PDF · TIMER MODE`;

    $("#typingInput").value = "";
    $("#typingInput").disabled = false;

    $("#charCount").textContent = `0 / ${currentLesson.text.length}`;

    $("#progressPercent").textContent = "0% completed";
    $("#typingProgress").style.width = "0%";

    renderPassage("");

    updatePdfSequenceInfo();

    return true;
}


// ==========================================
// TIMER MODE: SAVE CURRENT PASSAGE STATS
// ==========================================

function collectTimerPassageStats() {
    const typed = $("#typingInput").value;
    const target = currentLesson.text;

    const correct = getCorrectCharacters(typed, target);

    const errors = typed.length - correct;

    timerTotalCorrect += correct;
    timerTotalTyped += typed.length;
    timerTotalErrors += errors;

    return {
        correct,
        errors,
        typed: typed.length
    };
}


// ==========================================
// TIMER MODE: PASSAGE COMPLETE
// ==========================================

function finishTimerPassage() {
    if (!currentLesson || completed) return;

    collectTimerPassageStats();

    const typedInput = $("#typingInput");

    typedInput.value = "";

    // Load next passage automatically.
    // Countdown continues because startedAt is not reset.

    if (!loadNextTimerPassage()) {
        finishTest(true);
        return;
    }

    $("#liveAccuracy").textContent =
        timerTotalTyped
            ? Math.round(timerTotalCorrect / timerTotalTyped * 100) + "%"
            : "100%";

    updateMetrics();

    typedInput.focus({
        preventScroll: true
    });
}


// ==========================================
// TYPING INPUT UPDATE
// ==========================================

function updateTyping() {
    if (!currentLesson || completed) return;

    const typed = $("#typingInput").value;

    const target = currentLesson.text;

    if (typed.length && !startedAt) {
        startedAt = Date.now();

        timerInterval = setInterval(updateMetrics, 250);
    }

    const correct = getCorrectCharacters(typed, target);

    const errors = typed.length - correct;

    let totalCorrect = correct;
    let totalTyped = typed.length;

    if (currentTestMode === "timer") {
        totalCorrect += timerTotalCorrect;
        totalTyped += timerTotalTyped;
    }

    const accuracy = totalTyped
        ? Math.round(totalCorrect / totalTyped * 100)
        : 100;

    const minutes = Math.max(elapsed() / 60, 1 / 60);

    const wpm = Math.round((totalCorrect / 5) / minutes);

    renderPassage(typed);

    $("#liveWpm").textContent = wpm;

    $("#liveAccuracy").textContent = accuracy + "%";

    $("#charCount").textContent = `${typed.length} / ${target.length}`;

    const pct = Math.min(100, typed.length / target.length * 100);

    $("#typingProgress").style.width = pct + "%";

    $("#progressPercent").textContent =
        Math.round(pct) + "% completed";

    // Page-wise completion
    if (currentTestMode === "page" && typed.length >= target.length) {
        finishTest();
        return;
    }

    // Timer mode: move to next PDF passage
    if (currentTestMode === "timer" && typed.length >= target.length) {
        finishTimerPassage();
    }
}


// ==========================================
// LIVE TIMER AND METRICS
// ==========================================

function updateMetrics() {
    if (!currentLesson || completed || !startedAt) return;

    const typed = $("#typingInput").value;
    const target = currentLesson.text;

    const correct = getCorrectCharacters(typed, target);

    const seconds = elapsed();

    const totalCorrect = currentTestMode === "timer"
        ? timerTotalCorrect + correct
        : correct;

    const totalTyped = currentTestMode === "timer"
        ? timerTotalTyped + typed.length
        : typed.length;

    const wpm = Math.round(
        (totalCorrect / 5) / Math.max(seconds / 60, 1 / 60)
    );

    const accuracy = totalTyped
        ? Math.round(totalCorrect / totalTyped * 100)
        : 100;

    $("#liveWpm").textContent = wpm;
    $("#liveAccuracy").textContent = accuracy + "%";

    if (currentTestMode === "timer") {
        remainingSeconds = Math.max(
            0,
            currentDuration * 60 - seconds
        );

        $("#timer").textContent = fmt(remainingSeconds);

        if (remainingSeconds <= 0) {
            finishTest(true);
        }

    } else {
        $("#timer").textContent = fmt(seconds);
    }
}


// ==========================================
// SAVE TEST RECORD
// ==========================================

function saveTestRecord(record) {
    const h = history();

    h.unshift(record);

    saveHistory(h);
}


// ==========================================
// FINISH TEST
// ==========================================

function finishTest(timeUp = false) {
    if (completed || !currentLesson) return;

    const typed = $("#typingInput").value;

    if (!typed.length && !timeUp && currentTestMode !== "timer") {
        $("#typingInput").focus();
        return;
    }

    completed = true;

    clearInterval(timerInterval);
    timerInterval = null;

    $("#typingInput").disabled = true;

    let correct;
    let errors;
    let totalTyped;

    if (currentTestMode === "timer") {
        const currentCorrect = getCorrectCharacters(
            typed,
            currentLesson.text
        );

        correct = timerTotalCorrect + currentCorrect;

        totalTyped = timerTotalTyped + typed.length;

        errors = timerTotalErrors + typed.length - currentCorrect;

    } else {
        correct = getCorrectCharacters(typed, currentLesson.text);

        totalTyped = typed.length;

        errors = totalTyped - correct;
    }

    const accuracy = totalTyped
        ? Math.round(correct / totalTyped * 100)
        : 0;

    const seconds = currentTestMode === "timer"
        ? Math.max(0, elapsed())
        : Math.max(1, elapsed());

    const wpm = Math.round(
        (correct / 5) / Math.max(seconds / 60, 1 / 60)
    );

    // Automatically move to next page in page-wise mode.
    if (
        currentTestMode === "page" &&
        pdfSequenceActive &&
        pdfSequenceIndex < pdfLessons.length - 1
    ) {
        pdfSequenceIndex++;

        startTest(pdfLessons[pdfSequenceIndex], {
            mode: "page"
        });

        return;
    }

    pdfSequenceActive = false;

    const record = {
        title: currentLesson.title,
        wpm,
        accuracy,
        errors,
        seconds,
        date: new Date().toISOString()
    };

    saveTestRecord(record);

    incrementDailyGoal();

    $("#finishTest").disabled = true;

    const completionMessage = timeUp
        ? "Time is up! Your typing test has been completed."
        : "Nice work. Every practice session helps you improve.";

    $("#resultCard").hidden = false;

    $("#resultCard").innerHTML = `
        <h2>${timeUp ? "Time's up! ✦" : "Test completed ✦"}</h2>

        <p>${completionMessage}</p>

        <div class="result-grid">

            <div class="result-metric">
                <small>Typing speed</small>
                <strong>${wpm} <small>WPM</small></strong>
            </div>

            <div class="result-metric">
                <small>Accuracy</small>
                <strong>${accuracy}%</strong>
            </div>

            <div class="result-metric">
                <small>Mistakes</small>
                <strong>${errors}</strong>
            </div>

            <div class="result-metric">
                <small>Time taken</small>
                <strong>${fmt(seconds)}</strong>
            </div>

        </div>

        <div class="result-actions">

            <button class="primary-btn" id="againBtn">
                Try again →
            </button>

            <button class="secondary-btn" id="resultLibrary">
                Choose another lesson
            </button>

        </div>
    `;

    $("#againBtn").onclick = () => {
        if (currentTestMode === "timer" && pdfLessons.length) {
            startPdfTimerAgain();
        } else {
            startTest(currentLesson, {
                mode: currentTestMode,
                duration: currentDuration
            });
        }
    };

    $("#resultLibrary").onclick = () => {
        pdfSequenceActive = false;
        switchView("library");
    };

    updateDashboard();

    scrollToTypingTest();
}


// ==========================================
// RESTART PDF TIMER
// ==========================================

function startPdfTimerAgain() {
    timerPassageIndex = 0;

    timerTotalCorrect = 0;
    timerTotalTyped = 0;
    timerTotalErrors = 0;

    pdfSequenceActive = true;

    const first = pdfLessons[0];

    if (!first) return;

    startTest(first, {
        mode: "timer",
        duration: currentDuration
    });

    // startTest initializes the first passage.
    // Keep the timer sequence index aligned.
    timerPassageIndex = 1;

    updatePdfSequenceInfo();
}


// ==========================================
// PDF UPLOAD
// ==========================================

async function uploadPDF(file) {
    const status = $("#uploadStatus");

    status.textContent = "Extracting text from your PDF...";

    $("#pdfResults").innerHTML = "";
    $("#pdfTestSettings").hidden = true;

    pdfLessons = [];

    pdfSequenceActive = false;

    const fd = new FormData();

    fd.append("file", file);

    try {
        const res = await fetch("/api/upload-pdf", {
            method: "POST",
            body: fd
        });

        const data = await res.json();

        if (!res.ok) {
            throw new Error(data.detail || "Upload failed.");
        }

        pdfLessons = (data.lessons || []).filter(
            lesson => getSafeLessonText(lesson.text).length > 0
        );

        if (!pdfLessons.length) {
            throw new Error("No readable passages found in this PDF.");
        }

        status.textContent =
            `✓ ${data.count || pdfLessons.length} passages extracted from ${data.filename}`;

        $("#pdfResults").innerHTML = `
            <div class="panel pdf-summary-panel">

                <div class="eyebrow">PDF READY</div>

                <h2>${escapeHTML(data.filename)}</h2>

                <p class="muted">
                    Your PDF has been divided into
                    <strong>${pdfLessons.length} passages</strong>.
                    Choose a practice mode below.
                </p>

                <div class="pdf-summary-count">
                    <strong>${pdfLessons.length}</strong>
                    <span>Passages ready for practice</span>
                </div>

            </div>
        `;

        $("#pdfTestSettings").hidden = false;

        $('input[name="pdfTestMode"][value="page"]').checked = true;

        $("#pdfTimerSettings").hidden = true;

        $("#pdfTimerDuration").value = "5";

        $("#pdfTestSettings").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

        renderLessons();

    } catch (e) {
        status.textContent = "Error: " + e.message;
    }
}


// ==========================================
// PDF TEST SETTINGS
// ==========================================

function updatePdfModeSettings() {
    const selectedMode = $(
        'input[name="pdfTestMode"]:checked'
    )?.value;

    $("#pdfTimerSettings").hidden = selectedMode !== "timer";
}


// ==========================================
// START PDF TEST
// ==========================================

function startPdfTest() {
    if (!pdfLessons.length) {
        $("#uploadStatus").textContent =
            "Please upload a PDF first.";

        return;
    }

    const selectedMode = $(
        'input[name="pdfTestMode"]:checked'
    )?.value || "page";

    if (selectedMode === "page") {
        pdfSequenceActive = true;
        pdfSequenceIndex = 0;

        startTest(pdfLessons[0], {
            mode: "page"
        });

    } else {
        const duration = Number($("#pdfTimerDuration").value);

        if (!Number.isInteger(duration) || duration < 1 || duration > 30) {
            alert("Please select a duration between 1 and 30 minutes.");
            return;
        }

        currentDuration = duration;

        pdfSequenceActive = true;

        timerPassageIndex = 0;

        timerTotalCorrect = 0;
        timerTotalTyped = 0;
        timerTotalErrors = 0;

        startTest(pdfLessons[0], {
            mode: "timer",
            duration
        });

        // First passage is already loaded.
        timerPassageIndex = 1;

        updatePdfSequenceInfo();
    }
}


// ==========================================
// HISTORY
// ==========================================

function renderHistory() {
    const h = history();

    $("#historyList").innerHTML = h.length
        ? h.slice(0, 12).map(x => `
            <div class="history-row">

                <div>
                    <strong>${escapeHTML(x.title)}</strong>
                    <small>${new Date(x.date).toLocaleString()}</small>
                </div>

                <div class="history-value">
                    ${x.wpm} <small>WPM</small>
                </div>

                <div class="history-value">
                    ${x.accuracy}% <small>accuracy</small>
                </div>

                <div class="history-value">
                    ${x.errors} <small>errors</small>
                </div>

            </div>
        `).join("")
        : '<div class="empty-state">No tests yet. Complete your first typing test and your activity will appear here.</div>';
}


// ==========================================
// RESET TYPING
// ==========================================

function resetTyping() {
    if (!currentLesson) return;

    if (currentTestMode === "timer" && pdfSequenceActive && pdfLessons.length) {
        startPdfTimerAgain();
        return;
    }

    clearInterval(timerInterval);
    timerInterval = null;

    completed = false;

    $("#typingInput").disabled = false;
    $("#typingInput").value = "";

    $("#resultCard").hidden = true;

    $("#finishTest").disabled = false;

    if (currentTestMode === "timer") {
        remainingSeconds = currentDuration * 60;
        startedAt = Date.now();

        $("#timerLabel").textContent = "TIME LEFT";
        $("#timer").textContent = fmt(remainingSeconds);

        timerInterval = setInterval(updateMetrics, 250);

    } else {
        startedAt = null;

        $("#timerLabel").textContent = "TIME";
        $("#timer").textContent = "00:00";
    }

    $("#liveWpm").textContent = "0";
    $("#liveAccuracy").textContent = "100%";

    $("#charCount").textContent = `0 / ${currentLesson.text.length}`;

    $("#typingProgress").style.width = "0%";

    $("#progressPercent").textContent = "0% completed";

    renderPassage("");

    updatePdfSequenceInfo();

    scrollToTypingTest();
}


// ==========================================
// INITIALIZE APPLICATION
// ==========================================

async function init() {
    $("#todayDate").textContent = new Date().toLocaleDateString(
        undefined,
        {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric"
        }
    );

    try {
        const r = await fetch("/api/lessons");

        const data = await r.json();

        lessons = data.lessons || [];

    } catch (e) {
        console.error("Could not load lessons:", e);
    }

    renderLessons();

    updateDashboard();

    // Navigation
    $$(".nav-item").forEach(b => {
        b.addEventListener("click", () => {
            switchView(b.dataset.view);
        });
    });

    $$("[data-goto]").forEach(b => {
        b.addEventListener("click", () => {
            switchView(b.dataset.goto);
        });
    });

    // Quick start
    $("#quickStart").onclick = () => {
        pdfSequenceActive = false;
        startTest(quickLesson);
    };

    // Lesson search
    $("#lessonSearch").addEventListener("input", renderLessons);

    // Filters
    $$("#filters .filter").forEach(b => {
        b.addEventListener("click", () => {
            $$("#filters .filter").forEach(x =>
                x.classList.remove("active")
            );

            b.classList.add("active");

            filterLevel = b.dataset.level;

            renderLessons();
        });
    });

    // PDF upload
    $("#pdfInput").addEventListener("change", e => {
        if (e.target.files[0]) {
            uploadPDF(e.target.files[0]);
        }

        e.target.value = "";
    });

    // PDF mode selection
    $$('input[name="pdfTestMode"]').forEach(input => {
        input.addEventListener("change", updatePdfModeSettings);
    });

    $("#startPdfTest").onclick = startPdfTest;

    // Typing
    $("#typingInput").addEventListener("input", updateTyping);

    $("#finishTest").onclick = () => finishTest();

    $("#resetInput").onclick = resetTyping;

    $("#restartTest").onclick = () => {
        if (currentTestMode === "timer" && pdfSequenceActive) {
            startPdfTimerAgain();
        } else if (currentLesson) {
            startTest(currentLesson, {
                mode: currentTestMode,
                duration: currentDuration
            });
        }
    };

    // Back button
    $("#backToLessons").onclick = () => {
        pdfSequenceActive = false;
        switchView("library");
    };

    // Clear history
    $("#clearHistory").onclick = () => {
        if (confirm("Clear all saved typing history from this browser?")) {
            saveHistory([]);
            updateDashboard();
        }
    };

    // Theme
    $("#themeBtn").onclick = () => {
        document.body.classList.toggle("dark");

        localStorage.setItem(
            "typeflow_dark",
            document.body.classList.contains("dark") ? "1" : "0"
        );
    };

    if (localStorage.getItem("typeflow_dark") === "1") {
        document.body.classList.add("dark");
    }
}

init();
