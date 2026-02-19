/**
 * Admin Panel Logic - TTPU Career Guidance System
 * Управление вопросами, факультетами, весами и статистикой
 */

const AdminPanel = (function () {

    // State
    let currentSection = 'dashboard';
    let currentPage = 0;
    let pageSize = 20;
    let questionsData = [];
    let facultiesData = [];

    // DOM Elements
    const els = {
        tabs: document.querySelectorAll('.admin-tab'),
        sections: document.querySelectorAll('.admin-section'),
        loadingOverlay: document.getElementById('loading-overlay')
    };

    // === INITIALIZATION ===
    function init() {
        setupTabNavigation();
        loadDashboard();
    }

    // === TAB NAVIGATION ===
    function setupTabNavigation() {
        els.tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const section = tab.dataset.section;
                switchSection(section);
            });
        });
    }

    function switchSection(sectionName) {
        // Update tabs
        els.tabs.forEach(t => t.classList.remove('active'));
        document.querySelector(`[data-section="${sectionName}"]`).classList.add('active');

        // Update sections
        els.sections.forEach(s => s.classList.remove('active'));
        document.getElementById(sectionName).classList.add('active');

        currentSection = sectionName;

        // Load section data
        switch (sectionName) {
            case 'dashboard':
                loadDashboard();
                break;
            case 'questions':
                loadQuestions();
                break;
            case 'faculties':
                loadFaculties();
                break;
            case 'weights':
                loadWeights();
                populateWeightFilters();
                break;
            case 'results':
                loadResults();
                populateResultFilters();
                break;
        }
    }

    // === LOADING UI ===
    function showLoading() {
        els.loadingOverlay.classList.remove('hidden');
    }

    function hideLoading() {
        els.loadingOverlay.classList.add('hidden');
    }

    // === DASHBOARD ===
    async function loadDashboard() {
        try {
            showLoading();

            // Load statistics
            const stats = await API.adminGetStatistics();
            console.log('Statistics:', stats);

            // Update stats cards
            document.getElementById('stat-total-sessions').textContent = stats.overview.total_sessions || 0;
            document.getElementById('stat-completed-sessions').textContent = stats.overview.completed_sessions || 0;
            document.getElementById('stat-completion-rate').textContent =
                (stats.overview.completion_rate || 0).toFixed(1) + '%';
            document.getElementById('stat-recent-sessions').textContent = stats.overview.recent_sessions_30d || 0;

            // Render charts
            renderTopFacultiesChart(stats.top_faculties || []);
            renderCourseDistributionChart(stats.course_distribution || {});
            renderGenderDistributionChart(stats.gender_distribution || {});

            // Load faculties analysis
            const analysis = await API.adminGetFacultiesAnalysis();
            renderFacultiesAnalysisTable(analysis);

            hideLoading();
        } catch (error) {
            hideLoading();
            console.error('Error loading dashboard:', error);
            alert('Ошибка загрузки статистики: ' + error.message);
        }
    }

    function renderTopFacultiesChart(faculties) {
        const container = document.getElementById('top-faculties-chart');
        if (faculties.length === 0) {
            container.innerHTML = '<p class="text-muted">Нет данных</p>';
            return;
        }

        container.innerHTML = faculties.slice(0, 5).map(f => `
            <div class="chart-item">
                <div class="chart-label">
                    <span>${f.name}</span>
                    <span><strong>${f.count}</strong> студентов</span>
                </div>
                <div class="chart-bar-bg">
                    <div class="chart-bar-fill" style="width: ${(f.count / faculties[0].count * 100)}%">
                        ${f.avg_percentage ? f.avg_percentage.toFixed(1) + '%' : ''}
                    </div>
                </div>
            </div>
        `).join('');
    }

    function renderCourseDistributionChart(distribution) {
        const container = document.getElementById('course-distribution-chart');
        const entries = Object.entries(distribution);

        if (entries.length === 0) {
            container.innerHTML = '<p class="text-muted">Нет данных</p>';
            return;
        }

        const maxCount = Math.max(...entries.map(([, count]) => count));

        container.innerHTML = entries.map(([course, count]) => `
            <div class="chart-item">
                <div class="chart-label">
                    <span>${course}</span>
                    <span><strong>${count}</strong></span>
                </div>
                <div class="chart-bar-bg">
                    <div class="chart-bar-fill" style="width: ${(count / maxCount * 100)}%"></div>
                </div>
            </div>
        `).join('');
    }

    function renderGenderDistributionChart(distribution) {
        const container = document.getElementById('gender-distribution-chart');
        const entries = Object.entries(distribution);

        if (entries.length === 0) {
            container.innerHTML = '<p class="text-muted">Нет данных</p>';
            return;
        }

        const maxCount = Math.max(...entries.map(([, count]) => count));
        const genderLabels = {
            male: 'Мужской',
            female: 'Женский',
            other: 'Другое'
        };

        container.innerHTML = entries.map(([gender, count]) => `
            <div class="chart-item">
                <div class="chart-label">
                    <span>${genderLabels[gender] || gender}</span>
                    <span><strong>${count}</strong></span>
                </div>
                <div class="chart-bar-bg">
                    <div class="chart-bar-fill" style="width: ${(count / maxCount * 100)}%"></div>
                </div>
            </div>
        `).join('');
    }

    function renderFacultiesAnalysisTable(analysis) {
        const tbody = document.querySelector('#faculties-analysis-table tbody');

        if (!analysis || analysis.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-muted" style="text-align: center;">Нет данных</td></tr>';
            return;
        }

        tbody.innerHTML = analysis.map(f => `
            <tr>
                <td><strong>${f.faculty_name}</strong></td>
                <td>${f.total_results}</td>
                <td>${f.avg_percentage?.toFixed(1) || 0}%</td>
                <td class="text-success">${f.max_percentage?.toFixed(1) || 0}%</td>
                <td class="text-muted">${f.min_percentage?.toFixed(1) || 0}%</td>
                <td><strong>${f.top1_count || 0}</strong></td>
            </tr>
        `).join('');
    }

    // === QUESTIONS MANAGEMENT ===
    async function loadQuestions() {
        try {
            showLoading();
            const showInactive = document.getElementById('show-inactive-questions')?.checked || false;
            questionsData = await API.adminGetQuestions(0, 1000, !showInactive);

            renderQuestionsTable(questionsData);
            hideLoading();
        } catch (error) {
            hideLoading();
            console.error('Error loading questions:', error);
            alert('Ошибка загрузки вопросов: ' + error.message);
        }
    }

    function renderQuestionsTable(questions) {
        const tbody = document.querySelector('#questions-table tbody');

        if (questions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-muted" style="text-align: center;">Нет вопросов</td></tr>';
            return;
        }

        tbody.innerHTML = questions.map(q => `
            <tr>
                <td>${q.text}</td>
                <td>
                    <span class="status-badge ${q.is_active ? 'status-active' : 'status-inactive'}">
                        ${q.is_active ? 'Активный' : 'Неактивный'}
                    </span>
                </td>
                <td>${new Date(q.created_at).toLocaleDateString('ru-RU')}</td>
                <td class="table-actions">
                    <button class="btn-secondary btn-sm" onclick="AdminPanel.editQuestion('${q.id}')">
                        ✏️ Изменить
                    </button>
                    <button class="btn-secondary btn-sm" onclick="AdminPanel.toggleQuestionStatus('${q.id}')">
                        ${q.is_active ? '🔒 Деактивировать' : '✅ Активировать'}
                    </button>
                    <button class="btn-danger btn-sm" onclick="AdminPanel.deleteQuestion('${q.id}')">
                        🗑️ Удалить
                    </button>
                </td>
            </tr>
        `).join('');
    }

    function showQuestionForm(questionId = null) {
        const form = document.getElementById('question-form-card');
        const title = document.getElementById('question-form-title');

        if (questionId) {
            const question = questionsData.find(q => q.id === questionId);
            title.textContent = 'Редактировать вопрос';
            document.getElementById('question-id').value = question.id;
            document.getElementById('question-text').value = question.text;
            document.getElementById('question-active').checked = question.is_active;
        } else {
            title.textContent = 'Новый вопрос';
            document.getElementById('question-form').reset();
            document.getElementById('question-id').value = '';
        }

        form.classList.remove('hidden');
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function hideQuestionForm() {
        document.getElementById('question-form-card').classList.add('hidden');
        document.getElementById('question-form').reset();
    }

    async function saveQuestion(event) {
        event.preventDefault();

        const questionId = document.getElementById('question-id').value;
        const data = {
            text: document.getElementById('question-text').value,
            is_active: document.getElementById('question-active').checked
        };

        try {
            showLoading();

            if (questionId) {
                await API.adminUpdateQuestion(questionId, data);
                alert('Вопрос обновлен!');
            } else {
                await API.adminCreateQuestion(data);
                alert('Вопрос создан!');
            }

            hideQuestionForm();
            await loadQuestions();
            hideLoading();
        } catch (error) {
            hideLoading();
            console.error('Error saving question:', error);
            alert('Ошибка сохранения: ' + error.message);
        }
    }

    async function toggleQuestionStatus(questionId) {
        if (!confirm('Изменить статус вопроса?')) return;

        try {
            showLoading();
            await API.adminToggleQuestion(questionId);
            await loadQuestions();
            hideLoading();
        } catch (error) {
            hideLoading();
            console.error('Error toggling question:', error);
            alert('Ошибка: ' + error.message);
        }
    }

    async function deleteQuestion(questionId) {
        if (!confirm('Удалить вопрос? Это также удалит все связанные веса!')) return;

        try {
            showLoading();
            await API.adminDeleteQuestion(questionId);
            await loadQuestions();
            hideLoading();
            alert('Вопрос удален');
        } catch (error) {
            hideLoading();
            console.error('Error deleting question:', error);
            alert('Ошибка удаления: ' + error.message);
        }
    }

    // === FACULTIES MANAGEMENT ===
    async function loadFaculties() {
        try {
            showLoading();
            const showInactive = document.getElementById('show-inactive-faculties')?.checked || false;
            facultiesData = await API.adminGetFaculties(0, 1000, !showInactive);

            renderFacultiesTable(facultiesData);
            hideLoading();
        } catch (error) {
            hideLoading();
            console.error('Error loading faculties:', error);
            alert('Ошибка загрузки факультетов: ' + error.message);
        }
    }

    function renderFacultiesTable(faculties) {
        const tbody = document.querySelector('#faculties-table tbody');

        if (faculties.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-muted" style="text-align: center;">Нет факультетов</td></tr>';
            return;
        }

        tbody.innerHTML = faculties.map(f => `
            <tr>
                <td><strong>${f.name}</strong></td>
                <td>${f.description || '<span class="text-muted">—</span>'}</td>
                <td>
                    <span class="status-badge ${f.is_active ? 'status-active' : 'status-inactive'}">
                        ${f.is_active ? 'Активный' : 'Неактивный'}
                    </span>
                </td>
                <td>${new Date(f.created_at).toLocaleDateString('ru-RU')}</td>
                <td class="table-actions">
                    <button class="btn-secondary btn-sm" onclick="AdminPanel.editFaculty('${f.id}')">
                        ✏️ Изменить
                    </button>
                    <button class="btn-danger btn-sm" onclick="AdminPanel.deleteFaculty('${f.id}')">
                        🗑️ Удалить
                    </button>
                </td>
            </tr>
        `).join('');
    }

    function showFacultyForm(facultyId = null) {
        const form = document.getElementById('faculty-form-card');
        const title = document.getElementById('faculty-form-title');

        if (facultyId) {
            const faculty = facultiesData.find(f => f.id === facultyId);
            title.textContent = 'Редактировать факультет';
            document.getElementById('faculty-id').value = faculty.id;
            document.getElementById('faculty-name').value = faculty.name;
            document.getElementById('faculty-description').value = faculty.description || '';
            document.getElementById('faculty-active').checked = faculty.is_active;
        } else {
            title.textContent = 'Новый факультет';
            document.getElementById('faculty-form').reset();
            document.getElementById('faculty-id').value = '';
        }

        form.classList.remove('hidden');
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function hideFacultyForm() {
        document.getElementById('faculty-form-card').classList.add('hidden');
        document.getElementById('faculty-form').reset();
    }

    async function saveFaculty(event) {
        event.preventDefault();

        const facultyId = document.getElementById('faculty-id').value;
        const data = {
            name: document.getElementById('faculty-name').value,
            description: document.getElementById('faculty-description').value,
            is_active: document.getElementById('faculty-active').checked
        };

        try {
            showLoading();

            if (facultyId) {
                await API.adminUpdateFaculty(facultyId, data);
                alert('Факультет обновлен!');
            } else {
                await API.adminCreateFaculty(data);
                alert('Факультет создан!');
            }

            hideFacultyForm();
            await loadFaculties();
            hideLoading();
        } catch (error) {
            hideLoading();
            console.error('Error saving faculty:', error);
            alert('Ошибка сохранения: ' + error.message);
        }
    }

    async function deleteFaculty(facultyId) {
        if (!confirm('Удалить факультет? Это также удалит все связанные веса!')) return;

        try {
            showLoading();
            await API.adminDeleteFaculty(facultyId);
            await loadFaculties();
            hideLoading();
            alert('Факультет удален');
        } catch (error) {
            hideLoading();
            console.error('Error deleting faculty:', error);
            alert('Ошибка удаления: ' + error.message);
        }
    }

    // === WEIGHTS MANAGEMENT ===
    async function loadWeights() {
        try {
            showLoading();

            const params = {};
            const filterQuestion = document.getElementById('filter-weight-question')?.value;
            const filterFaculty = document.getElementById('filter-weight-faculty')?.value;

            if (filterQuestion) params.question_id = filterQuestion;
            if (filterFaculty) params.faculty_id = filterFaculty;

            const weights = await API.adminGetWeights(params);
            renderWeightsTable(weights);

            hideLoading();
        } catch (error) {
            hideLoading();
            console.error('Error loading weights:', error);
            alert('Ошибка загрузки весов: ' + error.message);
        }
    }

    function renderWeightsTable(weights) {
        const tbody = document.querySelector('#weights-table tbody');

        if (weights.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-muted" style="text-align: center;">Нет весов</td></tr>';
            return;
        }

        tbody.innerHTML = weights.map(w => `
            <tr>
                <td style="max-width: 400px;">${w.question_text || 'N/A'}</td>
                <td><strong>${w.faculty_name || 'N/A'}</strong></td>
                <td><strong>${w.weight.toFixed(1)}</strong></td>
                <td class="table-actions">
                    <button class="btn-secondary btn-sm" onclick="AdminPanel.editWeight('${w.id}')">
                        ✏️ Изменить
                    </button>
                    <button class="btn-danger btn-sm" onclick="AdminPanel.deleteWeight('${w.id}')">
                        🗑️ Удалить
                    </button>
                </td>
            </tr>
        `).join('');
    }

    async function populateWeightFilters() {
        try {
            // Load questions and faculties for filters and form
            const questions = await API.adminGetQuestions(0, 1000, true);
            const faculties = await API.adminGetFaculties(0, 1000, true);

            // Populate filter dropdowns
            const filterQuestionSelect = document.getElementById('filter-weight-question');
            const filterFacultySelect = document.getElementById('filter-weight-faculty');

            filterQuestionSelect.innerHTML = '<option value="">Все вопросы</option>' +
                questions.map(q => `<option value="${q.id}">${q.text.substring(0, 60)}...</option>`).join('');

            filterFacultySelect.innerHTML = '<option value="">Все факультеты</option>' +
                faculties.map(f => `<option value="${f.id}">${f.name}</option>`).join('');

            // Populate form dropdowns
            const formQuestionSelect = document.getElementById('weight-question');
            const formFacultySelect = document.getElementById('weight-faculty');

            formQuestionSelect.innerHTML = '<option value="">Выберите вопрос...</option>' +
                questions.map(q => `<option value="${q.id}">${q.text.substring(0, 60)}...</option>`).join('');

            formFacultySelect.innerHTML = '<option value="">Выберите факультет...</option>' +
                faculties.map(f => `<option value="${f.id}">${f.name}</option>`).join('');

        } catch (error) {
            console.error('Error populating weight filters:', error);
        }
    }

    function showWeightForm() {
        const form = document.getElementById('weight-form-card');
        document.getElementById('weight-form-title').textContent = 'Новый вес';
        document.getElementById('weight-form').reset();
        document.getElementById('weight-id').value = '';
        form.classList.remove('hidden');
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function hideWeightForm() {
        document.getElementById('weight-form-card').classList.add('hidden');
        document.getElementById('weight-form').reset();
    }

    async function saveWeight(event) {
        event.preventDefault();

        const weightId = document.getElementById('weight-id').value;
        const data = {
            question_id: document.getElementById('weight-question').value,
            faculty_id: document.getElementById('weight-faculty').value,
            weight: parseFloat(document.getElementById('weight-value').value)
        };

        try {
            showLoading();

            if (weightId) {
                await API.adminUpdateWeight(weightId, { weight: data.weight });
                alert('Вес обновлен!');
            } else {
                await API.adminCreateWeight(data);
                alert('Вес создан!');
            }

            hideWeightForm();
            await loadWeights();
            hideLoading();
        } catch (error) {
            hideLoading();
            console.error('Error saving weight:', error);
            alert('Ошибка сохранения: ' + error.message);
        }
    }

    async function deleteWeight(weightId) {
        if (!confirm('Удалить вес?')) return;

        try {
            showLoading();
            await API.adminDeleteWeight(weightId);
            await loadWeights();
            hideLoading();
            alert('Вес удален');
        } catch (error) {
            hideLoading();
            console.error('Error deleting weight:', error);
            alert('Ошибка удаления: ' + error.message);
        }
    }

    // === RESULTS MANAGEMENT ===
    async function loadResults() {
        try {
            showLoading();

            const params = {
                skip: currentPage * pageSize,
                limit: pageSize
            };

            const filterFaculty = document.getElementById('filter-result-faculty')?.value;
            const filterMinPercentage = document.getElementById('filter-min-percentage')?.value;
            const sortBy = document.getElementById('filter-sort-by')?.value;

            if (filterFaculty) params.faculty_id = filterFaculty;
            if (filterMinPercentage) params.min_percentage = parseFloat(filterMinPercentage);
            if (sortBy) params.sort_by = sortBy;

            const response = await API.adminGetResults(params);
            renderResultsTable(response.results);
            updatePagination(response);

            hideLoading();
        } catch (error) {
            hideLoading();
            console.error('Error loading results:', error);
            alert('Ошибка загрузки результатов: ' + error.message);
        }
    }

    function renderResultsTable(results) {
        const tbody = document.querySelector('#results-table tbody');

        if (results.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-muted" style="text-align: center;">Нет результатов</td></tr>';
            return;
        }

        const genderLabels = { male: 'М', female: 'Ж', other: 'Др' };

        tbody.innerHTML = results.map(r => `
            <tr>
                <td>${r.student_name || '<span class="text-muted">Не указано</span>'}</td>
                <td>${r.course}</td>
                <td>${genderLabels[r.gender] || r.gender}</td>
                <td><strong>${r.faculty_name}</strong></td>
                <td><strong>${r.percentage.toFixed(1)}%</strong></td>
                <td>${new Date(r.created_at).toLocaleDateString('ru-RU')}</td>
                <td class="table-actions">
                    <button class="btn-secondary btn-sm" onclick="AdminPanel.viewSessionDetails('${r.session_id}')">
                        👁️ Детали
                    </button>
                    <button class="btn-danger btn-sm" onclick="AdminPanel.deleteSession('${r.session_id}')">
                        🗑️
                    </button>
                </td>
            </tr>
        `).join('');
    }

    function updatePagination(response) {
        const pageInfo = document.getElementById('page-info');
        const prevBtn = document.getElementById('prev-page');
        const nextBtn = document.getElementById('next-page');

        pageInfo.textContent = `Страница ${currentPage + 1}`;
        prevBtn.disabled = currentPage === 0;
        nextBtn.disabled = !response.has_more;
    }

    function nextPage() {
        currentPage++;
        loadResults();
    }

    function previousPage() {
        if (currentPage > 0) {
            currentPage--;
            loadResults();
        }
    }

    async function populateResultFilters() {
        try {
            const faculties = await API.adminGetFaculties(0, 1000, true);
            const filterSelect = document.getElementById('filter-result-faculty');

            filterSelect.innerHTML = '<option value="">Все факультеты</option>' +
                faculties.map(f => `<option value="${f.id}">${f.name}</option>`).join('');
        } catch (error) {
            console.error('Error populating result filters:', error);
        }
    }

    async function viewSessionDetails(sessionId) {
        try {
            showLoading();
            const details = await API.adminGetSessionDetails(sessionId);

            const modal = document.getElementById('session-modal');
            const body = document.getElementById('session-details');

            body.innerHTML = `
                <div style="margin-bottom: 2rem;">
                    <h4 style="margin-bottom: 1rem;">Информация о студенте</h4>
                    <p><strong>ФИО:</strong> ${details.session_info.full_name || 'Не указано'}</p>
                    <p><strong>Курс:</strong> ${details.session_info.course}</p>
                    <p><strong>Пол:</strong> ${details.session_info.gender}</p>
                    <p><strong>Дата прохождения:</strong> ${new Date(details.session_info.created_at).toLocaleString('ru-RU')}</p>
                    <p><strong>Всего ответов:</strong> ${details.total_answers}</p>
                </div>

                <div style="margin-bottom: 2rem;">
                    <h4 style="margin-bottom: 1rem;">Top-3 факультетов</h4>
                    ${details.top_faculties.map(f => `
                        <div style="padding: 0.75rem; background: var(--bg-main); border-radius: var(--radius); margin-bottom: 0.5rem;">
                            <strong>${f.rank}. ${f.faculty_name}</strong><br>
                            <span style="color: var(--text-secondary);">${f.faculty_description}</span><br>
                            <strong style="color: var(--primary);">${f.percentage.toFixed(1)}%</strong>
                        </div>
                    `).join('')}
                </div>

                <div>
                    <h4 style="margin-bottom: 1rem;">Ответы на вопросы</h4>
                    ${details.user_answers.map((a, idx) => `
                        <p style="padding: 0.5rem 0; border-bottom: 1px solid var(--border);">
                            <strong>${idx + 1}.</strong> ${a.question_text}<br>
                            <span style="color: var(--primary);"><strong>Ответ: ${a.answer_value}</strong></span>
                        </p>
                    `).join('')}
                </div>
            `;

            modal.classList.remove('hidden');
            hideLoading();
        } catch (error) {
            hideLoading();
            console.error('Error loading session details:', error);
            alert('Ошибка загрузки деталей: ' + error.message);
        }
    }

    function closeSessionModal() {
        document.getElementById('session-modal').classList.add('hidden');
    }

    async function deleteSession(sessionId) {
        if (!confirm('Удалить сессию и все связанные данные?')) return;

        try {
            showLoading();
            await API.adminDeleteSession(sessionId);
            await loadResults();
            hideLoading();
            alert('Сессия удалена');
        } catch (error) {
            hideLoading();
            console.error('Error deleting session:', error);
            alert('Ошибка удаления: ' + error.message);
        }
    }

    async function exportResults() {
        try {
            showLoading();
            const data = await API.adminExportResults('json');

            // Download as JSON file
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `results_export_${new Date().toISOString().split('T')[0]}.json`;
            a.click();

            hideLoading();
            alert('Экспорт завершен!');
        } catch (error) {
            hideLoading();
            console.error('Error exporting results:', error);
            alert('Ошибка экспорта: ' + error.message);
        }
    }

    // === LOGOUT ===
    function logout() {
        if (confirm('Вы уверены, что хотите выйти?')) {
            API.logout();
            window.location.href = 'login.html';
        }
    }

    // === PUBLIC INTERFACE ===
    return {
        init,
        logout,
        loadDashboard,
        loadQuestions,
        loadFaculties,
        loadWeights,
        loadResults,

        // Questions
        showQuestionForm,
        hideQuestionForm,
        saveQuestion,
        editQuestion: (id) => showQuestionForm(id),
        toggleQuestionStatus,
        deleteQuestion,

        // Faculties
        showFacultyForm,
        hideFacultyForm,
        saveFaculty,
        editFaculty: (id) => showFacultyForm(id),
        deleteFaculty,

        // Weights
        showWeightForm,
        hideWeightForm,
        saveWeight,
        editWeight: (id) => {
            // TODO: implement edit weight
            alert('Редактирование веса пока не реализовано. Удалите и создайте новый.');
        },
        deleteWeight,

        // Results
        viewSessionDetails,
        closeSessionModal,
        deleteSession,
        exportResults,
        nextPage,
        previousPage
    };

})();

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', AdminPanel.init);
