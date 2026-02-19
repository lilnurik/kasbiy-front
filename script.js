/**
 * Kasbiy Yo'nalish Testi - API Integration
 * Интеграция с бэкенд API для тестирования
 */

const CareerTest = (function () {

    // --- State ---
    let questions = []; // Вопросы с бэкенда
    let faculties = []; // Факультеты с бэкенда
    let sessionId = null; // ID текущей сессии
    let userMeta = {
        full_name: '',
        gender: null,
        course: null
    };
    let userAnswers = {}; // { question_id: answer_value }

    // --- DOM References ---
    const els = {
        quizWrapper: document.getElementById('tp-questions-wrapper'),
        errorCard: document.getElementById('tp-error-message'),
        quizSection: document.getElementById('tp-quiz-section'),
        resultsSection: document.getElementById('tp-results-section'),
        globalProgress: document.getElementById('tp-global-progress'),
        metaSection: document.getElementById('tp-meta-section')
    };

    // --- Initialization ---
    async function init() {
        try {
            showLoading('Загрузка вопросов...');

            // Проверяем здоровье API
            const health = await API.checkHealth();
            console.log('API Status:', health);

            // Загружаем вопросы и факультеты
            questions = await API.getQuestions(true);
            faculties = await API.getFaculties(true);

            console.log(`Loaded ${questions.length} questions and ${faculties.length} faculties`);

            // Проверяем, есть ли сохраненная сессия
            loadSessionFromStorage();

            // Рендерим вопросы
            renderQuestions();
            updateGlobalProgress();

            hideLoading();

        } catch (error) {
            console.error('Initialization error:', error);
            showApiError('Ошибка загрузки данных', error.message);
        }
    }

    // --- Storage Management ---
    function loadSessionFromStorage() {
        try {
            const saved = localStorage.getItem('tp-session-data');
            if (saved) {
                const data = JSON.parse(saved);
                sessionId = data.sessionId;
                userMeta = data.userMeta || userMeta;
                userAnswers = data.userAnswers || {};

                // Восстанавливаем значения мета-полей
                if (userMeta.full_name) {
                    const nameInput = document.getElementById('tp-full-name');
                    if (nameInput) nameInput.value = userMeta.full_name;
                }
                if (userMeta.gender) {
                    const genderInput = document.querySelector(`input[name="tp-gender"][value="${userMeta.gender}"]`);
                    if (genderInput) genderInput.checked = true;
                }
                if (userMeta.course) {
                    const courseInput = document.getElementById(`tp-course-${userMeta.course}`);
                    if (courseInput) courseInput.checked = true;
                }

                console.log('Session restored:', sessionId);
            }
        } catch (e) {
            console.error('Error loading session:', e);
        }
    }

    function saveSessionToStorage() {
        const data = {
            sessionId,
            userMeta,
            userAnswers
        };
        localStorage.setItem('tp-session-data', JSON.stringify(data));
    }

    function clearSessionStorage() {
        localStorage.removeItem('tp-session-data');
        sessionId = null;
        userAnswers = {};
    }

    // --- Progress Bar ---
    function updateGlobalProgress() {
        const answeredCount = Object.keys(userAnswers).length;
        const total = questions.length;
        const percent = total > 0 ? (answeredCount / total) * 100 : 0;
        if (els.globalProgress) {
            els.globalProgress.style.width = `${percent}%`;
        }
    }

    // --- Meta Handler (Gender, Course, Full Name) ---
    function handleMeta(field, value) {
        if (field === 'course') {
            userMeta.course = parseInt(value, 10);
        } else if (field === 'gender') {
            userMeta.gender = value;
        } else if (field === 'full_name') {
            userMeta.full_name = value.trim();
        }

        console.log('Meta updated:', userMeta);
        saveSessionToStorage();
    }

    // --- Render Questions ---
    function renderQuestions() {
        if (!els.quizWrapper) return;
        if (questions.length === 0) {
            els.quizWrapper.innerHTML = '<p class="tp-loading">Вопросы не загружены</p>';
            return;
        }

        els.quizWrapper.innerHTML = questions.map((q, idx) => {
            const num = idx + 1;
            const savedVal = userAnswers[q.id];

            return `
            <div class="tp-question-card" id="q-card-${q.id}">
                <span class="tp-question-number">Savol ${num}</span>
                <h3 class="tp-question-text">${q.text}</h3>

                <fieldset class="tp-likert-scale">
                    ${[1, 2, 3, 4, 5].map(val => `
                        <div class="tp-option-container">
                            <input type="radio"
                                name="q${q.id}"
                                id="q${q.id}-opt${val}"
                                value="${val}"
                                class="tp-radio-input"
                                ${savedVal == val ? 'checked' : ''}
                                onchange="CareerTest.handleInput('${q.id}', ${val})"
                            >
                            <label for="q${q.id}-opt${val}" class="tp-radio-label">
                                <span class="tp-opt-num">${val}</span>
                                <span class="tp-label-text">${getScaleLabel(val)}</span>
                            </label>
                        </div>
                    `).join('')}
                </fieldset>
            </div>
            `;
        }).join('');
    }

    function getScaleLabel(value) {
        const labels = [
            "Mutlaqo yo'q",
            "Yo'q",
            "Biroz",
            "Ha",
            "Mutlaqo ha"
        ];
        return labels[value - 1] || '';
    }

    // --- Handle Answer Input ---
    async function handleInput(questionId, value) {
        try {
            // Если сессия еще не создана, создаем ее
            if (!sessionId) {
                await createSession();
            }

            // Сохраняем ответ локально
            userAnswers[questionId] = parseInt(value, 10);
            saveSessionToStorage();
            updateGlobalProgress();

            // Отправляем ответ на бэкенд
            const response = await API.submitAnswer({
                session_id: sessionId,
                question_id: questionId,
                answer_value: parseInt(value, 10)
            });

            console.log('Answer submitted:', response);

            // Убираем подсветку ошибки
            const card = document.getElementById(`q-card-${questionId}`);
            if (card) {
                card.style.borderColor = '';
                card.style.boxShadow = '';
            }
            if (els.errorCard) els.errorCard.classList.add('hidden');

        } catch (error) {
            console.error('Error submitting answer:', error);
            showApiError('Ошибка сохранения ответа', error.message);
        }
    }

    // --- Create Session ---
    async function createSession() {
        try {
            // Проверяем обязательные поля
            if (!userMeta.course) {
                alert("Iltimos, avval kursni tanlang!");
                throw new Error('Course is required');
            }
            if (!userMeta.gender) {
                alert("Iltimos, avval jinsni tanlang!");
                throw new Error('Gender is required');
            }

            showLoading('Sessiya yaratilmoqda...');

            const response = await API.startTest({
                course: userMeta.course,
                gender: userMeta.gender,
                full_name: userMeta.full_name || undefined
            });

            sessionId = response.session_id;
            saveSessionToStorage();

            console.log('Session created:', sessionId);
            hideLoading();

            return response;

        } catch (error) {
            hideLoading();
            throw error;
        }
    }

    // --- Calculate Results ---
    async function calculate() {
        try {
            // Проверяем, что сессия создана
            if (!sessionId) {
                await createSession();
            }

            // Проверяем, что все вопросы отвечены
            const missing = [];
            questions.forEach(q => {
                if (!userAnswers[q.id]) {
                    missing.push(q.id);
                }
            });

            if (missing.length > 0) {
                showError(missing);
                return;
            }

            // Показываем загрузку
            showLoading('Natijalar hisoblanmoqda...');

            // Завершаем тест на бэкенде
            const results = await API.finishTest(sessionId);

            console.log('Test finished:', results);

            // Показываем результаты
            showResults(results);
            hideLoading();

        } catch (error) {
            hideLoading();
            console.error('Error calculating results:', error);
            showApiError('Ошибка при завершении теста', error.message);
        }
    }

    // --- Show Error ---
    function showError(missingIds) {
        if (els.errorCard) els.errorCard.classList.remove('hidden');

        // Прокручиваем к первому вопросу с ошибкой
        const firstId = missingIds[0];
        const el = document.getElementById(`q-card-${firstId}`);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.style.borderColor = 'var(--tp-danger)';
            el.style.boxShadow = '0 0 0 2px rgba(239, 68, 68, 0.2)';
        }
    }

    // --- Show Results ---
    function showResults(data) {
        if (!els.resultsSection || !els.quizSection) return;

        // Переключаем секции
        els.quizSection.classList.add('hidden');
        els.resultsSection.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });

        const topFaculties = data.top_faculties || [];
        if (topFaculties.length === 0) {
            alert('Natijalar topilmadi');
            return;
        }

        // Победитель (Top 1)
        const best = topFaculties[0];
        document.getElementById('tp-winner-emoji').textContent = getFacultyEmoji(best.faculty_name);
        document.getElementById('tp-winner-title').textContent = best.faculty_name;

        // Анимация процента
        animateCounter('tp-winner-percent', Math.round(best.percentage));

        // Top 3 список
        const listEl = document.getElementById('tp-top3-list');
        if (listEl) {
            listEl.innerHTML = topFaculties.map((f, idx) => `
                <div class="tp-top-item" style="opacity:0; animation: fadeIn 0.5s ease-out ${idx * 0.2}s forwards;">
                    <div class="tp-stat-header">
                        <span>${getFacultyEmoji(f.faculty_name)} ${f.faculty_name}</span>
                        <span class="tp-stat-value">${Math.round(f.percentage)}%</span>
                    </div>
                    <div class="tp-bar-bg">
                        <div class="tp-bar-fill" style="width: 0%" data-width="${f.percentage}%"></div>
                    </div>
                </div>
            `).join('');

            // Анимация прогресс-баров
            setTimeout(() => {
                document.querySelectorAll('.tp-bar-fill').forEach(bar => {
                    bar.style.width = bar.getAttribute('data-width');
                });
            }, 100);
        }
    }

    // --- Helper: Get Faculty Emoji ---
    function getFacultyEmoji(facultyName) {
        const emojiMap = {
            'IT': '💻',
            'Dasturlash': '💻',
            'Информационных технологий': '💻',
            'Mechanical': '⚙️',
            'Mexanik': '⚙️',
            'Aviation': '✈️',
            'Aviatsiya': '✈️',
            'Automotive': '🚘',
            'Avtomobil': '🚘',
            'Civil': '🏗️',
            'Qurilish': '🏗️',
            'Business': '📊',
            'Biznes': '📊',
            'Менеджмент': '📊'
        };

        for (const [key, emoji] of Object.entries(emojiMap)) {
            if (facultyName.includes(key)) {
                return emoji;
            }
        }
        return '🎓'; // Default emoji
    }

    // --- Animate Counter ---
    function animateCounter(id, target) {
        const el = document.getElementById(id);
        if (!el) return;

        let start = 0;
        const duration = 1500;
        const startTime = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 4);
            const current = Math.floor(ease * target);
            el.textContent = `${current}%`;

            if (progress < 1) requestAnimationFrame(update);
        }
        requestAnimationFrame(update);
    }

    // --- Copy Results ---
    function copyResults() {
        const winner = document.getElementById('tp-winner-title').innerText;
        const winnerPct = document.getElementById('tp-winner-percent').innerText;

        const rows = document.querySelectorAll('.tp-stat-header');
        let details = "";
        rows.forEach(r => {
            const name = r.querySelector('span:first-child')?.innerText;
            const val = r.querySelector('.tp-stat-value')?.innerText;
            if (name && val) details += `- ${name}: ${val}\n`;
        });

        const text = `🎯 Mening Kasbiy Natijam:\n\n🏆 ${winner} (${winnerPct})\n\nBatafsil:\n${details}`;

        navigator.clipboard.writeText(text).then(() => alert("Natija nusxalandi!"));
    }

    // --- Restart Test ---
    function restart() {
        if (confirm("Testni qayta boshlansa, barcha javoblar o'chib ketadi. Rozimisiz?")) {
            clearSessionStorage();
            userMeta = { full_name: '', gender: null, course: null };
            userAnswers = {};

            // Очищаем поля ввода
            const nameInput = document.getElementById('tp-full-name');
            if (nameInput) nameInput.value = '';
            document.querySelectorAll('input[name="tp-gender"]').forEach(i => i.checked = false);
            document.querySelectorAll('input[name="tp-course"]').forEach(i => i.checked = false);

            // Перерисовываем вопросы
            renderQuestions();
            updateGlobalProgress();

            // Переключаем секции
            els.resultsSection.classList.add('hidden');
            els.quizSection.classList.remove('hidden');
            window.scrollTo({ top: 0, behavior: 'smooth' });

            if (els.errorCard) els.errorCard.classList.add('hidden');
        }
    }

    function reset() {
        restart();
    }

    // --- Loading & Error UI ---
    function showLoading(message = 'Yuklanmoqda...') {
        if (els.quizWrapper) {
            els.quizWrapper.innerHTML = `
                <div class="tp-loading">
                    <div class="tp-loading-spinner"></div>
                    <p style="margin-top: 1rem;">${message}</p>
                </div>
            `;
        }
    }

    function hideLoading() {
        // Просто перерисовываем вопросы
        renderQuestions();
    }

    function showApiError(title, message) {
        const errorHtml = `
            <div class="tp-api-error">
                <div class="tp-api-error-title">${title}</div>
                <div>${message}</div>
                <p style="margin-top: 0.5rem; font-size: 0.85rem;">
                    Убедитесь, что бэкенд запущен на http://127.0.0.1:8000
                </p>
            </div>
        `;

        if (els.quizWrapper && questions.length === 0) {
            els.quizWrapper.innerHTML = errorHtml;
        } else {
            alert(`${title}\n${message}`);
        }
    }

    // --- Public Interface ---
    return {
        init,
        handleMeta,
        handleInput,
        calculate,
        reset,
        restart,
        copyResults
    };

})();

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', CareerTest.init);
