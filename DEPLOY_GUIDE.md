# Деплой TTPU Career Guidance System на Linux сервер

**Стек**: Nginx (reverse proxy + static files) + FastAPI backend (порт 9989) + systemd автозапуск

---

## 1. Подготовка сервера

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx python3 python3-pip python3-venv git curl ufw
```

---

## 2. Структура директорий

```bash
sudo mkdir -p /var/www/kasbiy
sudo mkdir -p /opt/kasbiy-backend

sudo chown -R $USER:$USER /var/www/kasbiy
sudo chown -R $USER:$USER /opt/kasbiy-backend
```

---

## 3. Загрузка фронтенда на сервер

**Вариант А — через git:**
```bash
git clone https://your-repo-url.git /tmp/kasbiy-front
cp -r /tmp/kasbiy-front/* /var/www/kasbiy/
```

**Вариант Б — через scp с Windows (выполнять локально):**
```bash
scp -r "C:/Users/User/Desktop/Kasbiy_yo'nalish_testi/." user@YOUR_SERVER_IP:/var/www/kasbiy/
```

**Вариант В — через rsync:**
```bash
rsync -avz --exclude='.idea' --exclude='*.md' \
  "/mnt/c/Users/User/Desktop/Kasbiy_yo'nalish_testi/" \
  user@YOUR_SERVER_IP:/var/www/kasbiy/
```

---

## 4. Изменить URL бэкенда во фронтенде

```bash
nano /var/www/kasbiy/api.js
```

Найди строку 10 и измени `BASE_URL`:

```javascript
// С доменом:
BASE_URL: 'https://yourdomain.com/api/v1',

// Без домена (только IP):
BASE_URL: 'http://YOUR_SERVER_IP/api/v1',
```

---

## 5. Загрузка и настройка бэкенда

```bash
git clone https://your-backend-repo.git /opt/kasbiy-backend
cd /opt/kasbiy-backend

python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
deactivate
```

Создаём `.env`:
```bash
nano /opt/kasbiy-backend/.env
```

```env
MONGODB_URL=mongodb://localhost:27017
DATABASE_NAME=proftest_db
SECRET_KEY=your-very-secret-key-change-this
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440
```

---

## 6. Установка MongoDB

```bash
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | \
  sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor

echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] \
  https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | \
  sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

sudo apt update && sudo apt install -y mongodb-org

sudo systemctl start mongod
sudo systemctl enable mongod
sudo systemctl status mongod
```

---

## 7. Создание systemd-сервиса (автозапуск бэкенда)

```bash
sudo nano /etc/systemd/system/kasbiy-backend.service
```

```ini
[Unit]
Description=TTPU Kasbiy Backend (FastAPI)
After=network.target mongod.service
Requires=mongod.service

[Service]
Type=simple
User=yourusername
Group=yourusername
WorkingDirectory=/opt/kasbiy-backend
Environment="PATH=/opt/kasbiy-backend/venv/bin"
EnvironmentFile=/opt/kasbiy-backend/.env
ExecStart=/opt/kasbiy-backend/venv/bin/uvicorn main:app --host 127.0.0.1 --port 9989 --workers 2
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
SyslogIdentifier=kasbiy-backend

[Install]
WantedBy=multi-user.target
```

> **Важно**: замени `main` в `main:app` на имя файла точки входа FastAPI (без `.py`). Если файл `app.py` — пиши `app:app`.

```bash
sudo systemctl daemon-reload
sudo systemctl start kasbiy-backend
sudo systemctl enable kasbiy-backend
sudo systemctl status kasbiy-backend

# Логи в реальном времени
sudo journalctl -u kasbiy-backend -f
```

---

## 8. Настройка Nginx

```bash
sudo nano /etc/nginx/sites-available/kasbiy
```

```nginx
server {
    listen 80;
    server_name YOUR_SERVER_IP;   # или yourdomain.com

    # ── Фронтенд (статические файлы) ──────────────────────────────
    root /var/www/kasbiy;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location ~* \.(css|js|html|ico|png|jpg|jpeg|gif|svg|woff|woff2)$ {
        expires 1d;
        add_header Cache-Control "public, no-transform";
    }

    # ── Бэкенд (reverse proxy на порт 9989) ───────────────────────
    location /api/ {
        proxy_pass         http://127.0.0.1:9989;
        proxy_http_version 1.1;

        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;

        proxy_read_timeout    120s;
        proxy_connect_timeout 10s;
        proxy_send_timeout    120s;

        proxy_pass_header Access-Control-Allow-Origin;
    }

    # Swagger UI (опционально)
    location /docs {
        proxy_pass http://127.0.0.1:9989/docs;
        proxy_set_header Host $host;
    }

    location /openapi.json {
        proxy_pass http://127.0.0.1:9989/openapi.json;
        proxy_set_header Host $host;
    }

    # ── Логи ──────────────────────────────────────────────────────
    access_log /var/log/nginx/kasbiy_access.log;
    error_log  /var/log/nginx/kasbiy_error.log;
}
```

```bash
sudo ln -s /etc/nginx/sites-available/kasbiy /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx
```

---

## 9. Настройка CORS в бэкенде

В коде FastAPI найди `CORSMiddleware` и добавь свой домен/IP:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://YOUR_SERVER_IP",
        "https://yourdomain.com",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

```bash
sudo systemctl restart kasbiy-backend
```

---

## 10. Настройка фаерволла

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
# Порт 9989 НЕ открываем — он только внутренний (Nginx → 127.0.0.1:9989)
sudo ufw enable
sudo ufw status verbose
```

---

## 11. SSL через Let's Encrypt (если есть домен)

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
sudo certbot renew --dry-run
```

После получения сертификата обнови `api.js`:
```javascript
BASE_URL: 'https://yourdomain.com/api/v1',
```

---

## 12. Права на файлы фронтенда

```bash
sudo chown -R www-data:www-data /var/www/kasbiy
sudo chmod -R 755 /var/www/kasbiy
```

---

## 13. Проверка

```bash
# Бэкенд отвечает изнутри сервера
curl http://127.0.0.1:9989/api/v1/health

# Nginx проксирует бэкенд
curl http://YOUR_SERVER_IP/api/v1/health

# Статика отдаётся
curl -I http://YOUR_SERVER_IP/

# Статус всех сервисов
sudo systemctl status nginx
sudo systemctl status kasbiy-backend
sudo systemctl status mongod
```

---

## 14. Управление сервисами

```bash
# Перезапустить бэкенд
sudo systemctl restart kasbiy-backend

# Обновить код бэкенда
cd /opt/kasbiy-backend
git pull
source venv/bin/activate && pip install -r requirements.txt && deactivate
sudo systemctl restart kasbiy-backend

# Логи бэкенда
sudo journalctl -u kasbiy-backend -f --since "1 hour ago"

# Логи Nginx
sudo tail -f /var/log/nginx/kasbiy_error.log
sudo tail -f /var/log/nginx/kasbiy_access.log
```

---

## 15. Итоговая схема

```
Браузер
  │
  ├── GET /           → Nginx → /var/www/kasbiy/index.html
  ├── GET /admin.html → Nginx → /var/www/kasbiy/admin.html
  ├── GET /api/v1/... → Nginx → 127.0.0.1:9989 (FastAPI)
  └── POST /api/v1/.. → Nginx → 127.0.0.1:9989 → MongoDB

Открытые порты: 80, 443
Закрыт снаружи: 9989 (только локальный)
```

---

## Частые проблемы

| Симптом | Причина | Решение |
|---|---|---|
| `502 Bad Gateway` | Бэкенд не запущен | `sudo systemctl restart kasbiy-backend` |
| `Failed to fetch` в браузере | Неверный `BASE_URL` | Проверь `/var/www/kasbiy/api.js` |
| CORS ошибка | Домен не в `allow_origins` | Добавь домен в `CORSMiddleware` бэкенда |
| `403 Forbidden` на статику | Права на файлы | `sudo chown -R www-data:www-data /var/www/kasbiy` |
| Бэкенд не стартует | Ошибка в `.env` или коде | `sudo journalctl -u kasbiy-backend -n 50` |
| MongoDB не подключается | Не запущен mongod | `sudo systemctl start mongod` |
