# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

TTPU Career Guidance System - A web-based psychometric testing platform for Turin Polytechnic University in Tashkent. Students complete questionnaires to determine faculty compatibility; psychologists manage questions, faculties, and weights through an admin panel.

**Tech Stack**: Vanilla JavaScript (ES6+), HTML5, CSS3
**Backend**: FastAPI + MongoDB (separate repository, runs on `http://127.0.0.1:8000`)
**No build tools**: Direct browser execution

## Running the Application

```bash
# Python 3
python -m http.server 8080

# Node.js
npx http-server -p 8080

# Open: http://localhost:8080
```

Backend must be running at `http://127.0.0.1:8000` before using the frontend. Interactive API docs available at `http://127.0.0.1:8000/docs`.

```bash
curl http://127.0.0.1:8000/api/v1/health
```

Quick browser console checks (F12):
```javascript
await API.checkHealth()           // Test API connection
await API.getQuestions()          // Load questions
await API.adminGetStatistics()    // Test admin endpoints (requires auth)
```

## Architecture

### Three-Page Application

1. **`index.html`** - Student test: loads questions, creates session on first answer, submits answers, displays Top-3 faculty matches
2. **`admin.html`** - Admin panel: JWT-protected CRUD for Questions/Faculties/Weights + dashboard analytics + Results view
3. **`login.html`** - JWT authentication; auto-redirects if already authenticated

### Core Modules

**`api.js`** - Singleton `API` object. All requests go through `request()`, which automatically attaches `Authorization: Bearer <token>` when a token exists in localStorage. 60-second timeout via `AbortController`. Public interface includes all CRUD methods for admin resources plus public test endpoints.

**`script.js`** - Singleton `CareerTest`. Manages student test state (`questions[]`, `sessionId`, `userMeta`, `userAnswers{}`). Session created lazily on first answer. State persisted to and recovered from `localStorage['tp-session-data']`.

**`admin.js`** - Singleton `AdminPanel`. Tab-based navigation (dashboard, questions, faculties, weights, results). Auth check runs before DOM load via inline `<script>` in `<head>` of `admin.html`. **Known gap**: `editWeight()` is not implemented — clicking Edit on a weight shows an alert asking the user to delete and recreate it.

### Key Data Flows

**Student Test Session:**
```
1. Load active questions + faculties from API
2. User fills gender (required) + course (required) + optional name
3. First answer → POST /test/start → receive session_id
4. Each answer → POST /test/answer {session_id, question_id, answer_value 1-5}
5. Finish → POST /test/finish?session_id=... → receive top_faculties[]
6. All state saved to localStorage for refresh recovery
```

**Admin Authentication:**
```
1. admin.html <head> script checks API.isAuthenticated()
2. No token → redirect to login.html
3. POST /auth/login → receive access_token → stored in localStorage['admin_token']
4. All admin requests include Authorization: Bearer <token>
5. 401 responses require manual re-login (no auto-refresh)
```

**Weight System:**
- Each weight links one question to one faculty with a multiplier (0.0–3.0)
- Backend calculates compatibility percentages; frontend only displays results
- Questions without weights have no effect on faculty scores
- Deleting a question or faculty also cascades to delete associated weights

## Configuration

- **API Base URL**: `api.js` → `CONFIG.BASE_URL` (`http://127.0.0.1:8000/api/v1`)
- **Timeout**: `api.js` → `CONFIG.TIMEOUT` (60000ms)
- **Brand color**: `#003057` (TTPU navy blue) in CSS `:root`
- **localStorage keys**: `tp-session-data` (student session), `admin_token` (JWT)

## Adding New Admin Features

1. Add API method to `api.js` public return object
2. Create HTML section in `admin.html` with matching `id`
3. Add `<button class="admin-tab" data-section="...">` to `<nav class="admin-tabs">`
4. Add `case` to `switchSection()` in `admin.js`
5. Implement load/render/save/delete functions following existing patterns
6. Add CSS to `admin.css` if needed

## Gotchas & Known Issues

1. **Gender values**: Backend expects `"male"/"female"/"other"` — the HTML radio labels are in Uzbek but values must be English
2. **Question IDs**: Always MongoDB ObjectId strings, never array indices
3. **Weights required**: Questions with no weights are ignored in scoring
4. **Token expiration**: No auto-refresh — 401 errors require the user to re-login
5. **CORS**: Backend must allow `http://localhost:8080` and `http://127.0.0.1:8080`
6. **Likert labels**: Scale labels rendered in Uzbek (1="Mutlaqo yo'q" … 5="Mutlaqo ha")
7. **Faculty emoji map**: `getFacultyEmoji()` in `script.js` matches by substring; add new faculty name keywords there if emojis are missing
8. **Edit weight**: Not implemented — `AdminPanel.editWeight()` shows an alert instead

## Debugging API Issues

```javascript
API.getAuthToken()                         // Check stored JWT
await API.request('/admin/statistics/')    // Test endpoint directly
localStorage.getItem('tp-session-data')    // Inspect student session
localStorage.getItem('admin_token')        // Inspect admin token
```

---

**Default Admin Credentials** (backend):
Username: `administrator`
Password: `Polito!@#$2024fds`
