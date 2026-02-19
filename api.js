/**
 * API Module - Работа с бэкендом
 * Все функции для взаимодействия с API endpoints
 */

const API = (function () {

    // Конфигурация
    const CONFIG = {
        BASE_URL: 'http://127.0.0.1:8000/api/v1',
        TIMEOUT: 60000 // 60 seconds (1 minute)
    };

    // Управление токеном
    function getAuthToken() {
        return localStorage.getItem('admin_token');
    }

    function setAuthToken(token) {
        localStorage.setItem('admin_token', token);
    }

    function removeAuthToken() {
        localStorage.removeItem('admin_token');
    }

    // Вспомогательная функция для выполнения запросов
    async function request(endpoint, options = {}) {
        const url = `${CONFIG.BASE_URL}${endpoint}`;

        // Добавляем токен авторизации, если он есть
        const token = getAuthToken();
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const defaultOptions = {
            headers,
            ...options
        };

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), CONFIG.TIMEOUT);

            const response = await fetch(url, {
                ...defaultOptions,
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            // Проверяем статус ответа
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
            }

            // Для DELETE запросов может не быть тела ответа
            if (response.status === 204) {
                return null;
            }

            return await response.json();
        } catch (error) {
            if (error.name === 'AbortError') {
                throw new Error('Превышено время ожидания ответа от сервера');
            }
            throw error;
        }
    }

    // === АУТЕНТИФИКАЦИЯ ===

    /**
     * Вход в систему
     * POST /api/v1/auth/login
     */
    async function login(username, password) {
        const response = await request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });

        // Сохраняем токен
        if (response.access_token) {
            setAuthToken(response.access_token);
        }

        return response;
    }

    /**
     * Выход из системы
     */
    function logout() {
        removeAuthToken();
    }

    /**
     * Проверка авторизации
     */
    function isAuthenticated() {
        return !!getAuthToken();
    }

    // === ПУБЛИЧНЫЕ API ===

    /**
     * Получить список активных вопросов
     * GET /api/v1/questions/?active_only=true
     */
    async function getQuestions(activeOnly = true) {
        return request(`/questions/?active_only=${activeOnly}`);
    }

    /**
     * Получить список факультетов
     * GET /api/v1/faculties/?active_only=true
     */
    async function getFaculties(activeOnly = true) {
        return request(`/faculties/?active_only=${activeOnly}`);
    }

    /**
     * Начать новую сессию тестирования
     * POST /api/v1/test/start
     * @param {Object} data - { course: number, gender: string, full_name?: string }
     */
    async function startTest(data) {
        return request('/test/start', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * Отправить ответ на вопрос
     * POST /api/v1/test/answer
     * @param {Object} data - { session_id: string, question_id: string, answer_value: number }
     */
    async function submitAnswer(data) {
        return request('/test/answer', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * Завершить тест и получить результаты
     * POST /api/v1/test/finish?session_id={session_id}
     * @param {string} sessionId - ID сессии
     */
    async function finishTest(sessionId) {
        return request(`/test/finish?session_id=${sessionId}`, {
            method: 'POST'
        });
    }

    /**
     * Проверка здоровья API
     * GET /api/v1/health
     */
    async function checkHealth() {
        return request('/health');
    }

    /**
     * Проверка подключения к БД
     * GET /api/v1/health/db
     */
    async function checkDBHealth() {
        return request('/health/db');
    }

    // === АДМИН API ===

    // --- Admin Questions ---

    /**
     * Получить все вопросы (включая неактивные)
     * GET /api/v1/admin/questions/
     */
    async function adminGetQuestions(skip = 0, limit = 100, activeOnly = false) {
        return request(`/admin/questions/?skip=${skip}&limit=${limit}&active_only=${activeOnly}`);
    }

    /**
     * Получить конкретный вопрос
     * GET /api/v1/admin/questions/{question_id}
     */
    async function adminGetQuestion(questionId) {
        return request(`/admin/questions/${questionId}`);
    }

    /**
     * Создать новый вопрос
     * POST /api/v1/admin/questions/
     */
    async function adminCreateQuestion(data) {
        return request('/admin/questions/', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * Обновить вопрос
     * PUT /api/v1/admin/questions/{question_id}
     */
    async function adminUpdateQuestion(questionId, data) {
        return request(`/admin/questions/${questionId}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    /**
     * Удалить вопрос
     * DELETE /api/v1/admin/questions/{question_id}
     */
    async function adminDeleteQuestion(questionId) {
        return request(`/admin/questions/${questionId}`, {
            method: 'DELETE'
        });
    }

    /**
     * Переключить активность вопроса
     * PATCH /api/v1/admin/questions/{question_id}/toggle
     */
    async function adminToggleQuestion(questionId) {
        return request(`/admin/questions/${questionId}/toggle`, {
            method: 'PATCH'
        });
    }

    // --- Admin Faculties ---

    /**
     * Получить все факультеты (включая неактивные)
     * GET /api/v1/admin/faculties/
     */
    async function adminGetFaculties(skip = 0, limit = 100, activeOnly = false) {
        return request(`/admin/faculties/?skip=${skip}&limit=${limit}&active_only=${activeOnly}`);
    }

    /**
     * Создать новый факультет
     * POST /api/v1/admin/faculties/
     */
    async function adminCreateFaculty(data) {
        return request('/admin/faculties/', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * Обновить факультет
     * PUT /api/v1/admin/faculties/{faculty_id}
     */
    async function adminUpdateFaculty(facultyId, data) {
        return request(`/admin/faculties/${facultyId}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    /**
     * Удалить факультет
     * DELETE /api/v1/admin/faculties/{faculty_id}
     */
    async function adminDeleteFaculty(facultyId) {
        return request(`/admin/faculties/${facultyId}`, {
            method: 'DELETE'
        });
    }

    // --- Admin Weights ---

    /**
     * Получить все веса с фильтрацией
     * GET /api/v1/admin/weights/
     */
    async function adminGetWeights(params = {}) {
        const queryParams = new URLSearchParams();
        if (params.question_id) queryParams.append('question_id', params.question_id);
        if (params.faculty_id) queryParams.append('faculty_id', params.faculty_id);
        if (params.skip !== undefined) queryParams.append('skip', params.skip);
        if (params.limit !== undefined) queryParams.append('limit', params.limit);

        const query = queryParams.toString();
        return request(`/admin/weights/${query ? '?' + query : ''}`);
    }

    /**
     * Получить конкретный вес
     * GET /api/v1/admin/weights/{weight_id}
     */
    async function adminGetWeight(weightId) {
        return request(`/admin/weights/${weightId}`);
    }

    /**
     * Создать новый вес
     * POST /api/v1/admin/weights/
     */
    async function adminCreateWeight(data) {
        return request('/admin/weights/', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * Обновить вес
     * PUT /api/v1/admin/weights/{weight_id}
     */
    async function adminUpdateWeight(weightId, data) {
        return request(`/admin/weights/${weightId}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    /**
     * Удалить вес
     * DELETE /api/v1/admin/weights/{weight_id}
     */
    async function adminDeleteWeight(weightId) {
        return request(`/admin/weights/${weightId}`, {
            method: 'DELETE'
        });
    }

    /**
     * Массовое создание весов
     * POST /api/v1/admin/weights/bulk
     */
    async function adminBulkCreateWeights(weights) {
        return request('/admin/weights/bulk', {
            method: 'POST',
            body: JSON.stringify(weights)
        });
    }

    // --- Admin Statistics ---

    /**
     * Получить общую статистику
     * GET /api/v1/admin/statistics/
     */
    async function adminGetStatistics() {
        return request('/admin/statistics/');
    }

    /**
     * Детальный анализ по факультетам
     * GET /api/v1/admin/statistics/faculties-analysis
     */
    async function adminGetFacultiesAnalysis() {
        return request('/admin/statistics/faculties-analysis');
    }

    /**
     * Временная линия прохождений
     * GET /api/v1/admin/statistics/timeline
     */
    async function adminGetTimeline(days = 30) {
        return request(`/admin/statistics/timeline?days=${days}`);
    }

    // --- Admin Results ---

    /**
     * Получить список результатов с фильтрацией
     * GET /api/v1/admin/results/
     */
    async function adminGetResults(params = {}) {
        const queryParams = new URLSearchParams();
        if (params.skip !== undefined) queryParams.append('skip', params.skip);
        if (params.limit !== undefined) queryParams.append('limit', params.limit);
        if (params.faculty_id) queryParams.append('faculty_id', params.faculty_id);
        if (params.min_percentage !== undefined) queryParams.append('min_percentage', params.min_percentage);
        if (params.sort_by) queryParams.append('sort_by', params.sort_by);

        const query = queryParams.toString();
        return request(`/admin/results/${query ? '?' + query : ''}`);
    }

    /**
     * Получить детальные результаты сессии
     * GET /api/v1/admin/results/session/{session_id}
     */
    async function adminGetSessionDetails(sessionId) {
        return request(`/admin/results/session/${sessionId}`);
    }

    /**
     * Экспорт результатов
     * GET /api/v1/admin/results/export
     */
    async function adminExportResults(format = 'json', facultyId = null) {
        const params = new URLSearchParams({ format });
        if (facultyId) params.append('faculty_id', facultyId);
        return request(`/admin/results/export?${params.toString()}`);
    }

    /**
     * Удалить сессию и все связанные данные
     * DELETE /api/v1/admin/results/session/{session_id}
     */
    async function adminDeleteSession(sessionId) {
        return request(`/admin/results/session/${sessionId}`, {
            method: 'DELETE'
        });
    }

    // Публичный интерфейс модуля
    return {
        // Конфигурация
        CONFIG,

        // Аутентификация
        login,
        logout,
        isAuthenticated,
        getAuthToken,

        // Публичные методы
        getQuestions,
        getFaculties,
        startTest,
        submitAnswer,
        finishTest,
        checkHealth,
        checkDBHealth,

        // Админ методы - Questions
        adminGetQuestions,
        adminGetQuestion,
        adminCreateQuestion,
        adminUpdateQuestion,
        adminDeleteQuestion,
        adminToggleQuestion,

        // Админ методы - Faculties
        adminGetFaculties,
        adminCreateFaculty,
        adminUpdateFaculty,
        adminDeleteFaculty,

        // Админ методы - Weights
        adminGetWeights,
        adminGetWeight,
        adminCreateWeight,
        adminUpdateWeight,
        adminDeleteWeight,
        adminBulkCreateWeights,

        // Админ методы - Statistics
        adminGetStatistics,
        adminGetFacultiesAnalysis,
        adminGetTimeline,

        // Админ методы - Results
        adminGetResults,
        adminGetSessionDetails,
        adminExportResults,
        adminDeleteSession,

        // Прямой доступ к request для custom запросов
        request
    };

})();
